/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · app.js  (Version 1.8.1)
   ───────────────────────────────────────────────────────────────────
   · 홈 / 수업용(교사 진행) / 학생 참가 / 반복 모드 / 문제 편집기
   · v1.1: 2단계 문제 흐름(intro 설명 시간 → question 풀이), 상단 PIN 바,
     중간 참여, 🏆 현재 순위 보기, 하단 실시간 1~5등 바, 멀티 퀴즈 보관함
   · v1.2: 초1~고3 학년 · 5단계 난이도, 🎤 발표 도우미(캡슐 추첨),
     문제 유형 7종(선택형 4/5지 · OX · 선잇기형 · 서술형 · 빈칸형 · 발표형 · 순서형)
   · v1.3: AI 출제 문항 수 직접 입력(1~50), 선택형 보기 숫자 배지(1·2·3·4·5),
     제한 시간 기본 규칙(기본 30초 · 긴 문제 60초), Gemini 출제 최적화 프롬프트
   · v1.4: 빈칸형 * 개수 = 정답 글자 수(□□풍속), 선잇기형 부분 점수(맞은 쌍 비율),
     표준 YouTube 임베드(www.youtube.com/embed) + 직접 보기 링크,
     이미지 오류 처리 개선(빈 주소·지연 로드 오탐 방지), 혼자 반복에서 발표형 제외
   · v1.5: 보관함·저장소 퀴즈 정리 UX(학년·과목 칩, 검색·정렬, ★즐겨찾기, 아카이브),
     게임 모드 2종(스피드 레이스 · ⚡ 팀 파워업, 학생 답안당 1 write),
     게임 모드에서도 발표형(present) 자동 제외
   · v1.6: Firebase Realtime Database 실연결 + 교사 잠금 — 방 개설·진행은
     선생님 Google 계정 로그인 시에만(서버 규칙 검증), 학생은 PIN+닉네임만으로 참가
   · v1.7: 선택형 보기 1열(가로형 한 줄씩) 배치, 배경음악 랜덤 10곡(Web Audio 신디사이저 ·
     상단 ON/OFF · ⏭ 다음 곡 · 곡 이름 표시), 저장소 퀴즈 목록 제목만 표시(아코디언 펼치기)
   · v1.8: 반복 모드 🏆 우리 반 TOP 10 랭킹 · OX 버튼 O/X 단순화 · 교사 잠금 이메일 숨김(서버 규칙만),
     발표 도우미 click 버그 수정 · 🤖 로봇탈출 레이스(설명 없이 3·2·1 출발 · 교사 사진 로봇 얼굴 로컬 저장 ·
     경마식 추격 트랙 · ① 코인 러너 8초(바닥+공중 코인·가시 스턴) · ② 3레인 레이저 피하기(결과 1회 write) ·
     하위 20% 역전 보상/황금 스프링 · 레이스 순위·MVP 분리 시상식) · 조합형 인형 아바타(avatars.js 20×20×20+색 10)
   · v1.8.1: 귀여운 2D 캐릭터 아바타 12종 × 배경 링 10색(120가지, assets/avatars/*.webp) + 거대 로봇 일러스트,
     🪙 코인 러너를 「가시를 피해서」 엔진 그대로 이식(코요테 타임·입력 버퍼·홀드 연속 점프 · △/△△/△△△ 가시 ·
     벽 올라타기/옆면 충돌 · 초록 자동 점프 발판 · 노랑 더블 점프 구슬 · 쨍그랑 파편+스턴 · 아바타 바운스/스트레치/스쿼시)
   · 실시간 동기화: Firebase Realtime Database(설정 시) 또는
     로컬 데모 모드(BroadcastChannel + localStorage)
   · Web Audio 5단계 배경음악 + 효과음, CSV(UTF-8 BOM), 포디움·컨페티
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ───────────────────────── 상수 & 유틸 ───────────────────────── */
  const APP_VERSION = '1.8.1'; // Quizkiz v1.8.1 (캐릭터 12종·가시를 피해서 코인 러너)
  const QUIZ_KEY = 'quizkiz.quiz.v1';
  const LIBRARY_KEY = 'quizkiz.library.v1';
  const LIBRARY_FAV_KEY = 'quizkiz.library.favorites.v1'; // v1.5: ★ 즐겨찾기 (퀴즈 ID 목록)
  const LIBRARY_ARCH_KEY = 'quizkiz.library.archived.v1'; // v1.5: 🗂 아카이브(숨김) 퀴즈 ID 목록
  const SETTINGS_KEY = 'quizkiz.settings.v1';
  const BEST_KEY = 'quizkiz.best.v1';
  const TEACHER_SESSION_KEY = 'quizkiz.teacher.v1';
  const STUDENT_SESSION_KEY = 'quizkiz.student.v1';
  const APP_NAME = 'Quizkiz';
  const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  // v1.8: 교사 잠금 이메일은 공개 소스에 두지 않아요. 실제 권한 통제는 Firebase 보안 규칙(auth.token.email)과
  //      Firebase Auth 상태가 서버 쪽에서 담당하고, 화면에는 "선생님 계정으로 로그인해 주세요."만 안내해요.
  // v1.8: 반복 모드 TOP 10 랭킹 · 로봇 얼굴(교사 기기 로컬 전용) · 아바타
  const LEADERBOARD_KEY = 'quizkiz.leaderboard.v1';
  const LEADER_FALLBACK_KEY = 'quizkiz.leaderboard.fallback.v1';
  const LEADER_MAX = 10;
  const LEADER_MAX_SCORE = 1000000;
  const NICKNAME_KEY = 'quizkiz.nickname.v1';
  const AVATAR_STORE_KEY = 'quizkiz.avatar.v1';
  const ROBOT_FACE_KEY = 'quizkiz.robotface.v1';
  const ROBOT_FACE_SIZE = 200; // px · 원형 크롭 DataURL (160~240 권장)
  // v1.8: 로봇탈출 레이스 상수
  const LAUNCH_MS = 3200; // 경보 → "로봇이 깨어났다! 탈출!" → 3·2·1
  const COIN_RUNNER_MS = 8000; // 정답 보너스 코인 러너 8초
  const LASER_LEAD_MS = 500;
  const LASER_WARN_MS = 800; // 빨간 예고선 0.8초
  const LASER_FIRE_MS = 500;
  const LASER_GAP_MS = 300;
  const LASER_SHOTS = 3;
  const LASER_CYCLE_MS = LASER_WARN_MS + LASER_FIRE_MS + LASER_GAP_MS;
  const LASER_TOTAL_MS = LASER_LEAD_MS + LASER_CYCLE_MS * LASER_SHOTS; // 5.3초
  const LASER_LANES = 3;
  const COIN_BOOST_PER = 1; // 코인 1개 = 부스터 +1%
  const COIN_MAX_BOOST = 20;
  const LASER_BOOST_PER = 3; // 레이저 1번 회피 = +3%
  const ROCKET_BOOST = 12; // 하위 20% 비상 로켓 부스터 (+12%)
  const GOLDEN_JUMP = 20; // 황금 스프링 대점프 (+20%)
  const BOTTOM_RATIO = 0.2; // 하위 20% (최소 1명)
  const RACE_V18_ROBOT_SPAN = 62; // 로봇이 0 → 62%까지 추격
  const RACE_V18_SPURT = 14; // 마지막 문제 스퍼트 추가

  const DEFAULT_SETTINGS = { shuffleQuestions: false, shuffleOptions: false, bgmLevel: 2, bgmLastLevel: 2, liveTop5: true }; // v1.7: bgmLastLevel = ON/OFF 토글 때 되살릴 볼륨

  // v1.3: 보기 기호를 숫자 1·2·3·4·5로 통일 (색 구분은 유지 → 색약 접근성 + 기기별 크기 균일)
  const CHOICE_STYLES = [
    { shape: '1', cls: 'c-red' },
    { shape: '2', cls: 'c-blue' },
    { shape: '3', cls: 'c-amber' },
    { shape: '4', cls: 'c-green' },
    { shape: '5', cls: 'c-purple' },
  ];
  const AI_COUNT_MIN = 1;
  const AI_COUNT_MAX = 50;
  const OX_STYLES = [
    { shape: 'O', cls: 'c-blue' },
    { shape: 'X', cls: 'c-red' },
  ];

  /* ───────────────────────── v1.7: 배경음악 랜덤 10곡 ─────────────────────────
     Web Audio API 신디사이저로 바로 연주해요 (외부 mp3 0개 · 용량 0 · 저작권 걱정 없음).
     각 곡: 8분음표 1칸 = 1스텝 · mel(멜로디) / bass(베이스) / hat(하이햇) 패턴,
     곡마다 템포(bpm)·조성(key)·진행(prog)·음색(wave)이 달라요. */
  const QUIZ_BGM_TRACKS = [
    {
      id: 'chip', name: '경쾌한 칩튠', key: '다장조', prog: 'C–Am–F–G', bpm: 138, wave: 'square', echo: false,
      melVol: 0.075, melLen: 1.5, bassWave: 'triangle', bassVol: 0.2, bassLen: 1.4, hatVol: 0.03,
      mel: [76, 0, 79, 0, 76, 72, 79, 0, 76, 0, 72, 0, 69, 72, 76, 0, 77, 0, 81, 0, 77, 72, 81, 0, 79, 0, 74, 0, 71, 74, 79, 0],
      bass: [48, 0, 48, 0, 55, 0, 48, 0, 45, 0, 45, 0, 52, 0, 45, 0, 41, 0, 41, 0, 48, 0, 41, 0, 43, 0, 43, 0, 50, 0, 43, 0],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    },
    {
      id: 'marimba', name: '마림바 톡톡', key: '바장조', prog: 'F–Dm–Bb–C', bpm: 108, wave: 'triangle', echo: true,
      melVol: 0.16, melLen: 0.9, bassWave: 'sine', bassVol: 0.22, bassLen: 1.6, hatVol: 0.024,
      mel: [77, 72, 69, 72, 77, 81, 77, 72, 74, 69, 65, 69, 74, 77, 74, 69, 70, 74, 77, 74, 70, 77, 74, 77, 72, 76, 79, 76, 72, 79, 76, 74],
      bass: [41, 0, 0, 0, 41, 0, 48, 0, 38, 0, 0, 0, 38, 0, 45, 0, 46, 0, 0, 0, 46, 0, 53, 0, 48, 0, 0, 0, 48, 0, 43, 0],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    },
    {
      id: 'musicbox', name: '밤하늘 오르골', key: '가단조', prog: 'Am–F–C–G', bpm: 82, wave: 'sine', echo: true,
      melVol: 0.16, melLen: 2.8, bassWave: 'sine', bassVol: 0.2, bassLen: 3.4, hatVol: 0,
      mel: [69, 72, 76, 81, 0, 76, 72, 0, 77, 81, 84, 81, 0, 77, 72, 0, 79, 76, 72, 76, 79, 84, 79, 76, 79, 83, 86, 83, 0, 79, 74, 0],
      bass: [45, 0, 0, 0, 45, 0, 0, 0, 41, 0, 0, 0, 41, 0, 0, 0, 48, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 43, 0, 0, 0],
      hat: [],
    },
    {
      id: 'arcade', name: '레트로 아케이드', key: '마단조', prog: 'Em–C–D–B', bpm: 154, wave: 'square', echo: false,
      melVol: 0.07, melLen: 0.8, bassWave: 'triangle', bassVol: 0.2, bassLen: 1.0, hatVol: 0.028,
      mel: [76, 79, 83, 79, 76, 79, 83, 79, 72, 76, 79, 76, 72, 76, 79, 76, 74, 78, 81, 78, 74, 78, 81, 78, 71, 75, 78, 75, 78, 75, 71, 75],
      bass: [40, 0, 40, 0, 52, 0, 40, 0, 36, 0, 36, 0, 48, 0, 36, 0, 38, 0, 38, 0, 50, 0, 38, 0, 47, 0, 47, 0, 54, 0, 47, 0],
      hat: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
    },
    {
      id: 'piano', name: '밝은 피아노 팝', key: '사장조', prog: 'G–Em–C–D', bpm: 118, wave: 'triangle', echo: true,
      melVol: 0.16, melLen: 2.0, bassWave: 'sine', bassVol: 0.22, bassLen: 1.8, hatVol: 0.024,
      mel: [74, 79, 83, 79, 74, 79, 83, 79, 76, 79, 83, 79, 76, 79, 76, 79, 72, 76, 79, 76, 72, 76, 79, 84, 74, 78, 81, 78, 74, 78, 81, 78],
      bass: [43, 0, 0, 0, 43, 0, 55, 0, 40, 0, 0, 0, 40, 0, 52, 0, 36, 0, 0, 0, 36, 0, 48, 0, 38, 0, 0, 0, 38, 0, 50, 0],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    },
    {
      id: 'race', name: '긴장감 레이스', key: '라단조', prog: 'Dm–Bb–Gm–A', bpm: 168, wave: 'square', echo: false,
      melVol: 0.065, melLen: 0.7, bassWave: 'triangle', bassVol: 0.24, bassLen: 0.8, hatVol: 0.03,
      mel: [74, 74, 77, 74, 74, 77, 81, 77, 70, 70, 74, 70, 70, 74, 77, 74, 67, 67, 70, 67, 67, 70, 74, 70, 69, 69, 73, 69, 69, 73, 76, 81],
      bass: [38, 38, 50, 38, 38, 38, 50, 38, 46, 46, 46, 58, 46, 46, 58, 46, 43, 43, 43, 55, 43, 43, 55, 43, 45, 45, 57, 45, 45, 45, 57, 45],
      hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    },
    {
      id: 'disco', name: '신나는 디스코', key: '가장조', prog: 'A–F#m–D–E', bpm: 122, wave: 'triangle', echo: true,
      melVol: 0.15, melLen: 1.2, bassWave: 'triangle', bassVol: 0.24, bassLen: 0.8, hatVol: 0.022,
      mel: [76, 0, 81, 76, 0, 81, 76, 73, 78, 0, 73, 78, 0, 73, 78, 73, 74, 0, 78, 74, 0, 78, 74, 69, 76, 0, 80, 76, 0, 80, 76, 71],
      bass: [45, 0, 45, 0, 45, 0, 45, 52, 42, 0, 42, 0, 42, 0, 42, 49, 38, 0, 38, 0, 38, 0, 38, 45, 40, 0, 40, 0, 40, 0, 40, 47],
      hat: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    },
    {
      id: 'waltz', name: '동화 속 왈츠', key: '내림나장조', prog: 'Bb–Gm–Eb–F', bpm: 120, wave: 'triangle', echo: true,
      melVol: 0.15, melLen: 2.2, bassWave: 'sine', bassVol: 0.2, bassLen: 2.2, hatVol: 0,
      mel: [74, 77, 82, 77, 74, 70, 74, 70, 79, 74, 67, 70, 75, 79, 82, 79, 75, 67, 72, 77, 81, 77, 72, 69],
      bass: [46, 0, 0, 46, 0, 0, 43, 0, 0, 43, 0, 0, 51, 0, 0, 51, 0, 0, 41, 0, 0, 41, 0, 0],
      hat: [],
    },
    {
      id: 'ukulele', name: '우쿨렐레 소풍', key: '라장조', prog: 'D–A–Bm–G', bpm: 116, wave: 'triangle', echo: true,
      melVol: 0.15, melLen: 0.9, bassWave: 'triangle', bassVol: 0.2, bassLen: 1.0, hatVol: 0.022,
      mel: [66, 69, 74, 69, 66, 69, 74, 78, 64, 69, 73, 69, 64, 69, 73, 76, 66, 71, 74, 71, 66, 71, 74, 78, 67, 71, 74, 71, 67, 71, 74, 79],
      bass: [50, 0, 0, 50, 0, 50, 57, 0, 45, 0, 0, 45, 0, 45, 52, 0, 47, 0, 0, 47, 0, 47, 54, 0, 43, 0, 0, 43, 0, 43, 50, 0],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0],
    },
    {
      id: 'dreamwave', name: '별빛 드림웨이브', key: '내림마장조', prog: 'Eb–Bb–Cm–Ab', bpm: 94, wave: 'sine', echo: true,
      melVol: 0.17, melLen: 3.6, bassWave: 'sine', bassVol: 0.22, bassLen: 4.0, hatVol: 0,
      mel: [75, 0, 79, 0, 82, 0, 79, 0, 74, 0, 77, 0, 82, 0, 77, 0, 72, 0, 75, 0, 79, 0, 75, 0, 68, 0, 72, 0, 75, 0, 80, 0],
      bass: [51, 0, 0, 0, 0, 0, 0, 0, 46, 0, 0, 0, 0, 0, 0, 0, 48, 0, 0, 0, 0, 0, 0, 0, 44, 0, 0, 0, 0, 0, 0, 0],
      hat: [],
    },
  ];
  // 곡 번호를 안전하게 0~9로 (잘못된 값이면 0)
  function bgmTrackIndexSafe(index) {
    const n = QUIZ_BGM_TRACKS.length;
    const i = (index == null || !isFinite(Number(index))) ? 0 : Math.floor(Number(index));
    if (i < 0 || i >= n) return 0;
    return i;
  }
  // v1.7: 상단 표시용 라벨 — 예) "🎵 3/10 마림바 톡톡"
  function bgmTrackLabel(index) {
    const i = bgmTrackIndexSafe(index);
    return '🎵 ' + (i + 1) + '/' + QUIZ_BGM_TRACKS.length + ' ' + QUIZ_BGM_TRACKS[i].name;
  }
  // v1.7: 직전 곡(prev)을 피해서 10곡 중 랜덤으로 하나 고르기 (균등 분포 · prev=null이면 전체에서)
  function pickRandomTrackIndex(prev, rand) {
    const n = QUIZ_BGM_TRACKS.length;
    if (n <= 1) return 0;
    const rnd = (typeof rand === 'function') ? rand : Math.random;
    let r = Number(rnd());
    if (!isFinite(r)) r = 0;
    r = r - Math.floor(r); // 0 <= r < 1
    if (prev == null || prev < 0 || prev >= n || !isFinite(Number(prev))) return Math.floor(r * n) % n;
    const p = Math.floor(Number(prev));
    let idx = Math.floor(r * (n - 1)) % (n - 1);
    if (idx >= p) idx += 1;
    return idx;
  }
  // v1.7: 저장소 퀴즈 아코디언 — 펼친 key 목록을 받아 그 key만 토글한 새 목록을 돌려줘요 (여러 줄 동시 펼침 OK)
  function repoAccordionToggle(expandedKeys, key) {
    const arr = Array.isArray(expandedKeys) ? expandedKeys.slice() : Array.from(expandedKeys || []);
    const k = String(key);
    const i = arr.indexOf(k);
    if (i >= 0) arr.splice(i, 1); else arr.push(k);
    return arr;
  }
  function isRepoExpanded(expandedKeys, key) {
    if (!expandedKeys) return false;
    const k = String(key);
    if (typeof expandedKeys.has === 'function') return expandedKeys.has(k);
    return Array.prototype.indexOf.call(expandedKeys, k) >= 0;
  }

  // v1.2: 학년(초1~고3) · 난이도 5단계
  const GRADES = ['초1', '초2', '초3', '초4', '초5', '초6', '중1', '중2', '중3', '고1', '고2', '고3'];
  const DIFFICULTIES = ['기초', '기본', '보통', '응용', '심화'];

  // v1.5: 보관함 과목 자동 분류 (subject 필드 또는 제목·설명 키워드)
  const SUBJECT_ORDER = ['사회', '과학', '국어', '수학', '영어', '기타'];
  const SUBJECT_KEYWORDS = ['사회', '과학', '국어', '수학', '영어'];

  // v1.5: 게임 모드 (교사 시작 화면에서 선택 · Firebase Spark 안전: 학생 답안당 1 write)
  const TEACHER_MODES = ['class', 'race', 'team'];
  const RACE_FINISH = 100; // 보물섬 도착 지점 (%) · 트랙은 0~100%
  const RACE_BOOSTER_TILES = [30, 60]; // 부스터 타일 위치 (%)
  const RACE_MAX_MOVE = 25; // 한 문제 최대 이동 (%)
  const RACE_MIN_MOVE = 5; // 정답 시 최소 이동 (%)
  const RACE_AUTOBOOST_EVERY = 3; // 매 3문제마다 뒤처진 친구에게 자동 부스터
  // 팀 파워업: 2~4팀 · 연속 2문제 → 2배 점수, 연속 3문제 → 방어막 · 3문제마다 역전 부스트
  const TEAM_DEFS = [
    { id: 'red', name: '빨강팀', color: '#e5484d', shape: '●', num: 1, cls: 'team-red' },
    { id: 'blue', name: '파랑팀', color: '#2f6fed', shape: '▲', num: 2, cls: 'team-blue' },
    { id: 'green', name: '초록팀', color: '#1f9d55', shape: '■', num: 3, cls: 'team-green' },
    { id: 'yellow', name: '노랑팀', color: '#d99a00', shape: '★', num: 4, cls: 'team-yellow' },
  ];
  const TEAM_CATCHUP_EVERY = 3; // 매 3문제 체크포인트
  const TEAM_CATCHUP_RATIO = 0.8; // 꼴찌 팀 점수가 1위 팀의 80% 미만이면 역전 부스트(2×)

  const TYPE_LABELS = {
    choice: '선택형', ox: 'OX 퀴즈', match: '선잇기형', short: '서술형',
    blank: '빈칸형', present: '발표형', order: '순서형',
  };
  const TYPE_SHORT = {
    choice: '선택형', ox: 'OX', match: '선잇기', short: '서술형',
    blank: '빈칸형', present: '발표형', order: '순서형',
  };
  const TYPE_ORDER = ['choice', 'ox', 'match', 'short', 'blank', 'present', 'order'];
  const TYPE_ALIASES = {
    choice: ['choice', 'mc', 'multiple', 'multiplechoice', '4지선다', '5지선다', '선택형', '객관식', '객관식형', '사지선다', '오지선다'],
    ox: ['ox', 'o/x', 'truefalse', 'true_false', 'tf', 'oxquiz', 'ox퀴즈', '참거짓', '참/거짓'],
    match: ['match', 'matching', '선잇기', '선잇기형', '연결', '연결형', 'pair', 'pairs', '짝짓기'],
    short: ['short', 'shortanswer', 'short_answer', '주관식', '서술형', '단답형', '단답', 'text', 'input'],
    blank: ['blank', 'fillblank', 'fill_blank', 'fillintheblank', '빈칸', '빈칸형', 'cloze'],
    present: ['present', 'presentation', '발표', '발표형', 'discussion', '토의', '토의형'],
    order: ['order', 'ordering', 'sequence', '순서', '순서형', '나열'],
  };
  const MATCH_COLORS = ['#e11d48', '#2563eb', '#d97706', '#16a34a', '#9333ea'];

  // sample-quiz.json 을 불러오지 못할 때(file:// 등) 쓰는 내장 사본
  const SAMPLE_QUIZ_FALLBACK = {
    version: 1,
    title: '우리 반 첫 퀴즈 — 과학·사회 상식',
    description: '4지선다 3문제 + OX 1문제로 구성된 샘플 퀴즈예요. 문제와 해설에 이미지·유튜브가 들어 있어요.',
    questions: [
      {
        id: 'q1', type: 'choice',
        prompt: '식물이 햇빛을 이용해 스스로 양분을 만드는 과정은 무엇일까요?',
        options: ['광합성', '소화', '증산', '호흡'], correctIndex: 0, timeLimit: 20, points: 1000,
        image: 'images/sample-photosynthesis.svg', youtubeUrl: '', youtubeStart: 0, youtubeEnd: 0,
        explanation: "식물은 잎에서 햇빛·물·이산화 탄소를 이용해 양분을 만들어요. 이 과정을 '광합성'이라고 해요. 광합성을 할 때는 산소도 함께 만들어 낸답니다!",
        explanationImage: 'images/sample-photosynthesis-explain.svg', explanationYoutubeUrl: '', explanationYoutubeStart: 0, explanationYoutubeEnd: 0,
      },
      {
        id: 'q2', type: 'choice',
        prompt: '우리나라의 수도는 어디일까요?',
        options: ['부산', '인천', '서울', '대전'], correctIndex: 2, timeLimit: 15, points: 1000,
        image: '', youtubeUrl: '', youtubeStart: 0, youtubeEnd: 0,
        explanation: '우리나라의 수도는 서울이에요. 대한민국의 정부 청사와 국회, 대통령 관저가 있는 곳이기도 하답니다.',
        explanationImage: '', explanationYoutubeUrl: '', explanationYoutubeStart: 0, explanationYoutubeEnd: 0,
      },
      {
        id: 'q3', type: 'choice',
        prompt: '물이 수증기에서 다시 물방울로 변하는 과정을 무엇이라고 할까요?',
        options: ['증발', '응결', '융해', '끓음'], correctIndex: 1, timeLimit: 20, points: 1000,
        image: '', youtubeUrl: '', youtubeStart: 0, youtubeEnd: 0,
        explanation: "기체인 수증기가 차가운 곳을 만나 액체인 물방울로 변하는 현상을 '응결'이라고 해요. 차가운 컵 표면에 물방울이 맺히는 것이 바로 응결이랍니다!",
        explanationImage: '', explanationYoutubeUrl: 'https://youtu.be/RArBDWBGl4k', explanationYoutubeStart: 5, explanationYoutubeEnd: 0,
      },
      {
        id: 'q4', type: 'ox',
        prompt: '해는 동쪽에서 떠서 서쪽으로 진다.',
        options: ['O', 'X'], correctIndex: 0, answer: true, timeLimit: 10, points: 1000,
        image: '', youtubeUrl: '', youtubeStart: 0, youtubeEnd: 0,
        explanation: '맞아요! 지구가 서쪽에서 동쪽으로 자전하기 때문에, 해는 동쪽에서 떠서 서쪽으로 지는 것처럼 보인답니다.',
        explanationImage: 'images/sample-sun.svg', explanationYoutubeUrl: '', explanationYoutubeStart: 0, explanationYoutubeEnd: 0,
      },
    ],
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function readJson(str) { try { return JSON.parse(str); } catch (e) { return null; } }
  function fmtNum(n) { return (Number(n) || 0).toLocaleString('ko-KR'); }
  function fmtTime(sec) {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function safeImageUrl(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    if (/^(javascript|data|vbscript):/i.test(s)) return '';
    if (s.startsWith('//')) return 'https:' + s;
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return /^https?:/i.test(s) ? s : '';
    return s;
  }
  function normName(s) { return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase(); }

  /* ───────────────────────── v1.2 유틸 (유형 · 채점 · 빈칸) ───────────────────────── */
  function hashStr(s) {
    const str = String(s || '');
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // 같은 문제 id면 항상 같은 섞인 순서가 나오도록(화면을 다시 그려도 순서 유지)
  function seededShuffle(arr, seedStr) {
    const a = arr.slice();
    const rnd = mulberry32(hashStr(seedStr || 'seed'));
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function deriveShuffledIndices(n, key) {
    const base = [];
    for (let i = 0; i < n; i++) base.push(i);
    if (n <= 1) return base;
    const out = seededShuffle(base, key);
    // 우연히 원래 순서 그대로 나오면 답이 그대로 보이므로 한 번 뒤집어요
    if (out.every(function (v, i) { return v === i; })) out.reverse();
    return out;
  }
  // 서술형·빈칸형 답 비교: 앞뒤 공백 제거 · 내부 연속 공백 1칸 · 영어 소문자
  function normAnswerText(s) { return String(s == null ? '' : s).trim().replace(/\s+/g, ' ').toLowerCase(); }
  function answerTextMatches(q, input) {
    const got = normAnswerText(input);
    if (!got) return false;
    const list = (q && Array.isArray(q.acceptedAnswers)) ? q.acceptedAnswers : [];
    return list.some(function (a) { return normAnswerText(a) === got; });
  }
  // 빈칸형: 연속된 * 하나가 □ 하나 (예: **풍속 → □□풍속, ***** → □□□□□). 초성은 그대로 둬요.
  function transformBlankPrompt(text) { return String(text == null ? '' : text).replace(/\*+/g, function (m) { return '□'.repeat(m.length); }); }
  // v1.4: 빈칸 * 개수와 첫 번째 정답의 글자 수(공백 제외)가 맞는지 확인
  function blankStarGroups(text) { return (String(text == null ? '' : text).match(/\*+/g) || []).map(function (m) { return m.length; }); }
  function blankCountInfo(prompt, acceptedAnswers) {
    const groups = blankStarGroups(prompt);
    const primary = (Array.isArray(acceptedAnswers) && acceptedAnswers[0]) ? String(acceptedAnswers[0]) : '';
    const expected = primary.replace(/\s+/g, '').length;
    const hasStar = groups.length > 0;
    const boxCount = groups.reduce(function (a, b) { return a + b; }, 0);
    return { groups: groups, boxCount: boxCount, expected: expected, hasStar: hasStar, ok: hasStar && expected > 0 && groups.every(function (n) { return n === expected; }) };
  }
  function blankCountStatusHTML(q) {
    const info = blankCountInfo(q && q.prompt, q && q.acceptedAnswers);
    if (!info.hasStar) return '<span class="bcs muted">질문에 *를 넣으면 □ 빈칸 개수를 첫 번째 정답 글자 수와 맞는지 확인해 드려요. (예: **풍속 → □□풍속)</span>';
    const boxText = info.groups.map(function (n) { return '□ ' + n + '개'; }).join(' / ');
    if (info.ok) return '<span class="bcs ok">✅ ' + esc(boxText) + ' = 첫 번째 정답 ' + info.expected + '글자 · 정확히 맞아요</span>';
    if (!info.expected) return '<span class="bcs warn">⚠ ' + esc(boxText) + ' · 첫 번째 정답을 입력하면 글자 수와 맞춰 확인해 드려요</span>';
    return '<span class="bcs warn">⚠ ' + esc(boxText) + ' ≠ 첫 번째 정답 ' + info.expected + '글자 · * 개수를 ' + info.expected + '개로 맞춰 주세요 (예: 정답 세시 → **풍속)</span>';
  }
  function blankPromptHTML(q) {
    if (q && q.type === 'blank') {
      return esc(transformBlankPrompt(q.prompt)).replace(/□+/g, function (m) { return '<span class="blank-boxes">' + m + '</span>'; });
    }
    return esc(q ? q.prompt : '');
  }
  function filledBlankText(q) {
    const t = transformBlankPrompt(q && q.prompt ? q.prompt : '');
    const primary = (q && q.acceptedAnswers && q.acceptedAnswers[0]) || '';
    if (!primary) return t;
    return t.replace(/□+/g, primary);
  }
  function isScorable(q) { return !!q && q.type !== 'present'; }
  function typeLabelOf(q) { return (q && TYPE_LABELS[q.type]) || '선택형'; }
  function typeShortOf(q) { return (q && TYPE_SHORT[q.type]) || '선택형'; }
  // 순서 지정(편집기 체크 버튼 · 학생 순서 선택 공용): 번호가 있으면 빼고, 없으면 맨 뒤에 붙여요
  function toggleSequence(arr, idx) {
    const out = Array.isArray(arr) ? arr.slice() : [];
    const p = out.indexOf(idx);
    if (p >= 0) out.splice(p, 1); else out.push(idx);
    return out;
  }
  // v1.4: 선잇기형은 맞은 쌍 수를 세어 부분 점수(비례)까지 계산해요.
  function matchPairStats(q, ans) {
    const pairs = (q && Array.isArray(q.pairs)) ? q.pairs : [];
    const total = pairs.length;
    const m = (ans && Array.isArray(ans.match)) ? ans.match : [];
    let correct = 0;
    for (let i = 0; i < total; i++) {
      if (m[i] != null && Number(m[i]) === i) correct++;
    }
    return { total: total, correct: correct, ratio: total ? correct / total : 0 };
  }
  function matchPairReview(q, ans) {
    const pairs = (q && Array.isArray(q.pairs)) ? q.pairs : [];
    const m = (ans && Array.isArray(ans.match)) ? ans.match : [];
    return pairs.map(function (p, i) {
      const chosenIdx = (m[i] != null && Number.isFinite(Number(m[i]))) ? Number(m[i]) : null;
      const chosen = (chosenIdx != null && pairs[chosenIdx]) ? pairs[chosenIdx].right : '';
      return { index: i, left: p.left, right: p.right, chosen: chosen, ok: chosenIdx === i };
    });
  }
  function gradeAnswer(q, ans) {
    if (!q || !ans) return false;
    if (q.type === 'choice' || q.type === 'ox') return Number(ans.choice) === Number(q.correctIndex);
    if (q.type === 'match') {
      const st = matchPairStats(q, ans);
      return st.total > 0 && st.correct === st.total;
    }
    if (q.type === 'short' || q.type === 'blank') return answerTextMatches(q, ans.text);
    if (q.type === 'order') {
      const o = ans.order;
      const ao = q.answerOrder || [];
      if (!Array.isArray(o) || o.length !== ao.length || !ao.length) return false;
      return o.every(function (v, i) { return Number(v) === Number(ao[i]); });
    }
    return false;
  }
  // 채점 상세 — correct(완전 정답) / partial(부분 점수) / 맞은 쌍 수
  function gradeDetail(q, ans) {
    if (!q || !ans) return { correct: false, partial: false, correctPairs: 0, totalPairs: 0, ratio: 0 };
    if (q.type === 'match') {
      const st = matchPairStats(q, ans);
      if (!st.total) return { correct: false, partial: false, correctPairs: 0, totalPairs: 0, ratio: 0 };
      return { correct: st.correct === st.total, partial: st.correct > 0 && st.correct < st.total, correctPairs: st.correct, totalPairs: st.total, ratio: st.ratio };
    }
    const ok = gradeAnswer(q, ans);
    return { correct: ok, partial: false, correctPairs: ok ? 1 : 0, totalPairs: 1, ratio: ok ? 1 : 0 };
  }
  // 부분 점수 = 시간 가중 기본점 × (맞은 쌍 / 전체 쌍), 10점 단위 반올림(최소 10점)
  function matchPartialPoints(fullBase, detail) {
    if (!detail || !detail.totalPairs) return 0;
    if (detail.correct) return fullBase;
    if (!detail.partial) return 0;
    const raw = fullBase * (detail.correctPairs / detail.totalPairs);
    return Math.max(10, Math.round(raw / 10) * 10);
  }
  function isPartialRecord(q, rec) {
    if (!q || q.type !== 'match' || !rec) return false;
    if (rec.partial === true) return true;
    if (rec.partial === false || rec.correct === true) return false;
    if (rec.matchCorrect != null && rec.matchTotal != null) return Number(rec.matchCorrect) > 0 && Number(rec.matchCorrect) < Number(rec.matchTotal);
    return false;
  }
  function correctAnswerLabel(q) {
    if (!q) return '';
    if (q.type === 'choice' || q.type === 'ox') return choiceLabel(q, q.correctIndex);
    if (q.type === 'match') return (q.pairs || []).map(function (p) { return p.left + ' – ' + p.right; }).join(', ');
    if (q.type === 'short' || q.type === 'blank') return (q.acceptedAnswers || []).join(' / ');
    if (q.type === 'order') return (q.answerOrder || []).map(function (i) { return (q.items || [])[i] || ''; }).join(' → ');
    return '';
  }
  function formatAnswerText(q, a) {
    if (!q || !a) return '';
    if (q.type === 'choice' || q.type === 'ox') return choiceLabel(q, Number(a.choice));
    if (q.type === 'match') {
      const m = Array.isArray(a.match) ? a.match : [];
      return (q.pairs || []).map(function (p, i) {
        const r = m[i] != null ? (q.pairs || [])[Number(m[i])] : null;
        return r ? (p.left + ' – ' + r.right) : null;
      }).filter(Boolean).join(', ');
    }
    if (q.type === 'short' || q.type === 'blank') return String(a.text == null ? '' : a.text);
    if (q.type === 'order') {
      const o = Array.isArray(a.order) ? a.order : [];
      return o.map(function (i) { return (q.items || [])[Number(i)] || ''; }).join(' → ');
    }
    return '';
  }
  function safeFilename(name) {
    const s = String(name || '').replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
    return s || 'quiz';
  }
  function avatarColor(name) {
    const s = String(name || '?');
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
    return 'hsl(' + h + ' 66% 52%)';
  }
  function initialOf(name) { return Array.from(String(name || '').trim())[0] || '?'; }

  /* ───────────────────────── v1.8: 조합형 인형 아바타 도우미 ───────────────────────── */
  function AV() { return window.QuizkizAvatars || null; }
  function avatarShort(name) {
    const mod = AV();
    if (mod && mod.shortName) return mod.shortName(name);
    return Array.from(String(name || '').trim()).slice(0, 2).join('') || '?';
  }
  function normalizePlayerAvatar(av) {
    const mod = AV();
    if (!av) return null;
    if (mod) return mod.normalizeAvatar(av);
    return av;
  }
  function randomPlayerAvatar() {
    const mod = AV();
    return mod ? mod.randomAvatar() : null;
  }
  // 아바타 + 머리 위 2글자 배지 (레이스 트랙용). 아바타가 없으면 동그라미로 폴백
  function avatarBadgeHTML(avatar, name, size) {
    const mod = AV();
    const sz = Number(size) || 40;
    if (mod && avatar) return mod.html(avatar, { size: sz, badge: avatarShort(name) });
    return '<span class="avatar-fallback" style="width:' + sz + 'px;height:' + sz + 'px;background:' + avatarColor(name) + '">' + esc(avatarShort(name)) + '</span>';
  }
  // 아바타 + 전체 닉네임 (대기실·순위표·시상식용)
  function avatarNameHTML(avatar, name, size) {
    const mod = AV();
    const sz = Number(size) || 26;
    if (mod && avatar) return mod.html(avatar, { size: sz, cls: 'qa-inline' });
    return '<i class="avatar sm" style="background:' + avatarColor(name) + '" aria-hidden="true">' + esc(initialOf(name)) + '</i>';
  }
  function playerAvatarOf(room, pid) {
    const p = room && room.players && room.players[pid];
    return p && p.avatar ? p.avatar : null;
  }

  /* ───────────────────────── v1.8: 우리 반 TOP 10 랭킹 도우미 ───────────────────────── */
  function leaderboardQuizKey(quiz) {
    const q = quiz || state.quiz || {};
    const raw = String(q.title || 'quiz').trim() + '|' + ((q.questions && q.questions.length) || 0);
    return 'q' + hashStr(raw).toString(36) + '-' + ((q.questions && q.questions.length) || 0);
  }
  function leaderNameKey(name) {
    return 'n' + hashStr(normName(name)).toString(36);
  }
  function sanitizeLeaderEntry(entry) {
    const name = String((entry && entry.name) || '').trim().replace(/\s+/g, ' ').slice(0, 12);
    const score = Math.round(clamp(Number(entry && entry.score) || 0, 0, LEADER_MAX_SCORE));
    const accuracy = Math.round(clamp(Number(entry && entry.accuracy) || 0, 0, 100));
    const combo = Math.round(clamp(Number(entry && entry.combo) || 0, 0, 100));
    const at = Math.round(Number(entry && entry.at) || Date.now());
    return { name: name, score: score, accuracy: accuracy, combo: combo, at: at };
  }
  // v1.8: RTDB 규칙에서 스키마 외 필드를 막기 위해 랭킹·미니게임 기록은 '한 줄 문자열'로 저장해요
  // 랭킹: n|이름|점수|정답률|콤보|at   ·   코인: c|개수|스턴|2배|at|이름   ·   레이저: l|회피|감전|방어막|at|이름
  function safeRecordName(name) { return String(name == null ? '' : name).replace(/\|/g, ' ').replace(/[\r\n]/g, ' ').trim().slice(0, 20) || '친구'; }
  function leaderEntryString(rawEntry) {
    const e = sanitizeLeaderEntry(rawEntry);
    return ['n', safeRecordName(e.name), e.score, e.accuracy, e.combo, e.at].join('|');
  }
  function parseLeaderEntry(raw) {
    if (raw && typeof raw === 'object') {
      return { name: String(raw.name || '친구'), score: Number(raw.score) || 0, accuracy: Number(raw.accuracy) || 0, combo: Number(raw.combo) || 0, at: Number(raw.at) || 0 };
    }
    const parts = String(raw == null ? '' : raw).split('|');
    if (parts.length < 6 || parts[0] !== 'n') return null;
    return { name: String(parts[1] || '친구'), score: Number(parts[2]) || 0, accuracy: Number(parts[3]) || 0, combo: Number(parts[4]) || 0, at: Number(parts[5]) || 0 };
  }
  function coinResultString(r) {
    const c = clamp(Math.round(Number(r && r.coins) || 0), 0, 60);
    return ['c', c, (r && r.stunned) ? 1 : 0, (r && r.doubled) ? 1 : 0, Math.round(Number(r && r.at) || Date.now()), safeRecordName(r && r.name)].join('|');
  }
  function laserResultString(r) {
    const d = clamp(Math.round(Number(r && r.dodged) || 0), 0, 3);
    const h = clamp(Math.round(Number(r && r.hit) || 0), 0, 3);
    return ['l', d, h, (r && r.shield) ? 1 : 0, Math.round(Number(r && r.at) || Date.now()), safeRecordName(r && r.name)].join('|');
  }
  function parseMiniResult(raw) {
    if (!raw) return null;
    if (typeof raw === 'object') {
      if (raw.coins != null) return { kind: 'coin', coins: Number(raw.coins) || 0, stunned: !!raw.stunned, doubled: !!raw.doubled, at: Number(raw.at) || 0, name: raw.name || '' };
      if (raw.dodged != null) return { kind: 'laser', dodged: Number(raw.dodged) || 0, hit: Number(raw.hit) || 0, shield: !!raw.shield, at: Number(raw.at) || 0, name: raw.name || '' };
      return null;
    }
    const parts = String(raw).split('|');
    if (parts[0] === 'c' && parts.length >= 6) return { kind: 'coin', coins: clamp(Number(parts[1]) || 0, 0, 60), stunned: parts[2] === '1', doubled: parts[3] === '1', at: Number(parts[4]) || 0, name: parts[5] || '' };
    if (parts[0] === 'l' && parts.length >= 6) return { kind: 'laser', dodged: clamp(Number(parts[1]) || 0, 0, 3), hit: clamp(Number(parts[2]) || 0, 0, 3), shield: parts[3] === '1', at: Number(parts[4]) || 0, name: parts[5] || '' };
    return null;
  }
  function leaderboardRowsFromMap(map) {
    const list = [];
    Object.keys(map || {}).forEach(function (k) {
      const e = parseLeaderEntry(map[k]);
      if (e) { e.key = k; list.push(e); }
    });
    list.sort(function (a, b) { return (b.score - a.score) || (b.accuracy - a.accuracy) || (a.at - b.at) || a.name.localeCompare(b.name, 'ko'); });
    return list.slice(0, LEADER_MAX);
  }
  function leaderboardLocalRead(quizKey) {
    const all = readJson(localStorage.getItem(LEADERBOARD_KEY)) || {};
    const fb = readJson(localStorage.getItem(LEADER_FALLBACK_KEY)) || {};
    const merged = Object.assign({}, all[quizKey] || {});
    Object.keys(fb[quizKey] || {}).forEach(function (k) {
      const a = parseLeaderEntry(merged[k]), b = parseLeaderEntry(fb[quizKey][k]);
      if (!a || (b && b.score > a.score)) merged[k] = fb[quizKey][k];
    });
    return merged;
  }
  function leaderboardLocalWrite(quizKey, nameKey, entry, fallback) {
    const storeKey = fallback ? LEADER_FALLBACK_KEY : LEADERBOARD_KEY;
    let all = readJson(localStorage.getItem(storeKey));
    if (!all || typeof all !== 'object') all = {};
    if (!all[quizKey] || typeof all[quizKey] !== 'object') all[quizKey] = {};
    const prev = parseLeaderEntry(all[quizKey][nameKey]);
    if (!prev || entry.score >= (Number(prev.score) || 0)) all[quizKey][nameKey] = leaderEntryString(entry);
    try { localStorage.setItem(storeKey, JSON.stringify(all)); } catch (e) {}
  }
  function leaderboardLocalMerge(quizKey, name, entry) {
    const nameKey = leaderNameKey(name);
    leaderboardLocalWrite(quizKey, nameKey, entry, false);
    return leaderboardLocalRead(quizKey);
  }
  // 랭킹 구독: Firebase 연결 시 leaderboard/{quizKey} 실시간, 아니면/실패 시 localStorage
  function leaderboardSubscribe(quizKey, cb) {
    let active = true;
    let unsub = null;
    let usedLocal = false;
    const emitLocal = function (note) {
      if (!active) return;
      usedLocal = true;
      const rows = leaderboardRowsFromMap(leaderboardLocalRead(quizKey));
      cb({ rows: rows, local: true, note: note || '' });
    };
    if (adapterMode === 'firebase' && adapter && adapter.leaderSubscribe) {
      try {
        unsub = adapter.leaderSubscribe(quizKey, function (map, err) {
          if (!active) return;
          if (err) { emitLocal('실시간 랭킹을 불러오지 못해 이 기기 기록을 보여 줘요.'); return; }
          usedLocal = false;
          cb({ rows: leaderboardRowsFromMap(map), local: false, note: '' });
        });
      } catch (e) { emitLocal(''); }
    } else {
      emitLocal('');
    }
    return function () {
      active = false;
      if (typeof unsub === 'function') { try { unsub(); } catch (e) {} }
      unsub = null;
    };
  }
  // 랭킹 점수 올리기(닉네임별 최고 점수 1개). Firebase 실패(규칙 미반영 등) 시 로컬로 폴백
  function leaderboardSubmit(quizKey, rawEntry) {
    const entry = sanitizeLeaderEntry(rawEntry);
    if (!entry.name || entry.score <= 0) return Promise.resolve({ ok: false, local: true, reason: 'no-name-or-score' });
    const nameKey = leaderNameKey(entry.name);
    leaderboardLocalWrite(quizKey, nameKey, entry, false);
    if (adapterMode === 'firebase' && adapter && adapter.leaderSet) {
      return adapter.leaderSet(quizKey, nameKey, leaderEntryString(entry)).then(function () {
        return { ok: true, local: false };
      }).catch(function (err) {
        console.warn('랭킹 올리기 실패 → 이 기기에 저장', err);
        leaderboardLocalWrite(quizKey, nameKey, entry, true);
        return { ok: true, local: true, fallback: true };
      });
    }
    return Promise.resolve({ ok: true, local: true });
  }

  /* ───────────────────────── v1.8: 교사 사진 로봇 얼굴 (이 기기 로컬 전용) ───────────────────────── */
  function loadRobotFace() {
    try { T.robotFace = localStorage.getItem(ROBOT_FACE_KEY) || null; } catch (e) { T.robotFace = null; }
    return T.robotFace;
  }
  function saveRobotFaceDataUrl(dataUrl) {
    if (!dataUrl) return;
    T.robotFace = dataUrl;
    try { localStorage.setItem(ROBOT_FACE_KEY, dataUrl); } catch (e) { console.warn('로봇 얼굴 저장 실패(용량)', e); toast('사진을 저장하지 못했어요. 더 작은 사진으로 다시 시도해 주세요.'); }
  }
  function clearRobotFace() {
    T.robotFace = null;
    try { localStorage.removeItem(ROBOT_FACE_KEY); } catch (e) {}
    refreshRobotFaceUI();
    toast('기본 로봇 얼굴로 바꿨어요.');
  }
  // v1.8.1: 기본 거대 로봇 일러스트 (아무 사진도 없을 때 · assets/avatars/robot-default.webp 투명 배경)
  function defaultRobotHeadHTML(size) {
    const s = Number(size) || 64;
    return '<span class="robot-illus" style="width:' + s + 'px;height:' + Math.round(s * 1.22) + 'px">' +
      '<img src="assets/avatars/robot-default.webp" alt="기본 거대 로봇" draggable="false"></span>';
  }
  // 로봇 머리 (교사 사진이 있으면 원형 크롭 사진, 없으면 기본 거대 로봇 일러스트). 서버에는 절대 올리지 않아요.
  function robotHeadHTML(size) {
    const s = Number(size) || 64;
    if (T.robotFace) {
      return '<span class="robot-photo" style="width:' + s + 'px;height:' + s + 'px"><img src="' + esc(T.robotFace) + '" alt="선생님 사진 로봇 얼굴"></span>';
    }
    return defaultRobotHeadHTML(s);
  }
  function refreshRobotFaceUI() {
    const box = $('#robot-face-preview');
    if (box) box.innerHTML = robotHeadHTML(60);
    const st = $('#robot-face-status');
    if (st) st.textContent = T.robotFace ? '📷 내 사진 로봇 얼굴 사용 중 (이 기기 전용)' : '기본 로봇 얼굴';
    const resetBtn = $('#robot-face-reset');
    if (resetBtn) resetBtn.disabled = !T.robotFace;
    const boardRobot = $('#rv-robot-head');
    if (boardRobot) boardRobot.innerHTML = robotHeadHTML(Number(boardRobot.dataset.size) || 120);
    const stuRobot = document.querySelector('.rs-robot');
    if (stuRobot) stuRobot.classList.toggle('photo', !!T.robotFace);
  }
  // 업로드한 이미지 → 정사각형 중앙 크롭 → 200px → JPEG DataURL (서버 전송 0)
  function onRobotFaceFile(ev) {
    const input = ev && ev.target;
    const file = input && input.files && input.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type || '')) { toast('이미지 파일(png · jpg)을 올려 주세요.'); input.value = ''; return; }
    const reader = new FileReader();
    reader.onload = function () {
      const img = new Image();
      img.onload = function () {
        try {
          const size = ROBOT_FACE_SIZE;
          const cv = document.createElement('canvas');
          cv.width = size; cv.height = size;
          const ctx = cv.getContext('2d');
          const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
          const sx = ((img.naturalWidth || img.width) - side) / 2;
          const sy = ((img.naturalHeight || img.height) - side) / 2;
          ctx.save();
          ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          ctx.restore();
          const dataUrl = cv.toDataURL('image/jpeg', 0.82);
          saveRobotFaceDataUrl(dataUrl);
          refreshRobotFaceUI();
          toast('선생님 사진을 로봇 얼굴로 저장했어요! (이 기기에만 저장)');
        } catch (e) {
          console.warn('로봇 얼굴 변환 실패', e);
          toast('사진을 처리하지 못했어요. 다른 사진으로 시도해 주세요.');
        }
      };
      img.onerror = function () { toast('사진을 불러오지 못했어요. 다른 사진으로 시도해 주세요.'); };
      img.src = String(reader.result || '');
    };
    reader.onerror = function () { toast('사진을 읽지 못했어요.'); };
    reader.readAsDataURL(file);
    input.value = '';
  }

  /* ───────────────────────── YouTube 파서 ───────────────────────── */
  function parseYoutubeTime(str) {
    if (str == null) return null;
    const s = String(str).trim();
    if (!s) return null;
    if (/^\d+$/.test(s)) return parseInt(s, 10);
    const m = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
    if (!m || (!m[1] && !m[2] && !m[3])) return null;
    return (parseInt(m[1] || 0, 10) * 3600) + (parseInt(m[2] || 0, 10) * 60) + parseInt(m[3] || 0, 10);
  }

  function parseYoutube(input) {
    const s = String(input || '').trim();
    if (!s) return null;
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return { id: s, start: 0, end: 0 };
    let url;
    try { url = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); } catch (e) { return null; }
    const host = url.hostname.toLowerCase().replace(/^(www\.|m\.|music\.)/, '');
    let id = null;
    if (host === 'youtu.be') {
      id = url.pathname.split('/').filter(Boolean)[0];
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch') id = url.searchParams.get('v');
      else {
        const parts = url.pathname.split('/').filter(Boolean);
        if (['shorts', 'embed', 'live', 'v'].indexOf(parts[0]) >= 0) id = parts[1];
      }
    }
    if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
    const start = parseYoutubeTime(url.searchParams.get('start') || url.searchParams.get('t')) || 0;
    const end = parseYoutubeTime(url.searchParams.get('end')) || 0;
    return { id: id, start: start, end: end };
  }

  // v1.4: 표준 www.youtube.com/embed 주소 사용 (youtube-nocookie.com은 일부 환경에서 재생이 막혀요)
  function youtubeEmbedSrc(id, start, end) {
    const params = new URLSearchParams();
    params.set('autoplay', '1');
    params.set('rel', '0');
    params.set('modestbranding', '1');
    params.set('playsinline', '1');
    if (start > 0) params.set('start', String(start));
    if (end > start) params.set('end', String(end));
    return 'https://www.youtube.com/embed/' + id + '?' + params.toString();
  }
  function youtubeWatchUrl(id, start) {
    return 'https://www.youtube.com/watch?v=' + encodeURIComponent(String(id || '')) + (Number(start) > 0 ? '&t=' + Number(start) + 's' : '');
  }

  /* ───────────────────────── 미디어 렌더링 ───────────────────────── */
  function mediaHTML(image, ytUrl, ytStart, ytEnd) {
    let html = '';
    const img = safeImageUrl(image);
    if (img) {
      html += '<figure class="media-img"><img src="' + esc(img) + '" alt="문제 이미지" loading="lazy">' +
        '<figcaption class="img-broken">이미지를 불러오지 못했어요.<br>주소를 확인해 주세요.</figcaption></figure>';
    }
    const y = parseYoutube(ytUrl);
    if (y) {
      const start = Number(ytStart) > 0 ? Number(ytStart) : (y.start || 0);
      const end = Number(ytEnd) > 0 ? Number(ytEnd) : 0;
      const rangeText = (start || end)
        ? (start ? fmtTime(start) : '0:00') + (end > start ? ' ~ ' + fmtTime(end) : '부터')
        : '';
      const watchUrl = youtubeWatchUrl(y.id, start);
      html += '<div class="yt-card" data-yt-id="' + esc(y.id) + '" data-yt-start="' + start + '" data-yt-end="' + end + '">' +
        '<button type="button" class="yt-thumb" aria-label="유튜브 영상 재생">' +
        '<img src="https://i.ytimg.com/vi/' + esc(y.id) + '/hqdefault.jpg" alt="" loading="lazy">' +
        '<span class="yt-play" aria-hidden="true">▶</span>' +
        (rangeText ? '<span class="yt-range">' + esc(rangeText) + '</span>' : '') +
        '</button>' +
        '<div class="yt-meta"><span class="yt-label">▶ 유튜브 영상</span>' +
        '<a class="yt-watch-link" href="' + esc(watchUrl) + '" target="_blank" rel="noopener noreferrer">유튜브에서 직접 보기 ↗</a></div>' +
        '</div>';
    }
    return html;
  }

  function bindBrokenImages(root) {
    $$('img', root).forEach((img) => {
      if (img.dataset.errBound) return;
      const src = img.getAttribute('src');
      if (!src || !String(src).trim()) return; // v1.4: 빈 이미지 주소는 오류로 표시하지 않아요
      img.dataset.errBound = '1';
      const markBroken = () => {
        const fig = img.closest('.media-img');
        if (fig) fig.classList.add('broken');
        const prev = img.closest('.img-preview');
        if (prev) prev.classList.add('broken');
      };
      const markOk = () => {
        const fig = img.closest('.media-img');
        if (fig) fig.classList.remove('broken');
        const prev = img.closest('.img-preview');
        if (prev) prev.classList.remove('broken');
      };
      img.addEventListener('error', markBroken);
      img.addEventListener('load', markOk);
      // v1.4: loading="lazy" 이미지는 아직 요청 전에 complete=true/naturalWidth=0 으로 보일 수 있어
      //       즉시 오류로 단정하지 않아요. (load/error 이벤트로만 판단)
      if (img.loading !== 'lazy' && img.complete) {
        if (img.naturalWidth > 0) markOk(); else markBroken();
      }
    });
  }

  /* ───────────────────────── 사운드 (Web Audio) ───────────────────────── */
  const audio = (function () {
    const LEVEL_SCALE = [0, 0.3, 0.55, 0.8, 1.0];
    const BGM_MASTER = 0.2;

    let ctx = null, master = null, bgmBus = null, delay = null, noiseBuf = null;
    let level = 2, unlocked = false, bgmAllowed = true, playing = false;
    let timer = null, nextTime = 0, stepIdx = 0;
    let trackIdx = pickRandomTrackIndex(-1); // v1.7: 첫 화면에 보여 줄 곡 (start 때 새 랜덤 곡)

    function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }
    function track() { return QUIZ_BGM_TRACKS[trackIdx] || QUIZ_BGM_TRACKS[0]; }
    function stepDur(t) { return 60 / ((t && t.bpm) || 120) / 2; } // 8분음표 1칸

    function ensure() {
      if (ctx) return ctx;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
        bgmBus = ctx.createGain(); bgmBus.gain.value = 0; bgmBus.connect(master);
        delay = ctx.createDelay(1.5); delay.delayTime.value = stepDur(track()) * 1.5;
        const fb = ctx.createGain(); fb.gain.value = 0.22;
        const wet = ctx.createGain(); wet.gain.value = 0.22;
        delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(bgmBus);
      } catch (e) { ctx = null; }
      return ctx;
    }
    function resume() { if (ctx && ctx.state === 'suspended') ctx.resume().catch(function () {}); }
    function gainTarget() { return BGM_MASTER * (LEVEL_SCALE[level] || 0); }
    function applyGain() {
      if (!ctx || !bgmBus) return;
      try { bgmBus.gain.setTargetAtTime(playing ? gainTarget() : 0, ctx.currentTime, 0.08); } catch (e) {}
    }
    function noteAt(freq, t, dur, type, vol, dest, echo) {
      if (!ctx) return;
      try {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'triangle';
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(vol, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(dest || master);
        if (echo && delay) g.connect(delay);
        o.start(t); o.stop(t + dur + 0.06);
      } catch (e) {}
    }
    // v1.7: 하이햇 — 짧은 노이즈 버퍼(하이패스)로 '치지직' 소리
    function hatAt(t, vol) {
      if (!ctx) return;
      try {
        if (!noiseBuf) {
          const len = Math.max(1, Math.floor(ctx.sampleRate * 0.05));
          noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
          const data = noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        }
        const src = ctx.createBufferSource(); src.buffer = noiseBuf;
        const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol || 0.03, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
        src.connect(hp); hp.connect(g); g.connect(bgmBus);
        src.start(t); src.stop(t + 0.06);
      } catch (e) {}
    }
    function playStep(tr, s, t) {
      const sd = stepDur(tr);
      const m = tr.mel[s % tr.mel.length];
      if (m > 0) noteAt(midi(m), t, sd * (tr.melLen || 1.4), tr.wave || 'triangle', tr.melVol || 0.15, bgmBus, tr.echo !== false);
      if (tr.bass && tr.bass.length) {
        const b = tr.bass[s % tr.bass.length];
        if (b > 0) noteAt(midi(b), t, sd * (tr.bassLen || 1.5), tr.bassWave || 'sine', tr.bassVol || 0.24, bgmBus, false);
      }
      if (tr.hat && tr.hat.length && tr.hat[s % tr.hat.length]) hatAt(t, tr.hatVol || 0.03);
    }
    function notifyTrack() { try { syncBgmPill(); } catch (e) {} }
    function setTrack(idx, resetClock) {
      const i = bgmTrackIndexSafe(idx);
      const changed = i !== trackIdx;
      trackIdx = i;
      if (changed && delay && ctx) { try { delay.delayTime.setValueAtTime(stepDur(track()) * 1.5, ctx.currentTime); } catch (e) {} }
      if (resetClock) {
        stepIdx = 0;
        if (ctx) nextTime = ctx.currentTime + 0.08;
      }
      if (changed) notifyTrack();
      return trackIdx;
    }
    function schedule() {
      if (!playing || !ctx) return;
      const tr = track();
      const sd = stepDur(tr);
      while (nextTime < ctx.currentTime + 0.5) {
        playStep(tr, stepIdx, nextTime);
        stepIdx = (stepIdx + 1) % tr.mel.length;
        nextTime += sd;
      }
    }
    function start() {
      if (playing || level === 0 || !bgmAllowed) return;
      if (!ensure()) return;
      resume();
      playing = true;
      // v1.7: 판/라운드가 시작될 때마다 직전 곡을 피해 랜덤 곡으로
      setTrack(pickRandomTrackIndex(trackIdx), true);
      nextTime = ctx.currentTime + 0.08;
      stepIdx = 0;
      applyGain();
      timer = setInterval(schedule, 100);
      schedule();
    }
    function stop() {
      playing = false;
      if (timer) { clearInterval(timer); timer = null; }
      applyGain();
    }
    function unlock() {
      if (!ensure()) return;
      unlocked = true;
      resume();
      if (level > 0 && bgmAllowed && !playing) start();
    }
    function setLevel(lv) {
      level = clamp(Number(lv) || 0, 0, 4);
      if (level === 0) { stop(); return; }
      if (unlocked) { if (ensure()) resume(); if (bgmAllowed) start(); }
      applyGain();
    }
    function setBgmAllowed(allow) {
      bgmAllowed = !!allow;
      if (!bgmAllowed) stop();
      else if (unlocked && level > 0) start();
    }
    // v1.7: ⏭ 다음 곡 — 직전 곡을 피해 랜덤으로 (꺼져 있어도 곡 표시는 바뀌어요)
    function next() {
      setTrack(pickRandomTrackIndex(trackIdx), true);
      if (playing && ctx) nextTime = ctx.currentTime + 0.08;
      return trackIdx;
    }
    // v1.7: 새 라운드 시작 — 수업 시작 · 반복 모드 도전 시작 때마다 새 랜덤 곡
    function newRound() {
      setTrack(pickRandomTrackIndex(trackIdx), true);
      if (playing && ctx) nextTime = ctx.currentTime + 0.08;
      return trackIdx;
    }
    function currentTrack() { return trackIdx; }
    function label() { return bgmTrackLabel(trackIdx); }
    function isEnabled() { return level > 0; }
    function sfx(kind) {
      if (level === 0) return;
      if (!ensure()) return;
      unlocked = true;
      resume();
      if (!ctx) return;
      const t = ctx.currentTime + 0.01;
      const seq = function (notes) {
        notes.forEach(function (n) {
          noteAt(midi(n[0]), t + n[1], n[2] || 0.2, n[3] || 'triangle', n[4] || 0.22, master, false);
        });
      };
      if (kind === 'correct') seq([[72, 0, 0.16], [76, 0.08, 0.16], [79, 0.16, 0.2], [84, 0.26, 0.36]]);
      else if (kind === 'wrong') seq([[57, 0, 0.22, 'sawtooth', 0.09], [52, 0.16, 0.3, 'sawtooth', 0.09]]);
      else if (kind === 'tick') seq([[88, 0, 0.06, 'sine', 0.12]]);
      else if (kind === 'timeup') seq([[76, 0, 0.12], [72, 0.14, 0.12], [67, 0.28, 0.3]]);
      else if (kind === 'podium') seq([[72, 0, 0.16], [76, 0.13, 0.16], [79, 0.26, 0.16], [84, 0.39, 0.5], [79, 0.39, 0.5, 'sine', 0.12], [88, 0.39, 0.55, 'sine', 0.08]]);
      else if (kind === 'pop') seq([[79, 0, 0.08, 'sine', 0.14]]);
      else if (kind === 'drawRoll') seq([[64, 0, 0.06, 'square', 0.07], [67, 0.08, 0.06, 'square', 0.07], [69, 0.16, 0.06, 'square', 0.07], [72, 0.24, 0.06, 'square', 0.07], [74, 0.32, 0.07, 'square', 0.08], [76, 0.42, 0.07, 'square', 0.08], [79, 0.52, 0.09, 'square', 0.08], [83, 0.64, 0.12, 'triangle', 0.16]]);
      else if (kind === 'chime') seq([[84, 0, 0.18, 'sine', 0.2], [88, 0.12, 0.2, 'sine', 0.18], [91, 0.24, 0.42, 'sine', 0.16], [96, 0.24, 0.5, 'triangle', 0.12]]);
      // v1.8: 🤖 로봇탈출 레이스 출발 경보음
      else if (kind === 'alarm') seq([[69, 0, 0.16, 'square', 0.13], [76, 0.18, 0.16, 'square', 0.13], [69, 0.36, 0.16, 'square', 0.13], [76, 0.54, 0.24, 'square', 0.13], [81, 0.84, 0.3, 'square', 0.12]]);
      // v1.8.1: 코인 러너 — 점프 · 통! 스프링 · 쨍그랑 파편
      else if (kind === 'jump') seq([[72, 0, 0.07, 'square', 0.07], [79, 0.045, 0.1, 'square', 0.06]]);
      else if (kind === 'spring') seq([[60, 0, 0.09, 'triangle', 0.15], [67, 0.065, 0.09, 'triangle', 0.15], [74, 0.13, 0.2, 'triangle', 0.17]]);
      else if (kind === 'shatter') seq([[91, 0, 0.05, 'square', 0.07], [84, 0.04, 0.06, 'square', 0.07], [77, 0.09, 0.07, 'square', 0.07], [64, 0.16, 0.28, 'sawtooth', 0.09]]);
    }
    return {
      unlock: unlock, setLevel: setLevel, setBgmAllowed: setBgmAllowed, sfx: sfx,
      next: next, newRound: newRound, currentTrack: currentTrack, label: label, isEnabled: isEnabled,
    };
  })();

  /* ───────────────────────── 상태 ───────────────────────── */
  let settings = Object.assign({}, DEFAULT_SETTINGS);
  const state = { quiz: { version: 1, title: APP_NAME + ' 퀴즈', description: '', questions: [] } };

  let currentScreen = 'home';
  let adapter = null;
  let adapterMode = 'local';
  let adapterReady = null;
  let toastTimer = null;

  // 교사(수업용)
  const T = {
    pin: null, hostId: null, room: null, unsub: null, viewKey: '',
    processed: {}, inFlight: new Set(), timerId: null, lastTickSec: null,
    autoRevealKey: null, busy: false, qrTimer: null, rankingOpen: false,
    gateOpen: false, authBusy: false, // v1.6: 교사 Google 로그인 게이트 상태
    gateDenied: false, // v1.8: Google 로그인은 됐지만 서버 규칙이 거절한 경우(선생님 계정 아님)
    robotFace: null, // v1.8: 교사 사진 로봇 얼굴 DataURL — 이 기기 localStorage에만 저장(서버 전송 없음)
    raceFxKey: '', raceFxTimer: null,
  };

  // 학생
  const S = {
    phase: 'join', pin: null, playerId: null, name: '', lastName: '',
    room: null, unsub: null, viewKey: '', timerId: null, answering: false,
    timeUpShown: false, lastSfxKey: null, podiumFxDone: false, roomClosedShown: false,
    sawPodium: false, draft: null, draftKey: '',
    // v1.8: 아바타 · 미니게임 상태
    avatar: null, avatarDraft: null, avatarChooseKnown: false,
    miniTimer: null, miniKey: '', miniDoneKey: '', miniLocal: null, coinGame: null, laserGame: null,
    leaderNote: '',
  };

  // 반복 모드
  const SO = {
    phase: 'config', questions: [], idx: 0, score: 0, combo: 0, maxCombo: 0,
    correctCount: 0, answers: [], prevBest: null, newBest: false,
    timerId: null, questionStartedAt: 0, questionEndsAt: 0, lastTickSec: null,
    lastAnswered: null, draft: null,
    // v1.8: 우리 반 TOP 10 랭킹
    nickname: '', leader: { quizKey: '', rows: [], error: '', local: true, submitted: false, unsub: null, loading: false },
  };

  // 편집기
  const E = { selectedId: null, saveTimer: null };

  // v1.2: 발표 도우미(캡슐 추첨) 상태
  const PH = { allowRepeat: true, picked: new Set(), drawing: false, pressTimer: null, longFired: false, revealTimer: null, winner: null };

  // 내 퀴즈 보관함(멀티 퀴즈) + 저장소 퀴즈
  const library = { activeId: null, quizzes: [] };
  let repoQuizzes = [];
  let pinBarSig = '';
  // v1.5: 보관함 정리 UX 상태 (필터·검색·정렬은 현재 화면에서만, 즐겨찾기·아카이브는 localStorage에 저장)
  const libUI = { grade: '전체', subject: '전체', query: '', sort: 'recent', showArchived: false };
  const libFavSet = new Set();
  const libArchSet = new Set();
  let repoExpandedKeys = []; // v1.7: 저장소 퀴즈 아코디언 — 펼친 key 목록 (기본 모두 접힘)

  /* ───────────────────────── 토스트 · 모달 · 파일 ───────────────────────── */
  function toast(msg, ms) {
    const root = $('#toast-root');
    if (!root) return;
    root.innerHTML = '<div class="toast">' + esc(msg) + '</div>';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { root.innerHTML = ''; }, ms || 2800);
  }

  function confirmDialog(opts) {
    return new Promise(function (resolve) {
      const root = $('#modal-root');
      const title = opts.title || '확인';
      const message = opts.message || '';
      const okText = opts.okText || '확인';
      const cancelText = opts.cancelText || '취소';
      root.innerHTML =
        '<div class="modal-overlay" role="dialog" aria-modal="true">' +
        '<div class="modal-card"><h3>' + esc(title) + '</h3><p>' + esc(message) + '</p>' +
        '<div class="modal-actions">' +
        '<button type="button" class="btn ghost sm" data-modal="cancel">' + esc(cancelText) + '</button>' +
        '<button type="button" class="btn primary sm" data-modal="ok">' + esc(okText) + '</button>' +
        '</div></div></div>';
      let done = false;
      function cleanup(val) {
        if (done) return; done = true;
        root.innerHTML = '';
        document.removeEventListener('keydown', onKey);
        resolve(val);
      }
      function onKey(e) { if (e.key === 'Escape') cleanup(false); if (e.key === 'Enter') cleanup(true); }
      root.querySelector('[data-modal="cancel"]').onclick = function () { cleanup(false); };
      root.querySelector('[data-modal="ok"]').onclick = function () { cleanup(true); };
      root.querySelector('.modal-overlay').addEventListener('click', function (e) {
        if (e.target.classList.contains('modal-overlay')) cleanup(false);
      });
      document.addEventListener('keydown', onKey);
      root.querySelector('[data-modal="ok"]').focus();
    });
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function copyText(text, okMsg) {
    function fallback() {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
        toast(okMsg || '복사했어요!');
      } catch (e) { toast('복사하지 못했어요. 링크를 길게 눌러 직접 복사해 주세요.'); }
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg || '복사했어요!'); }, fallback);
    } else fallback();
  }

  function buildJoinUrl(pin) {
    try {
      const url = new URL(location.href);
      url.search = '';
      url.hash = '';
      url.searchParams.set('join', pin);
      return url.toString();
    } catch (e) { return location.href + '?join=' + pin; }
  }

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
    return ordered.map(function (q) {
      if (q.type === 'choice' && o.shuffleOptions) {
        const pairs = q.options.map(function (text, i) { return { text: text, correct: i === q.correctIndex }; });
        shuffleArray(pairs);
        q.options = pairs.map(function (p) { return p.text; });
        q.correctIndex = Math.max(0, pairs.findIndex(function (p) { return p.correct; }));
      }
      return q;
    });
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

  /* ───────────────────────── 설정 ───────────────────────── */
  function loadSettings() {
    const raw = readJson(localStorage.getItem(SETTINGS_KEY));
    const s = Object.assign({}, DEFAULT_SETTINGS, (raw && typeof raw === 'object') ? raw : {});
    s.shuffleQuestions = !!s.shuffleQuestions;
    s.shuffleOptions = !!s.shuffleOptions;
    s.bgmLevel = clamp(Math.round(Number(s.bgmLevel) || 0), 0, 4);
    s.bgmLastLevel = clamp(Math.round(Number(s.bgmLastLevel) || 2), 1, 4); // v1.7: ON/OFF 토글 복원용
    s.liveTop5 = s.liveTop5 !== false; // v1.1 기본값 ON
    return s;
  }
  function saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
  }
  function setSetting(key, value) {
    settings[key] = value;
    if (key === 'bgmLevel' && Number(value) > 0) settings.bgmLastLevel = clamp(Math.round(Number(value)) || 2, 1, 4);
    saveSettings();
    syncSettingsUI();
    if (key === 'bgmLevel') audio.setLevel(value);
    if (key === 'liveTop5') {
      // 수업/학생 화면이 열려 있으면 하단 바와 내 순위 칩을 바로 반영해요
      if (currentScreen === 'teacher' && T.room) { T.viewKey = ''; renderTeacher(T.room); }
      if (currentScreen === 'student' && S.room && S.phase === 'in') { S.viewKey = ''; renderStudentView(S.room, S.room.meta.state, S.room.meta.qIndex || 0); }
    }
  }

  function volumeButtonsHTML() {
    const icons = ['🔇', '🔈', '🔉', '🔊', '🔊'];
    let html = '';
    for (let i = 0; i <= 4; i++) {
      const label = i === 0 ? '배경음악 끄기' : '배경음악 볼륨 ' + i;
      html += '<button type="button" class="vol-btn" data-bgm-level="' + i + '" title="' + label + '" aria-label="' + label + '">' +
        '<span class="vol-ico" aria-hidden="true">' + icons[i] + '</span>' +
        '<span class="vol-num">' + (i === 0 ? '끔' : String(i)) + '</span></button>';
    }
    return html;
  }
  function renderVolumeControls() {
    $$('[data-volume-control]').forEach(function (el) { el.innerHTML = volumeButtonsHTML(); });
  }
  function syncSettingsUI() {
    $$('[data-toggle]').forEach(function (el) { el.checked = !!settings[el.dataset.toggle]; });
    $$('[data-bgm-level]').forEach(function (el) {
      const active = Number(el.dataset.bgmLevel) === Number(settings.bgmLevel);
      el.classList.toggle('active', active);
      el.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    syncBgmPill();
  }
  // v1.7: 상단 BGM 조종 알약 — ON/OFF 토글 · 현재 곡 라벨 · ⏭ 다음 곡
  function syncBgmPill() {
    const pill = $('#bgm-pill');
    if (!pill) return;
    const on = audio.isEnabled();
    pill.classList.toggle('off', !on);
    pill.dataset.bgmOn = on ? '1' : '0';
    const tg = $('#bgm-toggle');
    if (tg) {
      tg.setAttribute('aria-pressed', on ? 'true' : 'false');
      tg.textContent = on ? 'ON' : 'OFF';
      tg.title = on ? '배경음악 끄기' : '배경음악 켜기';
      tg.setAttribute('aria-label', on ? '배경음악 끄기' : '배경음악 켜기');
    }
    const lab = $('#bgm-track-label');
    if (lab) lab.textContent = audio.label();
  }
  function toggleBgm() {
    audio.unlock();
    if (audio.isEnabled()) {
      setSetting('bgmLevel', 0);
      toast('🔇 배경음악을 껐어요.');
    } else {
      const lv = clamp(Math.round(Number(settings.bgmLastLevel) || 2), 1, 4);
      setSetting('bgmLevel', lv);
      toast('🎵 배경음악을 켰어요 — ' + audio.label());
    }
    syncBgmPill();
  }
  function settingsCardHTML() {
    return '<div class="card-head"><h3>⚙️ 기본 설정</h3><span class="hint">문제를 풀기 전에 적용되고 자동 저장돼요</span></div>' +
      '<div class="setting-row">' +
      '<div class="setting-text"><b>문제 순서 섞기</b><span>문제가 나오는 순서를 무작위로 바꿔요</span></div>' +
      '<label class="switch"><input type="checkbox" data-toggle="shuffleQuestions" aria-label="문제 순서 섞기"><span class="switch-slider"></span></label>' +
      '</div>' +
      '<div class="setting-row">' +
      '<div class="setting-text"><b>답안지 섞기</b><span>선택형(4/5지)·선잇기·순서형 보기의 순서를 무작위로 바꿔요</span></div>' +
      '<label class="switch"><input type="checkbox" data-toggle="shuffleOptions" aria-label="답안지 섞기"><span class="switch-slider"></span></label>' +
      '</div>' +
      '<div class="setting-row">' +
      '<div class="setting-text"><b>하단 실시간 1~5등 랭킹 표시</b><span>수업 중 교사 화면 맨 아래에 실시간 1~5등을 띄워요 (기본 켜짐)</span></div>' +
      '<label class="switch"><input type="checkbox" data-toggle="liveTop5" aria-label="하단 실시간 1~5등 랭킹 표시"><span class="switch-slider"></span></label>' +
      '</div>' +
      '<div class="setting-row">' +
      '<div class="setting-text"><b>배경음악 볼륨</b><span>0(끔)은 배경음악·효과음이 모두 꺼져요 · 1~4는 소리 크기 (상단 🎵에서 랜덤 10곡 · ⏭ 다음 곡)</span></div>' +
      '<div class="volume-control" data-volume-control role="group" aria-label="배경음악 볼륨"></div>' +
      '</div>';
  }
  function mountSettings(container) {
    if (!container) return;
    container.innerHTML = settingsCardHTML();
    renderVolumeControls();
    syncSettingsUI();
  }

  /* ───────────────────────── 내 퀴즈 보관함 (멀티 퀴즈 · v1.1) ───────────────────────── */
  function makeQuizItem(quiz, opts) {
    const o = opts || {};
    const now = Date.now();
    const nq = normalizeQuiz(quiz);
    const questions = nq.questions.map(function (q) { q.id = q.id || ('q_' + uid()); return q; });
    return {
      id: String(o.id || ('quiz_' + uid())),
      title: nq.title || '제목 없음',
      description: nq.description || '',
      grade: nq.grade || '',
      difficulty: nq.difficulty || '',
      subject: nq.subject || '',
      questions: questions,
      createdAt: Number(o.createdAt) || now,
      updatedAt: Number(o.updatedAt) || now,
    };
  }
  function quizFromItem(item) {
    return {
      version: 1, title: (item && item.title) || '제목 없음', description: (item && item.description) || '',
      grade: (item && item.grade) || '', difficulty: (item && item.difficulty) || '',
      subject: (item && item.subject) || '',
      questions: clone((item && item.questions) || []),
    };
  }

  // localStorage에 저장된 보관함(또는 백업) 데이터를 안전하게 정리
  function buildLibraryFromRaw(raw) {
    const lib = { activeId: null, quizzes: [] };
    if (!raw || typeof raw !== 'object') return lib;
    const list = Array.isArray(raw) ? raw : (Array.isArray(raw.quizzes) ? raw.quizzes : []);
    list.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      try {
        const nq = normalizeQuiz(item);
        lib.quizzes.push({
          id: String(item.id || ('quiz_' + uid())),
          title: nq.title || '제목 없음',
          description: nq.description || '',
          grade: nq.grade || '',
          difficulty: nq.difficulty || '',
          subject: nq.subject || '',
          questions: nq.questions,
          createdAt: Number(item.createdAt) || Date.now(),
          updatedAt: Number(item.updatedAt) || Date.now(),
        });
      } catch (e) { /* 잘못된 항목은 건너뜀 */ }
    });
    if (!Array.isArray(raw) && raw.activeId && lib.quizzes.some(function (q) { return q.id === raw.activeId; })) lib.activeId = raw.activeId;
    if (!lib.activeId && lib.quizzes.length) lib.activeId = lib.quizzes[0].id;
    return lib;
  }

  // 백업 파일(또는 단일 퀴즈 JSON) 해석 → { kind: 'backup' | 'single' | null, quizzes, activeId }
  function parseLibraryBackup(text) {
    const s = String(text || '').trim();
    if (!s) return { kind: null, quizzes: [], activeId: null };
    let raw = null;
    try { raw = JSON.parse(extractJsonText(s) || s); } catch (e) { return { kind: null, quizzes: [], activeId: null }; }
    if (raw && typeof raw === 'object' && raw.type === 'library-backup' && Array.isArray(raw.quizzes)) {
      const lib = buildLibraryFromRaw(raw);
      return { kind: 'backup', quizzes: lib.quizzes, activeId: lib.activeId };
    }
    if (Array.isArray(raw)) {
      const lib = buildLibraryFromRaw({ quizzes: raw });
      return lib.quizzes.length ? { kind: 'backup', quizzes: lib.quizzes, activeId: lib.activeId } : { kind: null, quizzes: [], activeId: null };
    }
    if (raw && typeof raw === 'object' && Array.isArray(raw.quizzes) && !Array.isArray(raw.questions)) {
      const lib = buildLibraryFromRaw(raw);
      if (lib.quizzes.length) return { kind: 'backup', quizzes: lib.quizzes, activeId: lib.activeId };
    }
    try {
      const quiz = parseAndValidateQuizText(s);
      return { kind: 'single', quizzes: [makeQuizItem(quiz)], activeId: null };
    } catch (e) { return { kind: null, quizzes: [], activeId: null }; }
  }

  // 조금 전이면 "방금", 오늘이면 시:분, 올해면 M월 D일 HH:MM
  function fmtUpdated(ts) {
    const t = Number(ts) || 0;
    if (!t) return '';
    const d = new Date(t);
    const now = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
    if (d.toDateString() === now.toDateString()) return '오늘 ' + hm;
    const sameYear = d.getFullYear() === now.getFullYear();
    return (sameYear ? '' : d.getFullYear() + '. ') + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + hm;
  }

  /* ───────────────────────── v1.5: 보관함 · 저장소 퀴즈 정리 UX ───────────────────────── */
  // 제목/파일명에서 쪽수 범위를 읽어요. 예: "(140~143쪽)" → {start:140,end:143}, "social-5-2-p140-143.json" → 140~143
  function parsePageRange(title, file) {
    const t = String(title || '');
    const f = String(file || '');
    let m = t.match(/(\d+)\s*[~～\-–—]\s*(\d+)\s*쪽/);
    if (m) { const a = Number(m[1]), b = Number(m[2]); return { start: Math.min(a, b), end: Math.max(a, b) }; }
    m = t.match(/(\d+)\s*쪽/);
    if (m) { const a = Number(m[1]); return { start: a, end: a }; }
    m = f.match(/(?:^|[^a-z0-9])p(\d+)(?:\s*[-~]\s*(\d+))?/i);
    if (m) { const a = Number(m[1]), b = m[2] ? Number(m[2]) : a; return { start: Math.min(a, b), end: Math.max(a, b) }; }
    return null;
  }
  // 학년: grade 필드 우선, 없으면 제목에서 "초3" 같은 표기를 찾아요
  function detectGrade(item) {
    if (!item) return '';
    const g = normalizeMetaValue(item.grade, GRADES);
    if (g) return g;
    const m = String(item.title || '').match(/(초|중|고)\s*(?:등)?\s*(?:학[교년])?\s*([1-6])/);
    if (m && GRADES.indexOf(m[1] + m[2]) >= 0) return m[1] + m[2];
    return '';
  }
  // 과목: subject 필드 우선, 없으면 제목·설명 키워드로 자동 분류 (없으면 기타)
  function detectSubject(item) {
    if (!item) return '기타';
    const raw = String(item.subject || (item.quiz && item.quiz.subject) || '').trim();
    if (raw) {
      for (let i = 0; i < SUBJECT_KEYWORDS.length; i++) { if (raw.indexOf(SUBJECT_KEYWORDS[i]) >= 0) return SUBJECT_KEYWORDS[i]; }
      return raw.slice(0, 12);
    }
    const hay = String(item.title || '') + ' ' + String(item.description || '');
    for (let i = 0; i < SUBJECT_KEYWORDS.length; i++) { if (hay.indexOf(SUBJECT_KEYWORDS[i]) >= 0) return SUBJECT_KEYWORDS[i]; }
    return '기타';
  }
  function quizEntrySearchText(e) {
    let pages = '';
    if (e && e.pageStart != null) {
      const end = (e.pageEnd != null) ? e.pageEnd : e.pageStart;
      const cap = Math.min(end, e.pageStart + 60);
      for (let p = e.pageStart; p <= cap; p++) pages += ' ' + p;
      if (end > cap) pages += ' ' + end;
    }
    return [e && e.title, e && e.description, e && e.grade, e && e.subject, e && e.file, pages]
      .filter(Boolean).join(' ').toLowerCase();
  }
  // 로드된 퀴즈(보관함 + 저장소)에서 자동으로 뽑은 필터 칩 목록
  function libraryFilterOptions(entries) {
    const grades = [], subjects = [];
    (entries || []).forEach(function (e) {
      if (e.grade && grades.indexOf(e.grade) < 0) grades.push(e.grade);
      if (e.subject && subjects.indexOf(e.subject) < 0) subjects.push(e.subject);
    });
    grades.sort(function (a, b) {
      const ia = GRADES.indexOf(a), ib = GRADES.indexOf(b);
      return ((ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)) || a.localeCompare(b, 'ko');
    });
    subjects.sort(function (a, b) {
      const ia = SUBJECT_ORDER.indexOf(a), ib = SUBJECT_ORDER.indexOf(b);
      return ((ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)) || a.localeCompare(b, 'ko');
    });
    return { grades: grades, subjects: subjects };
  }
  // v1.5: 필터 + 검색 + 정렬 + 즐겨찾기 상단 고정 + 아카이브 분리 (순수 함수)
  function filterQuizEntries(entries, ui) {
    const u = ui || {};
    const grade = u.grade || '전체';
    const subject = u.subject || '전체';
    const showArchived = !!u.showArchived;
    const tokens = String(u.query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const list = (entries || []).filter(function (e) {
      if (!e) return false;
      if (!!e.archived !== showArchived) return false;
      if (grade !== '전체' && e.grade !== grade) return false;
      if (subject !== '전체' && e.subject !== subject) return false;
      if (tokens.length) {
        const hay = quizEntrySearchText(e);
        for (let i = 0; i < tokens.length; i++) { if (hay.indexOf(tokens[i]) < 0) return false; }
      }
      return true;
    });
    const sort = u.sort || 'recent';
    list.sort(function (a, b) {
      const favDiff = (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0);
      if (favDiff) return favDiff; // ★ 즐겨찾기는 항상 맨 위
      if (sort === 'pages') {
        const ap = (a.pageStart == null) ? Infinity : a.pageStart;
        const bp = (b.pageStart == null) ? Infinity : b.pageStart;
        if (ap !== bp) return ap - bp;
        return String(a.title || '').localeCompare(String(b.title || ''), 'ko');
      }
      if (sort === 'name') return String(a.title || '').localeCompare(String(b.title || ''), 'ko');
      // 기본: 최신순 (보관함 updatedAt desc, 그 다음 저장소 순서)
      const au = Number(a.updatedAt) || 0, bu = Number(b.updatedAt) || 0;
      if (bu !== au) return bu - au;
      const ao = (a.kind === 'lib') ? 0 : (1 + (a.order != null ? a.order : 0));
      const bo = (b.kind === 'lib') ? 0 : (1 + (b.order != null ? b.order : 0));
      if (ao !== bo) return ao - bo;
      return String(a.title || '').localeCompare(String(b.title || ''), 'ko');
    });
    return list;
  }
  function readIdSet(key) {
    const raw = readJson(localStorage.getItem(key));
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  }
  function writeIdSet(key, set) {
    try { localStorage.setItem(key, JSON.stringify(Array.from(set))); } catch (e) {}
  }
  function loadLibraryUIState() {
    libFavSet.clear(); libArchSet.clear();
    readIdSet(LIBRARY_FAV_KEY).forEach(function (id) { libFavSet.add(id); });
    readIdSet(LIBRARY_ARCH_KEY).forEach(function (id) { libArchSet.add(id); });
  }
  function isFavoriteId(id) { return libFavSet.has(String(id)); }
  function isArchivedId(id) { return libArchSet.has(String(id)); }
  function toggleFavoriteId(id) {
    const k = String(id);
    const next = !libFavSet.has(k);
    if (next) libFavSet.add(k); else libFavSet.delete(k);
    writeIdSet(LIBRARY_FAV_KEY, libFavSet);
    return next;
  }
  function toggleArchiveId(id) {
    const k = String(id);
    const next = !libArchSet.has(k);
    if (next) libArchSet.add(k); else libArchSet.delete(k);
    writeIdSet(LIBRARY_ARCH_KEY, libArchSet);
    return next;
  }
  function removeLibraryIdMarks(id) {
    const k = String(id);
    if (libFavSet.delete(k)) writeIdSet(LIBRARY_FAV_KEY, libFavSet);
    if (libArchSet.delete(k)) writeIdSet(LIBRARY_ARCH_KEY, libArchSet);
  }
  // 보관함 퀴즈 → 정리용 항목
  function quizEntryFromLibraryItem(item) {
    const range = parsePageRange(item.title, item.file);
    return {
      kind: 'lib', ref: item.id, favId: String(item.id), file: item.file || '',
      title: item.title || '제목 없음', description: item.description || '',
      grade: detectGrade(item), subject: detectSubject(item),
      pageStart: range ? range.start : null, pageEnd: range ? range.end : null,
      updatedAt: Number(item.updatedAt) || 0,
      questions: (item.questions || []).length,
      favorite: libFavSet.has(String(item.id)), archived: libArchSet.has(String(item.id)),
    };
  }
  // 저장소 퀴즈 → 정리용 항목 (즐겨찾기·아카이브 ID는 파일명 기반으로 안정적으로)
  function quizEntryFromRepoItem(r, idx) {
    const quiz = (r && r.quiz) || {};
    const favId = 'repo:' + (r.file || r.key);
    const title = r.title || quiz.title || '제목 없음';
    const desc = r.description || quiz.description || '';
    const range = parsePageRange(title, r.file);
    return {
      kind: 'repo', ref: r.key, favId: favId, file: r.file || '',
      title: title, description: desc,
      grade: detectGrade({ grade: quiz.grade, title: title }),
      subject: detectSubject({ subject: quiz.subject, title: title, description: desc }),
      pageStart: range ? range.start : null, pageEnd: range ? range.end : null,
      updatedAt: Number(quiz.updatedAt) || Number(r.updatedAt) || 0,
      order: idx,
      questions: (r.questions != null) ? r.questions : ((quiz.questions || []).length),
      favorite: libFavSet.has(favId), archived: libArchSet.has(favId),
    };
  }
  function buildLibraryEntries() {
    const out = [];
    library.quizzes.forEach(function (item) { out.push(quizEntryFromLibraryItem(item)); });
    repoQuizzes.forEach(function (r, i) { out.push(quizEntryFromRepoItem(r, i)); });
    return out;
  }
  function libChipButtonHTML(attr, value, current) {
    const active = value === current;
    return '<button type="button" class="lib-chip' + (active ? ' active' : '') + '" ' + attr + '="' + esc(value) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + esc(value) + '</button>';
  }
  function libCardHTML(item, entry) {
    if (!item || !entry) return '';
    const active = item.id === library.activeId;
    const id = esc(item.id);
    const pageTxt = (entry.pageStart != null)
      ? ((entry.pageEnd != null && entry.pageEnd !== entry.pageStart) ? (entry.pageStart + '~' + entry.pageEnd) : String(entry.pageStart)) + '쪽'
      : '';
    return '<div class="lib-item' + (active ? ' active' : '') + (entry.favorite ? ' fav' : '') + '" data-lib-id="' + id + '" data-lib-active="' + (active ? '1' : '0') + '">' +
      '<div class="lib-title-row">' +
      '<button type="button" class="lib-fav-btn' + (entry.favorite ? ' on' : '') + '" data-lib-action="fav" data-lib-id="' + id + '" aria-pressed="' + (entry.favorite ? 'true' : 'false') + '" aria-label="' + esc(item.title || '제목 없음') + ' 즐겨찾기 ' + (entry.favorite ? '해제' : '추가') + '" title="' + (entry.favorite ? '즐겨찾기 해제' : '즐겨찾기') + '">' + (entry.favorite ? '★' : '☆') + '</button>' +
      '<span class="lib-title">' + esc(item.title || '제목 없음') + '</span>' +
      (active ? '<span class="lib-active-badge">사용 중 ✓</span>' : '') +
      '</div>' +
      '<div class="lib-meta">' +
      (entry.grade ? '<span class="lib-tag grade">' + esc(entry.grade) + '</span>' : '') +
      (entry.subject ? '<span class="lib-tag subj">' + esc(entry.subject) + '</span>' : '') +
      (pageTxt ? '<span class="lib-tag pages">' + esc(pageTxt) + '</span>' : '') +
      '<span>' + (item.questions || []).length + '문제 · ' + esc(fmtUpdated(item.updatedAt)) + ' 수정</span>' +
      '</div>' +
      (item.description ? '<div class="lib-desc">' + esc(item.description) + '</div>' : '') +
      '<div class="lib-actions">' +
      '<button type="button" class="btn primary sm" data-lib-action="class" data-lib-id="' + id + '">🏫 이 퀴즈로 수업</button>' +
      '<button type="button" class="btn soft sm" data-lib-action="solo" data-lib-id="' + id + '">🔁 혼자 반복</button>' +
      '<button type="button" class="btn ghost sm" data-lib-action="edit" data-lib-id="' + id + '">✏️ 편집</button>' +
      '<button type="button" class="btn ghost sm" data-lib-action="dup" data-lib-id="' + id + '">⧉ 복제</button>' +
      '<button type="button" class="btn ghost sm" data-lib-action="archive" data-lib-id="' + id + '">' + (entry.archived ? '↩ 아카이브에서 꺼내기' : '🗂 아카이브(숨김)') + '</button>' +
      '<button type="button" class="btn danger-soft sm" data-lib-action="del" data-lib-id="' + id + '">🗑 삭제</button>' +
      '</div>' +
      '</div>';
  }
  function repoItemHTML(r, entry, expanded) {
    if (!r || !entry) return '';
    const key = esc(r.key);
    const open = !!expanded;
    const detailId = 'repo-detail-' + String(r.key).replace(/[^a-zA-Z0-9_-]/g, '');
    const pageTxt = (entry.pageStart != null)
      ? ((entry.pageEnd != null && entry.pageEnd !== entry.pageStart) ? (entry.pageStart + '~' + entry.pageEnd) : String(entry.pageStart)) + '쪽'
      : '';
    const desc = r.description || entry.description || '';
    const quiz = r.quiz || {};
    const diff = quiz.difficulty || '';
    const metaBits = ['<span>' + Number(r.questions || 0) + '문제</span>'];
    if (pageTxt) metaBits.push('<span class="lib-tag pages">' + esc(pageTxt) + '</span>');
    if (diff) metaBits.push('<span class="lib-tag diff">난이도 ' + esc(diff) + '</span>');
    metaBits.push('<code>' + esc(r.file || '') + '</code>');
    // v1.7: 기본은 제목만 보이고(접힘) 클릭하면 상세 설명·문제 수·쪽수·난이도·버튼이 펼쳐지는 아코디언
    return '<div class="repo-item' + (entry.favorite ? ' fav' : '') + (open ? ' expanded' : ' collapsed') + '" data-repo-key="' + key + '" data-repo-file="' + esc(r.file || '') + '" data-repo-expanded="' + (open ? '1' : '0') + '">' +
      '<div class="repo-row">' +
      '<button type="button" class="lib-fav-btn' + (entry.favorite ? ' on' : '') + '" data-repo-action="fav" data-repo-key="' + key + '" aria-pressed="' + (entry.favorite ? 'true' : 'false') + '" aria-label="' + esc(r.title) + ' 즐겨찾기 ' + (entry.favorite ? '해제' : '추가') + '" title="' + (entry.favorite ? '즐겨찾기 해제' : '즐겨찾기') + '">' + (entry.favorite ? '★' : '☆') + '</button>' +
      '<button type="button" class="repo-toggle" data-repo-toggle="' + key + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="' + detailId + '">' +
      '<span class="repo-body"><b class="repo-title">' + esc(r.title) + '</b>' +
      ((entry.grade || entry.subject)
        ? '<span class="repo-chips">' +
          (entry.grade ? '<span class="lib-tag grade">' + esc(entry.grade) + '</span>' : '') +
          (entry.subject ? '<span class="lib-tag subj">' + esc(entry.subject) + '</span>' : '') +
          '</span>'
        : '') +
      '</span>' +
      '<span class="repo-chevron" aria-hidden="true">▾</span>' +
      '</button>' +
      '</div>' +
      '<div class="repo-detail" id="' + detailId + '"' + (open ? '' : ' hidden') + '>' +
      (desc ? '<p class="repo-desc">' + esc(desc) + '</p>' : '') +
      '<div class="repo-meta">' + metaBits.join('') + '</div>' +
      '<div class="repo-actions">' +
      '<button type="button" class="btn ghost sm" data-repo-action="archive" data-repo-key="' + key + '">' + (entry.archived ? '↩ 꺼내기' : '🗂 숨기기') + '</button>' +
      '<button type="button" class="btn soft sm" data-repo-action="import" data-repo-key="' + key + '">📥 보관함에 저장</button>' +
      '</div>' +
      '</div>' +
      '</div>';
  }

  function loadLibrary() {
    const raw = readJson(localStorage.getItem(LIBRARY_KEY));
    return buildLibraryFromRaw(raw);
  }
  function saveLibrary() {
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify({ version: 1, activeId: library.activeId, quizzes: library.quizzes }));
    } catch (e) {}
  }
  function writeActiveQuizKey() {
    try { localStorage.setItem(QUIZ_KEY, JSON.stringify(state.quiz)); } catch (e) {}
  }
  // 지금 편집 중인 state.quiz 를 보관함의 현재 퀴즈 항목에 반영
  function persistActiveQuiz() {
    const item = library.quizzes.find(function (q) { return q.id === library.activeId; });
    if (!item) return;
    item.title = state.quiz.title || '제목 없음';
    item.description = state.quiz.description || '';
    item.grade = state.quiz.grade || '';
    item.difficulty = state.quiz.difficulty || '';
    item.subject = state.quiz.subject || '';
    item.questions = clone(state.quiz.questions || []);
    item.updatedAt = Date.now();
    saveLibrary();
  }

  async function initLibrary() {
    const loaded = loadLibrary();
    if (loaded.quizzes.length) {
      library.quizzes = loaded.quizzes;
      library.activeId = loaded.activeId || library.quizzes[0].id;
    } else {
      // 예전 버전의 단일 저장 퀴즈(quizkiz.quiz.v1)를 자동으로 이전
      let quiz = null;
      const singleRaw = localStorage.getItem(QUIZ_KEY);
      if (singleRaw) {
        try {
          const nq = normalizeQuiz(JSON.parse(singleRaw));
          if (nq.questions.length) quiz = nq;
        } catch (e) { console.warn('저장된 퀴즈를 읽지 못했어요', e); }
      }
      if (!quiz) quiz = await loadDefaultQuiz(); // 첫 사용자에게 샘플 퀴즈 제공
      const item = makeQuizItem(quiz);
      library.quizzes = [item];
      library.activeId = item.id;
    }
    const active = library.quizzes.find(function (q) { return q.id === library.activeId; }) || library.quizzes[0];
    library.activeId = active.id;
    state.quiz = quizFromItem(active);
    saveLibrary();
    writeActiveQuizKey();
  }

  function switchActiveQuiz(id) {
    const item = library.quizzes.find(function (q) { return q.id === id; });
    if (!item) return false;
    if (library.activeId === id) return true;
    flushEditorSave(); // 지금 퀴즈의 편집 내용을 먼저 저장 (아직 이전 activeId 기준)
    library.activeId = id;
    state.quiz = quizFromItem(item);
    writeActiveQuizKey();
    saveLibrary();
    return true;
  }

  function createNewQuiz(openEditor) {
    flushEditorSave();
    const item = makeQuizItem({ title: '새 퀴즈', description: '', questions: [] });
    library.quizzes.push(item);
    library.activeId = item.id;
    state.quiz = quizFromItem(item);
    E.selectedId = null;
    writeActiveQuizKey();
    saveLibrary();
    renderHomeQuizInfo();
    renderLibraryPanel();
    if (openEditor) handleGo('editor');
    else toast('새 퀴즈를 만들었어요. 편집기에서 문제를 추가해 보세요!');
  }

  function duplicateLibraryQuiz(id) {
    const item = library.quizzes.find(function (q) { return q.id === id; });
    if (!item) return;
    const copy = makeQuizItem({
      title: (item.title || '퀴즈') + ' (복사본)',
      description: item.description || '',
      questions: clone(item.questions || []),
    });
    copy.title = copy.title.slice(0, 60);
    copy.questions.forEach(function (q) { q.id = 'q_' + uid(); });
    library.quizzes.push(copy);
    saveLibrary();
    renderLibraryPanel();
    toast('‘' + (item.title || '퀴즈') + '’을(를) 복제했어요.');
  }

  async function deleteLibraryQuiz(id) {
    const item = library.quizzes.find(function (q) { return q.id === id; });
    if (!item) return;
    const ok = await confirmDialog({
      title: '퀴즈를 삭제할까요?',
      message: '‘' + (item.title || '제목 없음') + '’ (' + (item.questions || []).length + '문제)을 보관함에서 삭제해요. 되돌릴 수 없어요.',
      okText: '삭제', cancelText: '취소',
    });
    if (!ok) return;
    library.quizzes = library.quizzes.filter(function (q) { return q.id !== id; });
    removeLibraryIdMarks(id); // v1.5: 즐겨찾기·아카이브 표시도 함께 정리
    if (library.activeId === id) {
      if (library.quizzes.length) {
        library.activeId = library.quizzes[0].id;
        state.quiz = quizFromItem(library.quizzes[0]);
      } else {
        const blank = makeQuizItem({ title: '새 퀴즈', description: '', questions: [] });
        library.quizzes.push(blank);
        library.activeId = blank.id;
        state.quiz = quizFromItem(blank);
      }
      writeActiveQuizKey();
      E.selectedId = state.quiz.questions[0] ? state.quiz.questions[0].id : null;
    }
    saveLibrary();
    renderHomeQuizInfo();
    renderLibraryPanel();
    if (currentScreen === 'editor') renderEditorAll();
    toast('퀴즈를 삭제했어요.');
  }

  function importRepoQuiz(key) {
    const r = repoQuizzes.find(function (x) { return x.key === key; });
    if (!r) return;
    const item = makeQuizItem({ title: r.title || r.quiz.title, description: r.description || r.quiz.description, grade: r.quiz.grade || '', difficulty: r.quiz.difficulty || '', subject: r.quiz.subject || '', questions: clone(r.quiz.questions) });
    item.questions.forEach(function (q) { q.id = 'q_' + uid(); });
    library.quizzes.push(item);
    saveLibrary();
    renderLibraryPanel();
    toast('‘' + (item.title || '퀴즈') + '’을(를) 내 보관함에 저장했어요! (' + item.questions.length + '문제)');
  }

  // 저장소(quizzes/index.json) 퀴즈 목록 불러오기 — GitHub에 파일을 올리면 자동으로 나타나요
  async function loadRepoQuizzes() {
    repoQuizzes = [];
    try {
      const res = await fetch('quizzes/index.json', { cache: 'no-store' });
      if (!res.ok) return;
      const raw = await res.json();
      const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.quizzes) ? raw.quizzes : []);
      const out = [];
      for (let i = 0; i < list.length; i++) {
        const ent = list[i];
        let file = '', titleHint = '', descHint = '';
        if (typeof ent === 'string') file = ent;
        else if (ent && typeof ent === 'object') {
          file = String(ent.file || ent.path || ent.url || '');
          titleHint = String(ent.title || '');
          descHint = String(ent.description || '');
        }
        if (!file) continue;
        const url = (/^(https?:)?\/\//i.test(file) || file.charAt(0) === '/') ? file : ('quizzes/' + file.replace(/^\.\//, ''));
        try {
          const r = await fetch(url, { cache: 'no-store' });
          if (!r.ok) continue;
          const quiz = parseAndValidateQuizText(await r.text());
          out.push({ key: 'repo_' + i, file: file, url: url, title: titleHint || quiz.title, description: descHint || quiz.description, quiz: quiz, questions: quiz.questions.length });
        } catch (e) { console.warn('저장소 퀴즈를 불러오지 못했어요:', file, e); }
      }
      repoQuizzes = out;
    } catch (e) { /* 저장소 퀴즈 없음 (file:// 등) */ }
  }

  function backupLibrary() {
    const payload = {
      app: 'quizkiz', type: 'library-backup', version: 1,
      exportedAt: new Date().toISOString(),
      activeId: library.activeId, quizzes: library.quizzes,
    };
    const d = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const stamp = '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes());
    downloadFile('quizkiz-library-' + stamp + '.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    toast('보관함 전체(' + library.quizzes.length + '개 퀴즈)를 JSON으로 백업했어요!');
  }

  async function restoreLibraryFromText(text) {
    const parsed = parseLibraryBackup(text);
    if (!parsed.kind) { toast('백업 파일을 읽지 못했어요. Quizkiz 보관함 백업 JSON인지 확인해 주세요.', 4200); return; }
    if (parsed.kind === 'backup') {
      const ok = await confirmDialog({
        title: '보관함을 백업 파일로 되돌릴까요?',
        message: '지금 보관함의 ' + library.quizzes.length + '개 퀴즈가 백업 파일의 ' + parsed.quizzes.length + '개 퀴즈로 바뀌어요.',
        okText: '되돌리기', cancelText: '취소',
      });
      if (!ok) return;
      library.quizzes = parsed.quizzes;
      const act = library.quizzes.find(function (q) { return q.id === parsed.activeId; }) || library.quizzes[0];
      library.activeId = act ? act.id : null;
      state.quiz = act ? quizFromItem(act) : { version: 1, title: '새 퀴즈', description: '', questions: [] };
      E.selectedId = state.quiz.questions[0] ? state.quiz.questions[0].id : null;
      writeActiveQuizKey();
      saveLibrary();
      renderHomeQuizInfo();
      renderLibraryPanel();
      if (currentScreen === 'editor') renderEditorAll();
      toast('보관함을 백업 파일 내용으로 되돌렸어요! (' + library.quizzes.length + '개 퀴즈)');
    } else {
      const item = parsed.quizzes[0];
      library.quizzes.push(item);
      saveLibrary();
      renderLibraryPanel();
      toast('‘' + (item.title || '퀴즈') + '’을(를) 보관함에 새 퀴즈로 추가했어요! (' + item.questions.length + '문제)');
    }
  }

  function libFilteredView() {
    const entries = buildLibraryEntries();
    const libEntries = filterQuizEntries(entries.filter(function (e) { return e.kind === 'lib'; }), libUI);
    const repoEntries = filterQuizEntries(entries.filter(function (e) { return e.kind === 'repo'; }), libUI);
    return { entries: entries, libEntries: libEntries, repoEntries: repoEntries };
  }

  function libEmptyMessageHTML() {
    if (libUI.showArchived) return '아카이브에 숨긴 퀴즈가 없어요. 퀴즈 카드의 [🗂 아카이브(숨김)] 버튼으로 보관할 수 있어요.';
    const filtering = libUI.grade !== '전체' || libUI.subject !== '전체' || String(libUI.query || '').trim();
    if (filtering) return '조건에 맞는 퀴즈가 없어요. 검색어나 필터를 바꿔 보세요.';
    return '아직 저장된 퀴즈가 없어요. [+ 새 퀴즈 만들기]로 시작해 보세요.';
  }

  // 필터·검색·정렬 결과만 다시 그려요 (검색창 포커스 유지)
  function updateLibraryResults() {
    const root = $('#home-library');
    if (!root) return;
    const view = libFilteredView();
    const listEl = $('#library-list', root);
    if (listEl) {
      if (view.libEntries.length) {
        listEl.innerHTML = view.libEntries.map(function (e) {
          const item = library.quizzes.find(function (q) { return q.id === e.ref; });
          return libCardHTML(item, e);
        }).join('');
      } else {
        listEl.innerHTML = '<div class="empty-state">' + esc(libEmptyMessageHTML()) + '</div>';
      }
    }
    const repoWrap = $('#repo-wrap', root);
    if (repoWrap) {
      if (!repoQuizzes.length) {
        repoWrap.innerHTML = '';
      } else {
        repoWrap.innerHTML = '<div class="repo-section" id="repo-library"><div class="repo-head"><h4>📦 저장소 퀴즈</h4>' +
          '<span class="hint">quizzes/index.json 에 등록된 퀴즈예요 (읽기 전용 · 불러오면 내 보관함에 저장)</span></div>' +
          (view.repoEntries.length
            ? '<div class="repo-list">' + view.repoEntries.map(function (e) {
                const r = repoQuizzes.find(function (x) { return x.key === e.ref; });
                return repoItemHTML(r, e, isRepoExpanded(repoExpandedKeys, e.ref));
              }).join('') + '</div>'
            : '<div class="empty-state">조건에 맞는 저장소 퀴즈가 없어요.</div>') +
          '</div>';
      }
    }
    const hint = $('#lib-result-hint', root);
    if (hint) hint.textContent = '표시 ' + (view.libEntries.length + view.repoEntries.length) + '개';
    const arcTab = $('#lib-archive-toggle', root);
    if (arcTab) {
      const archivedCount = view.entries.filter(function (e) { return e.archived; }).length;
      arcTab.textContent = '🗂 아카이브 보기 (' + archivedCount + ')';
    }
  }

  function renderLibraryPanel() {
    const root = $('#home-library');
    if (!root) return;
    const entries = buildLibraryEntries();
    const opts = libraryFilterOptions(entries);
    if (libUI.grade !== '전체' && opts.grades.indexOf(libUI.grade) < 0) libUI.grade = '전체';
    if (libUI.subject !== '전체' && opts.subjects.indexOf(libUI.subject) < 0) libUI.subject = '전체';
    const archivedCount = entries.filter(function (e) { return e.archived; }).length;

    const activeEl = document.activeElement;
    const wasSearch = !!(activeEl && activeEl.id === 'lib-search');
    const caret = (wasSearch && typeof activeEl.selectionStart === 'number') ? activeEl.selectionStart : null;

    root.innerHTML =
      '<div class="lib-head">' +
      '<div class="card-head-row"><h3>📚 내 퀴즈 보관함 <span class="pill-soft" id="library-count">' + library.quizzes.length + '개</span></h3>' +
      '<div class="lib-tools">' +
      '<button type="button" class="btn primary sm" id="btn-lib-new">＋ 새 퀴즈 만들기</button>' +
      '<button type="button" class="btn ghost sm" id="btn-lib-backup">📤 전체 백업</button>' +
      '<label class="btn ghost sm file-btn">📂 복원<input type="file" id="lib-restore-input" accept=".json,application/json" hidden></label>' +
      '</div></div>' +
      '<p class="hint">여러 퀴즈를 저장해 두고 골라서 수업 · 복습 · 편집할 수 있어요. (이 브라우저에 자동 저장)</p>' +
      '</div>' +
      '<div class="lib-filters" id="lib-filters">' +
      '<div class="lib-chip-row" role="group" aria-label="학년 필터"><span class="lib-chip-label">학년</span>' +
      libChipButtonHTML('data-lib-grade', '전체', libUI.grade) +
      opts.grades.map(function (g) { return libChipButtonHTML('data-lib-grade', g, libUI.grade); }).join('') +
      '</div>' +
      '<div class="lib-chip-row" role="group" aria-label="과목 필터"><span class="lib-chip-label">과목</span>' +
      libChipButtonHTML('data-lib-subject', '전체', libUI.subject) +
      opts.subjects.map(function (s) { return libChipButtonHTML('data-lib-subject', s, libUI.subject); }).join('') +
      '</div>' +
      '<div class="lib-search-row">' +
      '<input type="search" id="lib-search" class="input lib-search" placeholder="🔍 제목·쪽수·키워드 검색 (예: 140, 풍습, 광복)" aria-label="퀴즈 검색" autocomplete="off" value="' + esc(libUI.query) + '">' +
      '<select id="lib-sort" class="input lib-sort" aria-label="정렬">' +
      '<option value="recent"' + (libUI.sort === 'recent' ? ' selected' : '') + '>최신순</option>' +
      '<option value="pages"' + (libUI.sort === 'pages' ? ' selected' : '') + '>쪽수순</option>' +
      '<option value="name"' + (libUI.sort === 'name' ? ' selected' : '') + '>이름순</option>' +
      '</select>' +
      '</div>' +
      '<div class="lib-view-row">' +
      '<button type="button" class="lib-view-tab' + (!libUI.showArchived ? ' active' : '') + '" data-lib-view="all" aria-pressed="' + (!libUI.showArchived ? 'true' : 'false') + '">📚 전체 보기</button>' +
      '<button type="button" class="lib-view-tab' + (libUI.showArchived ? ' active' : '') + '" id="lib-archive-toggle" data-lib-view="archive" aria-pressed="' + (libUI.showArchived ? 'true' : 'false') + '">🗂 아카이브 보기 (' + archivedCount + ')</button>' +
      '<span class="lib-result-hint" id="lib-result-hint" aria-live="polite"></span>' +
      '</div>' +
      '</div>' +
      '<div class="library-list" id="library-list"></div>' +
      '<div id="repo-wrap"></div>';

    // 이벤트는 root에 한 번만 달아요 (다시 그릴 때마다 onclick/oninput/onchange를 바꿔 끼워요)
    root.onclick = function (e) {
      const viewBtn = e.target.closest('[data-lib-view]');
      if (viewBtn) { libUI.showArchived = viewBtn.dataset.libView === 'archive'; renderLibraryPanel(); return; }
      const gradeBtn = e.target.closest('[data-lib-grade]');
      if (gradeBtn) { libUI.grade = gradeBtn.dataset.libGrade; renderLibraryPanel(); return; }
      const subjBtn = e.target.closest('[data-lib-subject]');
      if (subjBtn) { libUI.subject = subjBtn.dataset.libSubject; renderLibraryPanel(); return; }
      if (e.target.closest('#btn-lib-new')) { createNewQuiz(true); return; }
      if (e.target.closest('#btn-lib-backup')) { backupLibrary(); return; }
      // v1.7: 저장소 퀴즈 아코디언 — 제목 줄을 누르면 상세가 펼쳐지고/접혀요 (여러 줄 동시에 OK · 버튼 클릭은 여기서 처리)
      const repoToggle = e.target.closest('[data-repo-toggle]');
      if (repoToggle) {
        const tk = repoToggle.dataset.repoToggle;
        repoExpandedKeys = repoAccordionToggle(repoExpandedKeys, tk);
        updateLibraryResults();
        const again = root.querySelector('[data-repo-toggle="' + tk + '"]');
        if (again && typeof again.focus === 'function') { try { again.focus(); } catch (err) {} }
        return;
      }
      const repoBtn = e.target.closest('[data-repo-action]');
      if (repoBtn) {
        const key = repoBtn.dataset.repoKey;
        const action = repoBtn.dataset.repoAction;
        const r = repoQuizzes.find(function (x) { return x.key === key; });
        if (!r) return;
        const favId = 'repo:' + r.file;
        if (action === 'import') { importRepoQuiz(key); return; }
        if (action === 'fav') {
          const on = toggleFavoriteId(favId);
          toast(on ? '★ 즐겨찾기에 추가했어요 — 맨 위에 고정돼요.' : '즐겨찾기에서 뺐어요.');
          updateLibraryResults();
          return;
        }
        if (action === 'archive') {
          const on = toggleArchiveId(favId);
          toast(on ? '🗂 아카이브로 숨겼어요. [아카이브 보기]에서 언제든 꺼낼 수 있어요.' : '↩ 아카이브에서 꺼냈어요.');
          updateLibraryResults();
          return;
        }
        return;
      }
      const libBtn = e.target.closest('[data-lib-action]');
      if (libBtn) {
        const id = libBtn.dataset.libId;
        const action = libBtn.dataset.libAction;
        if (action === 'dup') { duplicateLibraryQuiz(id); return; }
        if (action === 'del') { deleteLibraryQuiz(id); return; }
        if (action === 'fav') {
          const on = toggleFavoriteId(id);
          toast(on ? '★ 즐겨찾기에 추가했어요 — 맨 위에 고정돼요.' : '즐겨찾기에서 뺐어요.');
          updateLibraryResults();
          return;
        }
        if (action === 'archive') {
          const on = toggleArchiveId(id);
          toast(on ? '🗂 아카이브로 숨겼어요. [아카이브 보기]에서 언제든 꺼낼 수 있어요.' : '↩ 아카이브에서 꺼냈어요.');
          updateLibraryResults();
          return;
        }
        if (action === 'class') {
          if (!switchActiveQuiz(id)) return;
          renderLibraryPanel(); renderHomeQuizInfo(); handleGo('teacher'); return;
        }
        if (action === 'solo') {
          if (!switchActiveQuiz(id)) return;
          renderLibraryPanel(); renderHomeQuizInfo(); handleGo('solo'); return;
        }
        if (action === 'edit') {
          if (!switchActiveQuiz(id)) return;
          renderLibraryPanel(); renderHomeQuizInfo(); handleGo('editor'); return;
        }
      }
    };
    root.oninput = function (e) {
      if (e.target && e.target.id === 'lib-search') {
        libUI.query = e.target.value || '';
        updateLibraryResults();
      }
    };
    root.onchange = async function (e) {
      if (e.target && e.target.id === 'lib-sort') {
        libUI.sort = e.target.value || 'recent';
        updateLibraryResults();
        return;
      }
      if (e.target && e.target.id === 'lib-restore-input') {
        const f = e.target.files && e.target.files[0];
        if (!f) return;
        try { const text = await f.text(); await restoreLibraryFromText(text); }
        catch (err) { toast('파일을 읽지 못했어요.'); }
        e.target.value = '';
      }
    };

    updateLibraryResults();

    if (wasSearch) {
      const inp = $('#lib-search', root);
      if (inp) {
        inp.focus();
        try { inp.setSelectionRange(caret, caret); } catch (e) {}
      }
    }
  }

  function renderEditorSwitcher() {
    const sel = $('#editor-quiz-switch');
    if (!sel) return;
    sel.innerHTML = library.quizzes.map(function (item) {
      return '<option value="' + esc(item.id) + '"' + (item.id === library.activeId ? ' selected' : '') + '>' +
        esc(item.title || '제목 없음') + ' · ' + (item.questions || []).length + '문제</option>';
    }).join('');
  }

  /* ───────────────────────── 실시간 어댑터 ───────────────────────── */
  function joinPath(a, b) {
    const x = String(a || '').replace(/^\/+|\/+$/g, '');
    const y = String(b || '').replace(/^\/+|\/+$/g, '');
    return x && y ? x + '/' + y : (x || y);
  }
  function setAtPath(obj, path, value) {
    const parts = String(path || '').split('/').filter(Boolean);
    if (!parts.length) return;
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      const k = parts[i];
      if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = {};
      cur = cur[k];
    }
    const last = parts[parts.length - 1];
    if (value === null || value === undefined) delete cur[last];
    else cur[last] = value;
  }

  // 로컬 데모 모드: BroadcastChannel + localStorage (같은 브라우저 탭끼리 실시간)
  function LocalAdapter() {
    this.name = 'local';
    this.prefix = 'quizkiz.room.';
    this.subs = new Map();
    this.leaderSubs = new Map(); // v1.8: 우리 반 TOP 10 랭킹 구독
    this.channel = null;
    const self = this;
    try {
      this.channel = new BroadcastChannel('quizkiz-local-v1');
      this.channel.onmessage = function (ev) {
        if (ev.data && ev.data.pin) self.emit(ev.data.pin);
        if (ev.data && ev.data.leader) self.emitLeader(ev.data.leader); // v1.8
      };
    } catch (e) { this.channel = null; }
    window.addEventListener('storage', function (ev) {
      if (ev.key && ev.key.indexOf(self.prefix) === 0) self.emit(ev.key.slice(self.prefix.length));
      if (ev.key && ev.key === LEADERBOARD_KEY) self.leaderSubs.forEach(function (set, k) { self.emitLeader(k); }); // v1.8
    });
  }
  LocalAdapter.prototype.key = function (pin) { return this.prefix + pin; };
  LocalAdapter.prototype._read = function (pin) {
    try {
      const raw = localStorage.getItem(this.key(pin));
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  };
  LocalAdapter.prototype._write = function (pin, room) {
    try { localStorage.setItem(this.key(pin), JSON.stringify(room)); } catch (e) { console.warn('저장 실패', e); }
    this.emit(pin);
    try { if (this.channel) this.channel.postMessage({ pin: pin }); } catch (e) {}
  };
  LocalAdapter.prototype.emit = function (pin) {
    const set = this.subs.get(pin);
    if (!set) return;
    const room = this._read(pin);
    set.forEach(function (cb) {
      try { cb(room ? clone(room) : null); } catch (e) { console.error(e); }
    });
  };
  LocalAdapter.prototype.get = function (pin) {
    const room = this._read(pin);
    return Promise.resolve(room ? clone(room) : null);
  };
  // v1.8: 로컬 데모 모드에서 여러 탭이 동시에 쓰면 서로의 기록을 덮어쓰는 문제가 있어
  // Web Locks(있으면)로 같은 방의 쓰기를 탭끼리 차례로 실행해요. (Firebase 모드는 경로 단위 쓰기라 해당 없음)
  LocalAdapter.prototype._locked = function (pin, fn) {
    try {
      if (navigator.locks && navigator.locks.request) {
        return navigator.locks.request('quizkiz-local-' + pin, function () { return fn(); }).catch(function () { return fn(); });
      }
    } catch (e) {}
    return Promise.resolve().then(fn);
  };
  LocalAdapter.prototype.create = function (pin, room) {
    const self = this;
    return this._locked(pin, function () { self._write(pin, clone(room)); });
  };
  LocalAdapter.prototype.set = function (pin, path, value) {
    const self = this;
    return this._locked(pin, function () {
      let room = self._read(pin);
      if (!path) room = clone(value);
      else { room = room || {}; setAtPath(room, path, clone(value)); }
      self._write(pin, room);
    });
  };
  LocalAdapter.prototype.update = function (pin, path, patch) {
    const self = this;
    return this._locked(pin, function () {
      const room = self._read(pin) || {};
      Object.keys(patch || {}).forEach(function (k) {
        const v = patch[k];
        setAtPath(room, joinPath(path, k), v === null ? null : clone(v));
      });
      self._write(pin, room);
    });
  };
  LocalAdapter.prototype.push = function (pin, path, value) {
    const id = 'k_' + uid();
    const patch = {}; patch[id] = value;
    return this.update(pin, path, patch).then(function () { return id; });
  };
  LocalAdapter.prototype.remove = function (pin, path) {
    const self = this;
    return this._locked(pin, function () {
      const room = self._read(pin);
      if (!room) return;
      if (!path) { self.deleteRoom(pin); return; }
      setAtPath(room, path, null);
      self._write(pin, room);
    });
  };
  LocalAdapter.prototype.deleteRoom = function (pin) {
    try { localStorage.removeItem(this.key(pin)); } catch (e) {}
    this.emit(pin);
    try { if (this.channel) this.channel.postMessage({ pin: pin }); } catch (e) {}
    return Promise.resolve();
  };
  LocalAdapter.prototype.subscribe = function (pin, cb) {
    if (!this.subs.has(pin)) this.subs.set(pin, new Set());
    const set = this.subs.get(pin);
    set.add(cb);
    const self = this;
    setTimeout(function () {
      if (!set.has(cb)) return;
      const room = self._read(pin);
      try { cb(room ? clone(room) : null); } catch (e) { console.error(e); }
    }, 0);
    return function () {
      set.delete(cb);
      if (!set.size) self.subs.delete(pin);
    };
  };
  // v1.8: 로컬 데모 모드의 우리 반 TOP 10 랭킹 (localStorage + BroadcastChannel)
  LocalAdapter.prototype.leaderSubscribe = function (quizKey, cb) {
    if (!this.leaderSubs.has(quizKey)) this.leaderSubs.set(quizKey, new Set());
    const set = this.leaderSubs.get(quizKey);
    set.add(cb);
    const self = this;
    setTimeout(function () {
      if (!set.has(cb)) return;
      try { cb(leaderboardLocalRead(quizKey)); } catch (e) { console.error(e); }
    }, 0);
    return function () {
      set.delete(cb);
      if (!set.size) self.leaderSubs.delete(quizKey);
    };
  };
  LocalAdapter.prototype.emitLeader = function (quizKey) {
    const set = this.leaderSubs.get(quizKey);
    if (!set) return;
    const map = leaderboardLocalRead(quizKey);
    set.forEach(function (cb) { try { cb(map); } catch (e) { console.error(e); } });
  };
  LocalAdapter.prototype.leaderSet = function (quizKey, nameKey, entry) {
    const parsed = (typeof entry === 'string') ? parseLeaderEntry(entry) : entry;
    if (parsed) leaderboardLocalWrite(quizKey, nameKey, parsed, false);
    this.emitLeader(quizKey);
    try { if (this.channel) this.channel.postMessage({ leader: quizKey }); } catch (e) {}
    return Promise.resolve();
  };

  // Firebase Realtime Database + Auth 어댑터 (설정이 있을 때만 동적 로드)
  async function createFirebaseAdapter(config) {
    const appMod = await import(FIREBASE_SDK + 'firebase-app.js');
    const dbMod = await import(FIREBASE_SDK + 'firebase-database.js');
    const app = appMod.initializeApp(config);
    const db = dbMod.getDatabase(app);
    // v1.6: 교사 Google 로그인 (방 개설·진행 잠금). Auth를 못 불러와도 실시간 연결은 그대로 써요.
    let auth = null, authMod = null;
    try {
      authMod = await import(FIREBASE_SDK + 'firebase-auth.js');
      auth = authMod.getAuth(app);
    } catch (e) {
      console.warn('Firebase Auth를 불러오지 못했어요', e);
      auth = null;
    }
    const teacherAuth = auth ? {
      currentUser: function () { return auth.currentUser; },
      // 새로고침 직후에는 로그인 복원이 끝날 때까지 currentUser가 비어 있을 수 있어서 첫 상태를 한 번 기다려요
      waitForUser: function () {
        return new Promise(function (resolve) {
          if (auth.currentUser) { resolve(auth.currentUser); return; }
          let done = false;
          let unsub = null;
          unsub = authMod.onAuthStateChanged(auth, function (u) {
            if (done) return; done = true;
            try { if (unsub) unsub(); } catch (e) {}
            resolve(u);
          }, function () { if (!done) { done = true; resolve(null); } });
        });
      },
      onAuthChange: function (cb) { return authMod.onAuthStateChanged(auth, cb); },
      // Google 로그인 팝업 → 팝업이 막히면 리디렉션으로 이어 가요
      signIn: async function () {
        const provider = new authMod.GoogleAuthProvider();
        try { provider.setCustomParameters({ prompt: 'select_account' }); } catch (e) {}
        try {
          const res = await authMod.signInWithPopup(auth, provider);
          return res && res.user ? res.user : null;
        } catch (e) {
          const code = (e && e.code) ? String(e.code) : '';
          if (code === 'auth/popup-blocked' || code === 'auth/cancelled-popup-request' || code === 'auth/operation-not-supported-in-this-environment') {
            await authMod.signInWithRedirect(auth, provider);
            return null;
          }
          throw e;
        }
      },
      signOut: function () { return authMod.signOut(auth); },
    } : null;
    function clean(p) { return String(p || '').split('/').filter(Boolean).join('/'); }
    function roomRef(pin) { return dbMod.ref(db, 'rooms/' + pin); }
    function subRef(pin, path) {
      const p = clean(path);
      return dbMod.ref(db, 'rooms/' + pin + (p ? '/' + p : ''));
    }
    return {
      name: 'firebase',
      teacherAuth: teacherAuth,
      get: function (pin) {
        return dbMod.get(roomRef(pin)).then(function (snap) { return snap.exists() ? snap.val() : null; });
      },
      create: function (pin, room) { return dbMod.set(roomRef(pin), room); },
      set: function (pin, path, value) { return dbMod.set(subRef(pin, path), value); },
      update: function (pin, path, patch) { return dbMod.update(subRef(pin, path), patch); },
      push: function (pin, path, value) {
        const r = dbMod.push(subRef(pin, path));
        return dbMod.set(r, value).then(function () { return r.key; });
      },
      remove: function (pin, path) { return dbMod.remove(subRef(pin, path)); },
      deleteRoom: function (pin) { return dbMod.remove(roomRef(pin)); },
      subscribe: function (pin, cb) {
        return dbMod.onValue(roomRef(pin), function (snap) {
          cb(snap.exists() ? snap.val() : null);
        }, function (err) { console.warn('실시간 수신 오류', err); });
      },
      // v1.8: 반복 모드 우리 반 TOP 10 랭킹 — leaderboard/{quizKey}/{nameKey}
      leaderSubscribe: function (quizKey, cb) {
        return dbMod.onValue(dbMod.ref(db, 'leaderboard/' + quizKey), function (snap) {
          cb(snap.exists() ? snap.val() : null);
        }, function (err) { console.warn('랭킹 수신 오류', err); cb(null, err); });
      },
      leaderSet: function (quizKey, nameKey, entry) {
        return dbMod.set(dbMod.ref(db, 'leaderboard/' + quizKey + '/' + nameKey), entry);
      },
    };
  }

  function initAdapter() {
    const cfg = window.FIREBASE_CONFIG;
    stubFallback();
    if (cfg && cfg.apiKey && cfg.databaseURL) {
      return createFirebaseAdapter(cfg).then(function (a) {
        adapter = a; adapterMode = 'firebase'; updateConnBadge();
      }).catch(function (err) {
        console.warn('Firebase 연결 실패 → 로컬 데모 모드로 전환', err);
        adapter = new LocalAdapter(); adapterMode = 'local'; updateConnBadge();
      });
    }
    adapter = new LocalAdapter(); adapterMode = 'local'; updateConnBadge();
    return Promise.resolve();

    function stubFallback() { /* no-op (가독성을 위한 자리) */ }
  }

  function updateConnBadge() {
    const el = $('#conn-badge');
    if (!el) return;
    if (adapterMode === 'firebase') {
      el.textContent = '🟢 실시간 연결됨';
      el.className = 'conn-badge online';
      el.title = 'Firebase Realtime Database와 연결되어 있어요. 여러 기기가 실시간으로 동기화돼요.';
    } else {
      el.textContent = '🧪 로컬 데모 모드';
      el.className = 'conn-badge local';
      el.title = '이 브라우저의 탭끼리 연결돼요. firebase-config.js를 채우면 여러 기기가 실시간으로 연결돼요.';
    }
  }

  /* ───────────────────────── 화면 전환 ───────────────────────── */
  function showScreen(name) {
    currentScreen = name;
    $$('.screen').forEach(function (s) { s.classList.toggle('active', s.id === 'screen-' + name); });
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
    if (name !== 'teacher') dismissPresentOverlay();
    syncRoomPinBar();
    syncPresentHelper();
  }

  async function handleGo(target) {
    const ok = await leaveCurrentScreen(target);
    if (!ok) return;
    if (target === 'teacher') await enterTeacher();
    else if (target === 'student') enterStudentJoin();
    else if (target === 'solo') enterSolo();
    else if (target === 'editor') enterEditor();
    else goHome();
  }

  async function leaveCurrentScreen(next) {
    if (currentScreen === 'teacher' && T.pin) {
      if (next !== 'teacher') {
        const ok = await confirmDialog({
          title: '수업 방을 닫을까요?',
          message: '지금 방을 닫고 이동하면 학생 화면도 함께 닫혀요.',
          okText: '방 닫고 이동', cancelText: '계속 수업하기',
        });
        if (!ok) return false;
        await closeTeacherRoom();
      }
    } else if (currentScreen === 'student' && S.phase === 'in') {
      const ok = await confirmDialog({
        title: '참가를 그만둘까요?',
        message: '퀴즈 화면에서 나가요.', okText: '나가기', cancelText: '계속 풀기',
      });
      if (!ok) return false;
      const inLobby = !!(S.room && S.room.meta && S.room.meta.state === 'lobby');
      leaveStudent(inLobby);
    } else if (currentScreen === 'editor') {
      flushEditorSave();
    }
    if (currentScreen === 'solo') stopSoloTimer();
    audio.setBgmAllowed(true);
    return true;
  }

  function goHome() {
    stopTeacherTimer();
    stopStudentTimer();
    stopSoloTimer();
    audio.setBgmAllowed(true);
    showScreen('home');
    renderHome();
  }

  /* ───────────────────────── 홈 ───────────────────────── */
  function bestKeyForQuiz() {
    return (state.quiz.title || 'quiz').trim() + '|' + state.quiz.questions.length;
  }
  function loadBests() {
    const b = readJson(localStorage.getItem(BEST_KEY));
    return (b && typeof b === 'object') ? b : {};
  }
  function getBest() { return loadBests()[bestKeyForQuiz()] || null; }
  function saveBest(entry) {
    const b = loadBests();
    b[bestKeyForQuiz()] = entry;
    try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch (e) {}
  }

  function renderHome() {
    renderHomeQuizInfo();
    renderLibraryPanel();
    mountSettings($('#home-settings'));
    const best = getBest();
    const chip = $('#home-solo-best');
    if (chip) chip.textContent = (best && best.score > 0) ? ('🏆 최고 점수 ' + fmtNum(best.score) + '점') : '아직 기록이 없어요';
  }
  function renderHomeQuizInfo() {
    const el = $('#home-quiz-info');
    if (!el) return;
    const q = state.quiz;
    el.innerHTML = '<span class="qi-icon" aria-hidden="true">📚</span>' +
      '<span class="qi-text">현재 퀴즈 <b>' + esc(q.title || '제목 없음') + '</b> · ' + q.questions.length + '문제</span>' +
      '<button type="button" class="btn tiny soft" data-go="editor">✏️ 편집하기</button>';
  }

  /* ───────────────────────── 공용 렌더 조각 ───────────────────────── */
  function timerHTML() {
    return '<div class="timer-wrap" data-timer>' +
      '<div class="timer-track"><div class="timer-fill" data-timer-fill></div></div>' +
      '<div class="timer-num" data-timer-num>–</div></div>';
  }
  function updateTimerUI(root, remainMs, limitMs) {
    if (!root) return;
    const fill = root.querySelector('[data-timer-fill]');
    const num = root.querySelector('[data-timer-num]');
    const wrap = root.querySelector('[data-timer]');
    if (!fill || !num) return;
    const ratio = limitMs > 0 ? clamp(remainMs / limitMs, 0, 1) : 0;
    fill.style.transform = 'scaleX(' + ratio + ')';
    num.textContent = String(Math.max(0, Math.ceil(remainMs / 1000)));
    if (wrap) {
      wrap.classList.toggle('warn', ratio <= 0.4 && ratio > 0.2);
      wrap.classList.toggle('danger', ratio <= 0.2);
    }
  }

  function choicesHTML(q, opts) {
    const o = opts || {};
    const interactive = !!o.interactive;
    const answered = !!o.answered;
    const selected = (o.selected == null) ? null : Number(o.selected);
    const showCorrect = !!o.showCorrect;
    const disabled = !!o.disabled;
    const locked = !!o.locked; // v1.1: 설명 시간 등에서 잠긴 상태
    const isOx = q.type === 'ox';
    const styles = isOx ? OX_STYLES : CHOICE_STYLES;
    const n = isOx ? 2 : ((q.options && q.options.length >= 5) ? 5 : 4);
    const tag = interactive ? 'button' : 'div';
    let html = '';
    for (let i = 0; i < n; i++) {
      const st = styles[i];
      const text = isOx ? (i === 0 ? 'O' : 'X') : ((q.options && q.options[i]) || '');
      const cls = ['answer-tile', st.cls];
      if (isOx) cls.push('ox-tile');
      if (selected === i) cls.push('selected');
      if (showCorrect && q.correctIndex === i) cls.push('correct');
      if (showCorrect && selected === i && q.correctIndex !== i) cls.push('wrong');
      if (locked) cls.push('locked');
      if (!interactive) cls.push('static');
      let attrs = '';
      if (interactive) attrs = ' type="button" data-choice="' + i + '"' + ((answered || disabled || locked) ? ' disabled' : '');
      // v1.8: OX형은 중복 괄호 표기를 없애고 큰 O / X 한 글자만 크게 보여 줘요
      html += '<' + tag + ' class="' + cls.join(' ') + '"' + attrs + (isOx ? ' aria-label="' + (i === 0 ? 'O 맞다' : 'X 아니다') + '"' : '') + '>' +
        (isOx
          ? '<span class="ox-mark" aria-hidden="true">' + st.shape + '</span>'
          : '<span class="shape" aria-hidden="true">' + st.shape + '</span><span class="opt-text">' + esc(text) + '</span>') +
        '</' + tag + '>';
    }
    return '<div class="answers ' + (isOx ? 'ox-grid' : ('choice-grid' + (n === 5 ? ' five' : ''))) + '">' + html + '</div>';
  }

  /* ── v1.2: 유형별 답안 영역 ── */
  function presentBannerHTML(q, opts) {
    const o = opts || {};
    const txt = o.mode === 'student'
      ? '💬 친구들과 이야기를 나눠 보세요!'
      : (o.mode === 'solo' ? '💬 생각을 정리해 보세요. 정답이나 점수가 없는 문제예요.' : '💬 발표 · 토의 시간 — 정답이나 점수가 없는 문제예요.');
    return '<div class="present-area"><div class="present-banner">' + txt + '</div></div>';
  }

  function matchBoardHTML(q, opts) {
    const o = opts || {};
    const pairs = q.pairs || [];
    const n = pairs.length;
    const rightOrder = deriveShuffledIndices(n, (q.id || 'q') + '|match');
    const interactive = !!o.interactive;
    const locked = !!o.locked;
    const answered = !!o.answered;
    const disabled = !interactive || locked || answered;
    const draft = Array.isArray(o.match) ? o.match : [];
    const active = (o.matchActive == null) ? null : Number(o.matchActive);
    const tag = (interactive && !locked) ? 'button' : 'div';
    const attrsBase = tag === 'button' ? ' type="button"' : '';
    let leftHtml = '', rightHtml = '';

    pairs.forEach(function (p, i) {
      const assigned = (draft[i] != null) ? Number(draft[i]) : null;
      const color = MATCH_COLORS[i % MATCH_COLORS.length];
      const cls = ['match-item', 'left-item'];
      if (assigned != null) cls.push('connected');
      if (active === i && assigned == null) cls.push('active');
      if (disabled) cls.push('locked');
      leftHtml += '<' + tag + ' class="' + cls.join(' ') + '"' + attrsBase + ' data-left-index="' + i + '"' +
        (assigned != null ? ' data-connect="' + assigned + '" style="--mc:' + color + '"' : '') +
        (disabled ? ' disabled' : '') + '>' +
        '<span class="match-text">' + esc(p.left) + '</span>' +
        (assigned != null ? '<span class="match-badge" style="background:' + color + '">' + (i + 1) + '</span>' : '') +
        '</' + tag + '>';
    });

    rightOrder.forEach(function (j) {
      const owner = draft.indexOf(j);
      const color = owner >= 0 ? MATCH_COLORS[owner % MATCH_COLORS.length] : '';
      const cls = ['match-item', 'right-item'];
      if (owner >= 0) cls.push('connected');
      if (disabled) cls.push('locked');
      rightHtml += '<' + tag + ' class="' + cls.join(' ') + '"' + attrsBase + ' data-right-index="' + j + '"' +
        (owner >= 0 ? ' data-owner="' + owner + '" style="--mc:' + color + '"' : '') +
        (disabled ? ' disabled' : '') + '>' +
        '<span class="match-text">' + esc(pairs[j].right) + '</span>' +
        (owner >= 0 ? '<span class="match-badge" style="background:' + color + '">' + (owner + 1) + '</span>' : '') +
        '</' + tag + '>';
    });

    const allConnected = n > 0 && pairs.every(function (p, i) { return draft[i] != null; });
    return '<div class="match-area">' +
      '<div class="match-board" data-match-board>' +
      '<svg class="match-lines" aria-hidden="true"></svg>' +
      '<div class="match-col match-col-left"><div class="match-col-title">왼쪽</div>' + leftHtml + '</div>' +
      '<div class="match-col match-col-right"><div class="match-col-title">오른쪽</div>' + rightHtml + '</div>' +
      '</div>' +
      '<p class="answer-hint">왼쪽 → 오른쪽 순서로 눌러 짝을 지어 보세요. 연결된 항목을 누르면 다시 지을 수 있어요.</p>' +
      ((interactive && !locked && !answered)
        ? '<button type="button" class="btn primary block answer-submit" id="btn-answer-submit" data-submit-answer' + (allConnected ? '' : ' disabled') + '>제출하기</button>'
        : '') +
      '</div>';
  }

  // v1.4: 선잇기형 짝별 피드백 (학생 피드백 · 교사 결과 화면 공용)
  function matchReviewHTML(q, ans) {
    const rows = matchPairReview(q, ans);
    const okCount = rows.filter(function (r) { return r.ok; }).length;
    return '<div class="match-review card" data-match-review>' +
      '<div class="match-review-head"><span class="card-label">🔗 짝별 결과</span>' +
      '<span class="match-review-score">' + okCount + ' / ' + rows.length + '쌍 정답</span></div>' +
      '<ul class="match-review-list">' + rows.map(function (r) {
        return '<li class="match-review-row ' + (r.ok ? 'ok' : 'bad') + '" data-pair-index="' + r.index + '">' +
          '<span class="mr-mark" aria-hidden="true">' + (r.ok ? '✓' : '✗') + '</span>' +
          '<span class="mr-left">' + esc(r.left) + '</span>' +
          '<span class="mr-arrow" aria-hidden="true">→</span>' +
          '<span class="mr-right">' + (r.chosen ? esc(r.chosen) : '연결 안 함') + '</span>' +
          (!r.ok ? '<span class="mr-correct">정답: ' + esc(r.right) + '</span>' : '') +
          '</li>';
      }).join('') + '</ul></div>';
  }
  function matchDistReviewHTML(q, entries) {
    const pairs = (q && Array.isArray(q.pairs)) ? q.pairs : [];
    const n = entries.length;
    const pairRows = pairs.map(function (p, i) {
      let cnt = 0;
      entries.forEach(function (e) {
        const m = (e.a && Array.isArray(e.a.match)) ? e.a.match : [];
        if (m[i] != null && Number(m[i]) === i) cnt++;
      });
      return { left: p.left, right: p.right, cnt: cnt };
    });
    const personRows = entries.slice().sort(function (a, b) {
      const ac = Number(a.a && a.a.matchCorrect != null ? a.a.matchCorrect : matchPairStats(q, a.a).correct);
      const bc = Number(b.a && b.a.matchCorrect != null ? b.a.matchCorrect : matchPairStats(q, b.a).correct);
      const ap = Number(a.a && a.a.gained) || 0;
      const bp = Number(b.a && b.a.gained) || 0;
      return bc - ac || bp - ap || String(a.name).localeCompare(String(b.name), 'ko');
    }).map(function (e) {
      const st = matchPairStats(q, e.a);
      const cp = (e.a && e.a.matchCorrect != null) ? Number(e.a.matchCorrect) : st.correct;
      const tp = (e.a && e.a.matchTotal != null) ? Number(e.a.matchTotal) : st.total;
      const partial = cp > 0 && cp < tp;
      const mark = cp === tp ? '✓' : (cp > 0 ? '△' : '✗');
      const cls = cp === tp ? 'ok' : (cp > 0 ? 'part' : 'bad');
      const pairsHtml = matchPairReview(q, e.a).map(function (r) {
        return '<span class="md-pair ' + (r.ok ? 'ok' : 'bad') + '" title="' + esc(r.left + ' → ' + (r.chosen || '연결 안 함')) + '">' + (r.ok ? '✓' : '✗') + '</span>';
      }).join('');
      const pts = Number(e.a && e.a.gained) || 0;
      const scoreText = cp === tp ? ('+' + fmtNum(pts) + '점') : (partial ? ('+' + fmtNum(pts) + '점 (부분 점수)') : '0점');
      return '<li class="md-person ' + cls + '" data-md-pid="' + esc(e.pid) + '">' +
        '<span class="md-mark" aria-hidden="true">' + mark + '</span>' +
        '<span class="md-name">' + esc(e.name) + '</span>' +
        '<span class="md-score">' + cp + '/' + tp + '쌍</span>' +
        '<span class="md-pairs">' + pairsHtml + '</span>' +
        '<span class="md-pts">' + esc(scoreText) + '</span></li>';
    }).join('');
    return '<div class="dist-match card" data-match-dist>' +
      '<div class="card-head-row"><span class="card-label">🔗 짝별 정답률</span><span class="pill-soft">' + n + '명 응답</span></div>' +
      '<ul class="dist-match-pairs">' + pairRows.map(function (r, i) {
        const pct = n ? Math.round(r.cnt / n * 100) : 0;
        return '<li class="dm-pair-row"><span class="dm-pair-label">' + (i + 1) + '. ' + esc(r.left) + ' – ' + esc(r.right) + '</span>' +
          '<span class="dm-pair-count">' + r.cnt + '/' + n + '명 <small>' + pct + '%</small></span></li>';
      }).join('') + '</ul>' +
      (personRows ? '<div class="card-head-row md-people-head"><span class="card-label">👥 친구별 결과</span></div><ul class="dist-match-people">' + personRows + '</ul>' : '') +
      '</div>';
  }

  function orderBoardHTML(q, opts) {
    const o = opts || {};
    const items = q.items || [];
    const n = items.length;
    const display = deriveShuffledIndices(n, (q.id || 'q') + '|order');
    const interactive = !!o.interactive;
    const locked = !!o.locked;
    const answered = !!o.answered;
    const disabled = !interactive || locked || answered;
    const draft = Array.isArray(o.order) ? o.order : [];
    const tag = (interactive && !locked) ? 'button' : 'div';
    const attrsBase = tag === 'button' ? ' type="button"' : '';
    let html = '';
    display.forEach(function (idx) {
      const pos = draft.indexOf(idx);
      const cls = ['order-item'];
      if (pos >= 0) cls.push('numbered');
      if (disabled) cls.push('locked');
      html += '<' + tag + ' class="' + cls.join(' ') + '"' + attrsBase + ' data-item-index="' + idx + '"' + (disabled ? ' disabled' : '') + '>' +
        '<span class="order-num" aria-hidden="true">' + (pos >= 0 ? (pos + 1) : '') + '</span>' +
        '<span class="order-text">' + esc(items[idx]) + '</span>' +
        '</' + tag + '>';
    });
    const allPicked = n > 0 && draft.length === n;
    return '<div class="order-area">' +
      '<div class="order-board" data-order-board>' + html + '</div>' +
      '<p class="answer-hint">순서대로 눌러 1, 2, 3… 번호를 붙이고 [제출하기]를 눌러 주세요. 번호가 붙은 항목을 다시 누르면 취소되고 남은 번호가 다시 매겨져요.</p>' +
      ((interactive && !locked && !answered)
        ? '<button type="button" class="btn primary block answer-submit" id="btn-answer-submit" data-submit-answer' + (allPicked ? '' : ' disabled') + '>제출하기</button>'
        : '') +
      '</div>';
  }

  function textAnswerHTML(q, opts) {
    const o = opts || {};
    const interactive = !!o.interactive;
    const locked = !!o.locked;
    const answered = !!o.answered;
    const disabled = !interactive || locked || answered;
    const value = (answered && o.answerText != null) ? String(o.answerText) : String(o.text == null ? '' : o.text);
    const showHint = (o.mode === 'student' || o.mode === 'solo');
    return '<div class="text-answer-area">' +
      '<input type="text" id="answer-text-input" class="input answer-text-input" maxlength="80" autocomplete="off" spellcheck="false" placeholder="여기에 답을 입력해요" value="' + esc(value) + '"' + (disabled ? ' disabled' : '') + '>' +
      ((interactive && !locked && !answered)
        ? '<button type="button" class="btn primary block answer-submit" id="btn-answer-submit" data-submit-answer' + (value.trim() ? '' : ' disabled') + '>제출하기</button>'
        : '') +
      (showHint ? '<p class="answer-hint">' + (q.type === 'blank' ? '□ 안에 들어갈 말을 써 보세요. 정답이 여러 가지면 어느 하나만 써도 맞아요!' : '정답이 여러 가지면 그중 하나만 써도 맞아요!') + '</p>' : '') +
      '</div>';
  }

  function answerAreaHTML(q, opts) {
    if (!q) return '';
    if (q.type === 'choice' || q.type === 'ox') return choicesHTML(q, opts);
    if (q.type === 'present') return presentBannerHTML(q, opts);
    if (q.type === 'match') return matchBoardHTML(q, opts);
    if (q.type === 'order') return orderBoardHTML(q, opts);
    if (q.type === 'short' || q.type === 'blank') return textAnswerHTML(q, opts);
    return '';
  }

  function drawMatchLines(scope) {
    $$('.match-board', scope || document).forEach(function (board) {
      const svg = board.querySelector('.match-lines');
      if (!svg) return;
      const br = board.getBoundingClientRect();
      if (!br.width || !br.height) return;
      svg.setAttribute('viewBox', '0 0 ' + br.width + ' ' + br.height);
      let html = '';
      $$('.match-item.left-item[data-connect]', board).forEach(function (l) {
        const j = l.dataset.connect;
        const r = board.querySelector('.match-item.right-item[data-right-index="' + j + '"]');
        if (!r) return;
        const lr = l.getBoundingClientRect();
        const rr = r.getBoundingClientRect();
        const x1 = lr.right - br.left, y1 = lr.top + lr.height / 2 - br.top;
        const x2 = rr.left - br.left, y2 = rr.top + rr.height / 2 - br.top;
        const mx = (x1 + x2) / 2;
        const color = MATCH_COLORS[(Number(l.dataset.leftIndex) || 0) % MATCH_COLORS.length];
        html += '<path d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' C' + mx.toFixed(1) + ' ' + y1.toFixed(1) + ' ' + mx.toFixed(1) + ' ' + y2.toFixed(1) + ' ' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '" fill="none" stroke="' + color + '" stroke-width="4" stroke-linecap="round"/>';
      });
      svg.innerHTML = html;
    });
  }

  function questionCardHTML(q, compact) {
    const media = mediaHTML(q.image, q.youtubeUrl, q.youtubeStart, q.youtubeEnd);
    return '<div class="q-card' + (compact ? ' compact' : '') + '" data-qtype="' + esc(q.type) + '">' +
      '<h2 class="q-prompt">' + (q.type === 'blank' ? blankPromptHTML(q) : esc(q.prompt)) + '</h2>' +
      (media ? '<div class="q-media">' + media + '</div>' : '') +
      '</div>';
  }

  function answerStyleFor(q) {
    if (q.type === 'ox') return OX_STYLES[q.correctIndex] || OX_STYLES[0];
    if (q.type === 'choice') return CHOICE_STYLES[q.correctIndex] || CHOICE_STYLES[0];
    return { shape: '✓', cls: 'c-answer' };
  }

  function explanationCardHTML(q) {
    const media = mediaHTML(q.explanationImage, q.explanationYoutubeUrl, q.explanationYoutubeStart, q.explanationYoutubeEnd);
    const text = q.explanation ? esc(q.explanation) : '<span class="muted">해설이 없어요.</span>';
    let answerLine = '';
    if (q.type === 'present') {
      answerLine = '<div class="exp-answer-line"><span class="card-label">발표 · 토의</span>' +
        '<span class="answer-chip c-answer">💬 정답 없음</span></div>';
    } else {
      const st = answerStyleFor(q);
      answerLine = '<div class="exp-answer-line"><span class="card-label">정답</span>' +
        '<span class="answer-chip ' + st.cls + '"><span class="chip-num" aria-hidden="true">' + st.shape + '</span>' + esc(correctAnswerLabel(q)) + '</span></div>';
    }
    const promptBlock = q.type === 'blank'
      ? '<p style="font-size:15px;font-weight:700;color:var(--ink-2);line-height:1.55;white-space:pre-wrap">' + esc(transformBlankPrompt(q.prompt)) + '</p>' +
        '<p class="blank-filled">✅ ' + esc(filledBlankText(q)) + '</p>'
      : '<p style="font-size:15px;font-weight:700;color:var(--ink-2);line-height:1.55;white-space:pre-wrap">' + esc(q.prompt) + '</p>';
    return '<div class="card exp-card">' +
      answerLine +
      promptBlock +
      '<h3 class="exp-title">💡 해설</h3>' +
      '<p class="exp-text">' + text + '</p>' +
      (media ? '<div class="exp-media">' + media + '</div>' : '') +
      '</div>';
  }

  function expAnswerCardHTML(q, styles) {
    if (q.type === 'present') {
      return '<div class="exp-answer-card present-card">' +
        '<div class="card-label">발표 · 토의</div>' +
        '<div class="answer-reveal"><span class="shape" aria-hidden="true">💬</span><span class="opt-text">정답이 없는 발표형 문제예요</span></div>' +
        '<div class="exp-prompt-small"><b>문제</b>' + esc(q.prompt) + '</div></div>';
    }
    const st = answerStyleFor(q);
    return '<div class="exp-answer-card ' + st.cls + '">' +
      '<div class="card-label">정답</div>' +
      '<div class="answer-reveal"><span class="shape" aria-hidden="true">' + st.shape + '</span><span class="opt-text">' + esc(correctAnswerLabel(q)) + '</span></div>' +
      (q.type === 'blank'
        ? '<div class="exp-prompt-small"><b>문제</b>' + esc(transformBlankPrompt(q.prompt)) + '</div>' +
          '<div class="blank-filled exp-blank-filled">✅ ' + esc(filledBlankText(q)) + '</div>'
        : '<div class="exp-prompt-small"><b>문제</b>' + esc(q.prompt) + '</div>') +
      '</div>';
  }

  function computeRanking(players) {
    const arr = Object.values(players || {}).map(function (p) {
      return {
        id: p.id || '',
        name: p.name || '이름 없음',
        score: Number(p.score) || 0,
        correctCount: Number(p.correctCount) || 0,
        joinedAt: Number(p.joinedAt) || 0,
      };
    });
    arr.sort(function (a, b) {
      return (b.score - a.score) || (b.correctCount - a.correctCount) || a.name.localeCompare(b.name, 'ko');
    });
    return arr;
  }

  /* ═════════════════════════ v1.5: 게임 모드 공통 도우미 ═════════════════════════ */
  // 교사 시작 화면 모드: 'class'(수업용 · 기본) | 'race'(스피드 레이스) | 'team'(팀 파워업)
  function normalizeTeacherMode(mode) {
    return (mode === 'race' || mode === 'team') ? mode : 'class';
  }
  function teacherModeLabel(mode) {
    const m = normalizeTeacherMode(mode);
    if (m === 'race') return '🤖 로봇탈출 레이스';
    if (m === 'team') return '팀 파워업';
    return '수업용';
  }
  // v1.5: 게임 모드에서도 발표형(present)은 자동 제외 — 혼자 반복(buildSoloQuestions)과 같은 필터를 재사용해요.
  function buildGameQuestions(questions, opts) {
    return buildSoloQuestions(questions, opts);
  }
  function buildModeQuestions(questions, mode, opts) {
    if (normalizeTeacherMode(mode) === 'class') return buildActiveQuestions(questions, opts || {});
    return buildGameQuestions(questions, opts || {});
  }
  // 퀴즈의 발표형 개수와 실제 진행 문항 수 (대기실 안내 배지용)
  function quizModeInfo(questions, mode) {
    const list = Array.isArray(questions) ? questions : [];
    const total = list.length;
    const presentCount = list.filter(function (q) { return q && q.type === 'present'; }).length;
    const m = normalizeTeacherMode(mode);
    const actual = (m === 'class') ? total : (total - presentCount);
    return { mode: m, total: total, presentCount: presentCount, actual: actual, excluded: (m === 'class') ? 0 : presentCount };
  }

  /* ── ① 스피드 레이스 (보물섬 테마) ── */
  // 이동 칸 = 시간 가중 점수 비율(0~1) × 25% (최소 5%) → 선잇기 부분 점수(match)도 비례해서 이동!
  function raceBaseMove(gained, points) {
    const p = Number(points) || 0;
    const g = Number(gained) || 0;
    if (p <= 0 || g <= 0) return 0;
    const ratio = clamp(g / p, 0, 1);
    return Math.max(RACE_MIN_MOVE, Math.round(ratio * RACE_MAX_MOVE));
  }
  // 이번 이동이 부스터 타일(30%·60%)을 밟거나 지나가면 그 타일 위치를 돌려줘요
  function raceBoosterTileHit(prevPos, endPos, tiles) {
    const list = tiles || RACE_BOOSTER_TILES;
    for (let i = 0; i < list.length; i++) {
      if (prevPos < list[i] && endPos >= list[i]) return list[i];
    }
    return null;
  }
  // 한 문제의 레이스 이동 계산 (순수 함수)
  // opts: { prevPos, gained, points, autoBoost, tiles }
  function computeRaceMove(opts) {
    const o = opts || {};
    const prevPos = clamp(Number(o.prevPos) || 0, 0, RACE_FINISH);
    const base = raceBaseMove(o.gained, o.points);
    const tile = (base > 0) ? raceBoosterTileHit(prevPos, prevPos + base, o.tiles || RACE_BOOSTER_TILES) : null;
    const auto = !!o.autoBoost && base > 0;
    let mult = 1, boost = '';
    if (tile !== null) { mult = 2; boost = 'tile'; }
    if (auto) { mult = 2; boost = (tile !== null) ? 'both' : 'auto'; } // 부스터는 겹쳐도 최대 2배
    const move = (base > 0) ? base * mult : 0;
    const pos = Math.min(RACE_FINISH, prevPos + move);
    return { prevPos: prevPos, base: base, move: pos - prevPos, pos: pos, boost: boost, tile: tile, auto: auto, finished: pos >= RACE_FINISH };
  }
  // beforeQ 문제 이전까지의 이동 위치 (기록 rec.pos 기준)
  function racePositionsBefore(room, beforeQ) {
    const out = {};
    const players = (room && room.players) || {};
    Object.keys(players).forEach(function (pid) {
      let pos = 0;
      const answers = (players[pid] && players[pid].answers) || {};
      Object.keys(answers).forEach(function (qi) {
        if (Number(qi) >= beforeQ) return;
        const rec = answers[qi];
        if (rec && typeof rec.pos === 'number' && rec.pos > pos) pos = rec.pos;
      });
      out[pid] = Math.min(RACE_FINISH, pos);
    });
    return out;
  }
  // 역전 장치: 매 3문제(4번째·7번째…) 시작 때 뒤처진 절반에게 자동 부스터(다음 정답 2배 이동)
  function raceAutoBoostSet(room, qIndex) {
    const set = {};
    const q = Number(qIndex) || 0;
    if (q <= 0 || q % RACE_AUTOBOOST_EVERY !== 0) return set;
    const positions = racePositionsBefore(room, q);
    const ids = Object.keys(positions);
    if (ids.length < 2) return set;
    const bottomCount = Math.floor(ids.length / 2);
    if (bottomCount < 1) return set;
    const sorted = ids.slice().sort(function (a, b) {
      return (positions[a] - positions[b]) || String(a).localeCompare(String(b));
    });
    sorted.slice(0, bottomCount).forEach(function (pid) { set[pid] = true; });
    return set;
  }
  // 방 전체의 레이스 현황 (트랙 · 시상식용)
  function computeRaceState(room) {
    const players = (room && room.players) || {};
    const meta = (room && room.meta) || {};
    const curQ = Number(meta.qIndex) || 0;
    const live = (meta.state === 'question' || meta.state === 'intro');
    const autoSet = live ? raceAutoBoostSet(room, curQ) : {};
    const list = Object.keys(players).map(function (pid) {
      const p = players[pid] || {};
      const answers = p.answers || {};
      let pos = 0, finishQ = null, finishMs = 0, tilesHit = 0, autoUsed = 0;
      Object.keys(answers).forEach(function (qi) {
        const rec = answers[qi];
        if (!rec) return;
        const n = Number(qi);
        if (typeof rec.pos === 'number') {
          if (rec.pos > pos) pos = rec.pos;
          if (rec.pos >= RACE_FINISH && finishQ === null) { finishQ = n; finishMs = Number(rec.ms) || 0; }
        }
        if (rec.boost === 'tile' || rec.boost === 'both') tilesHit++;
        if (rec.boost === 'auto' || rec.boost === 'both') autoUsed++;
      });
      pos = Math.min(RACE_FINISH, pos);
      return {
        id: pid, name: p.name || '친구', pos: pos, finished: pos >= RACE_FINISH,
        finishQ: finishQ, finishMs: finishMs, autoBoost: !!autoSet[pid],
        tilesHit: tilesHit, autoUsed: autoUsed, score: Number(p.score) || 0,
      };
    });
    const ranking = list.slice().sort(function (a, b) {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished && b.finished) {
        return ((a.finishQ || 0) - (b.finishQ || 0)) || ((a.finishMs || 0) - (b.finishMs || 0)) || a.name.localeCompare(b.name, 'ko');
      }
      return (b.pos - a.pos) || (b.score - a.score) || a.name.localeCompare(b.name, 'ko');
    });
    const winners = ranking.filter(function (r) { return r.finished; });
    return { players: list, ranking: ranking, winner: winners.length ? winners[0] : null, finishedCount: winners.length, autoSet: autoSet };
  }
  function raceTrackInnerHTML(room) {
    const rs = computeRaceState(room);
    const rows = rs.ranking;
    const winner = rs.winner;
    const head = '<div class="race-head">' +
      '<span class="race-title">🏴‍☠️ 스피드 레이스 · 보물섬</span>' +
      '<span class="race-legend"><span class="race-legend-tile">⚡</span> 부스터 타일 30%·60% → 2배 이동</span>' +
      (winner
        ? '<span class="race-winner-banner" id="race-winner">🏆 ' + esc(winner.name) + ' 첫 도착!</span>'
        : '<span class="race-hint-line">정답 → 앞으로! 부분 점수는 비례 이동</span>') +
      '</div>';
    const lanes = rows.map(function (r, i) {
      const pos = clamp(r.pos, 0, RACE_FINISH);
      const color = avatarColor(r.name);
      return '<div class="race-lane" data-race-pid="' + esc(r.id) + '" data-race-pos="' + pos + '" data-race-rank="' + (i + 1) + '">' +
        '<div class="race-lane-head">' +
        '<span class="race-rank">' + (i + 1) + '</span>' +
        '<i class="avatar sm" style="background:' + color + '" aria-hidden="true">' + esc(initialOf(r.name)) + '</i>' +
        '<span class="race-name">' + esc(r.name) + '</span>' +
        (r.autoBoost ? '<span class="race-badge auto">🚀 자동 부스터</span>' : '') +
        (r.finished ? '<span class="race-badge finish">🏁 도착</span>' : '') +
        (r.tilesHit ? '<span class="race-badge tile" title="부스터 타일 ' + r.tilesHit + '번">⚡' + r.tilesHit + '</span>' : '') +
        '<span class="race-pct">' + pos + '%</span>' +
        '</div>' +
        '<div class="race-lane-track">' +
        '<div class="race-lane-fill" style="width:' + pos + '%"></div>' +
        '<span class="race-tile" style="left:30%" title="부스터 타일 30%">⚡</span>' +
        '<span class="race-tile" style="left:60%" title="부스터 타일 60%">⚡</span>' +
        '<span class="race-flag" aria-hidden="true">🏴‍☠️</span>' +
        '<span class="race-runner" style="left:calc((100% - 30px) * ' + (pos / 100).toFixed(3) + '); background:' + color + '">' + esc(initialOf(r.name)) + '</span>' +
        '</div>' +
        '</div>';
    }).join('');
    return head + '<div class="race-lanes">' + lanes + '</div>';
  }
  function raceTrackHTML(room) {
    if (!Object.keys((room && room.players) || {}).length) return '';
    return '<div class="race-track" id="race-track" role="status" aria-label="보물섬 스피드 레이스 트랙">' + raceTrackInnerHTML(room) + '</div>';
  }

  /* ═════════════════════════ v1.8: 🤖 로봇탈출 레이스 ═════════════════════════ */
  // 5문항 이하 → 없음 · 10문항 미만 → 중간 1회 · 10문항 이상 → 5·10·15번 문제 직후(최대 3회)
  function raceV18LaserAfter(total) {
    const n = Number(total) || 0;
    if (n <= 5) return [];
    if (n < 10) return [Math.floor(n / 2)];
    const out = [];
    for (let k = 5; k <= n; k += 5) { out.push(k); if (out.length >= 3) break; }
    return out;
  }
  function raceV18MiniKey(kind, qIndex) { return (kind === 'laser' ? 'l' : 'c') + (Number(qIndex) || 0); }
  // 레이저 계획(발사 3회): 각 발사마다 안전한 레인 하나 — 나머지 두 레인에 빨간 예고선 → 레이저 발사
  function raceV18LaserPlan(seed) {
    const rnd = mulberry32(hashStr('laser|' + (Number(seed) || 0)));
    const shots = [];
    let prevSafe = -1;
    for (let i = 0; i < LASER_SHOTS; i++) {
      let safe = Math.floor(rnd() * LASER_LANES) % LASER_LANES;
      if (safe === prevSafe) safe = (safe + 1 + Math.floor(rnd() * (LASER_LANES - 1))) % LASER_LANES;
      prevSafe = safe;
      const base = LASER_LEAD_MS + i * LASER_CYCLE_MS;
      shots.push({ safe: safe, warnStart: base, fireStart: base + LASER_WARN_MS, fireEnd: base + LASER_WARN_MS + LASER_FIRE_MS });
    }
    return shots;
  }
  // 현재 위치 기준 하위 20% (최소 1명) — 결정적(같은 데이터 → 같은 결과)
  function raceV18BottomSet(posMap, playersObj) {
    const ids = Object.keys(playersObj || {});
    const n = ids.length;
    const out = {};
    if (!n) return out;
    const sorted = ids.slice().sort(function (a, b) {
      return ((Number(posMap[a]) || 0) - (Number(posMap[b]) || 0)) || ((Number(playersObj[a] && playersObj[a].score) || 0) - (Number(playersObj[b] && playersObj[b].score) || 0)) || String(a).localeCompare(String(b));
    });
    const k = Math.max(1, Math.floor(n * BOTTOM_RATIO));
    sorted.slice(0, k).forEach(function (pid) { out[pid] = true; });
    return out;
  }
  function raceV18RobotPos(meta) {
    const total = Math.max(1, Number(meta && meta.total) || 1);
    const q = clamp(Number(meta && meta.qIndex) || 0, 0, total - 1);
    let p = Math.round(((q + 0.35) / total) * RACE_V18_ROBOT_SPAN);
    if (q >= total - 1) p += Math.round(RACE_V18_SPURT * 0.6);
    if (meta && meta.state === 'minigame' && Number(meta.miniQ) >= total - 1) p += Math.round(RACE_V18_SPURT * 0.4);
    return clamp(p, 0, 92);
  }
  // 레이스 전체 현황 — 정답 기록 + 미니게임 기록(코인·레이저)만으로 계산 (추가 write 없음)
  function computeRaceV18(room) {
    const playersObj = (room && room.players) || {};
    const meta = (room && room.meta) || {};
    const qs = (room && room.quiz && room.quiz.questions) || [];
    const total = Number(meta.total) || qs.length || 0;
    const ids = Object.keys(playersObj);
    const pos = {}, info = {};
    ids.forEach(function (pid) {
      pos[pid] = 0;
      info[pid] = { coins: 0, doubled: false, laserDodged: 0, laserHit: 0, shieldUsed: false, rocketCount: 0, goldenCount: 0, coinBoost: 0, laserBoost: 0 };
    });
    const mini = (room && room.mini) || {};
    const answerAt = function (pid, q) { const p = playersObj[pid] || {}; return (p.answers && p.answers[q]) || null; };
    let lastGradedQ = -1;
    ids.forEach(function (pid) {
      const ans = (playersObj[pid] && playersObj[pid].answers) || {};
      Object.keys(ans).forEach(function (qi) {
        const rec = ans[qi];
        if (rec && rec.correct !== undefined && rec.correct !== null) { const n = Number(qi); if (n > lastGradedQ) lastGradedQ = n; }
      });
    });
    const rounds = [];
    // v1.8: 역전 보상은 '예약(pending)' 방식 — 하위 20%(최소 1명)가 된 학생이
    //  다음 번 정답(🚀 로켓 +12%) · 다음 코인 러너(🪙 코인 2배) · 다음 레이저(🛡 방어막 1회) 때
    //  실제로 받을 수 있게 보관해요. 오답으로 끝난 라운드의 코인 2배가 그냥 사라지지 않아요.
    //  (정답 채점 직후 순위로 정하고, 답안이 들어오는 순서에 따라 흔들리지 않아요. 1번 문제 전에는 보상 없음)
    const scoreBefore = {};
    const pend = {};
    ids.forEach(function (pid) { scoreBefore[pid] = 0; pend[pid] = { rocket: false, golden: false, coin2x: false, shield: false }; });
    const scoreSnapshot = function () {
      const fake = {};
      ids.forEach(function (pid) { fake[pid] = { score: scoreBefore[pid] }; });
      return fake;
    };
    for (let q = 0; q < total; q++) {
      const detail = { q: q, moves: {}, coins: {}, laser: {}, bottomAfter: {}, rewards: {}, pending: {}, coinPending: {}, shieldPending: {} };
      const qq = qs[q] || {};
      ids.forEach(function (pid) {
        const rec = answerAt(pid, q);
        if (!rec || rec.correct === undefined || rec.correct === null) return;
        const correct = rec.correct === true;
        const gained = Number(rec.gained) || 0;
        const base = correct ? raceBaseMove(gained, qq.points) : 0;
        let extra = 0;
        const tags = [];
        if (correct) {
          if (pend[pid].rocket) { extra += ROCKET_BOOST; tags.push('rocket'); info[pid].rocketCount++; }
          if (pend[pid].golden) { extra += GOLDEN_JUMP; tags.push('golden'); info[pid].goldenCount++; }
          pend[pid].rocket = false; pend[pid].golden = false;
        }
        const before = pos[pid];
        pos[pid] = Math.min(RACE_FINISH, before + base + extra);
        scoreBefore[pid] += gained;
        detail.moves[pid] = { base: base, extra: extra, tags: tags, before: before, after: pos[pid], correct: correct, gained: gained };
      });
      // 황금 스프링은 '다음 문제'까지만 유효 (못 쓰면 만료)
      ids.forEach(function (pid) { pend[pid].golden = false; });
      // 정답 채점 직후 순위 → 하위 20%에게 다음 라운드 역전 보상 예약
      detail.bottomAfter = raceV18BottomSet(pos, scoreSnapshot());
      Object.keys(detail.bottomAfter).forEach(function (pid) {
        pend[pid].rocket = true; pend[pid].coin2x = true; pend[pid].shield = true;
        const rec = answerAt(pid, q);
        if (!rec || rec.correct !== true) pend[pid].golden = true;
      });
      detail.rewards = detail.bottomAfter;
      ids.forEach(function (pid) {
        detail.pending[pid] = { rocket: pend[pid].rocket, golden: pend[pid].golden, coin2x: pend[pid].coin2x, shield: pend[pid].shield };
        if (pend[pid].coin2x) detail.coinPending[pid] = true;
        if (pend[pid].shield) detail.shieldPending[pid] = true;
      });
      // ① 코인 러너 결과 — 코인 2배 예약이 있으면 이번 러너에서 ×2 (쓰면 소진)
      const coinMap = mini['c' + q] || {};
      ids.forEach(function (pid) {
        const m = parseMiniResult(coinMap[pid]);
        if (!m || m.kind !== 'coin') return;
        const coins = clamp(Math.round(Number(m.coins) || 0), 0, 60);
        const doubled = !!detail.coinPending[pid];
        if (doubled) pend[pid].coin2x = false;
        const boost = Math.min(COIN_MAX_BOOST, coins * (doubled ? 2 : 1) * COIN_BOOST_PER);
        pos[pid] = Math.min(RACE_FINISH, pos[pid] + boost);
        info[pid].coins += coins; info[pid].doubled = info[pid].doubled || doubled; info[pid].coinBoost += boost;
        detail.coins[pid] = { coins: coins, doubled: doubled, boost: boost, stunned: !!m.stunned };
      });
      // ② 3레인 레이저 피하기 결과 — 방어막 예약이 있으면 감전 1회 무효 (쓰면 소진)
      const laserMap = mini['l' + q] || {};
      ids.forEach(function (pid) {
        const m = parseMiniResult(laserMap[pid]);
        if (!m || m.kind !== 'laser') return;
        const dodged = clamp(Math.round(Number(m.dodged) || 0), 0, 3);
        const rawHit = clamp(Math.round(Number(m.hit) || 0), 0, 3);
        const shieldUsed = !!detail.shieldPending[pid] && rawHit > 0;
        if (shieldUsed) pend[pid].shield = false;
        const hit = shieldUsed ? rawHit - 1 : rawHit;
        const boost = dodged * LASER_BOOST_PER - hit * LASER_BOOST_PER;
        pos[pid] = Math.max(0, Math.min(RACE_FINISH, pos[pid] + boost));
        info[pid].laserDodged += dodged; info[pid].laserHit += hit; info[pid].shieldUsed = info[pid].shieldUsed || shieldUsed; info[pid].laserBoost += boost;
        detail.laser[pid] = { dodged: dodged, hit: hit, rawHit: rawHit, boost: boost, shield: shieldUsed };
      });
      rounds.push(detail);
    }
    const rewardDetail = lastGradedQ >= 0 ? rounds[lastGradedQ] : null;
    const rewards = rewardDetail ? rewardDetail.rewards : {};
    const players = ids.map(function (pid) {
      const p = playersObj[pid] || {};
      const ppos = clamp(Math.round(pos[pid]), 0, RACE_FINISH);
      return {
        id: pid, name: p.name || '친구', avatar: p.avatar || null, pos: ppos, finished: ppos >= RACE_FINISH,
        score: Number(p.score) || 0, correctCount: Number(p.correctCount) || 0,
        rocketNext: pend[pid].rocket, coin2x: pend[pid].coin2x, laserShield: pend[pid].shield, goldenNext: pend[pid].golden,
        coins: info[pid].coins, doubled: info[pid].doubled, laserDodged: info[pid].laserDodged, laserHit: info[pid].laserHit,
        rocketCount: info[pid].rocketCount, goldenCount: info[pid].goldenCount,
      };
    });
    const ranking = players.slice().sort(function (a, b) {
      return (b.pos - a.pos) || (b.score - a.score) || a.name.localeCompare(b.name, 'ko');
    });
    ranking.forEach(function (r, i) { r.rank = i + 1; });
    return { players: players, ranking: ranking, total: total, robotPos: raceV18RobotPos(meta), rewards: rewards, rounds: rounds, lastGradedQ: lastGradedQ };
  }
  // 현재 진행 중인 미니게임 라운드의 보상(코인 2배·레이저 방어막) — 정답 채점 직후 순위의 하위 20%
  function raceV18RoundReward(room, qIndex, kind) {
    const rv = computeRaceV18(room);
    const d = rv.rounds[Number(qIndex)];
    if (!d) return {};
    return kind === 'shield' ? (d.shieldPending || {}) : (d.coinPending || {});
  }

  /* ── 🤖 로봇탈출 레이스 · 교사 칠판(경마식 트랙 보드) ── */
  function raceLanesInnerHTML(rv) {
    if (!rv.ranking.length) return '<div class="rv-empty">아직 입장한 친구가 없어요. 친구들이 입장하면 트랙에 아바타가 나타나요.</div>';
    const size = rv.ranking.length > 16 ? 28 : (rv.ranking.length > 10 ? 32 : 38);
    return rv.ranking.map(function (r, i) {
      const pos = clamp(r.pos, 0, 100);
      const danger = pos <= rv.robotPos;
      return '<div class="rv-lane' + (danger ? ' danger' : '') + (r.finished ? ' finished' : '') + '" data-rv-pid="' + esc(r.id) + '" data-rv-pos="' + pos + '" data-rv-rank="' + (i + 1) + '" title="' + esc(r.name) + '">' +
        '<span class="rv-rank">' + (i + 1) + '</span>' +
        '<div class="rv-road">' +
        '<div class="rv-fill" style="width:' + pos + '%"></div>' +
        '<div class="rv-runner" style="left:calc((100% - ' + (size + 6) + 'px) * ' + (pos / 100).toFixed(3) + ')">' + avatarBadgeHTML(r.avatar, r.name, size) + '</div>' +
        '</div>' +
        '<div class="rv-tags">' +
        (r.rocketNext ? '<span class="rv-tag rocket" title="다음 정답에 비상 로켓 부스터 +12%">🚀</span>' : '') +
        (r.goldenNext ? '<span class="rv-tag golden" title="로봇 근처 오답자 → 다음 정답 시 황금 스프링 대점프 +20%">🌟</span>' : '') +
        (r.coin2x ? '<span class="rv-tag coin" title="이번 코인 러너 코인 2배">🪙×2</span>' : '') +
        (r.laserShield ? '<span class="rv-tag shield" title="레이저 방어막 1회">🛡</span>' : '') +
        (r.finished ? '<span class="rv-finish-tag">🏁 탈출</span>' : '') +
        '<span class="rv-posnum">' + pos + '%</span>' +
        '</div></div>';
    }).join('');
  }
  function raceCoinListHTML(room, rv) {
    const meta = room.meta || {};
    const qIndex = Number(meta.miniQ != null ? meta.miniQ : meta.qIndex) || 0;
    const coinMap = (room.mini && room.mini['c' + qIndex]) || {};
    const answers = (room.answers && room.answers[qIndex]) || {};
    const rows = rv.ranking.map(function (r) {
      const rec = (room.players && room.players[r.id] && room.players[r.id].answers && room.players[r.id].answers[qIndex]) || null;
      const correct = rec && rec.correct === true;
      const wrong = rec && rec.correct === false || (!rec && (Number(meta.miniEndsAt) || 0) < Date.now() && answers[r.id] === undefined ? false : false);
      if (correct) {
        const m = parseMiniResult(coinMap[r.id]);
        const doubled = !!rv.rounds[qIndex] && !!rv.rounds[qIndex].coinPending[r.id];
        const coins = m ? clamp(Math.round(Number(m.coins) || 0), 0, 60) : null;
        return '<li class="rv-coin-row ok' + (m ? ' done' : '') + '" data-coin-pid="' + esc(r.id) + '"><span class="rc-name">' + avatarNameHTML(r.avatar, r.name, 24) + ' ' + esc(r.name) + '</span>' +
          (doubled ? '<span class="rv-tag coin">🪙×2</span>' : '') +
          (m ? ('<b class="rc-coins">🪙 ' + coins + (doubled ? ' → ' + Math.min(COIN_MAX_BOOST, coins * 2) : '') + '</b>' + (m.stunned ? ' <span class="rc-stun">💫 스턴</span>' : '')) : '<span class="rc-wait">달리는 중…</span>') + '</li>';
      }
      return '';
    }).join('');
    return rows || '<li class="rv-coin-empty">정답 친구가 없어요.</li>';
  }
  function teacherLaserArenaHTML(room, rv) {
    const meta = room.meta || {};
    const plan = raceV18LaserPlan(meta.miniSeed);
    const miniMap = (room.mini && room.mini[meta.miniKey]) || {};
    const lastSafe = plan[plan.length - 1].safe;
    const cols = [];
    for (let lane = 0; lane < LASER_LANES; lane++) {
      const markers = rv.ranking.map(function (p) {
        const res = parseMiniResult(miniMap[p.id]);
        let show = false, cls = '', resHtml = '';
        if (res) {
          const lq = parseInt(String(meta.miniKey || '').replace(/^l/, ''), 10);
          const lr = rv.rounds[lq] && rv.rounds[lq].laser && rv.rounds[lq].laser[p.id];
          const hit = clamp(Math.round(Number(lr ? lr.hit : (Number(res.hit) || 0)) || 0), 0, 3);
          const dodged = clamp(Math.round(Number(res.dodged) || 0), 0, 3);
          show = (lane === lastSafe);
          cls = hit > 0 ? ' zapped' : ' survived';
          resHtml = '<span class="lm-res">' + (hit > 0 ? ('⚡' + hit) : (lr && lr.shield ? '🛡' : '🌟')) + ' · ' + dodged + '/3</span>';
        } else {
          show = (lane === 1);
        }
        if (!show) return '';
        return '<span class="laser-marker' + cls + '" data-laser-pid="' + esc(p.id) + '" title="' + esc(p.name) + '">' + avatarBadgeHTML(p.avatar, p.name, 34) + resHtml + '</span>';
      }).join('');
      cols.push('<div class="laser-lane" data-lane="' + lane + '">' +
        '<span class="laser-lane-num">' + (lane === 0 ? '◀ 왼쪽' : (lane === 1 ? '가운데' : '오른쪽 ▶')) + '</span>' +
        '<div class="laser-beam" data-laser-beam="' + lane + '"></div>' +
        '<div class="laser-markers" data-laser-markers="' + lane + '">' + markers + '</div>' +
        '</div>');
    }
    return '<div class="laser-grid">' + cols.join('') + '</div>';
  }
  function teacherRaceBoardInnerHTML(room) {
    const meta = room.meta || {};
    const qs = (room.quiz && room.quiz.questions) || [];
    const total = Number(meta.total) || qs.length || 0;
    const qIndex = clamp(Number(meta.qIndex) || 0, 0, Math.max(0, qs.length - 1));
    const q = qs[qIndex] || {};
    const rv = computeRaceV18(room);
    const state = meta.state;
    const isMini = state === 'minigame' || state === 'distribution';
    const isLast = qIndex >= total - 1;
    const launchPending = state === 'question' && (Number(meta.questionStartedAt) || 0) - Date.now() > 0;
    const topbar = '<div class="rv-topbar">' +
      '<span class="stage-pill rv-qpill">Q <b>' + (qIndex + 1) + '</b> / ' + total + '</span>' +
      '<div class="rv-progress"><div class="rv-progress-fill" id="rv-progress-fill" style="width:' + Math.round(((isMini ? qIndex + 1 : qIndex) / Math.max(1, total)) * 100) + '%"></div></div>' +
      '<div class="rv-timer"><div class="rv-timer-track"><div class="rv-timer-fill" id="rv-timer-fill"></div></div><span class="rv-timer-num">⏱ <b data-rv-timer>' + (isMini ? Math.max(0, Math.ceil(((Number(meta.miniEndsAt) || 0) - Date.now()) / 1000)) : (q.timeLimit || 0)) + '</b></span></div>' +
      '</div>';
    const arena = '<div class="rv-arena' + (isLast ? ' spurt' : '') + '">' +
      '<div class="rv-robot" id="rv-robot" style="left:' + rv.robotPos + '%">' +
      '<div class="rv-robot-head" id="rv-robot-head" data-size="120">' + robotHeadHTML(120) + '</div>' +
      '<span class="rv-robot-label">🤖 로봇 추격 ' + rv.robotPos + '%</span></div>' +
      '<div class="rv-lanes" id="rv-lanes">' + raceLanesInnerHTML(rv) + '</div>' +
      '</div>';
    const launch = '<div class="rv-launch" id="rv-launch"' + (launchPending ? '' : ' hidden') + '>' +
      '<div class="rv-launch-alarm">🚨 경보! 🚨</div>' +
      '<div class="rv-launch-title">로봇이 깨어났다! 탈출!</div>' +
      '<div class="rv-launch-num" data-launch-num>3</div>' +
      '<div class="rv-launch-sub">설명 시간 없이 바로 1번 문제 시작!</div>' +
      '</div>';
    let footer = '';
    if (!isMini) {
      footer = '<div class="rv-qline">' +
        '<span class="type-pill">' + esc(TYPE_LABELS[q.type] || '문제') + '</span>' +
        '<b class="rv-qtext">' + esc(q.type === 'blank' ? transformBlankPrompt(q.prompt) : (q.prompt || '')) + '</b>' +
        '<span class="answered-pill">🙋 답한 친구 <b data-answered>0</b> / <span data-total>0</span>명</span>' +
        '</div>' +
        '<div class="rv-actions"><button type="button" class="btn soft" id="btn-end-early">⏭ 바로 다음(미니게임)</button></div>';
    } else if (meta.miniKind === 'laser') {
      footer = '<div class="rv-mini rv-mini-laser" id="rv-mini">' +
        '<div class="rv-mini-head"><span class="rv-mini-title">⚡ 3레인 레이저 피하기</span><span class="rv-mini-sub">빨간 예고선 0.8초 → 레이저 발사 × 3회! 친구들은 ◀ ▶ 로 빈 칸으로 피해요</span></div>' +
        '<div class="laser-arena" id="teacher-laser-arena">' + teacherLaserArenaHTML(room, rv) + '</div>' +
        '<div class="rv-mini-actions"><button type="button" class="btn primary xl" id="btn-next-after-mini" disabled>다음 문제 →</button></div>' +
        '</div>';
    } else {
      const expText = q.explanation ? esc(q.explanation).slice(0, 220) + (String(q.explanation).length > 220 ? '…' : '') : '해설이 없어요.';
      footer = '<div class="rv-mini rv-mini-coin" id="rv-mini">' +
        '<div class="rv-mini-head"><span class="rv-mini-title">🪙 코인 러너 — 8초</span><span class="rv-mini-sub">정답 친구는 코인을 먹고, 오답 친구는 핵심 해설을 읽어요</span></div>' +
        '<div class="rv-mini-cols">' +
        '<div class="rv-mini-col"><b>🪙 코인 획득 현황</b><ul class="rv-coin-list" id="rv-coin-list">' + raceCoinListHTML(room, rv) + '</ul></div>' +
        '<div class="rv-mini-col"><b>📖 오답 친구 핵심 해설</b><div class="rv-explain-mini"><span class="answer-chip c-answer">정답: ' + esc(correctAnswerLabel(q)) + '</span><p>' + expText + '</p></div></div>' +
        '</div>' +
        '<div class="rv-mini-actions"><button type="button" class="btn primary xl" id="btn-next-after-mini" disabled>다음 문제 →</button></div>' +
        '</div>';
    }
    return topbar + arena + launch + '<div class="rv-footer" id="rv-footer">' + footer + '</div>';
  }
  function renderTeacherRace(room) {
    const root = $('#teacher-root');
    if (!root) return;
    root.classList.add('has-race-v18');
    root.innerHTML = '<div class="stage stage-race-v18" id="race-v18">' + teacherRaceBoardInnerHTML(room) + '</div>';
    const endBtn = $('#btn-end-early');
    if (endBtn) endBtn.addEventListener('click', revealCurrent);
    const nextBtn = $('#btn-next-after-mini');
    if (nextBtn) nextBtn.addEventListener('click', nextAfterMini);
    patchTeacherRace(room);
    ensureTeacherTimer();
  }
  function patchTeacherRace(room) {
    const meta = room.meta || {};
    const isMini = meta.state === 'minigame' || meta.state === 'distribution';
    const rv = computeRaceV18(room);
    const lanes = $('#rv-lanes');
    if (lanes) lanes.innerHTML = raceLanesInnerHTML(rv);
    const robot = $('#rv-robot');
    if (robot) {
      robot.style.left = rv.robotPos + '%';
      const lbl = robot.querySelector('.rv-robot-label');
      if (lbl) lbl.textContent = '🤖 로봇 추격 ' + rv.robotPos + '%';
    }
    const total = Object.keys(room.players || {}).length;
    const answered = Object.keys((room.answers && room.answers[meta.qIndex]) || {}).length;
    $$('[data-answered]').forEach(function (el) { el.textContent = String(answered); });
    $$('[data-total]').forEach(function (el) { el.textContent = String(total); });
    if (isMini) {
      const list = $('#rv-coin-list');
      if (list) list.innerHTML = raceCoinListHTML(room, rv);
      const arena = $('#teacher-laser-arena');
      if (arena) arena.innerHTML = teacherLaserArenaHTML(room, rv);
      const btn = $('#btn-next-after-mini');
      if (btn) btn.disabled = ((Number(meta.miniEndsAt) || 0) - Date.now()) > 0;
    }
  }
  function tickTeacherLaser(room, now) {
    const meta = room.meta || {};
    const arena = $('#teacher-laser-arena');
    if (!arena) return;
    const plan = raceV18LaserPlan(meta.miniSeed);
    const t = now - (Number(meta.miniStartedAt) || 0);
    for (let lane = 0; lane < LASER_LANES; lane++) {
      const beam = arena.querySelector('[data-laser-beam="' + lane + '"]');
      let cls = 'laser-beam';
      let warn = false, fire = false;
      if (t >= 0) {
        for (let i = 0; i < plan.length; i++) {
          const s = plan[i];
          if (lane === s.safe) continue;
          if (t >= s.warnStart && t < s.fireStart) warn = true;
          else if (t >= s.fireStart && t < s.fireEnd) fire = true;
        }
      }
      if (fire) cls += ' fire'; else if (warn) cls += ' warn';
      if (beam) beam.className = cls;
    }
    arena.classList.toggle('fire-phase', plan.some(function (s) { return t >= s.fireStart && t < s.fireEnd; }));
  }
  function raceTeacherQuestionTick(room) {
    const meta = room.meta || {};
    const q = room.quiz && room.quiz.questions && room.quiz.questions[meta.qIndex];
    if (!q || q.type === 'present') { stopTeacherTimer(); return; }
    const now = Date.now();
    const startAt = Number(meta.questionStartedAt) || 0;
    const launchRemain = startAt - now;
    const overlay = $('#rv-launch');
    if (overlay) {
      if (launchRemain > 0) {
        overlay.hidden = false;
        const numEl = overlay.querySelector('[data-launch-num]');
        if (numEl) numEl.textContent = String(clamp(Math.ceil(launchRemain / 1000), 1, 3));
        overlay.classList.toggle('go', launchRemain < 600);
      } else overlay.hidden = true;
    }
    const limitMs = (q.timeLimit || 30) * 1000;
    const remain = (Number(meta.questionEndsAt) || 0) - now;
    const shown = launchRemain > 0 ? limitMs : remain;
    const tEl = document.querySelector('#race-v18 [data-rv-timer]');
    if (tEl) tEl.textContent = String(Math.max(0, Math.ceil(shown / 1000)));
    const bar = $('#rv-timer-fill');
    if (bar) bar.style.transform = 'scaleX(' + clamp(shown / limitMs, 0, 1).toFixed(3) + ')';
    if (launchRemain > 0) return;
    const sec = Math.ceil(Math.max(0, remain) / 1000);
    if (sec <= 5 && sec > 0 && sec !== T.lastTickSec) { T.lastTickSec = sec; audio.sfx('tick'); }
    if (remain <= 0) { revealCurrent(); return; }
    const total = Object.keys(room.players || {}).length;
    const answered = Object.keys((room.answers && room.answers[meta.qIndex]) || {}).length;
    if (total > 0 && answered >= total && T.autoRevealKey !== meta.qIndex) {
      T.autoRevealKey = meta.qIndex;
      const qIdx = meta.qIndex;
      setTimeout(function () {
        const r = T.room;
        if (!r || !r.meta || r.meta.state !== 'question' || r.meta.qIndex !== qIdx || r.meta.questionEndsAt <= Date.now()) return;
        const t2 = Object.keys(r.players || {}).length;
        const a2 = Object.keys((r.answers && r.answers[qIdx]) || {}).length;
        if (t2 > 0 && a2 >= t2) revealCurrent(); else T.autoRevealKey = null;
      }, 900);
    }
  }
  function raceTeacherMiniTick(room) {
    const meta = room.meta || {};
    const now = Date.now();
    const remain = (Number(meta.miniEndsAt) || 0) - now;
    const tEl = document.querySelector('#race-v18 [data-rv-timer]');
    if (tEl) tEl.textContent = String(Math.max(0, Math.ceil(remain / 1000)));
    const dur = meta.miniKind === 'laser' ? LASER_TOTAL_MS : COIN_RUNNER_MS;
    const bar = $('#rv-timer-fill');
    if (bar) bar.style.transform = 'scaleX(' + clamp(remain / dur, 0, 1).toFixed(3) + ')';
    const btn = $('#btn-next-after-mini');
    if (btn) btn.disabled = remain > 0;
    if (meta.miniKind === 'laser') tickTeacherLaser(room, now);
    const sec = Math.ceil(Math.max(0, remain) / 1000);
    if (sec <= 3 && sec > 0 && sec !== T.lastTickSec) { T.lastTickSec = sec; audio.sfx('tick'); }
  }
  async function nextAfterMini() {
    const room = T.room;
    if (!room || !room.meta || room.meta.state !== 'minigame') return;
    if (T.busy) return;
    if (((Number(room.meta.miniEndsAt) || 0) - Date.now()) > 0) return;
    const meta = room.meta;
    const total = Number(meta.total) || ((room.quiz && room.quiz.questions) || []).length;
    const afterQ = Number(meta.miniQ != null ? meta.miniQ : meta.qIndex) || 0;
    const kind = meta.miniKind === 'laser' ? 'laser' : 'coin';
    const needLaser = kind === 'coin' && raceV18LaserAfter(total).indexOf(afterQ + 1) >= 0;
    T.busy = true;
    try {
      if (needLaser) {
        const now = Date.now();
        await adapter.update(T.pin, 'meta', {
          state: 'minigame', miniKind: 'laser', miniKey: raceV18MiniKey('laser', afterQ), miniQ: afterQ,
          miniSeed: Math.floor(Math.random() * 1e9), miniStartedAt: now + 400, miniEndsAt: now + 400 + LASER_TOTAL_MS, updatedAt: now,
        });
      } else {
        const nextIdx = afterQ + 1;
        if (nextIdx < total) {
          const nq = (room.quiz && room.quiz.questions && room.quiz.questions[nextIdx]) || {};
          const now = Date.now();
          await adapter.update(T.pin, 'meta', {
            state: 'question', qIndex: nextIdx, miniKind: null, miniKey: null, miniQ: null,
            questionStartedAt: now, questionEndsAt: now + (nq.timeLimit || 30) * 1000, updatedAt: now,
          });
        } else {
          await adapter.update(T.pin, 'meta', { state: 'podium', miniKind: null, miniKey: null, updatedAt: Date.now() });
        }
      }
    } catch (e) { console.error(e); toast('다음 단계로 넘기지 못했어요. 다시 눌러 주세요.'); }
    T.busy = false;
  }

  /* ── ② 팀 파워업 모드 ── */
  function teamCountFor(n) {
    const count = Number(n) || 0;
    if (count <= 6) return 2;
    if (count <= 12) return 3;
    return 4;
  }
  function teamDefsForCount(count) {
    const n = clamp(Math.round(Number(count) || 2), 2, TEAM_DEFS.length);
    return TEAM_DEFS.slice(0, n);
  }
  function sortedPlayersList(playersObj) {
    return Object.values(playersObj || {}).filter(Boolean).sort(function (a, b) {
      return ((Number(a.joinedAt) || 0) - (Number(b.joinedAt) || 0)) || String(a.id || '').localeCompare(String(b.id || ''));
    });
  }
  // 학생들을 2~4팀으로 균형 있게 자동 배정 (뱀 돌기 · seed로 다시 섞기)
  function computeTeamAssignment(playersObj, seed) {
    const players = sortedPlayersList(playersObj);
    const count = teamCountFor(players.length);
    const defs = teamDefsForCount(count);
    const ids = players.map(function (p) { return p.id; });
    const rnd = mulberry32(hashStr('quizkiz-teams|' + (Number(seed) || 0)));
    const order = ids.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = order[i]; order[i] = order[j]; order[j] = t;
    }
    const playerTeam = {};
    order.forEach(function (pid, i) {
      const round = Math.floor(i / count);
      const pos = i % count;
      const idx = (round % 2 === 0) ? pos : (count - 1 - pos);
      playerTeam[pid] = defs[idx].id;
    });
    const teams = defs.map(function (d) {
      const memberIds = ids.filter(function (pid) { return playerTeam[pid] === d.id; });
      return {
        id: d.id, name: d.name, color: d.color, shape: d.shape, num: d.num, cls: d.cls,
        memberIds: memberIds, members: players.filter(function (p) { return playerTeam[p.id] === d.id; }),
        score: 0, streak: 0, double: false, shield: false, catchup: false, history: [], lastQ: null,
      };
    });
    return { teamCount: count, playerTeam: playerTeam, teams: teams, playerCount: players.length };
  }
  // 팀 배정을 키 순서와 무관하게 비교하기 위한 서명
  function teamMapSignature(map) {
    const m = map || {};
    return Object.keys(m).sort().map(function (pid) { return pid + '=' + m[pid]; }).join('|');
  }
  // 팀 다시 섞기: 지금 배정과 다른 seed를 찾아요
  function nextTeamSeed(playersObj, seed) {
    const cur = Number(seed) || 0;
    const curSig = teamMapSignature(computeTeamAssignment(playersObj, cur).playerTeam);
    for (let s = cur + 1; s <= cur + 40; s++) {
      if (teamMapSignature(computeTeamAssignment(playersObj, s).playerTeam) !== curSig) return s;
    }
    return cur + 1;
  }
  // 팀 점수·연속·파워업·역전 부스트를 학생 답안 기록만으로 계산 (추가 write 없음)
  function computeTeamState(room) {
    const players = (room && room.players) || {};
    const meta = (room && room.meta) || {};
    const assignment = computeTeamAssignment(players, meta.teamSeed);
    const teams = assignment.teams.map(function (t) {
      return {
        id: t.id, name: t.name, color: t.color, shape: t.shape, num: t.num, cls: t.cls,
        memberIds: t.memberIds, members: t.members,
        score: 0, streak: 0, double: false, shield: false, catchup: false,
        history: [], lastQ: null,
      };
    });
    const byId = {};
    teams.forEach(function (t) { byId[t.id] = t; });
    if (!teams.length) {
      return { teams: [], ranking: [], mvp: null, assignment: assignment, teamCount: assignment.teamCount };
    }
    // 채점 기록(rec)이 있는 가장 큰 문제 번호
    let maxQ = -1;
    Object.keys(players).forEach(function (pid) {
      const ans = (players[pid] && players[pid].answers) || {};
      Object.keys(ans).forEach(function (qi) { const n = Number(qi); if (n > maxQ && ans[qi]) maxQ = n; });
    });
    for (let q = 0; q <= maxQ; q++) {
      const rawByTeam = {};
      teams.forEach(function (t) { rawByTeam[t.id] = 0; });
      Object.keys(players).forEach(function (pid) {
        const tid = assignment.playerTeam[pid];
        if (!tid) return;
        const rec = players[pid] && players[pid].answers && players[pid].answers[q];
        if (!rec) return;
        rawByTeam[tid] += Math.max(0, Number(rec.gained) || 0);
      });
      teams.forEach(function (t) {
        const raw = rawByTeam[t.id] || 0;
        const usedDouble = t.double, usedCatchup = t.catchup;
        const mult = (usedDouble ? 2 : 1) * (usedCatchup ? 2 : 1);
        const gained = raw * mult;
        t.score += gained;
        t.double = false; t.catchup = false;
        let shieldUsed = false;
        if (raw > 0) {
          t.streak += 1;
          if (t.streak % 2 === 0) t.double = true; // 연속 2문제 → 다음 문제 2배 점수
          if (t.streak % 3 === 0) t.shield = true; // 연속 3문제 → 방어막
        } else if (t.shield) {
          t.shield = false; shieldUsed = true; // 방어막: 다음 오답에서 연속 기록 보호
        } else {
          t.streak = 0;
        }
        const h = { q: q, raw: raw, gained: gained, mult: mult, double: usedDouble, catchup: usedCatchup, shieldUsed: shieldUsed };
        t.history.push(h);
        t.lastQ = h;
      });
      // 역전 장치: 매 3문제 체크포인트에서 꼴찌 팀이 1위 팀의 80% 미만이면 다음 문제 2배 역전 부스트
      if ((q + 1) % TEAM_CATCHUP_EVERY === 0 && teams.length >= 2) {
        const sorted = teams.slice().sort(function (a, b) { return (b.score - a.score) || a.id.localeCompare(b.id); });
        const top = sorted[0], bottom = sorted[sorted.length - 1];
        if (bottom.score < top.score * TEAM_CATCHUP_RATIO) bottom.catchup = true;
      }
    }
    const ranking = teams.slice().sort(function (a, b) {
      return (b.score - a.score) || (b.streak - a.streak) || a.id.localeCompare(b.id);
    });
    const playerRanking = computeRanking(players);
    const mvp = (playerRanking.length && playerRanking[0].score > 0) ? playerRanking[0] : null;
    return { teams: teams, ranking: ranking, mvp: mvp, assignment: assignment, teamCount: assignment.teamCount };
  }
  function teamBadgeHTML(t) {
    return '<span class="team-badge ' + esc(t.cls || '') + '"><span class="team-shape" aria-hidden="true">' + t.shape + '</span><span class="team-num" aria-hidden="true">' + t.num + '</span></span>';
  }
  function teamScoreboardInnerHTML(room, role) {
    const st = computeTeamState(room);
    const myTeamId = (role === 'student') ? (st.assignment.playerTeam[S.playerId] || '') : '';
    const rows = st.ranking.map(function (t, i) {
      const powers = [];
      if (t.double) powers.push('<span class="power-badge double" title="다음 문제 점수 2배">⚡ 2배 점수</span>');
      if (t.shield) powers.push('<span class="power-badge shield" title="다음 오답에서 연속 기록 보호">🛡 방어막</span>');
      if (t.catchup) powers.push('<span class="power-badge catchup" title="역전 부스트 — 다음 문제 점수 2배">🚀 역전 2×</span>');
      return '<span class="tsb-team ' + t.cls + (t.id === myTeamId ? ' mine' : '') + ' rank-' + (i + 1) + '" data-team-id="' + t.id + '" data-team-rank="' + (i + 1) + '" data-team-score="' + t.score + '">' +
        '<span class="tsb-rank">' + (i + 1) + '위</span>' +
        teamBadgeHTML(t) +
        '<span class="tsb-name">' + esc(t.name) + '</span>' +
        '<b class="tsb-score">' + fmtNum(t.score) + '</b>' +
        (t.streak >= 2 ? '<span class="tsb-streak" title="연속 ' + t.streak + '문제">🔥' + t.streak + '</span>' : '') +
        (powers.length ? '<span class="tsb-powers">' + powers.join('') + '</span>' : '') +
        '</span>';
    }).join('');
    return '<span class="tsb-label">⚡ 팀 파워업</span><div class="tsb-teams">' + rows + '</div>';
  }
  function teamScoreboardHTML(room, role) {
    if (!Object.keys((room && room.players) || {}).length) return '';
    const isStu = role === 'student';
    return '<div class="team-scoreboard' + (isStu ? ' stu' : '') + '" id="' + (isStu ? 'team-scoreboard-stu' : 'team-scoreboard') + '" role="status" aria-label="팀 점수판">' +
      teamScoreboardInnerHTML(room, role) + '</div>';
  }
  function myTeamChipHTML(room) {
    const st = computeTeamState(room);
    const tid = st.assignment.playerTeam[S.playerId];
    const t = st.teams.find(function (x) { return x.id === tid; });
    if (!t) return '';
    return '<span class="my-team-chip ' + t.cls + '" data-my-team="' + t.id + '">' + teamBadgeHTML(t) + ' ' + esc(t.name) + '</span>';
  }
  function studentRaceStripInnerHTML(room) {
    // v1.8: 🤖 로봇탈출 레이스 — 내 위치·순위·로봇 근처 위험·역전 보상 배지
    const rv = computeRaceV18(room);
    const myIdx = rv.ranking.findIndex(function (r) { return r.id === S.playerId; });
    const me = myIdx >= 0 ? rv.ranking[myIdx] : { pos: 0, rocketNext: false, coin2x: false, laserShield: false, goldenNext: false };
    const pos = clamp(me.pos || 0, 0, RACE_FINISH);
    const danger = pos <= rv.robotPos;
    return '<div class="rs-head"><span class="rs-title">🤖 로봇탈출 레이스</span>' +
      (me.rocketNext ? '<span class="race-badge auto">🚀 비상 로켓!</span>' : '') +
      (me.goldenNext ? '<span class="race-badge golden">🌟 황금 스프링!</span>' : '') +
      (me.coin2x ? '<span class="race-badge coin">🪙 코인 2배!</span>' : '') +
      (me.laserShield ? '<span class="race-badge shield">🛡 방어막!</span>' : '') +
      (danger ? '<span class="race-badge danger">🤖 로봇 근처!</span>' : '') +
      '<span class="rs-pos">' + pos + '% · ' + (myIdx >= 0 ? (myIdx + 1) + '위' : '-') + '</span></div>' +
      '<div class="rs-track"><div class="rs-fill" style="width:' + pos + '%"></div>' +
      '<span class="rs-robot" style="left:' + rv.robotPos + '%" title="로봇 추격 ' + rv.robotPos + '%" aria-hidden="true"><img src="assets/avatars/robot-default.webp" alt=""></span>' +
      '<span class="race-flag" aria-hidden="true">🚪</span>' +
      '<span class="rs-runner" style="left:calc((100% - 34px) * ' + (pos / 100).toFixed(3) + ')">' + avatarBadgeHTML(playerAvatarOf(room, S.playerId), S.name, 30) + '</span></div>';
  }
  function studentGameBarHTML(room) {
    const mode = normalizeTeacherMode(room && room.meta && room.meta.mode);
    if (mode === 'team') {
      return '<div class="stu-game-bar">' + myTeamChipHTML(room) + teamScoreboardHTML(room, 'student') + '</div>';
    }
    if (mode === 'race') {
      if (!Object.keys((room && room.players) || {}).length) return '';
      return '<div class="stu-game-bar"><div class="race-strip-student" id="stu-race-strip">' + studentRaceStripInnerHTML(room) + '</div></div>';
    }
    return '';
  }
  function updateStudentGameBars(room) {
    const root = $('#student-root');
    if (!root || !room || !room.meta) return;
    const mode = normalizeTeacherMode(room.meta.mode);
    if (mode === 'team') {
      const el = root.querySelector('#team-scoreboard-stu');
      if (el) el.innerHTML = teamScoreboardInnerHTML(room, 'student');
    } else if (mode === 'race') {
      const el = root.querySelector('#stu-race-strip');
      if (el) el.innerHTML = studentRaceStripInnerHTML(room);
    }
  }
  function teamQuestionGainHTML(room) {
    if (normalizeTeacherMode(room && room.meta && room.meta.mode) !== 'team') return '';
    const st = computeTeamState(room);
    const q = Number(room.meta && room.meta.qIndex) || 0;
    const items = st.ranking.map(function (t) {
      const h = t.history.find(function (x) { return x.q === q; }) || { gained: 0, mult: 1, double: false, catchup: false };
      return '<span class="team-qgain-item ' + t.cls + '">' + teamBadgeHTML(t) + esc(t.name) + ' <b>+' + fmtNum(h.gained) + '</b>' +
        (h.mult > 1 ? ' <small>(×' + h.mult + (h.double ? ' ⚡2배' : '') + (h.catchup ? ' 🚀역전' : '') + ')</small>' : '') + '</span>';
    }).join('');
    return '<div class="team-qgain card" id="team-qgain"><div class="card-head-row"><span class="card-label">⚡ 이번 문제 팀 점수</span><span class="pill-soft">팀 파워업</span></div><div class="team-qgain-list">' + items + '</div></div>';
  }

  function launchConfetti() {
    const root = $('#confetti-root');
    if (!root) return;
    const colors = ['#ff5d8f', '#ffb020', '#38bdf8', '#22c55e', '#a78bfa', '#f43f5e', '#fde047', '#14b8a6'];
    for (let i = 0; i < 90; i++) {
      const el = document.createElement('i');
      el.className = 'confetti-piece';
      el.style.left = (Math.random() * 100) + 'vw';
      el.style.background = colors[i % colors.length];
      el.style.width = (6 + Math.random() * 8) + 'px';
      el.style.height = (10 + Math.random() * 12) + 'px';
      el.style.animationDelay = (Math.random() * 1.4) + 's';
      el.style.animationDuration = (2.3 + Math.random() * 1.7) + 's';
      el.style.setProperty('--drift', (Math.random() * 180 - 90) + 'px');
      root.appendChild(el);
      setTimeout(function () { el.remove(); }, 5200);
    }
  }

  /* ═════════════════════════ 수업용 (교사) ═════════════════════════ */

  /* ── v1.1: 상단 방 번호(PIN) 바 (교사·학생 공통) ── */
  function syncRoomPinBar() {
    const el = $('#room-pin');
    if (!el) return;
    let pin = null, role = null;
    if (currentScreen === 'teacher' && T.pin && T.room) { pin = T.pin; role = 'teacher'; }
    else if (currentScreen === 'student' && S.phase === 'in' && S.pin) { pin = S.pin; role = 'student'; }
    const sig = pin ? (role + ':' + pin) : '';
    if (sig === pinBarSig) return;
    pinBarSig = sig;
    if (!pin) {
      el.hidden = true;
      el.innerHTML = '';
      el.removeAttribute('data-role');
      return;
    }
    el.hidden = false;
    el.dataset.role = role;
    if (role === 'teacher') {
      el.innerHTML = '<span class="room-pin-badge"><span class="room-pin-label">방 번호(PIN)</span><b class="room-pin-num">' + esc(pin) + '</b></span>' +
        '<span class="room-pin-btns">' +
        '<button type="button" class="btn soft sm room-pin-btn" id="room-pin-copy" title="학생 접속 링크 복사">🔗 링크 복사</button>' +
        '<button type="button" class="btn soft sm room-pin-btn" id="room-pin-rank" title="지금까지의 순위 보기">🏆 순위 보기</button>' +
        '</span>';
    } else {
      el.innerHTML = '<span class="room-pin-badge compact"><span class="room-pin-label">방 번호</span><b class="room-pin-num">' + esc(pin) + '</b></span>';
    }
  }

  /* ── v1.1: 하단 실시간 1~5등 랭킹 바 ── */
  function top5Items(players) {
    return computeRanking(players).slice(0, 5).map(function (r, i) {
      return { rank: i + 1, id: r.id, name: r.name, score: r.score, correctCount: r.correctCount };
    });
  }
  function top5BarInnerHTML(items) {
    const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
    return '<span class="top5-label">🔥 실시간 1~5등</span><div class="top5-items">' +
      items.map(function (r) {
        return '<span class="top5-item rank-' + r.rank + '"><span class="top5-medal" aria-hidden="true">' + medals[r.rank - 1] + '</span>' +
          '<span class="top5-name">' + esc(r.name) + '</span><span class="top5-score">' + fmtNum(r.score) + '</span></span>';
      }).join('') + '</div>';
  }
  function top5BarHTML(room) {
    if (!settings.liveTop5) return ''; // 설정 OFF → 깔끔하게 숨김
    const items = top5Items(room && room.players);
    if (!items.length) return '';
    return '<div class="top5-bar" id="top5-bar" role="status" aria-label="실시간 1~5등 랭킹">' + top5BarInnerHTML(items) + '</div>';
  }
  // v1.5: 모드별 하단 바 — 수업용은 1~5등 바, 스피드 레이스는 보물섬 트랙, 팀 파워업은 팀 점수판
  function stageBottomBarHTML(room) {
    const mode = normalizeTeacherMode(room && room.meta && room.meta.mode);
    if (mode === 'race') return raceTrackHTML(room);
    if (mode === 'team') return teamScoreboardHTML(room, 'teacher');
    return top5BarHTML(room);
  }
  function stageBarIdFor(room) {
    const mode = normalizeTeacherMode(room && room.meta && room.meta.mode);
    return (mode === 'race') ? 'race-track' : ((mode === 'team') ? 'team-scoreboard' : 'top5-bar');
  }
  function ensureTop5Bar(room) {
    const root = $('#teacher-root');
    if (!root) return;
    const stage = root.querySelector('.stage');
    if (!stage) return;
    const wantId = stageBarIdFor(room);
    const existing = stage.querySelector('#top5-bar, #race-track, #team-scoreboard');
    if (existing && existing.id !== wantId) existing.remove();
    const html = stageBottomBarHTML(room);
    if (!html) {
      const ex = stage.querySelector('#' + wantId);
      if (ex) ex.remove();
      root.classList.remove('has-race-track', 'has-team-board');
      return;
    }
    let el = stage.querySelector('#' + wantId);
    if (!el) { stage.insertAdjacentHTML('beforeend', html); el = stage.querySelector('#' + wantId); }
    if (!el) return;
    if (wantId === 'top5-bar') el.innerHTML = top5BarInnerHTML(top5Items(room && room.players));
    else if (wantId === 'race-track') el.innerHTML = raceTrackInnerHTML(room);
    else el.innerHTML = teamScoreboardInnerHTML(room, 'teacher');
    root.classList.toggle('has-race-track', wantId === 'race-track');
    root.classList.toggle('has-team-board', wantId === 'team-scoreboard');
  }

  /* ── v1.1: 🏆 현재 순위 보기 모달 (수업을 멈추지 않고 표시) ── */
  function rankingModalHTML(room) {
    const ranking = computeRanking(room && room.players);
    const meta = (room && room.meta) || {};
    let body;
    if (!ranking.length) {
      body = '<div class="empty-state">아직 입장한 친구가 없어요.<br>친구들이 들어오면 여기에 바로 순위가 나타나요.</div>';
    } else {
      body = '<div class="table-scroll"><table class="results-table ranking-table"><thead><tr><th>순위</th><th>닉네임</th><th>총점</th><th>정답</th></tr></thead><tbody>' +
        ranking.map(function (r, i) {
          return '<tr>' +
            '<td><span class="rank-num rank-' + (i + 1) + '">' + (i + 1) + '</span></td>' +
            '<td class="td-name">' + avatarNameHTML(playerAvatarOf(room, r.id), r.name, 26) + esc(r.name) + '</td>' +
            '<td><b>' + fmtNum(r.score) + '</b>점</td>' +
            '<td>' + r.correctCount + '개</td>' +
            '</tr>';
        }).join('') + '</tbody></table></div>';
    }
    const stageText = meta.state === 'lobby' ? '대기실' : ('문제 ' + ((meta.qIndex || 0) + 1) + ' / ' + (meta.total || 0));
    return '<div class="modal-overlay ranking-overlay" data-ranking-overlay>' +
      '<div class="modal-card ranking-modal" id="ranking-modal" role="dialog" aria-modal="true" aria-labelledby="ranking-modal-title">' +
      '<div class="ranking-head">' +
      '<h3 id="ranking-modal-title">🏆 현재 순위</h3>' +
      '<span class="pill-soft">' + esc(stageText) + '</span>' +
      '<button type="button" class="btn ghost sm" id="ranking-close" aria-label="순위 창 닫기">닫기 ✕</button>' +
      '</div>' +
      '<p class="ranking-sub">실시간 점수예요 · 수업은 그대로 진행 중이에요.</p>' +
      body +
      '<div class="modal-actions"><button type="button" class="btn primary sm" id="ranking-close-btn">확인</button></div>' +
      '</div></div>';
  }
  function renderRankingModal(room) {
    const root = $('#modal-root');
    if (!root || !T.rankingOpen) return;
    root.innerHTML = rankingModalHTML(room);
  }
  function openRankingModal() {
    if (!T.room) return;
    T.rankingOpen = true;
    renderRankingModal(T.room);
  }
  function closeRankingModal() {
    T.rankingOpen = false;
    const root = $('#modal-root');
    if (root && root.querySelector('#ranking-modal')) root.innerHTML = '';
  }

  /* ── v1.6: 교사 Google 로그인 게이트 (방 개설 잠금) · v1.8: 이메일 문자열 미노출 ── */
  // v1.8: 공개 소스에는 선생님 이메일을 두지 않아요. 화면·클라이언트는 "Google 로그인 여부"만 보고,
  //      정말 방을 열 수 있는지는 Firebase 보안 규칙(auth.token.email)이 서버에서 판정해요.
  function isTeacherUser(user) {
    return !!(user && user.email && user.emailVerified !== false);
  }
  function isPermissionDeniedError(err) {
    if (!err) return false;
    const code = String(err.code || '');
    const msg = String(err.message || err || '');
    return code === 'PERMISSION_DENIED' || /PERMISSION_DENIED|permission_denied|Permission denied/i.test(code + ' ' + msg);
  }
  function renderTeacherGate(user) {
    const root = $('#teacher-root');
    if (!root) return;
    const signedIn = !!(user && user.email);
    const denied = !!T.gateDenied;
    const msgId = 'teacher-gate-msg';
    root.innerHTML = '<div class="card teacher-gate" id="teacher-gate">' +
      '<span class="stage-pill">🔒 교사 확인</span>' +
      '<h2>' + (denied ? '선생님 계정으로 로그인해 주세요' : '선생님 계정으로 로그인해 주세요') + '</h2>' +
      '<p class="muted">' +
      (denied ? '지금 로그인한 Google 계정으로는 방을 열 수 없어요.<br>' : '') +
      '방을 열 수 있는 건 <b>선생님 계정</b>뿐이에요.<br>다른 사람이 마음대로 방을 만들지 못하게 서버에서 막아 두었어요.</p>' +
      '<p class="helper">🙋 학생들은 로그인 없이 <b>방 번호(PIN) + 닉네임</b>만으로 그대로 참가해요.</p>' +
      '<div class="teacher-gate-actions">' +
      (signedIn
        ? '<button type="button" class="btn primary" id="btn-teacher-google">다른 Google 계정으로 로그인</button>' +
          '<button type="button" class="btn ghost" id="btn-teacher-signout">로그아웃</button>'
        : '<button type="button" class="btn primary" id="btn-teacher-google">Google로 교사 로그인</button>') +
      '<button type="button" class="btn ghost" data-go="home">← 홈으로</button>' +
      '</div>' +
      '<p class="helper" id="' + msgId + '" aria-live="polite"></p>' +
      '</div>';
  }

  async function teacherGoogleSignIn() {
    if (!adapter || !adapter.teacherAuth || T.authBusy) return;
    T.authBusy = true;
    const btn = $('#btn-teacher-google');
    const msg = $('#teacher-gate-msg');
    const oldLabel = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'Google 로그인 창 여는 중…'; }
    if (msg) msg.textContent = '';
    try {
      const user = await adapter.teacherAuth.signIn();
      if (!user) return; // 리디렉션으로 넘어간 경우 — 돌아오면 onAuthChange가 이어 받아요
      T.authBusy = false;
      T.gateDenied = false;
      T.gateOpen = false;
      await enterTeacher();
    } catch (e) {
      T.authBusy = false;
      console.warn('교사 Google 로그인 실패', e);
      const code = (e && e.code) ? String(e.code) : '';
      let text = '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') text = '로그인 창을 닫아 취소됐어요. 다시 시도해 주세요.';
      else if (code === 'auth/unauthorized-domain') text = '이 주소(' + location.hostname + ')는 Firebase 승인된 도메인에 없어서 로그인할 수 없어요.';
      else if (code === 'auth/network-request-failed') text = '인터넷 연결을 확인해 주세요.';
      else if (code === 'auth/operation-not-allowed') text = 'Firebase 콘솔에서 Google 로그인이 사용 설정되어 있는지 확인해 주세요.';
      if (msg) msg.textContent = text; else toast(text);
      if (btn) { btn.disabled = false; btn.textContent = oldLabel || 'Google로 교사 로그인'; }
    }
  }

  async function teacherSignOut() {
    if (!adapter || !adapter.teacherAuth) return;
    if (T.pin) { try { await closeTeacherRoom(); } catch (e) {} }
    try { await adapter.teacherAuth.signOut(); } catch (e) { console.warn('교사 로그아웃 실패', e); }
    toast('교사 계정에서 로그아웃했어요.');
    await enterTeacher();
  }

  async function enterTeacher() {
    await adapterReady;
    T.rankingOpen = false;
    showScreen('teacher');
    audio.setBgmAllowed(true);
    stopTeacherTimer();
    PH.allowRepeat = true;
    PH.picked = new Set();
    PH.drawing = false;
    const root = $('#teacher-root');
    root.innerHTML = '<div class="loading-card">방을 준비하고 있어요…</div>';
    T.gateOpen = false;

    // v1.6: Firebase 실시간 모드에서는 선생님 Google 계정으로만 방을 열 수 있어요
    // v1.8: 클라이언트는 이메일을 몰라요. Google 로그인만 확인하고, 방 개설 권한은 서버 규칙이 판정해요
    //      → 로그인이 없으면 로그인 안내, 로그인은 됐는데 규칙이 거절하면 서버 오류(PERMISSION_DENIED)로 "선생님 계정" 안내
    let authUser = null;
    if (adapterMode === 'firebase' && adapter.teacherAuth) {
      authUser = adapter.teacherAuth.currentUser();
      try { authUser = await adapter.teacherAuth.waitForUser(); } catch (e) {}
      if (!isTeacherUser(authUser)) {
        T.gateOpen = true;
        T.gateDenied = false;
        renderTeacherGate(authUser);
        return;
      }
    }

    // 새로고침으로 돌아온 경우 진행 중인 방 이어하기
    const saved = readJson(sessionStorage.getItem(TEACHER_SESSION_KEY));
    if (saved && saved.pin && saved.hostId) {
      let room = null;
      try { room = await adapter.get(saved.pin); } catch (e) {}
      if (room && room.meta && room.meta.hostId === saved.hostId && room.meta.state !== 'podium') {
        T.pin = saved.pin; T.hostId = saved.hostId; T.viewKey = ''; T.processed = {}; T.inFlight = new Set();
        subscribeTeacher();
        return;
      }
    }

    if (!state.quiz.questions.length) {
      toast('퀴즈에 문제가 없어요. 편집기에서 문제를 추가해 주세요.');
      goHome();
      return;
    }
    const pin = await generatePin();
    const hostId = 'h_' + uid();
    const room = {
      meta: {
        pin: pin, hostId: hostId, quizTitle: state.quiz.title || '퀴즈',
        state: 'lobby', qIndex: 0, total: state.quiz.questions.length,
        mode: 'class', teamSeed: 0, // v1.5: 수업용(기본) / race / team — 대기실에서 선택
        questionStartedAt: 0, questionEndsAt: 0,
        createdAt: Date.now(), updatedAt: Date.now(),
      },
      quiz: { title: state.quiz.title || '퀴즈', questions: [] },
      players: {},
      answers: {},
    };
    try {
      await adapter.create(pin, room);
    } catch (e) {
      // v1.8: 서버 보안 규칙이 방 개설을 거절한 경우 → 선생님 계정 안내 (이메일은 노출하지 않아요)
      if (adapterMode === 'firebase' && isPermissionDeniedError(e)) {
        T.gateOpen = true;
        T.gateDenied = true;
        renderTeacherGate(authUser);
        return;
      }
      console.error(e);
      toast('방을 만들지 못했어요. 잠시 후 다시 시도해 주세요.');
      goHome();
      return;
    }
    T.pin = pin; T.hostId = hostId; T.viewKey = ''; T.processed = {}; T.inFlight = new Set();
    T.room = room;
    sessionStorage.setItem(TEACHER_SESSION_KEY, JSON.stringify({ pin: pin, hostId: hostId }));
    subscribeTeacher();
  }

  async function generatePin() {
    for (let i = 0; i < 12; i++) {
      const pin = String(Math.floor(1000 + Math.random() * 9000));
      let existing = null;
      try { existing = await adapter.get(pin); } catch (e) {}
      if (!existing) return pin;
    }
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  function subscribeTeacher() {
    if (T.unsub) { try { T.unsub(); } catch (e) {} }
    T.viewKey = '';
    T.unsub = adapter.subscribe(T.pin, function (room) {
      if (!room) return;
      T.room = room;
      // v1.8: 레이스 미니게임(코인) 중에도 채점을 이어 가요
      if (room.meta && (room.meta.state === 'question' || (room.meta.state === 'minigame' && room.meta.miniKind === 'coin'))) processNewAnswers(room);
      renderTeacher(room);
    });
  }

  async function closeTeacherRoom() {
    stopTeacherTimer();
    if (T.rankingOpen) closeRankingModal();
    if (T.unsub) { try { T.unsub(); } catch (e) {} T.unsub = null; }
    const pin = T.pin;
    T.pin = null; T.hostId = null; T.room = null; T.viewKey = '';
    T.processed = {}; T.inFlight = new Set(); T.autoRevealKey = null; T.lastTickSec = null;
    sessionStorage.removeItem(TEACHER_SESSION_KEY);
    if (pin) { try { await adapter.deleteRoom(pin); } catch (e) {} }
    audio.setBgmAllowed(true);
    dismissPresentOverlay();
    PH.picked = new Set();
    syncPresentHelper();
    syncRoomPinBar();
  }

  function stopTeacherTimer() {
    if (T.timerId) { clearInterval(T.timerId); T.timerId = null; }
  }
  function ensureTeacherTimer() {
    stopTeacherTimer();
    T.timerId = setInterval(teacherTick, 100);
  }

  function teacherTick() {
    const room = T.room;
    if (!room || !room.meta) { stopTeacherTimer(); return; }
    // v1.8: 🤖 로봇탈출 레이스 전용 틱 (출발 3·2·1 카운트다운 · 미니게임 카운트다운 · 레이저 발사)
    const tmode = normalizeTeacherMode(room.meta.mode);
    if (tmode === 'race') {
      if (room.meta.state === 'question') { raceTeacherQuestionTick(room); return; }
      if (room.meta.state === 'minigame' || room.meta.state === 'distribution') { raceTeacherMiniTick(room); return; }
      stopTeacherTimer();
      return;
    }
    if (room.meta.state !== 'question') { stopTeacherTimer(); return; }
    const q = room.quiz && room.quiz.questions && room.quiz.questions[room.meta.qIndex];
    if (!q || q.type === 'present') { stopTeacherTimer(); return; }
    const limitMs = q.timeLimit * 1000;
    const remain = room.meta.questionEndsAt - Date.now();
    updateTimerUI($('#teacher-root'), remain, limitMs);
    const sec = Math.ceil(Math.max(0, remain) / 1000);
    if (sec <= 5 && sec > 0 && sec !== T.lastTickSec) { T.lastTickSec = sec; audio.sfx('tick'); }
    if (remain <= 0) { revealCurrent(); return; }

    const total = Object.keys(room.players || {}).length;
    const answered = Object.keys((room.answers && room.answers[room.meta.qIndex]) || {}).length;
    if (total > 0 && answered >= total && T.autoRevealKey !== room.meta.qIndex) {
      T.autoRevealKey = room.meta.qIndex;
      const qIdx = room.meta.qIndex;
      setTimeout(function () {
        const r = T.room;
        if (!r || !r.meta || r.meta.state !== 'question' || r.meta.qIndex !== qIdx || r.meta.questionEndsAt <= Date.now()) return;
        // 그 사이 중간 참여한 친구가 있으면 모두 답했는지 다시 확인해요
        const t2 = Object.keys(r.players || {}).length;
        const a2 = Object.keys((r.answers && r.answers[qIdx]) || {}).length;
        if (t2 > 0 && a2 >= t2) revealCurrent();
        else T.autoRevealKey = null;
      }, 900);
    }
  }

  function renderTeacher(room) {
    const root = $('#teacher-root');
    if (!root || !room || !room.meta) return;
    const meta = room.meta;
    syncRoomPinBar();
    syncPresentHelper();
    if (T.rankingOpen) renderRankingModal(room); // 순위 창이 열려 있으면 실시간 갱신
    // v1.5: 모드·팀 seed가 바뀌면 화면을 다시 그려요 (대기실에서 모드/팀 다시 섞기)
    const rmodeKey = normalizeTeacherMode(meta.mode);
    const key = meta.state + ':' + meta.qIndex + ':' + rmodeKey
      + (meta.state === 'lobby' ? (':' + (Number(meta.teamSeed) || 0) + ':' + (meta.avatarChoose ? '1' : '0')) : '')
      + (rmodeKey === 'race' ? (':r:' + (meta.miniKind || '') + ':' + (meta.miniKey || '') + ':' + (Number(meta.miniSeed) || 0) + ':' + (Number(meta.miniQ) || 0)) : '');
    if (key === T.viewKey) {
      patchTeacherDynamic(room);
      return;
    }
    T.viewKey = key;
    root.classList.remove('has-race-track', 'has-team-board', 'has-race-v18');
    stopTeacherTimer();
    T.lastTickSec = null;
    T.autoRevealKey = null;

    // v1.8: 🤖 로봇탈출 레이스 — 교사 화면은 항상 경마식 트랙 보드(문제 풀이 / 미니게임 공용)
    if (rmodeKey === 'race' && (meta.state === 'question' || meta.state === 'minigame' || meta.state === 'distribution')) {
      renderTeacherRace(room);
      return;
    }

    if (meta.state === 'lobby') { renderTeacherLobby(room); }
    else if (meta.state === 'intro') {
      // v1.1: 문제 공개 · 교사 설명 시간 (타이머 정지, 학생 버튼 잠금)
      root.innerHTML = teacherIntroHTML(room);
      bindBrokenImages(root);
      drawMatchLines(root);
      const beginBtn = $('#btn-begin-question');
      if (beginBtn) beginBtn.addEventListener('click', beginSolving);
      patchTeacherDynamic(room);
    }
    else if (meta.state === 'question') {
      root.innerHTML = teacherQuestionHTML(room);
      bindBrokenImages(root);
      drawMatchLines(root);
      const q = room.quiz.questions[meta.qIndex];
      if (q && q.type === 'present') {
        const expBtn = $('#btn-present-explanation');
        if (expBtn) expBtn.addEventListener('click', showExplanation);
        const nextBtn = $('#btn-present-next');
        if (nextBtn) nextBtn.addEventListener('click', nextFromQuestion);
        patchTeacherDynamic(room);
      } else {
        const endBtn = $('#btn-end-early');
        if (endBtn) endBtn.addEventListener('click', revealCurrent);
        patchTeacherDynamic(room);
        updateTimerUI(root, Math.max(0, meta.questionEndsAt - Date.now()), q.timeLimit * 1000);
        ensureTeacherTimer();
      }
    } else if (meta.state === 'distribution') {
      root.innerHTML = teacherDistHTML(room);
      const btn = $('#btn-show-explanation');
      if (btn) btn.addEventListener('click', showExplanation);
      ensureTop5Bar(room);
    } else if (meta.state === 'explanation') {
      root.innerHTML = teacherExpHTML(room);
      bindBrokenImages(root);
      const btn = $('#btn-next-question');
      if (btn) btn.addEventListener('click', nextFromExplanation);
      ensureTop5Bar(room);
    } else if (meta.state === 'podium') {
      root.innerHTML = teacherPodiumHTML(room);
      bindTeacherPodium(room);
      launchConfetti();
      audio.sfx('podium');
    }
  }

  function patchTeacherDynamic(room) {
    const root = $('#teacher-root');
    if (!root || !room || !room.meta) return;
    const meta = room.meta;
    const pmode = normalizeTeacherMode(meta.mode);
    if (pmode === 'race' && (meta.state === 'question' || meta.state === 'minigame' || meta.state === 'distribution')) {
      patchTeacherRace(room);
      return;
    }
    if (meta.state === 'question') {
      const total = Object.keys(room.players || {}).length;
      const answered = Object.keys((room.answers && room.answers[meta.qIndex]) || {}).length;
      $$('[data-answered]', root).forEach(function (el) { el.textContent = String(answered); });
      $$('[data-total]', root).forEach(function (el) { el.textContent = String(total); });
      ensureTop5Bar(room);
    } else if (meta.state === 'lobby') {
      renderLobbyPlayers(room);
      const slot = $('#lobby-team-preview-slot', root);
      if (slot) slot.innerHTML = (normalizeTeacherMode(meta.mode) === 'team') ? lobbyTeamPreviewHTML(room) : '';
      const avatarDesc = $('#avatar-choose-desc', root);
      if (avatarDesc) avatarDesc.textContent = meta.avatarChoose ? '학생이 입장할 때 캐릭터 12종·배경 링 10색을 직접 골라요' : '입장하면 자동으로 랜덤 배정해요';
    } else if (meta.state === 'intro' || meta.state === 'distribution' || meta.state === 'explanation') {
      const total = Object.keys(room.players || {}).length;
      $$('[data-total]', root).forEach(function (el) { el.textContent = String(total); });
      ensureTop5Bar(room);
    }
  }

  function renderLobbyPlayers(room) {
    const box = $('#lobby-players');
    if (!box) return;
    const players = Object.values(room.players || {}).sort(function (a, b) { return (a.joinedAt || 0) - (b.joinedAt || 0); });
    const countEl = $('#lobby-count');
    if (countEl) countEl.textContent = String(players.length);
    if (!players.length) {
      box.innerHTML = '<div class="empty-state">아직 입장한 친구가 없어요.<br>링크를 복사해 보내거나, 교실 태블릿에서 PIN을 입력하게 해 주세요.</div>';
      return;
    }
    box.innerHTML = players.map(function (p) {
      // v1.8: 대기실은 인형 아바타 + 전체 닉네임
      return '<span class="player-chip">' + avatarNameHTML(p.avatar, p.name, 30) + '<span>' + esc(p.name) + '</span></span>';
    }).join('');
  }

  /* ── v1.5: 교사 대기실 게임 모드 선택 · 팀 미리보기 ── */
  function lobbyModeCardHTML(room, info) {
    const mode = normalizeTeacherMode(room.meta.mode);
    function btn(m, ico, title, sub) {
      const on = mode === m;
      return '<button type="button" class="game-mode-btn' + (on ? ' active' : '') + '" data-teacher-mode="' + m + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="gm-ico" aria-hidden="true">' + ico + '</span><b>' + title + '</b><small>' + sub + '</small></button>';
    }
    let note = '';
    if (mode === 'class') {
      note = '<p class="gm-note">🏫 기본 수업 모드 — 설명 시간 → 카운트다운 풀이 → 정답 분포 → 해설 → 시상식. 발표형 문제도 그대로 진행해요.</p>';
    } else if (mode === 'race') {
      note = '<p class="gm-note">🤖 로봇탈출 레이스 — 설명 시간 없이 경보 → 3·2·1 → 바로 출발! 교사 화면은 로봇이 왼쪽에서 추격하는 경마식 트랙, 학생 화면은 문제 풀이 → 정답 보너스 🪙 코인 러너(8초) / 오답자는 핵심 해설, 5·10번 뒤엔 전원 ⚡ 3레인 레이저 피하기! 매 라운드 하위 20%에 역전 보상(🚀 비상 로켓 · 🪙×2 · 🛡 방어막)이 자동 지급돼요.</p>';
    } else {
      note = '<p class="gm-note">⚡ 팀 파워업 — 2~4팀으로 나눠 정답을 모아요. 연속 2문제 → ⚡2배 점수, 연속 3문제 → 🛡방어막, 매 3문제 뒤처진 팀에 🚀역전 부스트(2×)!</p>';
    }
    if (mode !== 'class') {
      if (info.presentCount > 0) {
        note += '<p class="gm-note present-note" id="lobby-present-note">💬 발표형 ' + info.presentCount + '문제는 게임 모드에서 자동 제외됩니다 (실제 ' + info.actual + '문제 진행)</p>';
      } else {
        note += '<p class="gm-note" id="lobby-present-note-none">💬 실제 ' + info.actual + '문제로 진행해요.</p>';
      }
    }
    return '<div class="game-mode-card" id="teacher-mode-card">' +
      '<div class="game-mode-head"><h3>🎮 게임 모드</h3><span class="hint">수업 시작 전에 고르세요 · 대기실에서 언제든 바꿀 수 있어요</span></div>' +
      '<div class="game-mode-options" role="group" aria-label="게임 모드 선택">' +
      btn('class', '🏫', '수업용', '기본 · 설명 → 풀이 → 해설') +
      btn('race', '🤖', '로봇탈출 레이스', '로봇 추격 · 코인 러너 · 레이저') +
      btn('team', '⚡', '팀 파워업', '2~4팀 협동 · 2배·방어막·역전') +
      '</div>' +
      '<div id="lobby-mode-note">' + note + '</div>' +
      '<div id="lobby-team-preview-slot">' + (mode === 'team' ? lobbyTeamPreviewHTML(room) : '') + '</div>' +
      '</div>';
  }
  /* ── v1.8: 교사 대기실 설정 카드 — 🤖 로봇 얼굴(로컬) + 🧸 아바타 직접 고르기 ON/OFF ── */
  function lobbyV18SettingsHTML(room) {
    const avatarChoose = !!(room && room.meta && room.meta.avatarChoose);
    return '<div class="card lobby-v18-settings" id="lobby-v18-settings">' +
      '<div class="lv18-col robot-col">' +
      '<h3>🤖 로봇 얼굴 <small>로봇탈출 레이스</small></h3>' +
      '<div class="robot-face-row">' +
      '<div class="robot-face-preview" id="robot-face-preview">' + robotHeadHTML(60) + '</div>' +
      '<div class="robot-face-actions">' +
      '<label class="btn soft sm file-btn">📷 선생님 사진 올리기<input type="file" id="robot-face-upload" accept="image/*" hidden></label>' +
      '<button type="button" class="btn ghost sm" id="robot-face-reset"' + (T.robotFace ? '' : ' disabled') + '>🤖 기본 로봇</button>' +
      '<span class="robot-face-status" id="robot-face-status">' + (T.robotFace ? '📷 내 사진 로봇 얼굴 사용 중 (이 기기 전용)' : '기본 로봇 얼굴') + '</span>' +
      '</div></div>' +
      '<p class="helper">🔒 사진은 <b>이 기기 브라우저에만</b> 저장되고 서버(Firebase)로는 전송되지 않아요. 원형으로 잘라 가볍게 저장해요.</p>' +
      '</div>' +
      '<div class="lv18-col avatar-col">' +
      '<h3>🧸 캐릭터 아바타 직접 고르기</h3>' +
      '<div class="avatar-toggle-row">' +
      '<button type="button" class="switch-btn' + (avatarChoose ? ' on' : '') + '" id="avatar-choose-toggle" role="switch" aria-checked="' + (avatarChoose ? 'true' : 'false') + '" aria-label="아바타 직접 고르기 ON/OFF"><span class="switch-knob" aria-hidden="true"></span><b>' + (avatarChoose ? 'ON' : 'OFF') + '</b></button>' +
      '<span class="avatar-toggle-desc" id="avatar-choose-desc">' + (avatarChoose ? '학생이 입장할 때 캐릭터 12종·배경 링 10색을 직접 골라요' : '입장하면 자동으로 랜덤 배정해요') + '</span>' +
      '</div>' +
      '<p class="helper">귀여운 2D 캐릭터 12종(토끼·고양이·시바견·곰·오리·펭귄·공룡·여우·판다·개구리·병아리·우주인) × 배경 링 10색 = 120가지! 대기실·순위표·시상식엔 전체 닉네임, 레이스 트랙에선 머리 위 2글자 배지로 보여요.</p>' +
      '</div>' +
      '</div>';
  }
  async function toggleAvatarChoose() {
    const room = T.room;
    if (!room || !room.meta || room.meta.state !== 'lobby') return;
    const next = !room.meta.avatarChoose;
    audio.sfx('pop');
    try { await adapter.update(T.pin, 'meta', { avatarChoose: next, updatedAt: Date.now() }); }
    catch (e) { console.error(e); toast('아바타 설정을 바꾸지 못했어요. 다시 눌러 주세요.'); }
  }
  function lobbyTeamPreviewHTML(room) {
    const st = computeTeamState(room);
    const cards = st.teams.map(function (t) {
      const members = t.members.length
        ? t.members.map(function (p) { return '<span class="team-member">' + avatarNameHTML(p.avatar, p.name, 24) + esc(p.name) + '</span>'; }).join('')
        : '<span class="muted">친구가 입장하면 자동으로 나눠요</span>';
      return '<div class="team-preview-card ' + t.cls + '" data-team-preview="' + t.id + '" data-team-size="' + t.memberIds.length + '">' +
        '<div class="team-preview-name">' + teamBadgeHTML(t) + '<b>' + esc(t.name) + '</b><span class="team-count">' + t.memberIds.length + '명</span></div>' +
        '<div class="team-members">' + members + '</div></div>';
    }).join('');
    return '<div class="team-preview" id="lobby-team-preview">' +
      '<div class="team-preview-head"><b>⚡ 팀 나누기 (자동 · ' + st.teamCount + '팀)</b>' +
      '<button type="button" class="btn soft sm" id="btn-team-reshuffle">🔀 팀 다시 섞기</button></div>' +
      '<div class="team-preview-grid">' + cards + '</div></div>';
  }
  async function setTeacherMode(mode) {
    const room = T.room;
    if (!room || !room.meta || room.meta.state !== 'lobby') return;
    const m = normalizeTeacherMode(mode);
    if (normalizeTeacherMode(room.meta.mode) === m) return;
    audio.sfx('pop');
    try { await adapter.update(T.pin, 'meta', { mode: m, updatedAt: Date.now() }); }
    catch (e) { console.error(e); toast('모드를 바꾸지 못했어요. 다시 눌러 주세요.'); }
  }
  async function reshuffleTeams() {
    const room = T.room;
    if (!room || !room.meta || room.meta.state !== 'lobby') return;
    if (normalizeTeacherMode(room.meta.mode) !== 'team') return;
    const seed = nextTeamSeed(room.players || {}, room.meta.teamSeed);
    audio.sfx('pop');
    try { await adapter.update(T.pin, 'meta', { teamSeed: seed, updatedAt: Date.now() }); }
    catch (e) { console.error(e); toast('팀을 다시 섞지 못했어요.'); }
  }

  function renderTeacherLobby(room) {
    const root = $('#teacher-root');
    const pin = room.meta.pin || T.pin;
    const joinUrl = buildJoinUrl(pin);
    const qrSrc = 'https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=12&data=' + encodeURIComponent(joinUrl);
    const isFile = location.protocol === 'file:';
    const mode = normalizeTeacherMode(room.meta.mode);
    const modeInfo = quizModeInfo(state.quiz.questions, mode);
    const pillText = mode === 'race' ? '🤖 로봇탈출 레이스 · 교사 화면' : (mode === 'team' ? '⚡ 팀 파워업 · 교사 화면' : '🏫 수업용 · 교사 화면');
    const countText = (mode === 'class') ? (modeInfo.total + '문제') : (modeInfo.total + '문제 중 ' + modeInfo.actual + '문제 진행');
    root.innerHTML =
      '<div class="teacher-lobby">' +
      '<div class="lobby-head">' +
      '<span class="stage-pill">' + pillText + '</span>' +
      '<h2>아이들이 입장할 방을 열었어요!</h2>' +
      '<p class="muted">방 번호(PIN)나 링크·QR로 접속해 <b>닉네임만</b> 입력하면 돼요. (' + esc(room.meta.quizTitle || state.quiz.title) + ' · ' + countText + ')</p>' +
      '</div>' +
      lobbyModeCardHTML(room, modeInfo) +
      lobbyV18SettingsHTML(room) +
      '<div class="lobby-grid">' +
      '<div class="card pin-card">' +
      '<div class="card-label">방 번호 (PIN)</div>' +
      '<div class="pin-digits" id="lobby-pin">' + esc(pin) + '</div>' +
      '<div class="join-url-row">' +
      '<input class="join-url-input" id="lobby-url" readonly value="' + esc(joinUrl) + '" aria-label="학생 접속 링크">' +
      '<button type="button" class="btn primary sm" id="lobby-copy">복사</button>' +
      '</div>' +
      '<div class="qr-wrap">' +
      '<img class="qr-img" id="lobby-qr" src="' + esc(qrSrc) + '" alt="학생 접속 QR 코드" loading="lazy">' +
      '<div class="qr-fallback" id="lobby-qr-fallback" hidden>📷 QR 코드를 불러오지 못했어요.<br>위 링크를 복사해 보내 주세요.</div>' +
      '</div>' +
      (isFile ? '<p class="helper">💡 지금은 파일로 열어서 링크·QR이 다른 기기에서 열리지 않아요. GitHub Pages에 배포하면 학생 폰에서 바로 접속할 수 있어요!</p>' : '') +
      '<div class="lobby-test-row">' +
      '<button type="button" class="btn soft sm" id="lobby-open-student">↗ 학생 화면 새 창으로 열기 (테스트)</button>' +
      '</div>' +
      '</div>' +
      '<div class="card players-card">' +
      '<div class="card-head-row"><h3>🙋 입장한 친구</h3><span class="count-badge"><b id="lobby-count">0</b>명</span></div>' +
      '<div class="player-chips" id="lobby-players"></div>' +
      '<div class="lobby-note">📌 앱 설치·회원가입 없이 PIN만 누르면 참여 완료!<br>친구가 입장하면 여기에 바로 나타나요.</div>' +
      '</div>' +
      '</div>' +
      '<div class="lobby-actions">' +
      '<button type="button" class="btn ghost" id="lobby-close">← 방 닫고 홈으로</button>' +
      '<button type="button" class="btn primary xl" id="lobby-start"' + (modeInfo.actual > 0 ? '' : ' disabled') + '>수업 시작 →</button>' +
      '</div>' +
      (adapterMode === 'firebase' ? '<p class="helper teacher-account-note" id="teacher-account-note">🔒 선생님 Google 계정 로그인으로 연 방이에요 · <button type="button" class="link-btn" id="btn-teacher-signout">교사 로그아웃</button></p>' : '') +
      '</div>';

    renderLobbyPlayers(room);

    const qrImg = $('#lobby-qr');
    const qrFb = $('#lobby-qr-fallback');
    if (qrImg) {
      const fail = function () { qrImg.classList.add('failed'); if (qrFb) qrFb.hidden = false; };
      qrImg.addEventListener('error', fail);
      qrImg.addEventListener('load', function () { if (qrImg.naturalWidth === 0) fail(); });
      if (qrImg.complete && qrImg.naturalWidth === 0) fail();
      // 인터넷이 느리거나 막힌 곳에서는 5초 뒤 QR 대신 링크 복사 안내를 보여 줘요
      clearTimeout(T.qrTimer);
      T.qrTimer = setTimeout(function () {
        if (qrImg.isConnected && (!qrImg.complete || qrImg.naturalWidth === 0)) fail();
      }, 5000);
    }
    const copyBtn = $('#lobby-copy');
    if (copyBtn) copyBtn.addEventListener('click', function () { copyText(joinUrl, '학생 접속 링크를 복사했어요!'); });
    // v1.8: 교사 대기실 — 로봇 얼굴 사진 업로드(로컬만) · 아바타 직접 고르기 토글
    const robotUpload = $('#robot-face-upload');
    if (robotUpload) robotUpload.addEventListener('change', onRobotFaceFile);
    const robotReset = $('#robot-face-reset');
    if (robotReset) robotReset.addEventListener('click', clearRobotFace);
    const avatarToggle = $('#avatar-choose-toggle');
    if (avatarToggle) avatarToggle.addEventListener('click', toggleAvatarChoose);
    const openBtn = $('#lobby-open-student');
    if (openBtn) openBtn.addEventListener('click', function () { window.open(joinUrl, '_blank'); });
    const startBtn = $('#lobby-start');
    if (startBtn) startBtn.addEventListener('click', startClass);
    const closeBtn = $('#lobby-close');
    if (closeBtn) closeBtn.addEventListener('click', async function () {
      const ok = await confirmDialog({ title: '방을 닫을까요?', message: '방을 닫으면 입장해 있던 학생 화면도 닫혀요.', okText: '방 닫기', cancelText: '취소' });
      if (!ok) return;
      await closeTeacherRoom();
      goHome();
    });
  }

  async function startClass() {
    const room = T.room;
    if (!room || room.meta.state !== 'lobby') return;
    const mode = normalizeTeacherMode(room.meta.mode);
    // v1.5: 게임 모드(스피드 레이스 · 팀 파워업)에서는 발표형(present)을 자동으로 빼고 시작해요 (혼자 반복과 같은 필터)
    const active = buildModeQuestions(state.quiz.questions, mode, {
      shuffleQuestions: settings.shuffleQuestions,
      shuffleOptions: settings.shuffleOptions,
    });
    if (!active.length) {
      toast(mode === 'class' ? '문제가 없어요. 편집기에서 문제를 추가해 주세요.' : '발표형 문제만 있어서 게임 모드에서 풀 문제가 없어요. 수업용 모드로 진행해 주세요.');
      return;
    }
    const now = Date.now();
    const first = active[0];
    // v1.8: 🤖 로봇탈출 레이스는 설명 시간(intro) 없이 즉시 출발 — 경보 → "로봇이 깨어났다! 탈출!" → 3·2·1 (약 3초) 뒤 1번 문제
    const isRace = mode === 'race';
    const firstStartAt = isRace ? (now + LAUNCH_MS) : 0;
    T.processed = {}; T.inFlight = new Set(); T.viewKey = ''; T.lastTickSec = null; T.autoRevealKey = null;
    try {
      await adapter.update(T.pin, '', {
        quiz: { title: state.quiz.title || '퀴즈', questions: active },
        answers: {},
        mini: null,
        // v1.1: 수업용은 먼저 intro(설명 시간)로 열고, 교사가 [계속]을 누르면 question(카운트다운) 시작
        // v1.8: 레이스는 바로 question(출발 3·2·1 카운트다운 후 풀이)
        'meta/state': isRace ? 'question' : 'intro',
        'meta/qIndex': 0,
        'meta/total': active.length,
        'meta/quizTitle': state.quiz.title || '퀴즈',
        'meta/mode': mode,
        'meta/miniKind': null, 'meta/miniKey': null, 'meta/miniQ': null,
        'meta/miniSeed': 0, 'meta/miniStartedAt': 0, 'meta/miniEndsAt': 0,
        'meta/questionStartedAt': firstStartAt,
        'meta/questionEndsAt': isRace ? (firstStartAt + (first.timeLimit || 30) * 1000) : 0,
        'meta/updatedAt': now,
      });
    } catch (e) {
      console.error(e);
      toast('수업을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.');
      return;
    }
    if (!Object.keys(room.players || {}).length) toast('입장한 친구가 없어요. 혼자서 테스트로 진행할게요.');
    audio.newRound(); // v1.7: 수업(라운드) 시작마다 배경음악 새 랜덤 곡
    if (isRace) { audio.sfx('alarm'); } else { audio.sfx('pop'); }
  }

  async function goToQuestion(index) {
    const room = T.room;
    if (!room) return;
    const q = room.quiz.questions[index];
    if (!q) return;
    const now = Date.now();
    T.lastTickSec = null; T.autoRevealKey = null;
    try {
      // 다음 문제도 항상 intro(설명 시간)부터 시작해요
      await adapter.update(T.pin, 'meta', {
        state: 'intro', qIndex: index,
        questionStartedAt: 0, questionEndsAt: 0, updatedAt: now,
      });
    } catch (e) { console.error(e); toast('다음 문제로 넘기지 못했어요.'); }
  }

  // v1.1: 교사가 [계속 → 풀이 시작]을 누르면(또는 Space/Enter) 카운트다운 시작 + 학생 답안 열림
  async function beginSolving() {
    const room = T.room;
    if (!room || !room.meta || room.meta.state !== 'intro') return;
    if (T.busy) return;
    const q = room.quiz && room.quiz.questions && room.quiz.questions[room.meta.qIndex];
    if (!q) return;
    T.busy = true;
    const now = Date.now();
    T.lastTickSec = null; T.autoRevealKey = null;
    try {
      await adapter.update(T.pin, 'meta', {
        state: 'question',
        questionStartedAt: now,
        questionEndsAt: now + q.timeLimit * 1000,
        updatedAt: now,
      });
    } catch (e) {
      console.error(e);
      toast('풀이를 시작하지 못했어요. 다시 눌러 주세요.');
    }
    T.busy = false;
  }

  async function revealCurrent() {
    const room = T.room;
    if (!room || !room.meta || room.meta.state !== 'question') return;
    const q = room.quiz && room.quiz.questions && room.quiz.questions[room.meta.qIndex];
    if (q && q.type === 'present') return; // 발표형은 정답 공개 없음
    if (T.busy) return;
    const mode = normalizeTeacherMode(room.meta.mode);
    T.busy = true;
    try {
      if (mode === 'race') {
        // v1.8: 바로 채점 → ① 정답 보너스 코인 러너(8초) / 오답자는 핵심 해설
        const now = Date.now();
        const qIndex = Number(room.meta.qIndex) || 0;
        await adapter.update(T.pin, 'meta', {
          state: 'minigame', miniKind: 'coin', miniKey: raceV18MiniKey('coin', qIndex), miniQ: qIndex,
          miniSeed: Math.floor(Math.random() * 1e9), revealedAt: now,
          miniStartedAt: now + 500, miniEndsAt: now + 500 + COIN_RUNNER_MS, updatedAt: now,
        });
      } else {
        await adapter.update(T.pin, 'meta', { state: 'distribution', revealedAt: Date.now(), updatedAt: Date.now() });
      }
    } catch (e) { console.error(e); }
    T.busy = false;
  }

  async function showExplanation() {
    const room = T.room;
    if (!room || !room.meta) return;
    const q = room.quiz && room.quiz.questions && room.quiz.questions[room.meta.qIndex];
    const fromPresent = room.meta.state === 'question' && q && q.type === 'present';
    if (room.meta.state !== 'distribution' && !fromPresent) return;
    try { await adapter.update(T.pin, 'meta', { state: 'explanation', updatedAt: Date.now() }); } catch (e) { console.error(e); }
  }

  async function nextFromQuestion() {
    const room = T.room;
    if (!room || !room.meta || room.meta.state !== 'question') return;
    const idx = room.meta.qIndex;
    if (idx + 1 < room.meta.total) await goToQuestion(idx + 1);
    else {
      try { await adapter.update(T.pin, 'meta', { state: 'podium', updatedAt: Date.now() }); } catch (e) { console.error(e); }
    }
  }

  async function nextFromExplanation() {
    const room = T.room;
    if (!room || room.meta.state !== 'explanation') return;
    const idx = room.meta.qIndex;
    if (idx + 1 < room.meta.total) await goToQuestion(idx + 1);
    else {
      try { await adapter.update(T.pin, 'meta', { state: 'podium', updatedAt: Date.now() }); } catch (e) { console.error(e); }
    }
  }

  async function restartRoom() {
    const room = T.room;
    if (!room) return;
    const patch = {
      answers: {},
      mini: null,
      'meta/state': 'lobby', 'meta/qIndex': 0,
      'meta/miniKind': null, 'meta/miniKey': null, 'meta/miniQ': null,
      'meta/questionStartedAt': 0, 'meta/questionEndsAt': 0, 'meta/updatedAt': Date.now(),
    };
    Object.keys(room.players || {}).forEach(function (pid) {
      patch['players/' + pid + '/score'] = 0;
      patch['players/' + pid + '/correctCount'] = 0;
      patch['players/' + pid + '/answers'] = null;
    });
    T.viewKey = ''; T.processed = {}; T.inFlight = new Set();
    PH.picked = new Set();
    try { await adapter.update(T.pin, '', patch); } catch (e) { console.error(e); toast('다시 시작하지 못했어요.'); }
  }

  function processNewAnswers(room) {
    const meta = room.meta || {};
    if (meta.state !== 'question' && !(meta.state === 'minigame' && meta.miniKind === 'coin')) return;
    const qIndex = meta.qIndex;
    const q = room.quiz && room.quiz.questions && room.quiz.questions[qIndex];
    if (!q) return;
    if (q.type === 'present') return; // 발표형은 채점·점수 없음
    if (!T.processed[qIndex]) T.processed[qIndex] = {};
    const processed = T.processed[qIndex];
    const answers = (room.answers && room.answers[qIndex]) || {};
    const limitMs = Math.max(1, q.timeLimit * 1000);

    Object.keys(answers).forEach(function (pid) {
      const ans = answers[pid];
      if (!ans || processed[pid]) return;
      if (ans.correct !== undefined && ans.correct !== null) { processed[pid] = true; return; }
      const player = room.players && room.players[pid];
      if (!player) { processed[pid] = true; return; }
      const flightKey = qIndex + ':' + pid;
      if (T.inFlight.has(flightKey)) return;

      const detail = gradeDetail(q, ans);
      const correct = detail.correct;
      const at = Number(ans.at) || Date.now();
      const ms = Math.max(0, Math.min(limitMs, at - (Number(meta.questionStartedAt) || at)));
      const speedBase = Math.max(10, Math.round((q.points * (0.5 + 0.5 * (1 - ms / limitMs))) / 10) * 10);
      const gained = detail.correct ? speedBase : (detail.partial ? matchPartialPoints(speedBase, detail) : 0);
      const newScore = (Number(player.score) || 0) + gained;
      const newCorrect = (Number(player.correctCount) || 0) + (correct ? 1 : 0);

      const rec = { correct: correct, partial: detail.partial, gained: gained, ms: ms };
      if (q.type === 'choice' || q.type === 'ox') rec.choice = Number(ans.choice);
      else if (q.type === 'match') { rec.match = ans.match; rec.matchCorrect = detail.correctPairs; rec.matchTotal = detail.totalPairs; }
      else if (q.type === 'short' || q.type === 'blank') rec.text = ans.text;
      else if (q.type === 'order') rec.order = ans.order;

      // v1.5: 게임 모드 기록 — 같은 답안 객체(answers/qIndex/pid)와 개인 기록(rec)에 함께 넣어요 (추가 write 없음)
      const gmode = normalizeTeacherMode(meta.mode);
      let raceInfo = null;
      if (gmode === 'team') {
        const teamMap = computeTeamAssignment(room.players, meta.teamSeed).playerTeam;
        rec.teamId = ans.teamId || teamMap[pid] || '';
      }
      // v1.8: 레이스 이동(pos)은 저장된 답안·미니게임 기록으로 computeRaceV18이 계산해요 → 여기서는 기록만 남겨요
      if (gmode === 'race') raceInfo = null;

      const patch = {};
      patch['answers/' + qIndex + '/' + pid + '/correct'] = correct;
      patch['answers/' + qIndex + '/' + pid + '/partial'] = detail.partial;
      patch['answers/' + qIndex + '/' + pid + '/gained'] = gained;
      patch['answers/' + qIndex + '/' + pid + '/ms'] = ms;
      if (gmode === 'team' && rec.teamId) patch['answers/' + qIndex + '/' + pid + '/teamId'] = rec.teamId;
      // v1.8: 레이스 이동(pos)은 computeRaceV18이 계산 → 여기선 추가 write 없음
      if (q.type === 'match') {
        patch['answers/' + qIndex + '/' + pid + '/matchCorrect'] = detail.correctPairs;
        patch['answers/' + qIndex + '/' + pid + '/matchTotal'] = detail.totalPairs;
      }
      patch['players/' + pid + '/score'] = newScore;
      patch['players/' + pid + '/correctCount'] = newCorrect;
      patch['players/' + pid + '/answers/' + qIndex] = rec;

      T.inFlight.add(flightKey);
      adapter.update(T.pin, '', patch).then(function () {
        processed[pid] = true;
      }).catch(function (err) {
        console.warn('점수 반영 실패', err);
      }).finally(function () {
        T.inFlight.delete(flightKey);
      });
    });
  }

  function typePillHTML(q, extraClass) {
    const cls = 'type-pill' + (q.type === 'ox' ? ' ox' : (q.type !== 'choice' ? ' ' + q.type : '')) + (extraClass ? ' ' + extraClass : '');
    return '<span class="' + cls + '">' + esc(TYPE_LABELS[q.type] || '선택형') + '</span>';
  }

  // v1.1: intro(문제 공개 · 교사 설명 시간) — 타이머 숨김/정지, [계속 → 풀이 시작] 버튼
  function teacherIntroHTML(room) {
    const meta = room.meta;
    const q = room.quiz.questions[meta.qIndex];
    const isPresent = q.type === 'present';
    return '<div class="stage stage-intro">' +
      '<div class="stage-bar">' +
      '<div class="stage-left"><span class="stage-pill">문제 <b>' + (meta.qIndex + 1) + '</b> / ' + meta.total + '</span>' +
      typePillHTML(q) +
      '<span class="intro-pill">' + (isPresent ? '💬 발표 · 토의 문제' : '⏸ 설명 시간') + '</span></div>' +
      '<span class="answered-pill">🙋 입장한 친구 <b data-total>0</b>명</span>' +
      '</div>' +
      questionCardHTML(q, false) +
      '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, { interactive: false, locked: true, mode: 'teacher' }) + '</div>' +
      '<div class="stage-actions center"><button type="button" class="btn primary xl pulse-cta" id="btn-begin-question">' + (isPresent ? '계속 → 발표·토의 시작' : '계속 → 풀이 시작') + '</button></div>' +
      '<p class="intro-hint">' + (isPresent
        ? '💡 문제를 소개한 뒤 [계속]을 누르면 친구들과 이야기를 나누는 발표·토의 시간이 열려요. (Space / Enter 로도 시작)'
        : '💡 문제를 설명한 뒤 [계속]을 누르면 카운트다운과 함께 학생 답안이 열려요. (Space / Enter 로도 시작)') + '</p>' +
      stageBottomBarHTML(room) +
      '</div>';
  }

  function teacherQuestionHTML(room) {
    const meta = room.meta;
    const q = room.quiz.questions[meta.qIndex];
    if (q.type === 'present') {
      const isLast = meta.qIndex + 1 >= meta.total;
      return '<div class="stage stage-question stage-present">' +
        '<div class="stage-bar">' +
        '<div class="stage-left"><span class="stage-pill">문제 <b>' + (meta.qIndex + 1) + '</b> / ' + meta.total + '</span>' +
        typePillHTML(q) +
        '<span class="present-time-pill">💬 발표 · 토의 시간</span></div>' +
        '<span class="answered-pill">🙋 입장한 친구 <b data-total>0</b>명</span>' +
        '</div>' +
        questionCardHTML(q, false) +
        '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, { interactive: false, mode: 'teacher' }) + '</div>' +
        '<div class="stage-actions center">' +
        '<button type="button" class="btn soft" id="btn-present-explanation">해설 보기</button>' +
        '<button type="button" class="btn primary" id="btn-present-next">' + (isLast ? '최종 결과 보기 →' : '다음 문제 →') + '</button>' +
        '</div>' +
        stageBottomBarHTML(room) +
        '</div>';
    }
    return '<div class="stage stage-question">' +
      '<div class="stage-bar">' +
      '<div class="stage-left"><span class="stage-pill">문제 <b>' + (meta.qIndex + 1) + '</b> / ' + meta.total + '</span>' +
      typePillHTML(q) + '</div>' +
      '<span class="answered-pill">🙋 답한 친구 <b data-answered>0</b> / <span data-total>0</span>명</span>' +
      '</div>' +
      timerHTML() +
      questionCardHTML(q, false) +
      '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, { interactive: false, mode: 'teacher' }) + '</div>' +
      '<div class="stage-actions center"><button type="button" class="btn soft" id="btn-end-early">⏭ 바로 결과 보기</button></div>' +
      stageBottomBarHTML(room) +
      '</div>';
  }

  function teacherDistHTML(room) {
    const meta = room.meta;
    const q = room.quiz.questions[meta.qIndex];
    const answers = (room.answers && room.answers[meta.qIndex]) || {};
    const list = Object.values(answers);
    const answeredCount = list.length;
    const isChoice = q.type === 'choice' || q.type === 'ox';
    const isCorrectAns = function (a) {
      if (a.correct === true) return true;
      if (a.correct === false) return false;
      if (isChoice) return Number(a.choice) === q.correctIndex;
      return false;
    };
    const correctCount = list.filter(isCorrectAns).length;
    const partialCount = q.type === 'match' ? list.filter(function (a) { return isPartialRecord(q, a); }).length : 0;
    const rate = answeredCount ? Math.round(correctCount / answeredCount * 100) : 0;
    let msSum = 0, msCnt = 0;
    list.forEach(function (a) {
      if (typeof a.ms === 'number') { msSum += a.ms; msCnt++; }
      else if (typeof a.at === 'number') { msSum += Math.max(0, Math.min(q.timeLimit * 1000, a.at - meta.questionStartedAt)); msCnt++; }
    });
    const avgSec = msCnt ? (msSum / msCnt / 1000).toFixed(1) : '-';
    const statsHtml = '<div class="dist-stats' + (q.type === 'match' ? ' four' : '') + '">' +
      '<div class="stat"><span>정답률</span><b>' + rate + '%</b></div>' +
      '<div class="stat"><span>정답</span><b>' + correctCount + '명</b></div>' +
      (q.type === 'match' ? '<div class="stat part"><span>부분 점수</span><b>' + partialCount + '명</b></div>' : '') +
      '<div class="stat"><span>평균 응답</span><b>' + avgSec + '초</b></div>' +
      '</div>';

    let chartHtml = '';
    if (isChoice) {
      const n = q.type === 'ox' ? 2 : ((q.options && q.options.length >= 5) ? 5 : 4);
      const counts = new Array(n).fill(0);
      list.forEach(function (a) { const c = Number(a.choice); if (c >= 0 && c < n) counts[c]++; });
      const maxCount = Math.max(1, Math.max.apply(null, counts));
      const styles = q.type === 'ox' ? OX_STYLES : CHOICE_STYLES;
      const rows = [];
      for (let i = 0; i < n; i++) {
        const st = styles[i];
        const label = q.type === 'ox' ? (i === 0 ? 'O' : 'X') : (q.options[i] || '');
        const pct = answeredCount ? Math.round(counts[i] / answeredCount * 100) : 0;
        const width = counts[i] > 0 ? Math.max(5, Math.round(counts[i] / maxCount * 100)) : 0;
        rows.push(
          '<div class="dist-row' + (i === q.correctIndex ? ' correct' : '') + '">' +
          '<div class="dist-label"><span class="opt-badge ' + st.cls + '">' + st.shape + '</span>' +
          '<span class="dist-opt">' + esc(label) + '</span>' +
          (i === q.correctIndex ? '<span class="ok-badge">✓ 정답</span>' : '') + '</div>' +
          '<div class="dist-bar-wrap"><div class="dist-bar ' + st.cls + '" style="--w:' + width + '%"></div></div>' +
          '<div class="dist-count"><b>' + counts[i] + '</b>명 <small>' + pct + '%</small></div>' +
          '</div>'
        );
      }
      chartHtml = '<div class="dist-chart">' + rows.join('') + '</div>';
    } else {
      chartHtml = '<div class="dist-summary card">' +
        '<div class="card-label">정답</div>' +
        '<div class="dist-correct-text">' + esc(correctAnswerLabel(q)) + '</div>' +
        (q.type === 'blank' ? '<p class="blank-filled">✅ ' + esc(filledBlankText(q)) + '</p>' : '') +
        '</div>';
    }
    let matchHtml = '';
    if (q.type === 'match') {
      const entries = Object.keys(answers).map(function (pid) {
        return { pid: pid, a: answers[pid] || {}, name: ((room.players && room.players[pid]) || {}).name || '친구' };
      });
      matchHtml = matchDistReviewHTML(q, entries);
    }

    return '<div class="stage stage-dist">' +
      '<div class="stage-bar">' +
      '<div class="stage-left"><span class="stage-pill">문제 <b>' + (meta.qIndex + 1) + '</b> / ' + meta.total + '</span>' +
      '<span class="type-pill">' + (isChoice ? '정답 분포' : '정답 결과') + '</span></div>' +
      '<span class="answered-pill">🙋 응답 <b>' + answeredCount + '</b> / ' + Object.keys(room.players || {}).length + '명</span>' +
      '</div>' +
      '<h2 class="stage-title">' + (isChoice ? '📊 정답 분포' : '📊 정답 결과') + '</h2>' +
      statsHtml +
      chartHtml +
      matchHtml +
      teamQuestionGainHTML(room) +
      '<div class="stage-actions center"><button type="button" class="btn primary xl" id="btn-show-explanation">해설 보기 →</button></div>' +
      stageBottomBarHTML(room) +
      '</div>';
  }

  function teacherExpHTML(room) {
    const meta = room.meta;
    const q = room.quiz.questions[meta.qIndex];
    const media = mediaHTML(q.explanationImage, q.explanationYoutubeUrl, q.explanationYoutubeStart, q.explanationYoutubeEnd);
    const text = q.explanation ? esc(q.explanation) : '<span class="muted">해설이 없어요.</span>';
    const isLast = meta.qIndex + 1 >= meta.total;
    return '<div class="stage stage-exp">' +
      '<div class="stage-bar"><div class="stage-left">' +
      '<span class="stage-pill">문제 <b>' + (meta.qIndex + 1) + '</b> / ' + meta.total + '</span>' +
      typePillHTML(q, 'sm') +
      '<span class="type-pill">' + (q.type === 'present' ? '발표 · 토의' : '해설') + '</span></div></div>' +
      '<div class="exp-grid">' +
      expAnswerCardHTML(q) +
      '<div class="exp-body card">' +
      '<h2 class="exp-title">💡 해설</h2>' +
      '<p class="exp-text">' + text + '</p>' +
      (media ? '<div class="exp-media">' + media + '</div>' : '') +
      '</div>' +
      '</div>' +
      '<div class="stage-actions center"><button type="button" class="btn primary xl" id="btn-next-question">' + (isLast ? '🏆 최종 결과 보기' : '다음 문제 →') + '</button></div>' +
      stageBottomBarHTML(room) +
      '</div>';
  }

  /* ── v1.8: 게임 모드 시상식 블록 ── */
  // 🤖 로봇탈출 레이스: `레이스 탈출 1·2·3위`와 `정답률·점수 MVP`를 분리 표시 (역전한 친구도, 꾸준히 맞힌 친구도 칭찬)
  function raceResultBlockHTML(room) {
    const rv = computeRaceV18(room);
    const top3 = rv.ranking.slice(0, 3);
    const players = Object.values(room.players || {});
    const scorable = ((room.quiz && room.quiz.questions) || []).filter(isScorable).length || 1;
    const scoreSorted = players.slice().sort(function (a, b) {
      return ((Number(b.score) || 0) - (Number(a.score) || 0)) || String(a.name || '').localeCompare(String(b.name || ''), 'ko');
    });
    const scoreMvp = (scoreSorted.length && Number(scoreSorted[0].score) > 0) ? scoreSorted[0] : null;
    const rateSorted = players.slice().sort(function (a, b) {
      return ((Number(b.correctCount) || 0) - (Number(a.correctCount) || 0)) || ((Number(b.score) || 0) - (Number(a.score) || 0)) || String(a.name || '').localeCompare(String(b.name || ''), 'ko');
    });
    const rateMvp = (rateSorted.length && Number(rateSorted[0].correctCount) > 0) ? rateSorted[0] : null;
    const medals = ['🥇', '🥈', '🥉'];
    const items = top3.map(function (r, i) {
      return '<li class="race-result-item' + (i === 0 ? ' first' : '') + '" data-race-result-rank="' + (i + 1) + '">' +
        '<span class="rr-medal" aria-hidden="true">' + medals[i] + '</span>' +
        avatarNameHTML(r.avatar, r.name, 30) +
        '<span class="race-name">' + esc(r.name) + '</span>' +
        '<b class="race-pct">' + r.pos + '%</b>' +
        (r.finished ? '<span class="race-badge finish">🏁 탈출!</span>' : '') +
        '</li>';
    }).join('');
    const title = top3[0]
      ? ('🏁 ' + esc(top3[0].name) + ' — ' + (top3[0].finished ? '가장 먼저 탈출!' : '가장 멀리 간 친구!'))
      : '참가자가 없어요';
    return '<div class="race-v18-results" id="race-result">' +
      '<div class="card race-result rv18-race" id="race-result-rank">' +
      '<div class="card-head-row"><span class="card-label">🏁 레이스 탈출 1·2·3위</span><span class="pill-soft">🤖 로봇탈출 레이스</span></div>' +
      '<h3 class="race-result-title">' + title + '</h3>' +
      '<ul class="race-result-list rv18-race-list">' + (items || '<li class="muted">참가자가 없어요</li>') + '</ul>' +
      '</div>' +
      '<div class="card race-result rv18-mvp" id="race-mvp">' +
      '<div class="card-head-row"><span class="card-label">🏆 정답률 · 점수 MVP</span><span class="pill-soft">꾸준히 맞힌 친구</span></div>' +
      '<ul class="rv18-mvp-list">' +
      '<li data-mvp="score">👑 <b>점수 MVP</b> ' + (scoreMvp ? (avatarNameHTML(scoreMvp.avatar, scoreMvp.name, 28) + ' <b class="mvp-name">' + esc(scoreMvp.name) + '</b> — ' + fmtNum(scoreMvp.score) + '점') : '아직 없음') + '</li>' +
      '<li data-mvp="rate">🎯 <b>정답률 MVP</b> ' + (rateMvp ? (avatarNameHTML(rateMvp.avatar, rateMvp.name, 28) + ' <b class="mvp-name">' + esc(rateMvp.name) + '</b> — ' + Math.round((Number(rateMvp.correctCount) || 0) / scorable * 100) + '% (' + (Number(rateMvp.correctCount) || 0) + '/' + scorable + ')') : '아직 없음') + '</li>' +
      '</ul>' +
      '</div>' +
      '</div>';
  }
  function teamPodiumBlockHTML(room) {
    const st = computeTeamState(room);
    const medals = ['🥇', '🥈', '🥉', '4️⃣'];
    const items = st.ranking.map(function (t, i) {
      const members = t.members.map(function (p) { return esc(p.name); }).join(', ');
      return '<li class="team-podium-item ' + t.cls + '" data-team-podium-rank="' + (i + 1) + '" data-team-id="' + t.id + '">' +
        '<span aria-hidden="true">' + (medals[i] || '') + '</span>' + teamBadgeHTML(t) +
        '<b class="team-podium-name">' + esc(t.name) + '</b>' +
        '<span class="team-podium-score">' + fmtNum(t.score) + '점</span>' +
        '<span class="team-podium-members">' + (members || '친구 없음') + '</span>' +
        '</li>';
    }).join('');
    const mvp = st.mvp;
    return '<div class="card team-podium" id="team-podium">' +
      '<div class="card-head-row"><span class="card-label">⚡ 팀 우승 시상식</span><span class="pill-soft">팀 파워업 · ' + st.teamCount + '팀</span></div>' +
      '<h3 class="race-result-title">🏆 우승 팀: ' + (st.ranking[0] ? esc(st.ranking[0].name) : '-') + '</h3>' +
      '<ul class="team-podium-list">' + items + '</ul>' +
      '<div class="team-mvp" id="team-mvp">👑 개인 MVP: <b>' + (mvp ? (esc(mvp.name) + '</b> — ' + fmtNum(mvp.score) + '점') : '아직 없음</b>') + '</div>' +
      '</div>';
  }

  function teacherPodiumHTML(room) {
    const ranking = computeRanking(room.players);
    const qs = room.quiz.questions || [];
    const total = qs.length || room.meta.total;
    const scorableTotal = qs.filter(isScorable).length;

    function slot(idx, rank, medal) {
      const p = ranking[idx];
      return '<div class="podium-slot p' + rank + (p ? '' : ' empty') + '">' +
        '<div class="podium-person">' +
        '<span class="podium-medal" aria-hidden="true">' + medal + '</span>' +
        '<div class="podium-name">' + (p ? esc(p.name) : '—') + '</div>' +
        '<div class="podium-score">' + (p ? fmtNum(p.score) + '점' : '참가자 없음') + '</div>' +
        '<div class="podium-sub">' + (p ? p.correctCount + '/' + scorableTotal + ' 정답' : '') + '</div>' +
        '</div>' +
        '<div class="podium-block"><span class="podium-place">' + rank + '</span></div>' +
        '</div>';
    }

    let table = '<div class="empty-state">참가한 친구가 없어요.</div>';
    if (ranking.length) {
      table = '<div class="table-scroll"><table class="results-table">' +
        '<thead><tr><th>순위</th><th>닉네임</th><th>점수</th><th>정답</th><th>정답률</th><th>문항별</th></tr></thead><tbody>' +
        ranking.map(function (r, i) {
          const pl = (room.players && room.players[r.id]) || {};
          const marks = qs.map(function (q, qi) {
            if (q.type === 'present') return '<span class="mark talk" title="' + (qi + 1) + '번 문제 (발표형)">💬</span>';
            const a = pl.answers && pl.answers[qi];
            const part = isPartialRecord(q, a);
            const cls = !a ? 'none' : (a.correct ? 'ok' : (part ? 'part' : 'bad'));
            const txt = !a ? '–' : (a.correct ? 'O' : (part ? '△' : 'X'));
            const title = (qi + 1) + '번 문제' + (part ? (' (' + (a.matchCorrect || 0) + '/' + (a.matchTotal || (q.pairs || []).length) + '쌍 부분 점수)') : '');
            return '<span class="mark ' + cls + '" title="' + esc(title) + '">' + txt + '</span>';
          }).join('');
          const rate = scorableTotal ? Math.round(r.correctCount / scorableTotal * 100) : 0;
          return '<tr>' +
            '<td><span class="rank-num rank-' + (i + 1) + '">' + (i + 1) + '</span></td>' +
            '<td class="td-name">' + avatarNameHTML(playerAvatarOf(room, r.id), r.name, 26) + esc(r.name) + '</td>' +
            '<td><b>' + fmtNum(r.score) + '</b>점</td>' +
            '<td>' + r.correctCount + ' / ' + scorableTotal + '</td>' +
            '<td>' + rate + '%</td>' +
            '<td class="td-marks">' + marks + '</td>' +
            '</tr>';
        }).join('') +
        '</tbody></table></div>';
    }

    const mode = normalizeTeacherMode(room.meta.mode);
    const modeTag = mode === 'race' ? ' · 🤖 로봇탈출 레이스' : (mode === 'team' ? ' · 팀 파워업' : '');
    const extraTop = (mode === 'race') ? raceResultBlockHTML(room) : (mode === 'team' ? teamPodiumBlockHTML(room) : '');
    return '<div class="stage stage-podium">' +
      '<div class="podium-head"><span class="stage-pill">🏆 최종 결과' + modeTag + '</span>' +
      '<h2>시상식!</h2>' +
      '<p class="muted">' + esc(room.quiz.title || room.meta.quizTitle || '퀴즈') + ' · ' + total + '문제' + (scorableTotal !== total ? ' (점수 문항 ' + scorableTotal + '개)' : '') + '</p></div>' +
      extraTop +
      '<div class="podium">' + slot(1, 2, '🥈') + slot(0, 1, '🥇') + slot(2, 3, '🥉') + '</div>' +
      '<div class="results-card">' +
      '<div class="card-head-row"><h3>📋 전체 순위</h3><span class="pill-soft">' + ranking.length + '명</span></div>' +
      table +
      '</div>' +
      '<div class="stage-actions wrap">' +
      '<button type="button" class="btn soft" id="btn-csv">📥 CSV 저장</button>' +
      '<button type="button" class="btn soft" id="btn-restart-room">🔁 같은 퀴즈로 다시 하기</button>' +
      '<button type="button" class="btn primary" id="btn-close-room">수업 종료 · 홈으로</button>' +
      '</div>' +
      '</div>';
  }

  function bindTeacherPodium(room) {
    const csvBtn = $('#btn-csv');
    if (csvBtn) csvBtn.addEventListener('click', function () { downloadResultsCSV(room); });
    const restartBtn = $('#btn-restart-room');
    if (restartBtn) restartBtn.addEventListener('click', async function () {
      const ok = await confirmDialog({
        title: '같은 퀴즈로 다시 하기',
        message: '모든 점수를 0으로 되돌리고 대기실로 돌아가요. 같은 친구들이 그대로 다시 참여할 수 있어요.',
        okText: '다시 시작', cancelText: '취소',
      });
      if (ok) await restartRoom();
    });
    const closeBtn = $('#btn-close-room');
    if (closeBtn) closeBtn.addEventListener('click', async function () {
      await closeTeacherRoom();
      goHome();
    });
  }

  /* ───────────────────────── CSV 내보내기 ───────────────────────── */
  function csvCell(v) {
    const s = String(v == null ? '' : v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function buildResultsCSV(room) {
    const ranking = computeRanking(room.players);
    const qs = (room.quiz && room.quiz.questions) || [];
    const scorable = qs.filter(isScorable).length;
    const header = ['순위', '닉네임', '총점', '정답 수', '정답률(%)'].concat(qs.map(function (q, i) { return (i + 1) + '번 문제'; }));
    const rows = ranking.map(function (r, idx) {
      const p = (room.players && room.players[r.id]) || {};
      const row = [idx + 1, r.name, r.score, r.correctCount, scorable ? Math.round(r.correctCount / scorable * 100) : 0];
      qs.forEach(function (q, i) {
        if (q.type === 'present') { row.push('발표(점수 없음)'); return; }
        const a = p.answers && p.answers[i];
        if (!a) row.push('미응답');
        else if (a.correct) row.push('O (정답)');
        else if (isPartialRecord(q, a)) {
          const st = matchPairStats(q, a);
          const cp = (a.matchCorrect != null) ? Number(a.matchCorrect) : st.correct;
          const tp = (a.matchTotal != null) ? Number(a.matchTotal) : st.total;
          row.push('△ (부분 ' + cp + '/' + tp + '쌍 · +' + fmtNum(a.gained || 0) + '점, 답: ' + formatAnswerText(q, a) + ')');
        } else {
          const isChoice = q.type === 'choice' || q.type === 'ox';
          row.push((isChoice ? 'X (선택: ' : 'X (답: ') + formatAnswerText(q, a) + ')');
        }
      });
      return row;
    });
    return [header].concat(rows).map(function (row) { return row.map(csvCell).join(','); }).join('\r\n');
  }
  function downloadResultsCSV(room) {
    const csv = '\uFEFF' + buildResultsCSV(room);
    const d = new Date();
    const pad = function (n) { return String(n).padStart(2, '0'); };
    const stamp = '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes());
    downloadFile('quizkiz-results-' + stamp + '.csv', csv, 'text/csv;charset=utf-8');
    toast('결과 CSV를 저장했어요! 엑셀에서 바로 열려요.');
  }

  /* ═════════════════════════ 학생 ═════════════════════════ */
  function enterStudentJoin(prefillPin) {
    stopStudentTimer();
    audio.setBgmAllowed(false);
    showScreen('student');
    S.phase = 'join';
    syncRoomPinBar();
    const saved = readJson(sessionStorage.getItem(STUDENT_SESSION_KEY));
    const pin = (prefillPin != null ? prefillPin : ((saved && saved.pin) || ''));
    const name = (saved && saved.name) || S.lastName || '';
    renderStudentJoin(pin, name);
    if (/^\d{4,6}$/.test(pin)) tryResumeStudent(pin);
  }

  async function tryResumeStudent(pin) {
    await adapterReady;
    const saved = readJson(sessionStorage.getItem(STUDENT_SESSION_KEY));
    if (!saved || saved.pin !== pin || !saved.playerId) return;
    let room = null;
    try { room = await adapter.get(pin); } catch (e) {}
    if (!room || !room.players || !room.players[saved.playerId]) return;
    if (S.phase !== 'join') return;
    const pinEl = $('#stu-pin'), nameEl = $('#stu-name');
    if (pinEl) pinEl.value = pin;
    if (nameEl) nameEl.value = saved.name || '';
    joinStudent();
  }

  function renderStudentJoin(pinPrefill, namePrefill) {
    stopStudentTimer();
    S.phase = 'join';
    syncRoomPinBar();
    const root = $('#student-root');
    root.innerHTML =
      '<div class="student-wrap"><div class="card join-card">' +
      '<span class="stage-pill">🙋 학생 참가</span>' +
      '<h2>퀴즈에 참가해요!</h2>' +
      '<p class="muted" style="font-weight:600">앱 설치나 회원가입 없이 <b>방 번호</b>와 <b>닉네임</b>만 입력하면 돼요.</p>' +
      '<form id="stu-join-form" autocomplete="off" novalidate>' +
      '<label class="field"><span>방 번호 (PIN)</span>' +
      '<input class="input pin-input" id="stu-pin" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="4자리 번호" value="' + esc(pinPrefill || '') + '" required></label>' +
      '<label class="field"><span>닉네임 (이름 또는 번호)</span>' +
      '<input class="input" id="stu-name" maxlength="12" placeholder="예: 지우, 12번 민준" value="' + esc(namePrefill || '') + '" required></label>' +
      '<div id="stu-avatar-panel" class="avatar-panel" hidden></div>' +
      '<button class="btn primary xl block" type="submit" id="btn-join">입장하기 →</button>' +
      '</form>' +
      '<div class="join-foot"><button type="button" class="btn ghost sm" data-go="home">← 홈으로</button></div>' +
      '</div></div>';
    const form = $('#stu-join-form');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); joinStudent(); });
    // v1.8: PIN을 입력하면 방의 '아바타 직접 고르기 ON/OFF'를 미리 확인해서 아바타 선택 화면을 보여 줘요
    S.joinRoom = null; S.avatarChooseKnown = false; S.joinAvatarChoose = false;
    if (!S.avatarDraft) S.avatarDraft = loadSavedAvatar() || randomPlayerAvatar();
    const pinInput = $('#stu-pin');
    if (pinInput) pinInput.addEventListener('input', scheduleJoinRoomProbe);
    updateJoinAvatarPanel();
    if (pinPrefill && /^\d{4,6}$/.test(String(pinPrefill))) scheduleJoinRoomProbe();
    if (pinPrefill && namePrefill) { const b = $('#btn-join'); if (b) b.focus(); }
    else if (pinPrefill) { const n = $('#stu-name'); if (n) n.focus(); }
    else { const p = $('#stu-pin'); if (p) p.focus(); }
  }

  /* ── v1.8: 학생 입장 화면 — 조합형 인형 아바타 고르기 ── */
  function loadSavedAvatar() {
    const raw = readJson(localStorage.getItem(AVATAR_STORE_KEY));
    if (!raw) return null;
    const mod = AV();
    return mod ? mod.normalizeAvatar(raw) : null;
  }
  function saveAvatarLocal(av) {
    try { localStorage.setItem(AVATAR_STORE_KEY, JSON.stringify(av)); } catch (e) {}
  }
  let joinPinTimer = null;
  function scheduleJoinRoomProbe() {
    const pinEl = $('#stu-pin');
    if (!pinEl) return;
    const pin = String(pinEl.value || '').replace(/\D/g, '');
    clearTimeout(joinPinTimer);
    if (!/^\d{4,6}$/.test(pin)) {
      S.joinRoom = null; S.avatarChooseKnown = false; S.joinAvatarChoose = false;
      updateJoinAvatarPanel();
      return;
    }
    joinPinTimer = setTimeout(function () {
      Promise.resolve(adapterReady).then(function () { return adapter.get(pin); }).then(function (room) {
        if (S.phase !== 'join') return;
        const cur = String((($('#stu-pin') || {}).value) || '').replace(/\D/g, '');
        if (cur !== pin) return;
        S.joinRoom = room || null;
        S.avatarChooseKnown = !!(room && room.meta);
        S.joinAvatarChoose = !!(room && room.meta && room.meta.avatarChoose === true);
        updateJoinAvatarPanel();
      }).catch(function () {});
    }, 220);
  }
  function updateJoinAvatarPanel() {
    const panel = $('#stu-avatar-panel');
    if (!panel) return;
    const show = S.phase === 'join' && S.avatarChooseKnown && S.joinAvatarChoose === true;
    panel.hidden = !show;
    panel.dataset.avatarChoose = show ? 'on' : 'off';
    if (show) renderJoinAvatarPanel();
    else panel.innerHTML = '';
  }
  /* ── v1.8.1: 학생 입장 화면 — 귀여운 2D 캐릭터 12종 × 배경 링 10색 고르기 ── */
  function renderJoinAvatarPanel() {
    const panel = $('#stu-avatar-panel');
    if (!panel) return;
    const mod = AV();
    if (!mod) { panel.hidden = true; return; }
    if (!S.avatarDraft) S.avatarDraft = loadSavedAvatar() || mod.randomAvatar();
    const av = mod.normalizeAvatar(S.avatarDraft);
    S.avatarDraft = av;
    let chars = '';
    for (let i = 0; i < mod.CHARS.length; i++) {
      const c = mod.CHARS[i];
      const tmp = Object.assign({}, av); tmp.f = i;
      const on = Number(av.f) === i;
      chars += '<button type="button" class="av-opt av-char' + (on ? ' on' : '') + '" data-av-part="f" data-av-idx="' + i + '" data-char-id="' + c.id + '" aria-label="' + esc(c.name) + ' 캐릭터" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(c.name) + '">' +
        '<span class="av-opt-av">' + mod.svg(tmp) + '</span>' +
        '<span class="av-opt-name">' + esc(c.name) + '</span></button>';
    }
    let colors = '';
    for (let i = 0; i < mod.COLORS.length; i++) {
      const col = mod.COLORS[i];
      const on = Number(av.c) === i;
      colors += '<button type="button" class="av-color' + (on ? ' on' : '') + '" data-av-part="c" data-av-idx="' + i + '" data-color-id="' + col.id + '" aria-label="배경 링 ' + esc(col.name) + '" aria-pressed="' + (on ? 'true' : 'false') + '" title="' + esc(col.name) + '" style="background:' + col.bg + ';box-shadow:inset 0 0 0 4px ' + col.ring + '"></button>';
    }
    const chName = mod.CHARS[av.f] ? mod.CHARS[av.f].name : '';
    const colName = mod.COLORS[av.c] ? mod.COLORS[av.c].name : '';
    panel.innerHTML = '<div class="av-build-head"><b>🧸 내 캐릭터 아바타 고르기</b>' +
      '<button type="button" class="btn primary sm" id="av-random">🎲 랜덤</button></div>' +
      '<div class="av-build-body">' +
      '<div class="av-preview" id="av-preview">' + mod.html(av, { size: 92 }) + '<span class="av-preview-name" id="av-preview-name">' + esc(chName) + ' · ' + esc(colName) + '</span></div>' +
      '<div class="av-parts">' +
      '<div class="av-section-label">캐릭터 12종</div>' +
      '<div class="av-chars" id="av-chars" role="group" aria-label="캐릭터 고르기">' + chars + '</div>' +
      '<div class="av-section-label">배경 링 10색</div>' +
      '<div class="av-colors" id="av-colors" role="group" aria-label="배경 링 색 고르기">' + colors + '</div>' +
      '<p class="helper">캐릭터 12 × 배경 링 10색 = 120가지! 그냥 입장해도 랜덤으로 정해져요.</p>' +
      '</div>' +
      '</div>';
  }
  function onAvatarBuilderClick(e) {
    const root = e.target.closest('#stu-avatar-panel');
    if (!root) return false;
    const mod = AV();
    if (!mod) return true;
    if (e.target.closest('#av-random')) {
      S.avatarDraft = mod.randomAvatar();
      renderJoinAvatarPanel();
      audio.sfx('pop');
      return true;
    }
    const opt = e.target.closest('[data-av-part]');
    if (opt) {
      const part = opt.dataset.avPart;
      const idx = Number(opt.dataset.avIdx);
      const av = mod.normalizeAvatar(S.avatarDraft || mod.randomAvatar());
      if (part === 'f' || part === 'c') av[part] = idx;
      S.avatarDraft = av;
      renderJoinAvatarPanel();
      audio.sfx('pop');
      return true;
    }
    return true;
  }

  async function joinStudent() {
    await adapterReady;
    const pinEl = $('#stu-pin'), nameEl = $('#stu-name');
    if (!pinEl || !nameEl) return;
    const pin = String(pinEl.value || '').replace(/\D/g, '');
    const name = String(nameEl.value || '').trim().replace(/\s+/g, ' ').slice(0, 12);
    if (!/^\d{4,6}$/.test(pin)) { toast('방 번호(PIN) 4~6자리를 입력해 주세요.'); pinEl.focus(); return; }
    if (!name) { toast('닉네임을 입력해 주세요.'); nameEl.focus(); return; }
    S.lastName = name;

    let room = null;
    try { room = await adapter.get(pin); } catch (e) { toast('연결에 문제가 있어요. 잠시 후 다시 시도해 주세요.'); return; }
    if (!room || !room.meta) { toast('방 번호를 찾을 수 없어요. PIN을 다시 확인해 주세요.'); pinEl.focus(); return; }
    // v1.1: 중간 참여 — 진행 중인 어느 단계(lobby/intro/question/distribution/explanation/podium)든 들어올 수 있어요
    // (방이 닫히면 room 자체가 사라져서 위에서 걸러짐)

    let pid = null;
    const saved = readJson(sessionStorage.getItem(STUDENT_SESSION_KEY));
    const players = room.players || {};
    // v1.8: 아바타 — 교사가 '직접 고르기 ON'이면 학생이 고른 아바타, OFF면 자동 랜덤 배정
    const chooseOn = !!(room.meta && room.meta.avatarChoose === true);
    let avatar = null;
    if (saved && saved.pin === pin && saved.playerId && players[saved.playerId] && players[saved.playerId].avatar) {
      avatar = normalizePlayerAvatar(players[saved.playerId].avatar);
    } else if (chooseOn && S.avatarDraft) {
      avatar = normalizePlayerAvatar(S.avatarDraft);
    } else {
      avatar = randomPlayerAvatar();
    }
    try {
      if (saved && saved.pin === pin && saved.playerId && players[saved.playerId]) {
        pid = saved.playerId;
        const oldName = players[pid].name;
        const oldAvatar = players[pid].avatar;
        const patch = {};
        if (oldName !== name) {
          const clash = Object.values(players).some(function (p) { return p.id !== pid && normName(p.name) === normName(name); });
          if (clash) { toast('같은 닉네임이 이미 있어요. 조금 다르게 지어 주세요.'); nameEl.focus(); return; }
          patch.name = name;
        }
        if (avatar && JSON.stringify(oldAvatar || null) !== JSON.stringify(avatar)) patch.avatar = avatar;
        if (Object.keys(patch).length) await adapter.update(pin, 'players/' + pid, patch);
      } else {
        const clash = Object.values(players).some(function (p) { return normName(p.name) === normName(name); });
        if (clash) { toast('같은 닉네임이 이미 있어요. 뒤에 번호를 붙여 주세요 (예: 지우2).'); nameEl.focus(); return; }
        pid = 'p_' + uid();
        const player = { id: pid, name: name, joinedAt: Date.now(), score: 0, correctCount: 0 };
        if (avatar) player.avatar = avatar;
        await adapter.set(pin, 'players/' + pid, player);
      }
    } catch (e) {
      console.error(e);
      toast('입장하지 못했어요. 다시 시도해 주세요.');
      return;
    }

    S.pin = pin; S.playerId = pid;
    S.name = (players[pid] && players[pid].name) || name;
    S.avatar = avatar;
    if (avatar) { S.avatarDraft = avatar; saveAvatarLocal(avatar); }
    S.room = room; S.viewKey = ''; S.phase = 'in';
    S.answering = false; S.timeUpShown = false; S.lastSfxKey = null;
    S.podiumFxDone = false; S.roomClosedShown = false; S.sawPodium = false;
    S.draft = null; S.draftKey = '';
    sessionStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify({ pin: pin, playerId: pid, name: S.name }));
    audio.setBgmAllowed(false);
    syncRoomPinBar();
    if (S.unsub) { try { S.unsub(); } catch (e) {} }
    S.unsub = adapter.subscribe(pin, onStudentRoom);
  }

  function leaveStudent(removeFromLobby) {
    stopStudentTimer();
    stopStudentMiniGames();
    if (S.unsub) { try { S.unsub(); } catch (e) {} S.unsub = null; }
    if (removeFromLobby && S.pin && S.playerId) {
      try { adapter.remove(S.pin, 'players/' + S.playerId); } catch (e) {}
    }
    if (S.pin) sessionStorage.removeItem(STUDENT_SESSION_KEY);
    S.phase = 'join';
    S.pin = null; S.playerId = null; S.room = null; S.viewKey = '';
    S.answering = false; S.timeUpShown = false; S.lastSfxKey = null; S.podiumFxDone = false;
    S.draft = null; S.draftKey = '';
    syncRoomPinBar();
  }

  function stopStudentTimer() {
    if (S.timerId) { clearInterval(S.timerId); S.timerId = null; }
  }
  function ensureStudentTimer() {
    stopStudentTimer();
    S.timerId = setInterval(studentTick, 100);
  }
  // v1.8: 문제 타이머 표시 (레이스 출발 3·2·1 대기 중에는 제한 시간을 꽉 채워 보여 줘요)
  function updateStudentTimerVisual(room, q, now) {
    const meta = (room && room.meta) || {};
    const limitMs = (q.timeLimit || 30) * 1000;
    const startAt = Number(meta.questionStartedAt) || 0;
    const launchRemain = startAt - now;
    const remain = (Number(meta.questionEndsAt) || 0) - now;
    const shown = launchRemain > 0 ? limitMs : remain;
    updateTimerUI($('#student-root'), shown, limitMs);
    const ov = $('#stu-launch');
    if (ov) {
      if (launchRemain > 0) {
        ov.hidden = false;
        const numEl = ov.querySelector('[data-stu-launch-num]');
        if (numEl) numEl.textContent = String(clamp(Math.ceil(launchRemain / 1000), 1, 3));
        ov.classList.toggle('go', launchRemain < 600);
      } else ov.hidden = true;
    }
    return { remain: remain, launchRemain: launchRemain };
  }
  function studentTick() {
    const room = S.room;
    if (!room || !room.meta || room.meta.state !== 'question') { stopStudentTimer(); return; }
    const q = room.quiz && room.quiz.questions && room.quiz.questions[room.meta.qIndex];
    if (!q) { stopStudentTimer(); return; }
    const now = Date.now();
    const tv = updateStudentTimerVisual(room, q, now);
    if (tv.launchRemain > 0) return; // 출발 카운트다운 중에는 시간 종료 처리 안 함
    const remain = tv.remain;
    const sec = Math.ceil(Math.max(0, remain) / 1000);
    if (sec <= 5 && sec > 0 && sec !== S.lastTickSec) { S.lastTickSec = sec; audio.sfx('tick'); }
    if (remain <= 0 && !S.timeUpShown) {
      S.timeUpShown = true;
      const root = $('#student-root');
      if (root) {
        $$('.answer-tile[data-choice]', root).forEach(function (b) { b.disabled = true; });
        const st = $('#stu-status');
        const ans = room.answers && room.answers[room.meta.qIndex] && room.answers[room.meta.qIndex][S.playerId];
        if (st && !ans) st.innerHTML = '<div class="wait-banner danger">⏰ 시간 종료! 선생님이 정답을 공개할 때까지 기다려 주세요.</div>';
      }
    }
  }

  /* ── v1.1: 학생 내 순위 칩 (reveal 화면 및 실시간 랭킹 ON 시) ── */
  function studentRankInfo(room) {
    const ranking = computeRanking(room && room.players);
    const idx = ranking.findIndex(function (r) { return r.id === S.playerId; });
    if (idx < 0) return null;
    const me = (room.players && room.players[S.playerId]) || {};
    return { rank: idx + 1, total: ranking.length, score: Number(me.score) || 0 };
  }
  function studentRankChipHTML(room, live) {
    const info = studentRankInfo(room);
    if (!info) return '';
    return '<span class="my-rank-chip" id="stu-my-rank"' + (live ? ' data-live="1"' : '') + '>내 순위 <b>' + info.rank + '위</b> · ' + fmtNum(info.score) + '점</span>';
  }
  function updateStudentRankChip(room) {
    const root = $('#student-root');
    if (!root) return;
    let chip = root.querySelector('#stu-my-rank');
    if (!settings.liveTop5) {
      if (chip && chip.dataset.live === '1') chip.remove();
      return;
    }
    const info = studentRankInfo(room);
    if (!info) { if (chip) chip.remove(); return; }
    const html = '내 순위 <b>' + info.rank + '위</b> · ' + fmtNum(info.score) + '점';
    if (!chip) {
      const top = root.querySelector('.stu-top');
      if (!top) return;
      chip = document.createElement('span');
      chip.className = 'my-rank-chip';
      chip.id = 'stu-my-rank';
      chip.dataset.live = '1';
      const scorePill = top.querySelector('.score-pill');
      if (scorePill) top.insertBefore(chip, scorePill); else top.appendChild(chip);
    }
    chip.innerHTML = html;
  }

  function onStudentRoom(room) {
    if (S.phase !== 'in') return;
    if (!room) {
      if (!S.roomClosedShown) {
        S.roomClosedShown = true;
        toast('선생님이 방을 닫았어요.');
        leaveStudent(false);
        renderStudentJoin('', S.lastName || '');
      }
      return;
    }
    S.room = room;
    syncRoomPinBar();
    const meta = room.meta || {};
    const st = meta.state;
    const qIndex = meta.qIndex || 0;
    const answers = (room.answers && room.answers[qIndex]) || {};
    const mine = answers[S.playerId] || null;
    const ansState = !mine ? 'n' : (mine.correct === true ? 'c' : (mine.correct === false ? 'w' : 'p'));
    const smode = normalizeTeacherMode(meta.mode);
    const miniKeyNow = meta.miniKey || '';
    const key = st + ':' + qIndex + ':' + (mine ? '1' : '0') + ':' + ansState + ':' + (settings.liveTop5 ? '1' : '0') + ':' + smode
      + (smode === 'team' ? (':' + (Number(meta.teamSeed) || 0)) : '')
      + (smode === 'race' ? (':' + miniKeyNow + ':' + (meta.miniKind || '') + ':' + (Number(meta.miniSeed) || 0) + ':' + (S.miniDoneKey === miniKeyNow && miniKeyNow ? '1' : '0')) : '');
    if (key !== S.viewKey) {
      S.viewKey = key;
      renderStudentView(room, st, qIndex);
    } else {
      patchStudentDynamic(room);
    }
  }

  function renderStudentView(room, st, qIndex) {
    stopStudentTimer();
    stopStudentMiniGames();
    const root = $('#student-root');
    if (!root) return;
    syncRoomPinBar();
    const meta = room.meta || {};
    const smode = normalizeTeacherMode(meta.mode);
    const q = room.quiz && room.quiz.questions && room.quiz.questions[qIndex];

    if (st === 'lobby' || !q) {
      root.innerHTML = studentWaitingHTML(room);
      const leaveBtn = $('#stu-leave');
      if (leaveBtn) leaveBtn.addEventListener('click', async function () {
        const ok = await confirmDialog({ title: '방에서 나갈까요?', message: '대기실에서 나가면 선생님 목록에서 사라져요.', okText: '나가기', cancelText: '남기' });
        if (!ok) return;
        leaveStudent(true);
        renderStudentJoin('', S.lastName || '');
      });
      return;
    }

    // v1.8: 🤖 로봇탈출 레이스 미니게임(① 코인 러너 8초 / ② 3레인 레이저 피하기)
    if (st === 'minigame' || (smode === 'race' && st === 'distribution')) {
      renderStudentMinigame(room);
      return;
    }

    // v1.1: 설명 시간(intro) — 문제는 보이지만 답안 버튼은 잠김
    if (st === 'intro') {
      root.innerHTML = studentIntroHTML(room, q, qIndex);
      bindBrokenImages(root);
      S.timeUpShown = false;
      return;
    }

    if (st === 'question') {
      const answers = (room.answers && room.answers[qIndex]) || {};
      const mine = answers[S.playerId] || null;
      if (q.type === 'present') {
        root.innerHTML = studentPresentHTML(room, q, qIndex);
        bindBrokenImages(root);
        S.timeUpShown = false;
        audio.sfx('pop');
        return;
      }
      const draft = getStudentDraft(qIndex, q);
      S.timeUpShown = false;
      S.lastTickSec = null;
      if (smode === 'race') {
        // v1.8: 레이스 학생 화면 — 레이스 스트립 + 출발 3·2·1 오버레이
        root.innerHTML = studentRaceQuestionHTML(room, q, qIndex, mine, draft);
        bindBrokenImages(root);
        drawMatchLines(root);
        const now = Date.now();
        const startAt = Number(meta.questionStartedAt) || 0;
        const ov = $('#stu-launch');
        if (ov) ov.hidden = !(startAt > now);
        updateStudentTimerVisual(room, q, now);
        ensureStudentTimer();
        audio.sfx('pop');
        return;
      }
      root.innerHTML = studentQuestionHTML(room, q, qIndex, mine, draft);
      bindBrokenImages(root);
      drawMatchLines(root);
      const remain = meta.questionEndsAt - Date.now();
      updateTimerUI(root, remain, q.timeLimit * 1000);
      if (remain <= 0) { S.timeUpShown = true; }
      ensureStudentTimer();
      audio.sfx('pop');
      return;
    }

    if (st === 'distribution') {
      root.innerHTML = studentFeedbackHTML(room, q, qIndex, false);
      maybeStudentResultSfx(room, qIndex);
      return;
    }

    if (st === 'explanation') {
      root.innerHTML = studentFeedbackHTML(room, q, qIndex, true);
      bindBrokenImages(root);
      maybeStudentResultSfx(room, qIndex);
      return;
    }

    if (st === 'podium') {
      root.innerHTML = studentFinalHTML(room);
      if (!S.podiumFxDone) {
        S.podiumFxDone = true;
        audio.sfx('podium');
        const ranking = computeRanking(room.players);
        const myIdx = ranking.findIndex(function (r) { return r.id === S.playerId; });
        if (myIdx >= 0 && myIdx < 3) launchConfetti();
      }
      const doneBtn = $('#stu-done');
      if (doneBtn) doneBtn.addEventListener('click', function () {
        leaveStudent(false);
        goHome();
      });
      return;
    }

    root.innerHTML = studentWaitingHTML(room);
  }

  function maybeStudentResultSfx(room, qIndex) {
    if (S.lastSfxKey === qIndex) return;
    const answers = (room.answers && room.answers[qIndex]) || {};
    const mine = answers[S.playerId];
    if (!mine || mine.correct === undefined || mine.correct === null) return; // 채점 전 (또는 발표형)
    S.lastSfxKey = qIndex;
    audio.sfx(mine.correct ? 'correct' : 'wrong');
  }

  function studentWaitingHTML(room) {
    const count = Object.keys(room.players || {}).length;
    const quizTitle = (room.quiz && room.quiz.title) || room.meta.quizTitle || '퀴즈';
    const mode = normalizeTeacherMode(room.meta.mode);
    let gameNote = '';
    if (mode === 'team') {
      const st = computeTeamState(room);
      const tid = st.assignment.playerTeam[S.playerId];
      const t = st.teams.find(function (x) { return x.id === tid; });
      gameNote = '<div class="wait-game" id="stu-wait-game">⚡ 팀 파워업 모드' + (t ? (' · 내 팀 ' + teamBadgeHTML(t) + ' ' + esc(t.name)) : '') + '</div>';
    } else if (mode === 'race') {
      gameNote = '<div class="wait-game" id="stu-wait-game">🤖 로봇탈출 레이스 모드 — 정답을 맞히면 코인 러너로 부스터를 모아요!</div>';
    }
    return '<div class="student-wrap"><div class="card waiting-card">' +
      '<div class="wait-emoji" aria-hidden="true">🎉</div>' +
      '<h2>입장 완료!</h2>' +
      '<div class="wait-name">' + esc(S.name) + '</div>' +
      '<p class="muted" style="font-weight:700">' + esc(quizTitle) + ' · 방 번호 <b>' + esc(room.meta.pin || S.pin) + '</b></p>' +
      gameNote +
      '<div class="waiting-dots" aria-hidden="true"><i></i><i></i><i></i></div>' +
      '<p class="wait-msg">선생님이 시작하면 문제가 나타나요.<br>잠깐만 기다려 주세요!</p>' +
      '<div class="wait-count">🙋 함께 기다리는 친구 <b data-stu-players>' + count + '</b>명</div>' +
      '<button type="button" class="btn ghost sm" id="stu-leave">나가기</button>' +
      '</div></div>';
  }

  // v1.1: 학생 화면의 설명 시간(intro) — 문제/이미지는 보이지만 답안 버튼은 잠김
  function studentIntroHTML(room, q, qIndex) {
    const me = (room.players && room.players[S.playerId]) || {};
    const isPresent = q.type === 'present';
    const chip = settings.liveTop5 ? studentRankChipHTML(room, true) : '';
    return '<div class="student-stage">' +
      '<div class="stu-top">' +
      '<span class="stage-pill">문제 <b>' + (qIndex + 1) + '</b> / ' + room.meta.total + '</span>' +
      typePillHTML(q) +
      chip +
      '<span class="score-pill">⭐ <b data-my-score>' + fmtNum(me.score || 0) + '</b>점</span>' +
      '</div>' +
      studentGameBarHTML(room) +
      '<div class="intro-banner">' + (isPresent ? '💬 발표 · 토의 문제 · 👀 선생님 설명을 들어 보세요!' : '⏸ 설명 시간 · 👀 선생님 설명을 들어 보세요!') + '</div>' +
      questionCardHTML(q, true) +
      '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, { interactive: true, disabled: true, locked: true, mode: 'student' }) + '</div>' +
      '<div id="stu-status"><div class="wait-banner locked">' + (isPresent
        ? '🔒 선생님이 [계속 → 발표·토의 시작]을 누르면 친구들과 이야기를 나눌 수 있어요!'
        : '🔒 선생님이 [계속 → 풀이 시작]을 누르면 답할 수 있어요!') + '</div></div>' +
      '</div>';
  }

  function studentAnswerHint(q) {
    if (q.type === 'match') return '👆 왼쪽 → 오른쪽 순서로 눌러 짝을 지어 주세요!';
    if (q.type === 'order') return '👆 순서대로 눌러 1, 2, 3… 번호를 붙여 주세요!';
    if (q.type === 'short') return '👆 정답을 입력하고 [제출하기]를 눌러 주세요!';
    if (q.type === 'blank') return '👆 □ 안에 들어갈 말을 입력하고 [제출하기]를 눌러 주세요!';
    return '👆 정답이라고 생각하는 보기를 눌러 주세요!';
  }

  function studentAnswerOpts(q, mine, draft) {
    if (mine) {
      return {
        interactive: true, answered: true, mode: 'student',
        selected: mine.choice != null ? Number(mine.choice) : null,
        match: mine.match, order: mine.order, text: mine.text, answerText: mine.text,
      };
    }
    return {
      interactive: true, mode: 'student', selected: null,
      match: draft ? draft.match : null, matchActive: draft ? draft.matchActive : null,
      order: draft ? draft.order : [], text: draft ? draft.text : '',
    };
  }

  function studentPresentHTML(room, q, qIndex) {
    const me = (room.players && room.players[S.playerId]) || {};
    const chip = settings.liveTop5 ? studentRankChipHTML(room, true) : '';
    return '<div class="student-stage">' +
      '<div class="stu-top">' +
      '<span class="stage-pill">문제 <b>' + (qIndex + 1) + '</b> / ' + room.meta.total + '</span>' +
      typePillHTML(q) +
      chip +
      '<span class="score-pill">⭐ <b data-my-score>' + fmtNum(me.score || 0) + '</b>점</span>' +
      '</div>' +
      studentGameBarHTML(room) +
      questionCardHTML(q, true) +
      '<div id="answer-area" data-answer-area>' + presentBannerHTML(q, { mode: 'student' }) + '</div>' +
      '<div id="stu-status"><div class="wait-banner talk">💬 정답이나 점수가 없는 문제예요. 선생님이 다음으로 넘기면 이어져요.</div></div>' +
      '</div>';
  }

  function studentQuestionHTML(room, q, qIndex, mine, draft) {
    const answered = !!mine;
    const me = (room.players && room.players[S.playerId]) || {};
    const total = Object.keys(room.players || {}).length;
    const answeredCount = Object.keys((room.answers && room.answers[qIndex]) || {}).length;
    const chip = settings.liveTop5 ? studentRankChipHTML(room, true) : '';
    const status = answered
      ? '<div class="wait-banner ok">✅ 제출 완료! 친구들을 기다리는 중… <b data-answered-count>' + answeredCount + '</b> / <span data-player-count>' + total + '</span>명</div>'
      : '<div class="wait-banner">' + studentAnswerHint(q) + ' <small>(답한 친구 <b data-answered-count>' + answeredCount + '</b>명)</small></div>';
    return '<div class="student-stage">' +
      '<div class="stu-top">' +
      '<span class="stage-pill">문제 <b>' + (qIndex + 1) + '</b> / ' + room.meta.total + '</span>' +
      typePillHTML(q) +
      chip +
      '<span class="score-pill">⭐ <b data-my-score>' + fmtNum(me.score || 0) + '</b>점</span>' +
      '</div>' +
      studentGameBarHTML(room) +
      timerHTML() +
      questionCardHTML(q, true) +
      '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, studentAnswerOpts(q, mine, draft)) + '</div>' +
      '<div id="stu-status">' + status + '</div>' +
      '</div>';
  }

  /* ── v1.8: 🤖 로봇탈출 레이스 — 학생 문제 화면 (출발 3·2·1 오버레이 포함) ── */
  function studentRaceQuestionHTML(room, q, qIndex, mine, draft) {
    const answered = !!mine;
    const me = (room.players && room.players[S.playerId]) || {};
    const total = Object.keys(room.players || {}).length;
    const answeredCount = Object.keys((room.answers && room.answers[qIndex]) || {}).length;
    const chip = settings.liveTop5 ? studentRankChipHTML(room, true) : '';
    const status = answered
      ? '<div class="wait-banner ok">✅ 제출 완료! 정답 보너스 게임을 준비하는 중… <b data-answered-count>' + answeredCount + '</b> / <span data-player-count>' + total + '</span>명</div>'
      : '<div class="wait-banner">' + studentAnswerHint(q) + ' <small>(답한 친구 <b data-answered-count>' + answeredCount + '</b>명)</small></div>';
    const startAt = Number(room.meta.questionStartedAt) || 0;
    const launchPending = startAt - Date.now() > 0;
    return '<div class="student-stage student-race-stage">' +
      '<div class="stu-top">' +
      '<span class="stage-pill">문제 <b>' + (qIndex + 1) + '</b> / ' + room.meta.total + '</span>' +
      typePillHTML(q) + chip +
      '<span class="score-pill">⭐ <b data-my-score>' + fmtNum(me.score || 0) + '</b>점</span>' +
      '</div>' +
      studentGameBarHTML(room) +
      timerHTML() +
      questionCardHTML(q, true) +
      '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, studentAnswerOpts(q, mine, draft)) + '</div>' +
      '<div id="stu-status">' + status + '</div>' +
      '<div class="stu-launch" id="stu-launch"' + (launchPending ? '' : ' hidden') + '>' +
      '<div class="stu-launch-alarm">🚨 경보! 🚨</div>' +
      '<div class="stu-launch-title">로봇이 깨어났다! 탈출!</div>' +
      '<div class="stu-launch-num" data-stu-launch-num>3</div>' +
      '<div class="stu-launch-sub">3·2·1 뒤에 바로 답할 수 있어요!</div>' +
      '</div>' +
      '</div>';
  }

  /* ── v1.8: 학생 미니게임 (① 코인 러너 8초 · ② 3레인 레이저 피하기) ── */
  function stopStudentMiniGames() {
    if (S.coinGame) {
      try { cancelAnimationFrame(S.coinGame.raf); } catch (e) {}
      if (S.coinGame.cleanup) { try { S.coinGame.cleanup(); } catch (e) {} }
      S.coinGame.done = true;
      S.coinGame = null;
    }
    if (S.laserGame) { try { cancelAnimationFrame(S.laserGame.raf); } catch (e) {} S.laserGame = null; }
    if (S.miniTimer) { clearInterval(S.miniTimer); S.miniTimer = null; }
  }
  function miniShellHTML(room, kind, inner) {
    const meta = room.meta || {};
    const remain = Math.max(0, Math.ceil(((Number(meta.miniEndsAt) || 0) - Date.now()) / 1000));
    return '<div class="student-stage student-mini' + (kind === 'laser' ? ' mini-laser' : ' mini-coin-screen') + '" id="student-mini" data-mini-kind="' + kind + '">' +
      '<div class="stu-top"><span class="stage-pill">' + (kind === 'laser' ? '⚡ 3레인 레이저 피하기' : '🪙 코인 러너') + '</span>' +
      '<span class="mini-remain-pill">⏱ <b data-mini-remain>' + remain + '</b>초</span></div>' +
      studentGameBarHTML(room) + inner + '</div>';
  }
  function startMiniCountdown(room, key) {
    if (S.miniTimer) { clearInterval(S.miniTimer); S.miniTimer = null; }
    const tick = function () {
      const recent = S.room && S.room.meta;
      if (!recent || (recent.state !== 'minigame' && recent.state !== 'distribution') || recent.miniKey !== key) {
        clearInterval(S.miniTimer); S.miniTimer = null; return;
      }
      const remain = Math.max(0, (Number(recent.miniEndsAt) || 0) - Date.now());
      $$('[data-mini-remain]').forEach(function (el) { el.textContent = String(Math.ceil(remain / 1000)); });
      if (remain <= 0) { const note = $('#mini-wait-note'); if (note) note.hidden = false; }
    };
    tick();
    S.miniTimer = setInterval(tick, 200);
  }
  function renderStudentMinigame(room) {
    const root = $('#student-root');
    if (!root) return;
    stopStudentTimer();
    stopStudentMiniGames();
    const meta = room.meta || {};
    const qIndex = Number(meta.miniQ != null ? meta.miniQ : meta.qIndex) || 0;
    const q = (room.quiz && room.quiz.questions && room.quiz.questions[qIndex]) || {};
    const kind = meta.miniKind === 'laser' ? 'laser' : 'coin';
    const key = String(meta.miniKey || raceV18MiniKey(kind, qIndex));
    const remainMs = Math.max(0, (Number(meta.miniEndsAt) || 0) - Date.now());
    const answers = (room.answers && room.answers[qIndex]) || {};
    const mine = answers[S.playerId] || null;
    if (kind === 'coin') {
      if (mine && (mine.correct === undefined || mine.correct === null)) {
        root.innerHTML = miniShellHTML(room, 'coin', '<div class="mini-wait"><div class="mini-wait-emoji">⏳</div><h2>채점 중…</h2><p>잠깐만 기다려 주세요!</p></div>');
        startMiniCountdown(room, key);
        return;
      }
      if (mine && mine.correct === true) {
        if (S.miniDoneKey === key) { renderCoinRunnerDone(room, key, S.miniLocal && S.miniLocal.key === key ? S.miniLocal : null); return; }
        startCoinRunner(room, meta, q, qIndex, key);
        return;
      }
      renderStudentMiniExplain(room, meta, q, qIndex, key, remainMs);
      return;
    }
    if (S.miniDoneKey === key) { renderLaserDone(room, key, S.miniLocal && S.miniLocal.key === key ? S.miniLocal : null); return; }
    startLaserGame(room, meta, q, qIndex, key);
  }
  // 오답자: 같은 8초 동안 핵심 해설 카드
  function renderStudentMiniExplain(room, meta, q, qIndex, key, remainMs) {
    const root = $('#student-root');
    if (!root) return;
    const sec = Math.max(0, Math.ceil(remainMs / 1000));
    root.innerHTML = miniShellHTML(room, 'coin',
      '<div class="mini-explain" id="mini-explain">' +
      '<div class="mini-explain-head"><span class="mini-badge bad">😅 오답 · 핵심 해설 카드</span>' +
      '<span class="mini-count">다음 문제까지 <b data-mini-remain>' + sec + '</b>초</span></div>' +
      explanationCardHTML(q) +
      '<p class="mini-wait-note" id="mini-wait-note" hidden>✅ 해설 확인 완료! 다음 문제 준비 중…</p>' +
      '</div>');
    bindBrokenImages(root);
    startMiniCountdown(room, key);
  }
  /* ═══════════════════════════════════════════════════════════════════
     ① v1.8.1 「가시를 피해서」 엔진 이식 — 8초 코인 러너
     ───────────────────────────────────────────────────────────────────
     mini-apps/avoid-spikes/index.html의 네모 구간 물리·가시·벽·발판·구슬·파편을
     그대로 옮겨 왔어요. 네모 대신 아이의 2D 캐릭터 아바타가 달립니다.
       · 코요테 타임 0.08s · 입력 버퍼 0.12s · 홀드(꾹 누르기) 연속 점프
       · 가시 △ / △△ / △△△ (공정한 안쪽 히트박스 · 반짝 하이라이트)
       · 높은 벽: 윗면 올라타기 OK · 옆면 충돌 = 실패(쨍그랑)
       · 초록 자동 점프 발판(통! +50%) · 노랑 더블 점프 구슬(공중 터치)
       · 코인: 바닥 줄 + 공중 아치 (최대 60개 상한 = Firebase 규칙과 동일)
       · 충돌: 쨍그랑 파편 + 히트스톱 + 남은 시간 스턴 + 별 빙글빙글 → 8초 종료 자동 복귀
     ═══════════════════════════════════════════════════════════════════ */
  const CR_COYOTE = 0.08; // 코요테 타임(벽 끝을 벗어나도 잠깐 점프 허용)
  const CR_BUFFER = 0.12; // 입력 버퍼(착지 직전 눌러도 착지 순간 점프)
  const CR_AIR_HALF = 0.295; // 점프 체공 반시간(총 ≈ 0.59s)
  const CR_JUMP_H = 2.55; // 점프 높이 = UNIT × 2.55
  const CR_SPIKE_W = 0.72, CR_SPIKE_H = 0.86;
  const CR_MAX_COINS = 60;
  const CR_GROUND_RATIO = 0.14; // 캔버스 높이 중 바닥 두께 비율

  function crPhys(unit) {
    const jumpH = unit * CR_JUMP_H;
    const g = (2 * jumpH) / (CR_AIR_HALF * CR_AIR_HALF);
    const v = g * CR_AIR_HALF;
    return { g: g, v: v };
  }
  function crRunSpeed(unit, frac) {
    const base = Math.max(245, Math.min(315, unit * 6.8));
    return base * (1 + clamp(frac, 0, 1) * 0.10);
  }
  function crRectOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  /* 결정적(seed) 레벨 생성 — 8초 안에 딱 맞게 도착하는 8개 구간.
     초록 발판(padWall)과 노랑 구슬(orbSpikes), △/△△/△△△ 가시, 올라탈 수 있는 벽이 매번 들어가요. */
  function coinRunnerLevel(seedStr, unit, playerX) {
    const U = Number(unit) || 40;
    const px = Number(playerX) || 70;
    const rnd = mulberry32(hashStr('cr181|' + String(seedStr)));
    const rr = function (a, b) { return a + rnd() * (b - a); };
    const level = { spikes: [], walls: [], pads: [], orbs: [], coins: [], coinCount: 0, startX: 0, endX: 0, unit: U };
    const spW = U * CR_SPIKE_W, spH = U * CR_SPIKE_H;
    const padW = U * 1.15, padH = Math.max(8, U * 0.34);
    const orbR = U * 0.56;
    function spk(x, base, scale) { level.spikes.push({ x: x, base: base || 0, w: spW, h: spH * (scale || 1) }); }
    function wall(x, topH, w) { level.walls.push({ x: x, top: topH, h: topH, w: w }); }
    function pad(x, base) { level.pads.push({ x: x, base: base || 0, w: padW, h: padH, used: false, bounce: 0 }); }
    function orb(x, h) { level.orbs.push({ x: x, h: h, r: orbR, used: false, pulse: 0 }); }
    function coin(x, h) {
      if (level.coinCount >= CR_MAX_COINS) return;
      level.coinCount++;
      level.coins.push({ x: x, h: h, taken: false });
    }
    function coinLine(x, n, h, step) { for (let i = 0; i < n; i++) coin(x + i * (step || U * 0.82), h); }
    function coinArc(x, n, peak, baseH) {
      const b0 = baseH == null ? U * 0.55 : baseH;
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        coin(x + i * U * 0.7, b0 + (peak - b0) * Math.sin(Math.PI * t));
      }
    }

    let x = px + U * 7.5; // 첫 구간은 출발 0.9~1.1초 뒤 도착
    level.startX = x;

    /* 0) 바닥 코인 웰컴 줄 */
    coinLine(x, 5, U * 0.54, U * 0.82);
    x += 4 * U * 0.82 + rr(2.3, 2.8) * U;

    /* 1) 가시 △ 하나 + 공중 아치 */
    spk(x, 0, 1);
    coinArc(x - U * 0.45, 4, U * 2.42);
    x += spW + rr(3.1, 3.5) * U;

    /* 2) 초록 자동 점프 발판 → 높은 벽 (통! 하고 벽 윗면에 내려요) */
    pad(x, 0);
    wall(x + U * 2.2, U * 2.25, U * 2.3);
    const padArc = [U * 1.75, U * 2.85, U * 3.45, U * 3.25, U * 3.0];
    for (let i = 0; i < padArc.length; i++) coin(x + U * 0.45 + i * U * 0.82, padArc[i]);
    x += U * 2.2 + U * 2.3 + rr(3.0, 3.3) * U;

    /* 3) 가시 △△ + 공중 아치 */
    spk(x, 0, 1); spk(x + spW, 0, 1);
    coinArc(x - U * 0.45, 5, U * 2.52);
    x += spW * 2 + rr(3.0, 3.4) * U;

    /* 4) 벽 올라타기 — 윗면에 내려서 달리고 코인 3개 */
    {
      const wallH = U * 1.32;
      const wallW = rr(2.7, 3.1) * U;
      wall(x, wallH, wallW);
      coinLine(x + wallW * 0.26, 3, wallH + U * 0.54, U * 0.78);
      x += wallW + rr(3.3, 3.6) * U;
    }

    /* 5) 노랑 더블 점프 구슬 + 가시 △△△ (공중에서 한 번 더 터치!) */
    spk(x + U * 0.9, 0, 1); spk(x + U * 0.9 + spW, 0, 1); spk(x + U * 0.9 + spW * 2, 0, 1);
    orb(x + U * 1.65, U * 2.0);
    coin(x + U * 1.1, U * 1.75);
    coin(x + U * 2.05, U * 2.5);
    coin(x + U * 2.7, U * 2.3);
    coin(x + U * 3.3, U * 1.85);
    coin(x + U * 3.9, U * 1.3);
    x += U * 0.9 + spW * 3 + rr(4.9, 5.2) * U;

    /* 6) 가시 △△△ + 공중 아치 */
    spk(x, 0, 1); spk(x + spW, 0, 1); spk(x + spW * 2, 0, 1);
    coinArc(x - U * 0.45, 6, U * 2.6);
    x += spW * 3 + rr(3.0, 3.3) * U;

    /* 7) 마무리 바닥 코인 */
    coinLine(x, 4, U * 0.54, U * 0.82);
    x += 3 * U * 0.82;
    level.endX = x;
    return level;
  }

  /* ── 파티클 도우미 ── */
  function crDust(g, x, y, color, n) {
    for (let i = 0; i < n; i++) {
      g.particles.push({
        kind: 'dot',
        x: x + (Math.random() - 0.5) * g.unit * 0.7,
        y: y + (Math.random() - 0.5) * g.unit * 0.2,
        vx: -g.speed * 0.35 - 60 + Math.random() * 120,
        vy: -30 - Math.random() * 100,
        r: 2.5 + Math.random() * 3.5,
        color: color,
        life: 0.35 + Math.random() * 0.2,
        maxLife: 0.55,
        g: 420
      });
    }
  }
  function crSparkle(g, x, y) {
    for (let i = 0; i < 7; i++) {
      const ang = (Math.PI * 2 * i) / 7 + Math.random() * 0.3;
      const spd = 60 + Math.random() * 130;
      g.particles.push({
        kind: 'diamond', x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 40,
        r: 3 + Math.random() * 3.5, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 10,
        color: i % 2 === 0 ? '#fde047' : '#ffffff', life: 0.3 + Math.random() * 0.2, maxLife: 0.5, g: 120
      });
    }
  }
  function crBurst(g, x, y, color) {
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16 + Math.random() * 0.2;
      const spd = 80 + Math.random() * 200;
      g.particles.push({
        kind: 'diamond', x: x, y: y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        r: 4 + Math.random() * 5, rot: Math.random() * Math.PI, vrot: (Math.random() - 0.5) * 8,
        color: i % 2 === 0 ? color : '#ffffff', life: 0.45 + Math.random() * 0.35, maxLife: 0.8, g: 160
      });
    }
  }
  function crFloat(g, x, y, text, color) {
    g.floaters.push({ x: x, y: y, text: text, color: color || '#fde047', t: 0.62, life: 0.62 });
  }
  function crStarPath(ctx, cx, cy, R, r) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = (i % 2 === 0) ? R : r;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  function crNeonRidge(ctx, w, groundY, offset, amp, fill, stroke) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-20, groundY);
    for (let x = -20; x <= w + 20; x += 10) {
      const wx = x + offset;
      const hgt = amp * (0.55 + 0.45 * Math.sin(wx * 0.017) * Math.cos(wx * 0.0073 + 1.3));
      ctx.lineTo(x, groundY - Math.max(8, hgt));
    }
    ctx.lineTo(w + 20, groundY);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }

  function crMetrics(cv, unitFixed) {
    const rect = cv.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 560));
    const h = Math.max(190, Math.round(rect.height || 300));
    const unit = unitFixed || clamp(Math.round(h * 0.165), 26, 44);
    const groundY = h - Math.max(32, Math.round(h * CR_GROUND_RATIO));
    const playerX = Math.max(46, Math.round(w * 0.14));
    return { w: w, h: h, unit: unit, groundY: groundY, playerX: playerX };
  }

  function startCoinRunner(room, meta, q, qIndex, key) {
    const root = $('#student-root');
    if (!root) return;
    const reward = raceV18RoundReward(room, qIndex, 'coin');
    const doubled = !!reward[S.playerId];
    const startAt = Number(meta.miniStartedAt) || Date.now();
    const duration = COIN_RUNNER_MS;
    root.innerHTML = miniShellHTML(room, 'coin',
      '<div class="coin-runner cr-arcade" id="coin-runner" data-coins="0" data-stunned="false" data-doubled="' + (doubled ? 'true' : 'false') + '" data-state="ready" data-jumps="0" data-pads="0" data-orbs="0">' +
      '<div class="cr-hud">' +
      '<span class="cr-hud-coins">🪙 <b id="coin-count">0</b>' + (doubled ? ' <small class="cr-x2">×2 코인 2배!</small>' : '') + '</span>' +
      '<span class="cr-hud-hint">👆 화면 아무 곳이나 탭! 꾹 누르면 연속 점프</span>' +
      '</div>' +
      '<div class="cr-stage" id="cr-stage"><canvas id="coin-canvas" class="coin-canvas" aria-label="가시를 피해서 코인 러너 게임 화면"></canvas>' +
      '<div class="cr-stun" id="coin-stun" hidden><b>쨍그랑! 가시에 걸렸어요!</b><small>남은 시간 동안 멈춤…</small></div>' +
      '</div>' +
      '<p class="cr-foot" id="cr-foot">가시 <b class="cr-ic">△</b> 는 뛰어넘고, 초록 발판은 <b>통!</b> · 노랑 구슬은 공중에서 한 번 더!</p>' +
      '</div>');
    const cv = $('#coin-canvas');
    if (!cv) return;
    const m0 = crMetrics(cv);
    const unit = m0.unit;
    const phys = crPhys(unit);
    const mod = AV();
    const av = mod ? mod.normalizeAvatar(playerAvatarOf(room, S.playerId) || S.avatar) : null;
    const col = av && mod ? mod.colorOf(av) : { ring: '#fb7185', ringDark: '#c94459', bg: '#ffe6e2' };
    const avatarImg = new Image();
    const level = coinRunnerLevel(String(meta.miniSeed || 0) + '|' + S.playerId, unit, m0.playerX);
    const game = {
      key: key, doubled: doubled, duration: duration, startedAt: startAt,
      canvas: cv, w: m0.w, h: m0.h, dpr: 1, unit: unit, groundY: m0.groundY, playerX: m0.playerX,
      g: phys.g, v: phys.v, coinR: unit * 0.30,
      level: level, scrollX: 0, speed: crRunSpeed(unit, 0), elapsed: 0, lastTs: 0,
      y: m0.groundY - unit, vy: 0, onGround: true, rot: 0, tilt: 0, scaleX: 1, scaleY: 1,
      coyote: 0, buffer: 0, holding: false,
      collected: 0, jumps: 0, padsHit: 0, orbsHit: 0,
      stunned: false, stunAt: 0, stunReason: '', hitstop: 0, shake: 0, flash: 0,
      shardX: 0, shardY: 0, particles: [], floaters: [], animT: 0, dustAcc: 0,
      avatarImg: avatarImg, avatarReady: false, avatarColor: col, avatarFile: av && mod ? mod.url(av) : '',
      coinPulse: 0, lastCoinSfx: 0, done: false, raf: 0, cleanup: null
    };
    if (game.avatarFile) {
      avatarImg.onload = function () { game.avatarReady = true; };
      avatarImg.onerror = function () { game.avatarReady = false; };
      avatarImg.src = game.avatarFile;
    }
    S.coinGame = game;
    // 입력: 화면 아무 곳이나 터치/클릭 + 꾹 누르기(홀드 연속 점프) + Space/↑/W — 캔버스 전체가 점프 버튼!
    const onDown = function (e) {
      if (e && e.cancelable) e.preventDefault();
      const gg = S.coinGame; if (!gg || gg.done) return;
      gg.holding = true;
      coinRunnerTap();
    };
    const onUp = function () { const gg = S.coinGame; if (gg && !gg.done) gg.holding = false; };
    const onKeyDown = function (e) {
      if (e.code !== 'Space' && e.code !== 'ArrowUp' && e.code !== 'KeyW') return;
      if (e.repeat) return;
      e.preventDefault();
      const gg = S.coinGame; if (!gg || gg.done) return;
      gg.holding = true;
      coinRunnerTap();
    };
    const onKeyUp = function (e) {
      if (e.code !== 'Space' && e.code !== 'ArrowUp' && e.code !== 'KeyW') return;
      const gg = S.coinGame; if (gg && !gg.done) gg.holding = false;
    };
    const stage = $('#cr-stage') || cv;
    // 캔버스가 아니라 무대 전체(#cr-stage)에 한 번만 붙여요 — 화면 아무 곳이나 탭/홀드!
    stage.addEventListener('pointerdown', onDown, { passive: false });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    game.cleanup = function () {
      try { stage.removeEventListener('pointerdown', onDown); } catch (e) {}
      try { window.removeEventListener('pointerup', onUp); } catch (e) {}
      try { window.removeEventListener('pointercancel', onUp); } catch (e) {}
      try { window.removeEventListener('keydown', onKeyDown); } catch (e) {}
      try { window.removeEventListener('keyup', onKeyUp); } catch (e) {}
    };
    game.raf = requestAnimationFrame(tickCoinRunner);
    startMiniCountdown(room, key);
  }

  function crJump(g) {
    g.vy = -g.v;
    g.onGround = false;
    g.coyote = 0;
    g.buffer = 0;
    g.jumps += 1;
    g.scaleX = 0.82; g.scaleY = 1.22; // 점프: 위로 늘어나기(stretch)
    crDust(g, g.playerX + g.unit * 0.5, g.y + g.unit, '#cbd5e1', 8);
    audio.sfx('jump');
  }
  function crTouchedOrb(g) {
    const cx = g.playerX + g.unit * 0.5, cy = g.y + g.unit * 0.5, hitPad = g.unit * 0.62;
    for (let i = 0; i < g.level.orbs.length; i++) {
      const o = g.level.orbs[i];
      if (o.used) continue;
      const sx = o.x - g.scrollX, sy = g.groundY - o.h;
      const dx = cx - sx, dy = cy - sy;
      const lim = o.r + hitPad;
      if (dx * dx + dy * dy <= lim * lim) return o;
    }
    return null;
  }
  function coinRunnerTap() {
    const g = S.coinGame;
    if (!g || g.done || g.stunned) return;
    if (g.elapsed < 0) return;
    // 노랑 구슬: 공중에서 닿은 상태로 새로 터치하면 더블 점프!
    const orb = crTouchedOrb(g);
    if (orb) {
      g.vy = -g.v * 1.02;
      g.onGround = false; g.coyote = 0; g.buffer = 0;
      g.scaleX = 0.78; g.scaleY = 1.28;
      orb.used = true; orb.pulse = 1.0; orb.usedAt = Date.now();
      g.orbsHit += 1;
      const sx = orb.x - g.scrollX, sy = g.groundY - orb.h;
      crBurst(g, sx, sy, '#fde047');
      crFloat(g, sx, sy - 20, '더블 점프!', '#fde047');
      audio.sfx('spring');
      return;
    }
    if (g.onGround || g.coyote > 0) crJump(g);
    else g.buffer = CR_BUFFER; // 착지 직전 입력 버퍼
  }
  function crShatter(g, now, reason) {
    if (g.stunned) return;
    g.stunned = true; g.stunAt = now; g.stunReason = reason || '가시에 닿았어요!';
    g.hitstop = 0.07; g.shake = 0.34; g.flash = 0.62;
    const cx = g.playerX + g.unit * 0.5;
    const cy = clamp(g.y + g.unit * 0.5, g.groundY - g.unit * 2.5, g.groundY - g.unit * 0.25);
    g.shardX = cx; g.shardY = cy;
    const col = g.avatarColor || { ring: '#fb7185', ringDark: '#c94459', bg: '#ffe6e2' };
    const baseColors = [col.bg, col.ring, '#ffffff', '#e0f2fe', '#ffffff', col.ringDark, col.ring, '#fde68a'];
    for (let i = 0; i < 30; i++) { // 쨍그랑 유리 파편 30개
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 380;
      g.particles.push({
        kind: 'shard',
        x: cx + (Math.random() - 0.5) * g.unit * 0.6,
        y: cy + (Math.random() - 0.5) * g.unit * 0.6,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 160,
        r: 6 + Math.random() * 13, rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 14,
        color: baseColors[i % baseColors.length],
        life: 0.9 + Math.random() * 0.65, maxLife: 1.55, g: 760
      });
    }
    const el = $('#coin-runner');
    if (el) { el.dataset.stunned = 'true'; el.dataset.stunReason = g.stunReason; }
    const stun = $('#coin-stun');
    if (stun) {
      stun.hidden = false;
      const b = stun.querySelector('b'); if (b) b.textContent = '쨍그랑! ' + g.stunReason;
    }
    audio.sfx('shatter');
  }

  function crUpdateParticles(g, dt) {
    for (let i = g.particles.length - 1; i >= 0; i--) {
      const p = g.particles[i];
      p.life -= dt;
      if (p.life <= 0) { g.particles.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.rot !== undefined) p.rot += p.vrot * dt;
    }
    for (let i = g.floaters.length - 1; i >= 0; i--) {
      const f = g.floaters[i];
      f.t -= dt;
      f.y -= 26 * dt;
      if (f.t <= 0) g.floaters.splice(i, 1);
    }
  }

  function crStepPhysics(g, dt, now) {
    const ps = g.unit;
    const groundY = g.groundY;
    // squash-and-stretch 복원
    g.scaleX += (1 - g.scaleX) * Math.min(1, dt * 12);
    g.scaleY += (1 - g.scaleY) * Math.min(1, dt * 12);
    if (g.buffer > 0) g.buffer = Math.max(0, g.buffer - dt);
    if (g.coyote > 0) g.coyote = Math.max(0, g.coyote - dt);

    const prevY = g.y;
    g.vy += g.g * dt;
    g.y += g.vy * dt;

    let landed = false;
    // 바닥 착지
    if (g.y + ps >= groundY) {
      if (!g.onGround && g.vy > 160) {
        g.scaleX = 1.18; g.scaleY = 0.84; // 착지: 살짝 눌리기(squash)
        crDust(g, g.playerX + ps * 0.5, groundY, '#94a3b8', 7);
      }
      g.y = groundY - ps; g.vy = 0; g.onGround = true; landed = true;
    }
    // 벽: 윗면은 안전 착지, 옆면은 실패(쨍그랑)
    for (let i = 0; i < g.level.walls.length; i++) {
      const w = g.level.walls[i];
      const sx = w.x - g.scrollX;
      if (sx > g.playerX + ps + 20 || sx + w.w < g.playerX - 20) continue;
      const topY = groundY - w.top;
      if (crRectOverlap(g.playerX + 2, g.y + 2, ps - 4, ps - 4, sx, topY, w.w, w.h)) {
        const prevBottom = prevY + ps;
        if (prevBottom <= topY + 18 && g.vy >= 0) {
          if (!g.onGround && g.vy > 160) {
            g.scaleX = 1.16; g.scaleY = 0.86;
            crDust(g, g.playerX + ps * 0.5, topY, '#67e8f9', 6);
          }
          g.y = topY - ps; g.vy = 0; g.onGround = true; landed = true;
        } else {
          crShatter(g, now, '벽 옆면에 부딪혔어요!');
          return;
        }
      }
    }
    if (landed) {
      g.coyote = CR_COYOTE;
      // 꾹 누르고 있거나(홀드) 착지 직전에 눌렀다면(버퍼) 착지하자마자 연속 점프!
      if (g.holding || g.buffer > 0) crJump(g);
    } else {
      if (g.onGround) g.coyote = CR_COYOTE; // 벽 끝을 밟고 막 벗어남 → 코요테 타임
      g.onGround = false;
    }

    // 점프 중 상승 회전(앞으로 한 바퀴) / 착지하면 부드럽게 0으로
    if (!g.onGround) {
      g.rot += dt * 6.4;
    } else {
      const target = Math.round(g.rot / (Math.PI * 2)) * (Math.PI * 2);
      g.rot += (target - g.rot) * Math.min(1, dt * 16);
      g.tilt = Math.sin(g.animT * 15) * 0.045 + 0.05; // 달리기 미세 앞 기울기
    }

    // 초록 자동 점프 발판 (+50% 높이 = v × √1.5, 통!)
    for (let i = 0; i < g.level.pads.length; i++) {
      const p = g.level.pads[i];
      if (p.used) continue;
      const sx = p.x - g.scrollX;
      if (sx > g.playerX + ps + 20 || sx + p.w < g.playerX - 20) continue;
      const padBottom = groundY - p.base;
      if (crRectOverlap(g.playerX + 2, g.y + 4, ps - 4, ps - 2, sx - 4, padBottom - p.h - 6, p.w + 8, p.h + 10)) {
        g.vy = -g.v * Math.sqrt(1.5);
        g.onGround = false; g.coyote = 0; g.buffer = 0;
        g.scaleX = 0.74; g.scaleY = 1.34;
        p.used = true; p.bounce = 1.0;
        g.padsHit += 1;
        crDust(g, sx + p.w * 0.5, padBottom - p.h, '#4ade80', 8);
        crDust(g, sx + p.w * 0.5, padBottom - p.h, '#bbf7d0', 8);
        crFloat(g, sx + p.w * 0.5, padBottom - p.h - 20, '통!', '#86efac');
        audio.sfx('spring');
      }
    }

    // 가시 △ 충돌 (삼각형 안쪽의 공정한 히트박스)
    for (let i = 0; i < g.level.spikes.length; i++) {
      const s = g.level.spikes[i];
      const sx = s.x - g.scrollX;
      if (sx > g.playerX + ps + 10 || sx + s.w < g.playerX - 10) continue;
      const padX = ps * 0.16, padY = ps * 0.12;
      const sBottom = groundY - s.base - 2;
      const sTop = groundY - s.base - s.h * 0.78;
      if (crRectOverlap(g.playerX + padX, g.y + padY, ps - padX * 2, ps - padY * 2, sx + s.w * 0.22, sTop, s.w * 0.56, sBottom - sTop)) {
        crShatter(g, now, '가시에 닿았어요!');
        return;
      }
    }

    // 황금 코인 먹기 (원형 반짝 코인 · 최대 60개)
    const cx0 = g.playerX, cy0 = g.y, cx1 = g.playerX + ps, cy1 = g.y + ps;
    for (let i = 0; i < g.level.coins.length; i++) {
      const c = g.level.coins[i];
      if (c.taken) continue;
      const sx = c.x - g.scrollX;
      if (sx < -40 || sx > g.w + 40) continue;
      const sy = groundY - c.h;
      const nx = Math.max(cx0, Math.min(sx, cx1));
      const ny = Math.max(cy0, Math.min(sy, cy1));
      const ddx = sx - nx, ddy = sy - ny;
      const rad = g.coinR + 5;
      if (ddx * ddx + ddy * ddy <= rad * rad) {
        c.taken = true;
        if (g.collected < CR_MAX_COINS) g.collected += 1;
        crSparkle(g, sx, sy);
        crFloat(g, sx, sy - 14, '+1', '#fde047');
        if (now - g.lastCoinSfx > 35) { g.lastCoinSfx = now; audio.sfx('pop'); }
      }
    }

    // 달릴 때 바닥 먼지 파티클
    g.dustAcc += dt;
    if (g.onGround && g.dustAcc > 0.085) {
      g.dustAcc = 0;
      g.particles.push({
        kind: 'dot', x: g.playerX - 4, y: g.y + ps - 2 + Math.random() * 2,
        vx: -g.speed * 0.4 - 20 - Math.random() * 40, vy: -12 - Math.random() * 26,
        r: 2 + Math.random() * 2.4, color: 'rgba(226,232,240,0.75)', life: 0.3, maxLife: 0.3, g: 20
      });
    }

    // 발판 bounce · 구슬 pulse 감쇠
    for (let i = 0; i < g.level.pads.length; i++) { const p = g.level.pads[i]; if (p.bounce > 0) p.bounce = Math.max(0, p.bounce - dt * 4.5); }
    for (let i = 0; i < g.level.orbs.length; i++) { const o = g.level.orbs[i]; if (o.pulse > 0) o.pulse = Math.max(0, o.pulse - dt * 3.5); }
  }

  function crUpdateHud(g, el, elapsed) {
    const jumpH = Math.max(0, g.groundY - g.unit - g.y);
    el.dataset.coins = String(g.collected);
    el.dataset.stunned = g.stunned ? 'true' : 'false';
    el.dataset.state = g.stunned ? 'stunned' : (elapsed < 0 ? 'ready' : 'running');
    el.dataset.scroll = String(Math.round(g.scrollX));
    el.dataset.grounded = g.onGround ? 'true' : 'false';
    el.dataset.height = String(Math.round(jumpH));
    el.dataset.jumps = String(g.jumps);
    el.dataset.pads = String(g.padsHit);
    el.dataset.orbs = String(g.orbsHit);
    el.dataset.speed = String(Math.round(g.speed));
    const cEl = $('#coin-count'); if (cEl) cEl.textContent = String(g.collected);
    const remain = Math.max(0, Math.ceil((g.duration - elapsed) / 1000));
    $$('[data-mini-remain]').forEach(function (x) { x.textContent = String(remain); });
  }

  function tickCoinRunner(ts) {
    const g = S.coinGame;
    if (!g || g.done) return;
    const el = $('#coin-runner');
    if (!el || !g.canvas || !g.canvas.isConnected) {
      if (g.cleanup) { try { g.cleanup(); } catch (e) {} }
      g.done = true;
      if (S.coinGame === g) S.coinGame = null;
      return;
    }
    const now = Date.now();
    const elapsed = now - g.startedAt;
    g.elapsed = elapsed;
    if (elapsed >= g.duration) { finishCoinRunner(); return; }
    if (!g.lastTs) g.lastTs = ts || now;
    const dtMs = Math.min(45, Math.max(1, (ts || g.lastTs) - g.lastTs));
    g.lastTs = ts || g.lastTs;
    const dt = dtMs / 1000;
    g.animT += dt;

    // 캔버스 크기 (회전·리사이즈 대응)
    const rect = g.canvas.getBoundingClientRect();
    g.w = Math.max(260, Math.round(rect.width || g.w));
    g.h = Math.max(180, Math.round(rect.height || g.h));
    g.groundY = g.h - Math.max(32, Math.round(g.h * CR_GROUND_RATIO));
    g.playerX = Math.max(46, Math.round(g.w * 0.14));
    g.dpr = Math.min(2, window.devicePixelRatio || 1);
    if (g.canvas.width !== Math.round(g.w * g.dpr) || g.canvas.height !== Math.round(g.h * g.dpr)) {
      g.canvas.width = Math.round(g.w * g.dpr);
      g.canvas.height = Math.round(g.h * g.dpr);
    }

    if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 3.2);
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt);
    crUpdateParticles(g, dt);

    // 히트스톱(쨍그랑 직후 아주 짧은 정지 프레임)
    if (g.hitstop > 0) {
      g.hitstop -= dt;
      crUpdateHud(g, el, elapsed);
      crDrawCoinRunner(g);
      g.raf = requestAnimationFrame(tickCoinRunner);
      return;
    }

    if (elapsed >= 0 && !g.stunned) {
      const frac = clamp(elapsed / g.duration, 0, 1);
      g.speed = crRunSpeed(g.unit, frac);
      g.scrollX += g.speed * dt;
      crStepPhysics(g, dt, now);
    }

    crUpdateHud(g, el, elapsed);
    crDrawCoinRunner(g);
    g.raf = requestAnimationFrame(tickCoinRunner);
  }

  function crDrawCoinRunner(g) {
    const cv = g.canvas;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const w = g.w, h = g.h, U = g.unit, groundY = g.groundY, t = g.animT;
    ctx.setTransform(g.dpr, 0, 0, g.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (g.shake > 0) {
      const m = 9 * (g.shake / 0.34);
      ctx.translate((Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m);
    }

    /* 1) 네온 아케이드 하늘 */
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#090e2b'); sky.addColorStop(0.45, '#132257'); sky.addColorStop(0.82, '#0e3f61'); sky.addColorStop(1, '#0c5670');
    ctx.fillStyle = sky; ctx.fillRect(-20, -20, w + 40, h + 40);
    // 반짝이는 별
    const starH = Math.max(60, groundY - U * 1.2);
    for (let i = 0; i < 26; i++) {
      const bx = ((i * 173.3 - g.scrollX * 0.05) % (w + 40) + (w + 40)) % (w + 40) - 20;
      const by = (i * 53.7) % starH + 6;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + i * 1.7));
      ctx.globalAlpha = tw * 0.9;
      ctx.fillStyle = i % 3 === 0 ? '#a5f3fc' : (i % 3 === 1 ? '#f0abfc' : '#fef9c3');
      ctx.fillRect(bx, by, 2.4, 2.4);
    }
    ctx.globalAlpha = 1;
    // 원경 네온 능선 2겹 (패럴랙스)
    crNeonRidge(ctx, w, groundY, g.scrollX * 0.12, U * 2.2, 'rgba(56,189,248,0.20)', 'rgba(34,211,238,0.55)');
    crNeonRidge(ctx, w, groundY, g.scrollX * 0.26, U * 1.35, 'rgba(168,85,247,0.24)', 'rgba(232,121,249,0.55)');
    // 지평선 빛무리
    const hzGlow = ctx.createLinearGradient(0, groundY - U * 2.2, 0, groundY);
    hzGlow.addColorStop(0, 'rgba(34,211,238,0)'); hzGlow.addColorStop(1, 'rgba(34,211,238,0.30)');
    ctx.fillStyle = hzGlow; ctx.fillRect(0, groundY - U * 2.2, w, U * 2.2);

    /* 2) 청록 네온 격자 바닥 */
    const floorGrad = ctx.createLinearGradient(0, groundY, 0, h);
    floorGrad.addColorStop(0, '#0b3348'); floorGrad.addColorStop(1, '#051a28');
    ctx.fillStyle = floorGrad; ctx.fillRect(0, groundY, w, h - groundY);
    const step = Math.max(34, U * 1.15);
    const off = g.scrollX % step;
    ctx.strokeStyle = 'rgba(103,232,249,0.36)'; ctx.lineWidth = 1.5;
    for (let k = -1; k * step - off < w + step; k++) {
      const bx = k * step - off;
      const tx = w / 2 + (bx - w / 2) * 0.78;
      ctx.beginPath(); ctx.moveTo(tx, groundY); ctx.lineTo(bx, h); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(103,232,249,0.24)';
    for (let i = 0; i < 4; i++) {
      const fy = groundY + (h - groundY) * Math.pow((i + 1) / 4, 1.5);
      ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(w, fy); ctx.stroke();
    }
    ctx.save();
    ctx.shadowColor = 'rgba(34,211,238,0.9)'; ctx.shadowBlur = 12;
    ctx.strokeStyle = '#67e8f9'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(w, groundY); ctx.stroke();
    ctx.restore();

    /* 3) 벽 (네온 블록 · 윗면 착지 OK) */
    for (let i = 0; i < g.level.walls.length; i++) {
      const wall = g.level.walls[i];
      const sx = wall.x - g.scrollX;
      if (sx > w + 60 || sx + wall.w < -60) continue;
      const topY = groundY - wall.top;
      ctx.save();
      ctx.shadowColor = 'rgba(34,211,238,0.65)'; ctx.shadowBlur = 16;
      ctx.fillStyle = '#15164a'; ctx.fillRect(sx, topY, wall.w, wall.h);
      ctx.shadowBlur = 0;
      const wg = ctx.createLinearGradient(0, topY, 0, topY + wall.h);
      wg.addColorStop(0, 'rgba(99,102,241,0.55)'); wg.addColorStop(0.25, 'rgba(30,27,75,0.10)'); wg.addColorStop(1, 'rgba(8,47,73,0.35)');
      ctx.fillStyle = wg; ctx.fillRect(sx, topY, wall.w, wall.h);
      ctx.fillStyle = '#22d3ee'; ctx.fillRect(sx, topY, wall.w, Math.min(9, U * 0.22));
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(sx + 3, topY + 2, Math.max(0, wall.w - 6), 2.4);
      ctx.strokeStyle = 'rgba(103,232,249,0.28)'; ctx.lineWidth = 2;
      for (let y = topY + 16; y < topY + wall.h - 6; y += 16) { ctx.beginPath(); ctx.moveTo(sx + 5, y); ctx.lineTo(sx + wall.w - 5, y); ctx.stroke(); }
      ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 2.2; ctx.strokeRect(sx + 1, topY + 1, wall.w - 2, wall.h - 2);
      ctx.restore();
    }

    /* 4) 초록 자동 점프 발판 (통! 스프링) */
    for (let i = 0; i < g.level.pads.length; i++) {
      const p = g.level.pads[i];
      const sx = p.x - g.scrollX;
      if (sx > w + 50 || sx + p.w < -50) continue;
      const baseY = groundY - p.base;
      const cx = sx + p.w * 0.5;
      const bounceLift = p.bounce > 0 ? Math.sin(p.bounce * Math.PI) * 8 : 0;
      const ph = p.h + bounceLift;
      const yTop = baseY - ph;
      const rayAlpha = p.used ? 0.25 : (0.55 + 0.35 * Math.sin(t * 8));
      ctx.save();
      ctx.strokeStyle = 'rgba(134,239,172,' + rayAlpha.toFixed(2) + ')'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (let k = -2; k <= 2; k++) {
        const rx = cx + k * (p.w * 0.17);
        const lift = ((t * 28 + (k + 2) * 9) % 16);
        ctx.beginPath(); ctx.moveTo(rx, yTop - 2); ctx.lineTo(rx, yTop - 8 - lift * 0.55); ctx.stroke();
      }
      const pg = ctx.createLinearGradient(sx, yTop, sx, baseY);
      pg.addColorStop(0, '#bbf7d0'); pg.addColorStop(0.5, '#22c55e'); pg.addColorStop(1, '#15803d');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.moveTo(sx, baseY); ctx.quadraticCurveTo(cx, yTop - ph * 0.55, sx + p.w, baseY); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#052e16'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.ellipse(cx - p.w * 0.16, yTop + ph * 0.28, p.w * 0.14, ph * 0.16, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /* 5) 가시 △ (날카롭고 깔끔한 아케이드 감각 + 반짝 하이라이트) */
    for (let i = 0; i < g.level.spikes.length; i++) {
      const s = g.level.spikes[i];
      const sx = s.x - g.scrollX;
      if (sx > w + 40 || sx + s.w < -40) continue;
      const baseY = groundY - s.base, topY = baseY - s.h;
      ctx.save();
      ctx.shadowColor = 'rgba(251,113,133,0.7)'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(sx, baseY); ctx.lineTo(sx + s.w * 0.5, topY); ctx.lineTo(sx + s.w, baseY); ctx.closePath();
      const sg = ctx.createLinearGradient(sx, topY, sx + s.w, baseY);
      sg.addColorStop(0, '#fff1f2'); sg.addColorStop(0.35, '#fb7185'); sg.addColorStop(1, '#be123c');
      ctx.fillStyle = sg; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx + s.w * 0.5, topY + 5); ctx.lineTo(sx + s.w * 0.31, baseY - 4); ctx.lineTo(sx + s.w * 0.5, baseY - 4); ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fill();
      const tw = 0.5 + 0.5 * Math.sin(t * 6 + s.x * 0.02);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.55 + 0.35 * tw).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(sx + s.w * 0.5, topY + 8, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /* 6) 노랑 더블 점프 구슬 */
    for (let i = 0; i < g.level.orbs.length; i++) {
      const o = g.level.orbs[i];
      const sx = o.x - g.scrollX;
      if (sx > w + 60 || sx < -60) continue;
      const sy = groundY - o.h;
      ctx.save();
      ctx.translate(sx, sy);
      const pcx = g.playerX + U * 0.5, pcy = g.y + U * 0.5;
      const inRange = !o.used && !g.stunned && Math.hypot(pcx - sx, pcy - sy) <= (o.r + U * 0.62);
      const pulseScale = 1 + (o.pulse > 0 ? Math.sin(o.pulse * Math.PI) * 0.45 : (inRange ? 0.16 : 0.06 * Math.sin(t * 6)));
      ctx.scale(pulseScale, pulseScale);
      ctx.globalAlpha = o.used ? 0.32 : 1;
      if (!o.used) {
        const glow = ctx.createRadialGradient(0, 0, o.r * 0.2, 0, 0, o.r * (inRange ? 2.0 : 1.55));
        glow.addColorStop(0, inRange ? 'rgba(254,240,138,0.85)' : 'rgba(253,224,71,0.45)');
        glow.addColorStop(1, 'rgba(253,224,71,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, o.r * (inRange ? 2.0 : 1.55), 0, Math.PI * 2); ctx.fill();
      }
      ctx.save(); ctx.rotate(t * (inRange ? 3.5 : 1.4));
      ctx.strokeStyle = inRange ? '#fef9c3' : '#fde047'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      for (let k = 0; k < 10; k++) {
        const a = (Math.PI * 2 * k) / 10;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * o.r * 0.92, Math.sin(a) * o.r * 0.92); ctx.lineTo(Math.cos(a) * o.r * 1.32, Math.sin(a) * o.r * 1.32); ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.82, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#713f12'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.56, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.25, 0, Math.PI * 2); ctx.fill();
      if (!o.used) {
        ctx.fillStyle = '#713f12'; ctx.font = '900 ' + Math.round(o.r * 0.72) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('2', 0, 1);
      }
      ctx.restore();
    }

    /* 7) 황금 코인 (별 마크 · 특수문자 ₩ 없음) */
    const cr = g.coinR;
    for (let i = 0; i < g.level.coins.length; i++) {
      const c = g.level.coins[i];
      if (c.taken) continue;
      const sx = c.x - g.scrollX;
      if (sx < -30 || sx > w + 30) continue;
      const sy = groundY - c.h;
      const shim = 0.86 + 0.14 * Math.cos(t * 5 + c.x * 0.02);
      ctx.save(); ctx.translate(sx, sy); ctx.scale(shim, 1);
      ctx.shadowColor = 'rgba(253,224,71,0.75)'; ctx.shadowBlur = 10;
      const cg = ctx.createRadialGradient(-cr * 0.3, -cr * 0.35, cr * 0.15, 0, 0, cr);
      cg.addColorStop(0, '#fffbe0'); cg.addColorStop(0.55, '#ffd43b'); cg.addColorStop(1, '#f59e0b');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(0, 0, cr * 0.68, 0, Math.PI * 2); ctx.stroke();
      crStarPath(ctx, 0, cr * 0.06, cr * 0.5, cr * 0.22);
      ctx.fillStyle = '#fff7cc'; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(-cr * 0.42, -cr * 0.45, cr * 0.16, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /* 8) 플레이어 — 아이의 2D 캐릭터 아바타 (바운스 · stretch · squash · 회전) */
    if (!g.stunned) {
      const ps = U;
      const cx = g.playerX + ps * 0.5;
      const bob = g.onGround ? Math.sin(t * 15) * ps * 0.055 : 0; // 달릴 때 통통 바운스
      const cy = g.y + ps * 0.5 + bob;
      const heightAbove = Math.max(0, groundY - (g.y + ps));
      const shAlpha = Math.max(0.08, 0.28 - heightAbove / (ps * 14));
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,' + shAlpha.toFixed(3) + ')';
      ctx.beginPath(); ctx.ellipse(cx, groundY + 4, Math.max(10, ps * 0.42 - heightAbove * 0.08), 5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(g.rot + (g.onGround ? (g.tilt || 0) : 0));
      ctx.scale(g.scaleX, g.scaleY);
      ctx.shadowColor = g.avatarColor.ring + 'aa'; ctx.shadowBlur = 16;
      if (g.avatarReady && g.avatarImg) {
        const ds = ps * 1.2;
        ctx.drawImage(g.avatarImg, -ds / 2, -ds / 2, ds, ds);
      } else {
        ctx.fillStyle = g.avatarColor.bg; ctx.beginPath(); ctx.arc(0, 0, ps * 0.48, 0, Math.PI * 2); ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = g.avatarColor.ring; ctx.stroke();
      }
      ctx.restore();
    } else {
      // 쨍그랑 스턴: 별 빙글빙글
      const sx = g.shardX, sy = g.shardY;
      ctx.save();
      ctx.font = '900 ' + Math.round(U * 0.5) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const a = t * 5.2;
      for (let i = 0; i < 3; i++) {
        const ang = a + (i * Math.PI * 2) / 3;
        ctx.fillStyle = i === 1 ? '#fef08a' : '#fde047';
        ctx.fillText('★', sx + Math.cos(ang) * U * 0.62, sy - U * 0.35 + Math.sin(ang) * U * 0.24);
      }
      ctx.restore();
    }

    /* 9) 파티클 (먼지 · 반짝 · 파편) + 떠오르는 글자 */
    for (let i = 0; i < g.particles.length; i++) {
      const p = g.particles[i];
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save(); ctx.globalAlpha = a;
      if (p.kind === 'dot') {
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'shard') {
        ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.72, p.r * 0.45); ctx.lineTo(-p.r * 0.55, p.r * 0.8); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.3; ctx.stroke();
      } else if (p.kind === 'diamond') {
        ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.65, 0); ctx.lineTo(0, p.r); ctx.lineTo(-p.r * 0.65, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    for (let i = 0; i < g.floaters.length; i++) {
      const f = g.floaters[i];
      const a = Math.max(0, f.t / f.life);
      ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6);
      ctx.font = '900 ' + Math.round(U * 0.42) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(8,15,40,0.85)'; ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color || '#fde047'; ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    /* 10) 충돌 섬광 */
    if (g.flash > 0) {
      ctx.fillStyle = 'rgba(224,242,254,' + (g.flash * 0.55).toFixed(3) + ')';
      ctx.fillRect(-20, -20, w + 40, h + 40);
    }
    ctx.restore();
  }
  function finishCoinRunner() {
    const g = S.coinGame;
    if (!g) return;
    g.done = true;
    try { cancelAnimationFrame(g.raf); } catch (e) {}
    if (g.cleanup) { try { g.cleanup(); } catch (e) {} }
    const coins = clamp(Math.round(g.collected), 0, CR_MAX_COINS);
    const payload = { key: g.key, coins: coins, stunned: !!g.stunned, doubled: !!g.doubled, at: Date.now(), name: S.name };
    S.coinGame = null;
    S.miniDoneKey = g.key;
    S.miniLocal = payload;
    if (S.pin && S.playerId) {
      try { adapter.set(S.pin, 'mini/' + g.key + '/' + S.playerId, coinResultString({ coins: coins, stunned: !!g.stunned, doubled: !!g.doubled, at: payload.at, name: S.name })).catch(function (e) { console.warn('코인 결과 저장 실패', e); }); } catch (e) { console.warn(e); }
    }
    renderCoinRunnerDone(S.room, g.key, payload);
  }
  function renderCoinRunnerDone(room, key, payload) {
    const root = $('#student-root');
    if (!root) return;
    let p = payload;
    if (!p) {
      const m = parseMiniResult(room && room.mini && room.mini[key] && room.mini[key][S.playerId]);
      p = m && m.kind === 'coin' ? { key: key, coins: clamp(Math.round(Number(m.coins) || 0), 0, 60), stunned: !!m.stunned, doubled: !!m.doubled } : { key: key, coins: 0, stunned: false, doubled: false };
    }
    const coins = clamp(Math.round(Number(p.coins) || 0), 0, 60);
    const doubled = !!p.doubled;
    const boost = Math.min(COIN_MAX_BOOST, coins * (doubled ? 2 : 1) * COIN_BOOST_PER);
    root.innerHTML = miniShellHTML(room || S.room || {}, 'coin',
      '<div class="mini-done" id="coin-done" data-coins="' + coins + '" data-doubled="' + (doubled ? 'true' : 'false') + '" data-stunned="' + (p.stunned ? 'true' : 'false') + '">' +
      '<div class="mini-done-emoji" aria-hidden="true">' + (p.stunned ? '💫' : '🪙') + '</div>' +
      '<h2>' + (p.stunned ? '가시에 걸렸지만 ' : '') + '코인 ' + coins + '개 획득!</h2>' +
      '<p>' + (doubled ? '🪙×2 코인 2배 적용! ' : '') + '부스터 <b>+' + boost + '%</b> 적립!</p>' +
      '<p class="mini-wait-note" id="mini-wait-note">다음 문제 준비 중… 선생님이 넘기면 이어져요.</p>' +
      '</div>');
    startMiniCountdown(room || S.room || {}, key);
  }
  /* ② 전원 단체 미니게임 — 3레인(좌/중/우) 레이저 피하기 (예고선 0.8초 → 발사 × 3회 · 결과만 1회 write) */
  function startLaserGame(room, meta, q, qIndex, key) {
    const root = $('#student-root');
    if (!root) return;
    const plan = raceV18LaserPlan(meta.miniSeed);
    const reward = raceV18RoundReward(room, qIndex, 'shield');
    const shield = !!reward[S.playerId];
    const game = { key: key, plan: plan, lane: 1, dodged: 0, hit: 0, shield: shield, shieldUsed: false, resolved: [false, false, false], startedAt: Number(meta.miniStartedAt) || Date.now(), duration: LASER_TOTAL_MS, done: false, raf: 0, hitFlashUntil: 0, phase: '' };
    S.laserGame = game;
    root.innerHTML = miniShellHTML(room, 'laser',
      '<div class="laser-game" id="laser-game" data-lane="1" data-dodged="0" data-hit="0" data-shield="' + (shield ? 'true' : 'false') + '" data-state="running">' +
      '<div class="lg-status"><span class="lg-msg" id="laser-msg">🟢 곧 레이저가 발사돼요! ◀ ▶ 로 피하세요!</span>' +
      '<span class="lg-dots">회피 <b id="laser-dodged">0</b>/3' + (shield ? ' · 🛡 방어막 1회' : '') + '</span></div>' +
      '<div class="lg-arena" id="laser-arena">' +
      [0, 1, 2].map(function (lane) {
        return '<button type="button" class="lg-lane" data-lg-lane="' + lane + '" aria-label="' + (lane === 0 ? '왼쪽 칸' : (lane === 1 ? '가운데 칸' : '오른쪽 칸')) + '">' +
          '<span class="lg-lane-name">' + (lane === 0 ? '◀ 왼쪽' : (lane === 1 ? '가운데' : '오른쪽 ▶')) + '</span>' +
          '<span class="lg-beam" data-lg-beam="' + lane + '"></span>' +
          '<span class="lg-marker" data-lg-marker="' + lane + '"></span>' +
          '</button>';
      }).join('') +
      '</div>' +
      '<div class="lg-controls">' +
      '<button type="button" class="lg-arrow" id="laser-left" aria-label="왼쪽으로">◀</button>' +
      '<button type="button" class="lg-arrow" id="laser-right" aria-label="오른쪽으로">▶</button>' +
      '</div>' +
      '<p class="lg-hint">빨간 예고선이 뜨면 그 칸에 레이저가 쏟아져요! 빈 칸으로 피하세요.</p>' +
      '</div>');
    const moveTo = function (lane) {
      const g = S.laserGame;
      if (!g || g.done) return;
      const next = clamp(lane, 0, LASER_LANES - 1);
      if (next === g.lane) return;
      g.lane = next;
      audio.sfx('pop');
      renderLaserMarker(room);
    };
    const lb = $('#laser-left'); if (lb) lb.addEventListener('click', function () { const g = S.laserGame; if (g) moveTo(g.lane - 1); });
    const rb = $('#laser-right'); if (rb) rb.addEventListener('click', function () { const g = S.laserGame; if (g) moveTo(g.lane + 1); });
    $$('#laser-arena [data-lg-lane]').forEach(function (btn) { btn.addEventListener('click', function () { moveTo(Number(btn.dataset.lgLane)); }); });
    renderLaserMarker(room);
    game.raf = requestAnimationFrame(tickLaserGame);
    startMiniCountdown(room, key);
  }
  function renderLaserMarker(room) {
    const g = S.laserGame;
    const gameEl = $('#laser-game');
    if (!g || !gameEl) return;
    for (let lane = 0; lane < LASER_LANES; lane++) {
      const mk = gameEl.querySelector('[data-lg-marker="' + lane + '"]');
      if (!mk) continue;
      const on = lane === g.lane;
      mk.className = 'lg-marker' + (on ? ' show' : '');
      mk.innerHTML = on ? avatarBadgeHTML(playerAvatarOf(room || S.room, S.playerId), S.name, 46) : '';
    }
    gameEl.dataset.lane = String(g.lane);
  }
  function lanesExcept(safe) {
    const out = {};
    for (let i = 0; i < LASER_LANES; i++) if (i !== safe) out[i] = true;
    return out;
  }
  function tickLaserGame() {
    const g = S.laserGame;
    if (!g || g.done) return;
    const gameEl = $('#laser-game');
    if (!gameEl || !gameEl.isConnected) { g.done = true; S.laserGame = null; return; }
    const now = Date.now();
    const t = now - g.startedAt;
    if (t >= g.duration) { finishLaserGame(); return; }
    let phase = 'ready', msg = '🟢 곧 레이저가 발사돼요! ◀ ▶ 로 피하세요!';
    let warnLanes = {}, fireLanes = {};
    for (let i = 0; i < g.plan.length; i++) {
      const s = g.plan[i];
      const safeName = s.safe === 0 ? '왼쪽' : (s.safe === 1 ? '가운데' : '오른쪽');
      if (t >= s.warnStart && t < s.fireStart) { phase = 'warn'; warnLanes = lanesExcept(s.safe); msg = '🔴 예고선! ' + safeName + ' 칸으로 피해!'; }
      else if (t >= s.fireStart && t < s.fireEnd) { phase = 'fire'; fireLanes = lanesExcept(s.safe); if (now >= g.hitFlashUntil) msg = '⚡ 레이저 발사!'; }
      if (t >= s.fireStart && !g.resolved[i]) {
        g.resolved[i] = true;
        if (g.lane === s.safe) { g.dodged += 1; }
        else if (g.shield && !g.shieldUsed) { g.shieldUsed = true; msg = '🛡 방어막이 레이저를 막았어요!'; }
        else { g.hit += 1; g.hitFlashUntil = now + 600; msg = '⚡ 지직! 레이저에 맞았어요!'; audio.sfx('wrong'); }
      }
    }
    if (now < g.hitFlashUntil - 350) msg = '⚡ 지직! 레이저에 맞았어요!';
    for (let lane = 0; lane < LASER_LANES; lane++) {
      const beam = gameEl.querySelector('[data-lg-beam="' + lane + '"]');
      if (beam) beam.className = 'lg-beam' + (fireLanes[lane] ? ' fire' : (warnLanes[lane] ? ' warn' : ''));
    }
    gameEl.dataset.phase = phase;
    gameEl.dataset.lane = String(g.lane);
    gameEl.dataset.dodged = String(g.dodged);
    gameEl.dataset.hit = String(g.hit);
    gameEl.dataset.shield = String(g.shieldUsed);
    gameEl.classList.toggle('zapped', now < g.hitFlashUntil);
    const dEl = $('#laser-dodged'); if (dEl) dEl.textContent = String(g.dodged);
    const mEl = $('#laser-msg'); if (mEl) mEl.textContent = msg;
    g.raf = requestAnimationFrame(tickLaserGame);
  }
  function finishLaserGame() {
    const g = S.laserGame;
    if (!g) return;
    g.done = true;
    try { cancelAnimationFrame(g.raf); } catch (e) {}
    const payload = { key: g.key, dodged: clamp(g.dodged, 0, 3), hit: clamp(g.hit, 0, 3), shield: !!g.shieldUsed, at: Date.now(), name: S.name };
    S.laserGame = null;
    S.miniDoneKey = g.key;
    S.miniLocal = payload;
    if (S.pin && S.playerId) {
      try { adapter.set(S.pin, 'mini/' + g.key + '/' + S.playerId, laserResultString({ dodged: payload.dodged, hit: payload.hit, shield: payload.shield, at: payload.at, name: S.name })).catch(function (e) { console.warn('레이저 결과 저장 실패', e); }); } catch (e) { console.warn(e); }
    }
    renderLaserDone(S.room, g.key, payload);
  }
  function renderLaserDone(room, key, payload) {
    const root = $('#student-root');
    if (!root) return;
    let p = payload;
    if (!p) {
      const m = parseMiniResult(room && room.mini && room.mini[key] && room.mini[key][S.playerId]);
      p = m && m.kind === 'laser' ? { key: key, dodged: Number(m.dodged) || 0, hit: Number(m.hit) || 0, shield: !!m.shield } : { key: key, dodged: 0, hit: 0, shield: false };
    }
    const dodged = clamp(Math.round(Number(p.dodged) || 0), 0, 3);
    const hit = clamp(Math.round(Number(p.hit) || 0), 0, 3);
    const boost = dodged * LASER_BOOST_PER - hit * LASER_BOOST_PER;
    root.innerHTML = miniShellHTML(room || S.room || {}, 'laser',
      '<div class="mini-done" id="laser-done" data-dodged="' + dodged + '" data-hit="' + hit + '">' +
      '<div class="mini-done-emoji" aria-hidden="true">' + (hit === 0 ? '🌟' : '⚡') + '</div>' +
      '<h2>' + (hit === 0 ? ('완벽 회피! ' + dodged + '/3') : (dodged + '/3 회피 · ' + hit + '번 감전')) + '</h2>' +
      '<p>부스터 <b>' + (boost >= 0 ? '+' : '') + boost + '%</b> ' + (boost >= 0 ? '적립!' : '(뒤로 밀렸어요)') + '</p>' +
      '<p class="mini-wait-note" id="mini-wait-note">다음 문제 준비 중… 선생님이 넘기면 이어져요.</p>' +
      '</div>');
    startMiniCountdown(room || S.room || {}, key);
  }

  function studentFeedbackHTML(room, q, qIndex, withExplanation) {
    const answers = (room.answers && room.answers[qIndex]) || {};
    const mine = answers[S.playerId] || null;
    const me = (room.players && room.players[S.playerId]) || {};
    const qs = (room.quiz && room.quiz.questions) || [];
    const scorable = qs.filter(isScorable).length || room.meta.total || 0;

    const chip = studentRankChipHTML(room, false);
    const topRow = (chip ? '<div class="stu-top">' + chip + '</div>' : '') + studentGameBarHTML(room);

    if (q.type === 'present') {
      const hero = '<div class="feedback-hero talk">' +
        '<div class="fb-emoji" aria-hidden="true">💬</div>' +
        '<div class="fb-title">발표 · 토의 시간</div>' +
        '<div class="fb-sub">정답이나 점수가 없는 문제예요</div>' +
        '</div>';
      if (!withExplanation) {
        return '<div class="student-stage">' + topRow + hero + '<div class="wait-banner">선생님이 해설을 보여 줄 준비를 하고 있어요…</div></div>';
      }
      return '<div class="student-stage">' + topRow + hero + explanationCardHTML(q) +
        '<div class="wait-banner">다음 화면은 선생님이 넘겨 주면 바뀌어요.</div></div>';
    }

    let cls = 'none', emoji = '🤔', title = '답하지 않았어요', sub = '';
    let partialBadge = '';
    const partialMatch = q.type === 'match' && !!mine && isPartialRecord(q, mine);
    if (mine && mine.correct === true) {
      cls = 'correct'; emoji = '🎉'; title = '정답이에요!';
      const matchFull = q.type === 'match' ? ((mine.matchTotal != null ? Number(mine.matchTotal) : (q.pairs || []).length) + '/' + (mine.matchTotal != null ? Number(mine.matchTotal) : (q.pairs || []).length) + '쌍 정답 · ') : '';
      sub = matchFull + '+' + fmtNum(mine.gained || 0) + '점 · 총점 ' + fmtNum(me.score || 0) + '점 (' + (me.correctCount || 0) + '/' + scorable + ' 정답)';
    } else if (partialMatch) {
      const st = matchPairStats(q, mine);
      const cp = (mine.matchCorrect != null) ? Number(mine.matchCorrect) : st.correct;
      const tp = (mine.matchTotal != null) ? Number(mine.matchTotal) : st.total;
      cls = 'partial'; emoji = '🔗'; title = cp + '/' + tp + '쌍 정답!';
      sub = '총점 ' + fmtNum(me.score || 0) + '점 (' + (me.correctCount || 0) + '/' + scorable + ' 정답)';
      partialBadge = '<div class="fb-partial-badge" data-partial-badge>' + cp + '/' + tp + '쌍 정답 · +' + fmtNum(mine.gained || 0) + '점 (부분 점수)</div>';
    } else if (mine && mine.correct === false) {
      cls = 'wrong'; emoji = '😅'; title = '아쉬워요!';
      const isChoiceType = q.type === 'choice' || q.type === 'ox';
      sub = (isChoiceType ? '' : '내 답: "' + formatAnswerText(q, mine) + '" · ') + '정답은 "' + correctAnswerLabel(q) + '" · 총점 ' + fmtNum(me.score || 0) + '점';
    } else if (mine) {
      cls = 'wait'; emoji = '⏳'; title = '채점 중…'; sub = '잠깐만 기다려 주세요';
    } else {
      cls = 'timeout'; emoji = '⏰'; title = '답하지 않았어요';
      sub = '정답은 "' + correctAnswerLabel(q) + '"';
    }

    const hero = '<div class="feedback-hero ' + cls + '">' +
      '<div class="fb-emoji" aria-hidden="true">' + emoji + '</div>' +
      '<div class="fb-title">' + esc(title) + '</div>' +
      (partialBadge || ('<div class="fb-sub">' + esc(sub) + '</div>')) +
      (partialBadge ? '<div class="fb-sub">' + esc(sub) + '</div>' : '') +
      '</div>';

    // v1.4: 선잇기형은 짝별 ✓/✗ 결과를 함께 보여 줘요
    const matchReview = (q.type === 'match' && mine && mine.correct !== undefined && mine.correct !== null) ? matchReviewHTML(q, mine) : '';

    if (!withExplanation) {
      return '<div class="student-stage">' + topRow + hero + matchReview + '<div class="wait-banner">선생님이 해설을 보여 줄 준비를 하고 있어요…</div></div>';
    }
    return '<div class="student-stage">' + topRow + hero + matchReview + explanationCardHTML(q) +
      '<div class="wait-banner">다음 화면은 선생님이 넘겨 주면 바뀌어요.</div></div>';
  }

  function studentFinalHTML(room) {
    const ranking = computeRanking(room.players);
    const myIdx = ranking.findIndex(function (r) { return r.id === S.playerId; });
    const me = (room.players && room.players[S.playerId]) || {};
    const qs = (room.quiz && room.quiz.questions) || [];
    const total = qs.length || room.meta.total || 0;
    const scorable = qs.filter(isScorable).length || total;
    const medals = ['🥇', '🥈', '🥉'];
    const emoji = myIdx === 0 ? '🥇' : myIdx === 1 ? '🥈' : myIdx === 2 ? '🥉' : '🏅';
    const top3 = ranking.slice(0, 3).map(function (r, i) {
      return '<li class="' + (i === 0 ? 'first' : '') + '"><span aria-hidden="true">' + medals[i] + '</span>' +
        '<span class="t3-name">' + esc(r.name) + '</span><span class="t3-score">' + fmtNum(r.score) + '점</span></li>';
    }).join('');
    // v1.5: 게임 모드 개인 최종 화면 (팀 결과 · 레이스 결과)
    const fmode = normalizeTeacherMode(room.meta.mode);
    let gameResult = '';
    if (fmode === 'team') {
      const st = computeTeamState(room);
      const tid = st.assignment.playerTeam[S.playerId];
      const myTeam = st.teams.find(function (t) { return t.id === tid; });
      const tRank = st.ranking.findIndex(function (t) { return t.id === tid; }) + 1;
      gameResult = '<div class="card stu-team-result" id="stu-team-result">' +
        '<div class="card-label">⚡ 팀 파워업 결과</div>' +
        (myTeam ? '<div class="stu-team-line">' + teamBadgeHTML(myTeam) + ' <b>' + esc(myTeam.name) + '</b> · ' + (tRank > 0 ? tRank + '위' : '-') + ' · ' + fmtNum(myTeam.score) + '점</div>' : '') +
        '<div class="stu-team-line">🏆 우승 팀: <b>' + (st.ranking[0] ? esc(st.ranking[0].name) : '-') + '</b>' + (st.mvp ? ' · 👑 MVP: <b>' + esc(st.mvp.name) + '</b> (' + fmtNum(st.mvp.score) + '점)' : '') + '</div>' +
        '</div>';
    } else if (fmode === 'race') {
      const rv = computeRaceV18(room);
      const myIdxR = rv.ranking.findIndex(function (r) { return r.id === S.playerId; });
      const meR = myIdxR >= 0 ? rv.ranking[myIdxR] : null;
      const topR = rv.ranking.slice(0, 3);
      const medalsR = ['🥇', '🥈', '🥉'];
      gameResult = '<div class="card stu-race-result" id="stu-race-result">' +
        '<div class="card-label">🤖 로봇탈출 레이스 결과</div>' +
        '<ol class="stu-race-top">' + (topR.map(function (r, i) {
          return '<li class="' + (i === 0 ? 'first' : '') + '"><span aria-hidden="true">' + medalsR[i] + '</span> ' + esc(r.name) + ' <b>' + r.pos + '%</b>' + (r.finished ? ' 🏁' : '') + '</li>';
        }).join('') || '<li>참가자가 없어요</li>') + '</ol>' +
        (meR ? '<div class="stu-team-line">내 순위 <b>' + (myIdxR + 1) + '위</b> · 위치 <b>' + meR.pos + '%</b>' + (meR.finished ? ' · 🏁 탈출!' : '') + ' · 🪙 ' + meR.coins + '개' + (meR.laserDodged ? ' · ⚡ ' + meR.laserDodged + '회피' : '') + '</div>' : '') +
        '</div>';
    }
    return '<div class="student-stage">' +
      '<div class="final-hero">' +
      '<div class="final-emoji" aria-hidden="true">' + emoji + '</div>' +
      '<div class="final-title">수고했어요, ' + esc(S.name) + '님!</div>' +
      '<div class="final-rank">' + (myIdx >= 0 ? (myIdx + 1) + '위' : '순위 없음') + ' <span>/ ' + ranking.length + '명</span></div>' +
      '<div class="final-score">' + fmtNum(me.score || 0) + '점 · ' + (me.correctCount || 0) + '/' + scorable + ' 정답</div>' +
      '</div>' +
      gameResult +
      '<div class="card top3-card"><h3>🏆 오늘의 1·2·3등</h3><ol class="top3-list">' + (top3 || '<li>참가자가 없어요</li>') + '</ol></div>' +
      '<div class="stage-actions center"><button type="button" class="btn primary" id="stu-done">확인! 홈으로</button></div>' +
      '</div>';
  }

  function patchStudentDynamic(room) {
    const root = $('#student-root');
    if (!root || !room || !room.meta) return;
    const meta = room.meta;
    updateStudentGameBars(room); // v1.5: 팀 점수판 · 레이스 진행 바 실시간 갱신 (모든 단계)
    if (meta.state === 'lobby') {
      const el = root.querySelector('[data-stu-players]');
      if (el) el.textContent = String(Object.keys(room.players || {}).length);
      return;
    }
    // v1.8: 미니게임 중에는 레이스 스트립만 조용히 갱신 (캔버스/레이저 화면은 유지)
    if (meta.state === 'minigame' || (meta.state === 'distribution' && normalizeTeacherMode(meta.mode) === 'race')) {
      updateStudentGameBars(room);
      return;
    }
    if (meta.state === 'question' || meta.state === 'intro') {
      const total = Object.keys(room.players || {}).length;
      root.querySelectorAll('[data-total-stu]').forEach(function (el) { el.textContent = String(total); });
      if (meta.state === 'question') {
        const answered = Object.keys((room.answers && room.answers[meta.qIndex]) || {}).length;
        root.querySelectorAll('[data-answered-count]').forEach(function (el) { el.textContent = String(answered); });
        root.querySelectorAll('[data-player-count]').forEach(function (el) { el.textContent = String(total); });
        const me = (room.players && room.players[S.playerId]) || {};
        root.querySelectorAll('[data-my-score]').forEach(function (el) { el.textContent = fmtNum(me.score || 0); });
        updateStudentRankChip(room);
      }
    }
  }

  /* ── v1.2: 유형별 답안 초안(draft) · 상호작용 ── */
  function freshDraft() { return { match: null, matchActive: null, order: [], text: '' }; }

  function getStudentDraft(qIndex, q) {
    if (!S.draft || S.draftKey !== String(qIndex)) {
      S.draft = freshDraft();
      S.draftKey = String(qIndex);
    }
    if (q && q.type === 'match') {
      const n = (q.pairs || []).length;
      if (!Array.isArray(S.draft.match) || S.draft.match.length !== n) {
        const arr = new Array(n).fill(null);
        S.draft.match = arr;
        S.draft.matchActive = null;
      }
    }
    return S.draft;
  }

  function refreshStudentAnswerArea() {
    const root = $('#student-root');
    if (!root) return;
    const room = S.room;
    if (!room || !room.meta || room.meta.state !== 'question') return;
    const qIndex = room.meta.qIndex;
    const q = room.quiz && room.quiz.questions && room.quiz.questions[qIndex];
    if (!q || q.type === 'present' || q.type === 'choice' || q.type === 'ox') return;
    const area = root.querySelector('#answer-area');
    if (!area) return;
    const answers = (room.answers && room.answers[qIndex]) || {};
    const mine = answers[S.playerId] || null;
    const draft = getStudentDraft(qIndex, q);
    area.innerHTML = answerAreaHTML(q, studentAnswerOpts(q, mine, draft));
    drawMatchLines(root);
  }

  function applyMatchPick(d, q, leftIdx, rightIdx) {
    const n = (q.pairs || []).length;
    if (!Array.isArray(d.match) || d.match.length !== n) d.match = new Array(n).fill(null);
    if (leftIdx != null) {
      if (d.match[leftIdx] != null) { d.match[leftIdx] = null; d.matchActive = null; }
      else d.matchActive = (d.matchActive === leftIdx) ? null : leftIdx;
      return;
    }
    if (rightIdx != null) {
      const owner = d.match.indexOf(rightIdx);
      if (owner >= 0) { d.match[owner] = null; d.matchActive = null; return; }
      if (d.matchActive == null) { toast('먼저 왼쪽 항목을 눌러 주세요.'); return; }
      d.match[d.matchActive] = rightIdx;
      d.matchActive = null;
    }
  }

  function buildAnswerPayload(q, d, root) {
    if (q.type === 'match') {
      if (!Array.isArray(d.match) || !d.match.length || d.match.some(function (v) { return v == null; })) return null;
      return { match: d.match.slice() };
    }
    if (q.type === 'order') {
      if (!Array.isArray(d.order) || !q.items || !q.items.length || d.order.length !== q.items.length) return null;
      return { order: d.order.slice() };
    }
    if (q.type === 'short' || q.type === 'blank') {
      const inp = root ? root.querySelector('#answer-text-input') : null;
      const text = String(inp ? inp.value : (d.text || '')).trim();
      if (!text) { toast('답을 입력해 주세요.'); return null; }
      d.text = text;
      return { text: text };
    }
    return null;
  }

  function handleAnswerSubmit(scope) {
    if (scope === 'student') {
      const room = S.room;
      if (!room || !room.meta || room.meta.state !== 'question') return;
      const qIndex = room.meta.qIndex;
      const q = room.quiz && room.quiz.questions && room.quiz.questions[qIndex];
      if (!q) return;
      const answers = (room.answers && room.answers[qIndex]) || {};
      if (answers[S.playerId]) return;
      if (Date.now() < (Number(room.meta.questionStartedAt) || 0)) { toast('곧 시작! 3·2·1 뒤에 답할 수 있어요.'); return; }
      if (room.meta.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return; }
      if (S.answering) return;
      const d = getStudentDraft(qIndex, q);
      const payload = buildAnswerPayload(q, d, $('#student-root'));
      if (!payload) return;
      submitStudentAnswer(payload);
      return;
    }
    if (scope === 'solo') {
      if (SO.phase !== 'question') return;
      const q = SO.questions[SO.idx];
      if (!q) return;
      if (SO.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return; }
      const d = soloDraftFor(q);
      const payload = buildAnswerPayload(q, d, $('#solo-root'));
      if (!payload) return;
      submitSoloPayload(payload);
    }
  }

  function handleAnswerAreaClick(e) {
    const studentRoot = e.target.closest('#student-root');
    const soloRoot = e.target.closest('#solo-root');
    if (!studentRoot && !soloRoot) return false;
    const leftEl = e.target.closest('.match-item.left-item');
    const rightEl = e.target.closest('.match-item.right-item');
    const orderEl = e.target.closest('.order-item');
    const submitEl = e.target.closest('[data-submit-answer]');

    if (leftEl || rightEl) {
      const item = leftEl || rightEl;
      if (item.disabled || item.getAttribute('disabled') !== null) return true;
      if (studentRoot) {
        const room = S.room;
        if (!room || !room.meta || room.meta.state !== 'question') return true;
        const qIndex = room.meta.qIndex;
        const q = room.quiz.questions[qIndex];
        if (!q || q.type !== 'match') return true;
        const answers = (room.answers && room.answers[qIndex]) || {};
        if (answers[S.playerId]) return true;
        if (room.meta.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return true; }
        const d = getStudentDraft(qIndex, q);
        applyMatchPick(d, q, leftEl ? Number(leftEl.dataset.leftIndex) : null, rightEl ? Number(rightEl.dataset.rightIndex) : null);
        refreshStudentAnswerArea();
      } else {
        if (SO.phase !== 'question') return true;
        const q = SO.questions[SO.idx];
        if (!q || q.type !== 'match') return true;
        if (SO.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return true; }
        const d = soloDraftFor(q);
        applyMatchPick(d, q, leftEl ? Number(leftEl.dataset.leftIndex) : null, rightEl ? Number(rightEl.dataset.rightIndex) : null);
        refreshSoloAnswerArea();
      }
      return true;
    }

    if (orderEl) {
      if (orderEl.disabled || orderEl.getAttribute('disabled') !== null) return true;
      const idx = Number(orderEl.dataset.itemIndex);
      if (studentRoot) {
        const room = S.room;
        if (!room || !room.meta || room.meta.state !== 'question') return true;
        const qIndex = room.meta.qIndex;
        const q = room.quiz.questions[qIndex];
        if (!q || q.type !== 'order') return true;
        const answers = (room.answers && room.answers[qIndex]) || {};
        if (answers[S.playerId]) return true;
        if (room.meta.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return true; }
        const d = getStudentDraft(qIndex, q);
        d.order = toggleSequence(d.order, idx);
        refreshStudentAnswerArea();
      } else {
        if (SO.phase !== 'question') return true;
        const q = SO.questions[SO.idx];
        if (!q || q.type !== 'order') return true;
        if (SO.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return true; }
        const d = soloDraftFor(q);
        d.order = toggleSequence(d.order, idx);
        refreshSoloAnswerArea();
      }
      return true;
    }

    if (submitEl) {
      if (submitEl.disabled) return true;
      handleAnswerSubmit(studentRoot ? 'student' : 'solo');
      return true;
    }
    return false;
  }

  async function submitStudentAnswer(payload) {
    const room = S.room;
    if (!room || !room.meta || room.meta.state !== 'question') return;
    const qIndex = room.meta.qIndex;
    const answers = (room.answers && room.answers[qIndex]) || {};
    if (answers[S.playerId]) return;
    if (Date.now() < (Number(room.meta.questionStartedAt) || 0)) { toast('곧 시작! 3·2·1 뒤에 답할 수 있어요.'); return; }
    if (room.meta.questionEndsAt - Date.now() <= 0) { toast('시간이 다 됐어요!'); return; }
    if (S.answering) return;
    S.answering = true;

    const root = $('#student-root');
    if (root) {
      if (payload && payload.choice != null) {
        $$('.answer-tile[data-choice]', root).forEach(function (b) {
          b.disabled = true;
          b.classList.toggle('selected', Number(b.dataset.choice) === Number(payload.choice));
        });
      } else {
        $$('#answer-area button, #answer-area input', root).forEach(function (el) { el.disabled = true; });
      }
      const st = $('#stu-status');
      if (st) st.innerHTML = '<div class="wait-banner ok">✅ 제출 완료! 친구들을 기다리는 중…</div>';
    }
    try {
      const data = Object.assign({}, payload, { at: Date.now(), name: S.name });
      // v1.5: 팀 파워업 — 내 팀 ID(teamId)를 같은 답안 객체에 함께 저장 (학생당 문제당 1 write)
      if (normalizeTeacherMode(room.meta.mode) === 'team') {
        const teamMap = computeTeamAssignment(room.players || {}, room.meta.teamSeed).playerTeam;
        if (teamMap[S.playerId]) data.teamId = teamMap[S.playerId];
      }
      await adapter.set(S.pin, 'answers/' + qIndex + '/' + S.playerId, data);
      audio.sfx('pop');
    } catch (e) {
      console.error(e);
      toast('답을 보내지 못했어요. 다시 눌러 주세요.');
      S.viewKey = '';
      if (S.room) renderStudentView(S.room, S.room.meta.state, S.room.meta.qIndex);
    }
    S.answering = false;
  }

  /* ═════════════════════════ 반복 모드 ═════════════════════════ */
  function savedNickname() {
    try { return String(localStorage.getItem(NICKNAME_KEY) || '').trim(); } catch (e) { return ''; }
  }
  function enterSolo() {
    showScreen('solo');
    audio.setBgmAllowed(true);
    stopSoloTimer();
    SO.phase = 'config';
    SO.nickname = SO.nickname || savedNickname() || '';
    SO.leader.submitted = false;
    renderSoloConfig();
  }

  function stopSoloTimer() {
    if (SO.timerId) { clearInterval(SO.timerId); SO.timerId = null; }
  }

  // v1.4: 혼자 반복에서는 발표형(present)을 자동으로 빼요. (수업용 모드에서는 그대로 동작)
  function buildSoloQuestions(questions, opts) {
    const list = (questions || []).filter(function (q) { return q && q.type !== 'present'; });
    return buildActiveQuestions(list, opts || {});
  }

  function renderSoloConfig() {
    const root = $('#solo-root');
    const best = getBest();
    const qCount = state.quiz.questions.length;
    const soloCount = state.quiz.questions.filter(function (q) { return q && q.type !== 'present'; }).length;
    const presentCount = qCount - soloCount;
    const noSolo = soloCount === 0;
    root.innerHTML =
      '<div class="solo-wrap"><div class="card solo-config">' +
      '<span class="stage-pill" style="align-self:flex-start">🔁 반복 모드 · 혼자 복습</span>' +
      '<h2>혼자서 무한 반복, 최고 점수에 도전!</h2>' +
      '<p class="muted" style="font-weight:600">문제를 풀고 바로 정답과 해설을 확인해요. 정답을 빠르게 맞힐수록 점수가 높아지고, 연속으로 맞히면 콤보 보너스까지!</p>' +
      '<div class="solo-stats">' +
      '<div class="solo-stat"><span>퀴즈</span><b title="' + esc(state.quiz.title || '') + '">' + esc(state.quiz.title || '제목 없음') + '</b></div>' +
      '<div class="solo-stat"><span>문제 수</span><b data-solo-count>' + soloCount + '문제</b></div>' +
      '<div class="solo-stat best"><span>🏆 최고 점수</span><b>' + (best && best.score > 0 ? fmtNum(best.score) + '점' : '기록 없음') + '</b></div>' +
      '</div>' +
      (presentCount > 0 && !noSolo ? '<p class="solo-note" id="solo-present-note">💬 발표형 ' + presentCount + '문제는 혼자 반복에서 빠져요. (전체 ' + qCount + '문제 중 ' + soloCount + '문제로 진행)</p>' : '') +
      (noSolo ? '<p class="solo-note warn" id="solo-empty-note">💬 이 퀴즈는 발표형 문제만 있어서 혼자 반복에서 풀 문제가 없어요. 수업용 모드에서 쓰거나 편집기에서 문제를 추가해 주세요.</p>' : '') +
      '<label class="field solo-nick-field"><span>🏆 우리 반 TOP 10에 올릴 닉네임 <small>(비워 두고 완료 후 입력해도 돼요)</small></span>' +
      '<input class="input" id="solo-nickname" type="text" maxlength="12" autocomplete="off" placeholder="예: 지우" value="' + esc(SO.nickname || '') + '"></label>' +
      '<div class="settings-inline" id="solo-settings"></div>' +
      '<div class="solo-actions"><button type="button" class="btn ghost" data-go="home">← 홈</button>' +
      '<button type="button" class="btn primary xl" id="btn-solo-start"' + (noSolo ? ' disabled' : '') + '>도전 시작! 🚀</button></div>' +
      '</div></div>';
    mountSettings($('#solo-settings'));
    const nickInput = $('#solo-nickname');
    if (nickInput) nickInput.addEventListener('input', function () {
      SO.nickname = String(nickInput.value || '').trim().slice(0, 12);
      try { if (SO.nickname) localStorage.setItem(NICKNAME_KEY, SO.nickname); } catch (e) {}
    });
    const startBtn = $('#btn-solo-start');
    if (startBtn) startBtn.addEventListener('click', function () {
      if (!state.quiz.questions.length) { toast('퀴즈에 문제가 없어요. 편집기에서 문제를 추가해 주세요.'); return; }
      if (noSolo) { toast('발표형 문제만 있어서 혼자 반복에서 풀 문제가 없어요. 수업용 모드에서 써 주세요.'); return; }
      startSolo();
    });
  }

  function startSolo() {
    const soloList = (state.quiz.questions || []).filter(function (q) { return q && q.type !== 'present'; });
    if (!soloList.length) { toast('발표형 문제만 있어서 혼자 반복에서 풀 문제가 없어요.'); renderSoloConfig(); return; }
    SO.questions = buildSoloQuestions(state.quiz.questions, {
      shuffleQuestions: settings.shuffleQuestions,
      shuffleOptions: settings.shuffleOptions,
    });
    if (!SO.questions.length) { toast('문제가 없어요.'); return; }
    SO.idx = 0; SO.score = 0; SO.combo = 0; SO.maxCombo = 0; SO.correctCount = 0;
    SO.answers = []; SO.prevBest = getBest(); SO.newBest = false; SO.lastAnswered = null;
    SO.draft = null;
    SO.leader.submitted = false; SO.leader.note = ''; SO.leader.quizKey = ''; SO.leaderAccuracy = 0;
    audio.newRound(); // v1.7: 반복 모드 도전 시작마다 배경음악 새 랜덤 곡
    beginSoloQuestion();
  }

  function beginSoloQuestion() {
    SO.phase = 'question';
    SO.draft = null;
    SO.questionStartedAt = Date.now();
    const q = SO.questions[SO.idx];
    SO.questionEndsAt = SO.questionStartedAt + (q.type === 'present' ? 0 : q.timeLimit * 1000);
    SO.lastTickSec = null;
    renderSolo();
    if (q.type === 'present') { stopSoloTimer(); return; }
    updateTimerUI($('#solo-root'), SO.questionEndsAt - Date.now(), q.timeLimit * 1000);
    stopSoloTimer();
    SO.timerId = setInterval(soloTick, 100);
  }

  function soloTick() {
    if (SO.phase !== 'question') { stopSoloTimer(); return; }
    const q = SO.questions[SO.idx];
    if (!q || q.type === 'present') { stopSoloTimer(); return; }
    const remain = SO.questionEndsAt - Date.now();
    updateTimerUI($('#solo-root'), remain, q.timeLimit * 1000);
    const sec = Math.ceil(Math.max(0, remain) / 1000);
    if (sec <= 5 && sec > 0 && sec !== SO.lastTickSec) { SO.lastTickSec = sec; audio.sfx('tick'); }
    if (remain <= 0) answerSolo(null);
  }

  function soloSpeedBase(q, ms) {
    const limitMs = q.timeLimit * 1000;
    const ratio = 1 - Math.min(1, ms / limitMs);
    return Math.max(10, Math.round((q.points * (0.5 + 0.5 * ratio)) / 10) * 10);
  }
  function soloScore(q, ms, combo) {
    const base = soloSpeedBase(q, ms);
    const bonus = combo >= 2 ? Math.min(combo, 6) * 50 : 0;
    return { base: base, bonus: bonus, total: base + bonus };
  }

  function soloDraftFor(q) {
    if (!SO.draft || SO.draft.idx !== SO.idx) {
      SO.draft = { idx: SO.idx, match: null, matchActive: null, order: [], text: '' };
    }
    if (q && q.type === 'match') {
      const n = (q.pairs || []).length;
      if (!Array.isArray(SO.draft.match) || SO.draft.match.length !== n) {
        SO.draft.match = new Array(n).fill(null);
        SO.draft.matchActive = null;
      }
    }
    return SO.draft;
  }

  function refreshSoloAnswerArea() {
    const root = $('#solo-root');
    if (!root || SO.phase !== 'question') return;
    const q = SO.questions[SO.idx];
    if (!q || q.type === 'present' || q.type === 'choice' || q.type === 'ox') return;
    const area = root.querySelector('#answer-area');
    if (!area) return;
    const d = soloDraftFor(q);
    area.innerHTML = answerAreaHTML(q, { interactive: true, mode: 'solo', match: d.match, matchActive: d.matchActive, order: d.order, text: d.text });
    drawMatchLines(root);
  }

  function submitSoloPayload(payload) {
    if (SO.phase !== 'question') return;
    const q = SO.questions[SO.idx];
    if (!q || q.type === 'present' || !payload) return;
    const now = Date.now();
    const ms = Math.max(0, Math.min(q.timeLimit * 1000, now - SO.questionStartedAt));
    const detail = gradeDetail(q, payload);
    const correct = detail.correct;
    let gained = { base: 0, bonus: 0, total: 0 };
    if (detail.correct) {
      SO.combo += 1;
      SO.maxCombo = Math.max(SO.maxCombo, SO.combo);
      gained = soloScore(q, ms, SO.combo);
      SO.score += gained.total;
      SO.correctCount += 1;
    } else if (detail.partial) {
      // v1.4: 선잇기 일부 정답은 비례 부분 점수만 (콤보 초기화 · 콤보 보너스 없음 · 정답 수 미포함)
      SO.combo = 0;
      const partialBase = matchPartialPoints(soloSpeedBase(q, ms), detail);
      gained = { base: partialBase, bonus: 0, total: partialBase };
      SO.score += partialBase;
    } else {
      SO.combo = 0;
    }
    const rec = Object.assign({}, payload, { correct: correct, partial: detail.partial, ms: ms, base: gained.base, bonus: gained.bonus, total: gained.total });
    if (q.type === 'match') { rec.matchCorrect = detail.correctPairs; rec.matchTotal = detail.totalPairs; }
    SO.answers.push(rec);
    SO.lastAnswered = Object.assign({}, rec, { timeout: false });
    SO.phase = 'feedback';
    stopSoloTimer();
    audio.sfx(detail.partial ? 'pop' : (correct ? 'correct' : 'wrong'));
    renderSolo();
  }

  function answerSolo(choice) {
    if (SO.phase !== 'question') return;
    const q = SO.questions[SO.idx];
    if (!q || q.type === 'present') return;
    if (choice === null) {
      const ms = Math.max(0, Math.min(q.timeLimit * 1000, Date.now() - SO.questionStartedAt));
      SO.combo = 0;
      const rec = { choice: null, correct: false, partial: false, ms: ms, base: 0, bonus: 0, total: 0 };
      if (q.type === 'match') { rec.matchCorrect = 0; rec.matchTotal = (q.pairs || []).length; }
      SO.answers.push(rec);
      SO.lastAnswered = Object.assign({}, rec, { timeout: true });
      SO.phase = 'feedback';
      stopSoloTimer();
      audio.sfx('timeup');
      renderSolo();
      return;
    }
    submitSoloPayload({ choice: choice });
  }

  function soloRevealPresent() {
    if (SO.phase !== 'question') return;
    const q = SO.questions[SO.idx];
    if (!q || q.type !== 'present') return;
    const rec = { present: true, correct: null, timeout: false, base: 0, bonus: 0, total: 0, ms: 0 };
    SO.answers.push(rec);
    SO.lastAnswered = rec;
    SO.phase = 'feedback';
    stopSoloTimer();
    audio.sfx('pop');
    renderSolo();
  }

  function soloNext() {
    if (SO.phase !== 'feedback') return;
    if (SO.idx + 1 < SO.questions.length) {
      SO.idx += 1;
      beginSoloQuestion();
    } else finishSolo();
  }

  function finishSolo() {
    stopSoloTimer();
    SO.phase = 'result';
    const prevScore = (SO.prevBest && SO.prevBest.score) || 0;
    const scorable = SO.questions.filter(isScorable).length;
    SO.leaderAccuracy = scorable ? Math.round(SO.correctCount / scorable * 100) : 0;
    SO.leader.rows = SO.leader.rows || [];
    SO.leader.error = '';
    SO.leader.quizKey = leaderboardQuizKey();
    if (SO.score > prevScore) {
      SO.newBest = true;
      saveBest({
        score: SO.score,
        accuracy: scorable ? Math.round(SO.correctCount / scorable * 100) : 0,
        maxCombo: SO.maxCombo,
        at: Date.now(),
      });
    }
    renderSolo();
    if (SO.newBest) { launchConfetti(); audio.sfx('podium'); }
    // v1.8: 닉네임이 있으면 우리 반 TOP 10 랭킹에 자동으로 올려요 (없으면 결과 화면에서 입력)
    if (SO.score > 0 && String(SO.nickname || '').trim()) submitSoloScore();
  }

  function renderSolo() {
    const root = $('#solo-root');
    if (!root) return;
    if (SO.phase === 'question') { renderSoloQuestion(root); return; }
    if (SO.phase === 'feedback') { renderSoloFeedback(root); return; }
    if (SO.phase === 'result') { renderSoloResult(root); return; }
    renderSoloConfig();
  }

  function renderSoloQuestion(root) {
    const q = SO.questions[SO.idx];
    const isPresent = q.type === 'present';
    const topBarBar =
      '<div class="stage-bar">' +
      '<div class="stage-left"><span class="stage-pill">문제 <b>' + (SO.idx + 1) + '</b> / ' + SO.questions.length + '</span>' +
      typePillHTML(q) + '</div>' +
      '<div class="stage-left">' +
      (SO.combo >= 2 ? '<span class="combo-pill active">🔥 ' + SO.combo + '연속</span>' : '') +
      '<span class="score-pill">⭐ <b>' + fmtNum(SO.score) + '</b>점</span>' +
      '</div></div>';

    if (isPresent) {
      root.innerHTML =
        '<div class="stage stage-solo stage-solo-present">' +
        topBarBar +
        questionCardHTML(q, false) +
        '<div id="answer-area" data-answer-area>' + presentBannerHTML(q, { mode: 'solo' }) + '</div>' +
        '<div class="stage-actions center">' +
        '<button type="button" class="btn ghost sm" data-go="home">그만 풀기</button>' +
        '<button type="button" class="btn primary xl" id="btn-solo-reveal">정답/해설 보기</button>' +
        '</div>' +
        '</div>';
      bindBrokenImages(root);
      return;
    }

    const d = soloDraftFor(q);
    root.innerHTML =
      '<div class="stage stage-solo">' +
      topBarBar +
      timerHTML() +
      questionCardHTML(q, false) +
      '<div id="answer-area" data-answer-area>' + answerAreaHTML(q, { interactive: true, mode: 'solo', match: d.match, matchActive: d.matchActive, order: d.order, text: d.text }) + '</div>' +
      '<div class="stage-actions center"><button type="button" class="btn ghost sm" data-go="home">그만 풀기</button></div>' +
      '</div>';
    bindBrokenImages(root);
    drawMatchLines(root);
  }

  function renderSoloFeedback(root) {
    const q = SO.questions[SO.idx];
    const fb = SO.lastAnswered || { correct: false, timeout: true, total: 0, base: 0, bonus: 0 };
    const isLast = SO.idx + 1 >= SO.questions.length;
    const bar =
      '<div class="stage-bar">' +
      '<div class="stage-left"><span class="stage-pill">문제 <b>' + (SO.idx + 1) + '</b> / ' + SO.questions.length + '</span>' +
      typePillHTML(q) + '</div>' +
      '<span class="score-pill">⭐ <b>' + fmtNum(SO.score) + '</b>점</span>' +
      '</div>';

    if (q.type === 'present') {
      root.innerHTML =
        '<div class="stage stage-solo-feedback">' +
        bar +
        '<div class="feedback-hero talk">' +
        '<div class="fb-emoji" aria-hidden="true">💬</div>' +
        '<div class="fb-title">발표 · 토의</div>' +
        '<div class="fb-sub">정답이나 점수가 없는 문제예요</div>' +
        '</div>' +
        explanationCardHTML(q) +
        '<div class="stage-actions center"><button type="button" class="btn primary xl" id="btn-solo-next">' + (isLast ? '결과 보기 🏁' : '다음 문제 →') + '</button></div>' +
        '</div>';
      bindBrokenImages(root);
      const nb = $('#btn-solo-next');
      if (nb) nb.addEventListener('click', soloNext);
      return;
    }

    let cls = 'wrong', emoji = '😅', title = '아쉬워요!', sub = '정답은 "' + correctAnswerLabel(q) + '"';
    let partialBadge = '';
    const partialMatch = q.type === 'match' && !fb.timeout && isPartialRecord(q, fb);
    if (fb.correct) {
      cls = 'correct'; emoji = '🎉'; title = '정답! +' + fmtNum(fb.total) + '점';
      sub = '기본 ' + fmtNum(fb.base) + '점' + (fb.bonus ? ' + 🔥 콤보 ' + fmtNum(fb.bonus) + '점' : '') + ' · 총점 ' + fmtNum(SO.score) + '점';
    } else if (fb.timeout) {
      cls = 'timeout'; emoji = '⏰'; title = '시간 초과!';
      sub = '정답은 "' + correctAnswerLabel(q) + '"';
    } else if (partialMatch) {
      const st = matchPairStats(q, fb);
      const cp = (fb.matchCorrect != null) ? Number(fb.matchCorrect) : st.correct;
      const tp = (fb.matchTotal != null) ? Number(fb.matchTotal) : st.total;
      cls = 'partial'; emoji = '🔗'; title = cp + '/' + tp + '쌍 정답!';
      sub = '총점 ' + fmtNum(SO.score) + '점';
      partialBadge = '<div class="fb-partial-badge" data-partial-badge>' + cp + '/' + tp + '쌍 정답 · +' + fmtNum(fb.total) + '점 (부분 점수)</div>';
    } else {
      const isChoiceType = q.type === 'choice' || q.type === 'ox';
      sub = (isChoiceType ? '정답은 "' : '내 답: "' + formatAnswerText(q, fb) + '" · 정답은 "') + correctAnswerLabel(q) + '"';
    }
    const matchReview = (q.type === 'match' && !fb.timeout) ? matchReviewHTML(q, fb) : '';

    root.innerHTML =
      '<div class="stage stage-solo-feedback">' +
      bar +
      '<div class="feedback-hero ' + cls + '">' +
      '<div class="fb-emoji" aria-hidden="true">' + emoji + '</div>' +
      '<div class="fb-title">' + esc(title) + '</div>' +
      (partialBadge || (fb.correct ? '<div class="fb-points">' + esc(sub) + '</div>' : '<div class="fb-sub">' + esc(sub) + '</div>')) +
      (partialBadge ? '<div class="fb-sub">' + esc(sub) + '</div>' : '') +
      '</div>' +
      matchReview +
      explanationCardHTML(q) +
      '<div class="stage-actions center"><button type="button" class="btn primary xl" id="btn-solo-next">' + (isLast ? '결과 보기 🏁' : '다음 문제 →') + '</button></div>' +
      '</div>';

    bindBrokenImages(root);
    const nextBtn = $('#btn-solo-next');
    if (nextBtn) nextBtn.addEventListener('click', soloNext);
  }

  function renderSoloResult(root) {
    const total = SO.questions.length;
    const scorable = SO.questions.filter(isScorable).length;
    const accuracy = scorable ? Math.round(SO.correctCount / scorable * 100) : 0;
    const prevScore = (SO.prevBest && SO.prevBest.score) || 0;
    const items = SO.questions.map(function (q, i) {
      const a = SO.answers[i];
      let cls = 'none', mark = '–', pts = '0점', ansText = '답하지 않음';
      if (q.type === 'present') {
        cls = 'talk'; mark = '💬'; pts = '—';
        ansText = '발표 · 토의 (점수 없음)';
      } else if (a) {
        if (a.correct) { cls = 'ok'; mark = 'O'; pts = '+' + fmtNum(a.total) + '점'; }
        else if (isPartialRecord(q, a)) {
          const st = matchPairStats(q, a);
          const cp = (a.matchCorrect != null) ? Number(a.matchCorrect) : st.correct;
          const tp = (a.matchTotal != null) ? Number(a.matchTotal) : st.total;
          cls = 'part'; mark = '△'; pts = '+' + fmtNum(a.total) + '점';
          ansText = a.timeout ? '시간 초과' : (cp + '/' + tp + '쌍 정답 · 내 답: ' + formatAnswerText(q, a));
        }
        else { cls = 'bad'; mark = 'X'; pts = '0점'; }
        if (ansText === '답하지 않음') ansText = a.timeout ? '시간 초과' : '내 답: ' + formatAnswerText(q, a);
      }
      return '<div class="review-item ' + cls + '">' +
        '<span class="rv-mark" aria-hidden="true">' + mark + '</span>' +
        '<span class="rv-body"><span class="rv-q">' + (i + 1) + '. ' + esc(q.type === 'blank' ? transformBlankPrompt(q.prompt) : q.prompt) + '</span>' +
        '<span class="rv-a">' + esc(ansText) + (q.type === 'present' ? '' : ' · 정답: ' + esc(correctAnswerLabel(q))) + '</span></span>' +
        '<span class="rv-pts">' + pts + '</span>' +
        '</div>';
    }).join('');

    root.innerHTML =
      '<div class="stage stage-solo-result">' +
      '<div class="final-hero">' +
      '<div class="final-emoji" aria-hidden="true">🏁</div>' +
      '<div class="final-title">한 판 완료!</div>' +
      '<div class="final-score-big">' + fmtNum(SO.score) + '점</div>' +
      (SO.newBest ? '<div class="new-best">🎉 신기록! ' + (prevScore > 0 ? '(이전 ' + fmtNum(prevScore) + '점)' : '첫 기록이에요') + '</div>' : '<div class="result-stats">최고 점수 ' + fmtNum(prevScore) + '점 · 다시 도전해 봐요!</div>') +
      '<div class="result-stats">정답 ' + SO.correctCount + '/' + scorable + ' · 정답률 ' + accuracy + '% · 최고 콤보 ' + SO.maxCombo + '연속</div>' +
      '</div>' +
      '<div id="solo-leader-slot">' + soloLeaderboardCardHTML() + '</div>' +
      '<div class="review-list">' + items + '</div>' +
      '<div class="stage-actions center">' +
      '<button type="button" class="btn primary xl" id="btn-solo-again">🔁 다시 풀기</button>' +
      '<button type="button" class="btn ghost" data-go="home">홈으로</button>' +
      '</div>' +
      '</div>';

    const againBtn = $('#btn-solo-again');
    if (againBtn) againBtn.addEventListener('click', startSolo);
    ensureSoloLeaderSub();
    bindSoloLeaderboard();
  }

  /* ── v1.8: 반복 모드 🏆 우리 반 TOP 10 랭킹 ── */
  function soloLeaderboardCardHTML() {
    const L = SO.leader;
    const rows = L.rows || [];
    const myName = normName(SO.nickname || '');
    const rowsHtml = rows.length ? rows.map(function (r, i) {
      const mine = myName && normName(r.name) === myName;
      const medal = i === 0 ? '🥇' : (i === 1 ? '🥈' : (i === 2 ? '🥉' : (i + 1)));
      return '<li class="solo-leader-row' + (mine ? ' mine' : '') + ' rank-' + (i + 1) + '" data-leader-rank="' + (i + 1) + '">' +
        '<span class="slr-medal" aria-hidden="true">' + medal + '</span>' +
        '<span class="slr-name">' + esc(r.name) + (mine ? ' <small>(나)</small>' : '') + '</span>' +
        '<span class="slr-score"><b>' + fmtNum(r.score) + '</b>점</span>' +
        '<span class="slr-meta">정답률 ' + (Number(r.accuracy) || 0) + '%</span>' +
        '</li>';
    }).join('') : '<li class="solo-leader-empty">아직 기록이 없어요. 첫 번째 기록의 주인공이 되어 보세요!</li>';
    const showForm = SO.score > 0 && !L.submitted;
    return '<div class="card solo-leader" id="solo-leaderboard" data-local="' + (L.local ? '1' : '0') + '">' +
      '<div class="card-head-row"><h3>🏆 우리 반 TOP 10</h3>' +
      '<span class="pill-soft solo-leader-mode" id="solo-leader-mode">' + (L.local ? '💾 이 기기 저장' : '🟢 실시간 랭킹') + '</span></div>' +
      '<p class="solo-leader-sub">' + esc(state.quiz.title || '퀴즈') + ' · 높은 점수 순 10명</p>' +
      (L.note ? '<p class="solo-leader-note">' + esc(L.note) + '</p>' : '') +
      (L.submitted ? '<p class="solo-leader-done" id="solo-leader-done">✅ ' + esc(SO.nickname || '') + '님의 ' + fmtNum(SO.score) + '점을 랭킹에 올렸어요!</p>' : '') +
      (showForm
        ? '<div class="solo-leader-form"><input id="solo-leader-name" class="input" type="text" maxlength="12" autocomplete="off" placeholder="랭킹에 올릴 닉네임" aria-label="랭킹 닉네임" value="' + esc(SO.nickname || '') + '">' +
          '<button type="button" class="btn primary sm" id="solo-leader-submit">🏆 기록 올리기</button></div>'
        : '') +
      '<ol class="solo-leader-list">' + rowsHtml + '</ol>' +
      '</div>';
  }
  function refreshSoloLeaderboard() {
    const el = document.querySelector('#solo-root #solo-leaderboard');
    if (!el) return;
    el.outerHTML = soloLeaderboardCardHTML();
    bindSoloLeaderboard();
  }
  function bindSoloLeaderboard() {
    const input = document.querySelector('#solo-root #solo-leader-name');
    const btn = document.querySelector('#solo-root #solo-leader-submit');
    if (input) input.addEventListener('input', function () {
      SO.nickname = String(input.value || '').trim().slice(0, 12);
      try { if (SO.nickname) localStorage.setItem(NICKNAME_KEY, SO.nickname); } catch (e) {}
    });
    if (btn) btn.addEventListener('click', function () {
      const nm = String((input && input.value) || SO.nickname || '').trim().slice(0, 12);
      if (!nm) { toast('랭킹에 표시할 닉네임을 입력해 주세요.'); if (input) input.focus(); return; }
      SO.nickname = nm;
      try { localStorage.setItem(NICKNAME_KEY, nm); } catch (e) {}
      submitSoloScore();
    });
  }
  function ensureSoloLeaderSub() {
    const quizKey = SO.leader.quizKey || leaderboardQuizKey();
    if (SO.leader.quizKey === quizKey && SO.leader.unsub) return;
    if (SO.leader.unsub) { try { SO.leader.unsub(); } catch (e) {} }
    SO.leader.quizKey = quizKey;
    SO.leader.loading = true;
    SO.leader.unsub = leaderboardSubscribe(quizKey, function (res) {
      SO.leader.rows = res.rows || [];
      SO.leader.local = !!res.local;
      SO.leader.note = res.note || '';
      SO.leader.loading = false;
      refreshSoloLeaderboard();
    });
  }
  function submitSoloScore() {
    const name = String(SO.nickname || '').trim().slice(0, 12);
    if (!name) { toast('랭킹에 표시할 닉네임을 입력해 주세요.'); return; }
    if (SO.score <= 0) { toast('점수를 획득하면 랭킹에 올릴 수 있어요!'); return; }
    const quizKey = SO.leader.quizKey || leaderboardQuizKey();
    // 이미 더 높은 내 기록이 랭킹에 있으면 덮어쓰지 않아요 (서버 규칙은 유효한 문자열이면 덮어쓰기 허용)
    const existing = (SO.leader.rows || []).find(function (r) { return normName(r.name) === normName(name); });
    if (existing && Number(existing.score) >= Number(SO.score)) {
      SO.leader.submitted = true;
      SO.leader.note = '이미 더 높은 내 기록(' + fmtNum(existing.score) + '점)이 랭킹에 있어요.';
      refreshSoloLeaderboard();
      return;
    }
    SO.leader.submitted = true;
    SO.leader.note = '';
    SO.leader.rows = leaderboardRowsFromMap(leaderboardLocalMerge(quizKey, name, sanitizeLeaderEntry({
      name: name, score: SO.score, accuracy: SO.leaderAccuracy || 0, combo: SO.maxCombo || 0, at: Date.now(),
    })));
    refreshSoloLeaderboard();
    leaderboardSubmit(quizKey, {
      name: name, score: SO.score, accuracy: SO.leaderAccuracy || 0, combo: SO.maxCombo || 0, at: Date.now(),
    }).then(function (res) {
      if (res && res.fallback) {
        SO.leader.note = '실시간 랭킹 연결이 안 돼 이 기기에만 저장했어요.';
        SO.leader.local = true;
        refreshSoloLeaderboard();
      }
    });
  }

  /* ═════════════════════════ 문제 편집기 ═════════════════════════ */
  function enterEditor() {
    showScreen('editor');
    audio.setBgmAllowed(true);
    if (!E.selectedId || !state.quiz.questions.some(function (q) { return q.id === E.selectedId; })) {
      E.selectedId = state.quiz.questions[0] ? state.quiz.questions[0].id : null;
    }
    renderEditorAll();
  }

  function getSelectedQuestion() {
    return state.quiz.questions.find(function (q) { return q.id === E.selectedId; }) || null;
  }
  function selectedIndex() {
    return state.quiz.questions.findIndex(function (q) { return q.id === E.selectedId; });
  }

  function setSaveChip(text, saved) {
    const chip = $('#editor-save-chip');
    if (!chip) return;
    chip.textContent = text;
    chip.classList.toggle('saved', !!saved);
  }

  function saveQuizNow() {
    writeActiveQuizKey();
    persistActiveQuiz();
  }
  function scheduleSaveQuiz() {
    setSaveChip('저장 중…', false);
    clearTimeout(E.saveTimer);
    E.saveTimer = setTimeout(function () { saveQuizNow(); setSaveChip('저장됨 ✓', true); renderEditorSwitcher(); }, 350);
  }
  function flushEditorSave() {
    clearTimeout(E.saveTimer);
    saveQuizNow();
    setSaveChip('저장됨 ✓', true);
  }

  function renderEditorAll() {
    const t = $('#editor-quiz-title'), d = $('#editor-quiz-desc');
    if (t) t.value = state.quiz.title || '';
    if (d) d.value = state.quiz.description || '';
    const gSel = $('#editor-quiz-grade');
    if (gSel) gSel.value = GRADES.indexOf(state.quiz.grade || '') >= 0 ? state.quiz.grade : '';
    const dSel = $('#editor-quiz-difficulty');
    if (dSel) dSel.value = DIFFICULTIES.indexOf(state.quiz.difficulty || '') >= 0 ? state.quiz.difficulty : '';
    renderEditorSwitcher();
    renderEditorList();
    renderEditorForm();
    setSaveChip('저장됨 ✓', true);
  }

  function renderEditorList() {
    const list = $('#editor-list');
    if (!list) return;
    const qs = state.quiz.questions;
    const cnt = $('#editor-count');
    if (cnt) cnt.textContent = qs.length + '개';
    if (!qs.length) {
      list.innerHTML = '<div class="empty-state">문제가 없어요.<br>아래 버튼으로 문제를 추가해 보세요.</div>';
      return;
    }
    list.innerHTML = qs.map(function (q, i) {
      const active = q.id === E.selectedId;
      const badges = [];
      if (safeImageUrl(q.image) || safeImageUrl(q.explanationImage)) badges.push('<span class="item-media" title="이미지 있음">🖼️</span>');
      if (parseYoutube(q.youtubeUrl) || parseYoutube(q.explanationYoutubeUrl)) badges.push('<span class="item-media" title="유튜브 있음">▶️</span>');
      return '<button type="button" class="editor-item' + (active ? ' active' : '') + '" data-eid="' + esc(q.id) + '">' +
        '<span class="item-num">' + (i + 1) + '</span>' +
        '<span class="item-main">' +
        '<span class="item-top"><span class="type-pill sm' + (q.type === 'ox' ? ' ox' : (q.type !== 'choice' ? ' ' + q.type : '')) + '">' + esc(TYPE_SHORT[q.type] || '선택형') + '</span>' + badges.join('') + '</span>' +
        '<span class="item-label">' + esc(q.prompt || '(질문을 입력해 주세요)') + '</span>' +
        '</span>' +
        '</button>';
    }).join('');
  }

  function imgPreviewHTML(url) {
    const u = safeImageUrl(url);
    if (!u) return '<div class="preview-empty">이미지를 넣으면 여기에 미리보기가 나타나요</div>';
    return '<img class="preview-img" src="' + esc(u) + '" alt="이미지 미리보기" loading="lazy">' +
      '<span class="preview-broken">이미지를 불러오지 못했어요.<br>주소를 확인해 주세요.</span>';
  }
  function updatePreview(selector, url) {
    const box = $(selector);
    if (!box) return;
    box.classList.remove('broken');
    box.innerHTML = imgPreviewHTML(url);
    bindBrokenImages(box);
  }
  function ytStatusText(url) {
    const s = String(url || '').trim();
    if (!s) return '유튜브 주소를 붙여넣으면 문제 화면에 영상이 들어가요. (일반·shorts·youtu.be 모두 가능, ?t=초 자동 인식)';
    const y = parseYoutube(s);
    if (!y) return '❌ 유튜브 주소를 인식하지 못했어요. 예: https://www.youtube.com/watch?v=xxxxxxxxxxx';
    return '✅ 영상 인식됨 · ID ' + y.id + (y.start ? ' · ' + fmtTime(y.start) + '부터 재생' : '') + (y.end ? ' ~ ' + fmtTime(y.end) : '');
  }
  function ytStatusClass(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    return parseYoutube(s) ? 'ok' : 'bad';
  }

  function acceptedChipsHTML(list) {
    const arr = list || [];
    if (!arr.length) return '<span class="muted">아직 정답이 없어요</span>';
    return arr.map(function (a) { return '<span class="accepted-chip" data-accepted="' + esc(a) + '">' + esc(a) + '</span>'; }).join('');
  }
  function parseAcceptedInput(v) {
    const out = [];
    const seen = {};
    String(v || '').split(/[\n,，]+/).forEach(function (x) {
      const s = x.trim();
      if (!s) return;
      const k = normAnswerText(s);
      if (seen[k]) return;
      seen[k] = 1;
      out.push(s);
    });
    return out;
  }

  function editorTypeSwitchHTML(q) {
    return '<div class="type-switch" role="group" aria-label="문제 유형">' +
      TYPE_ORDER.map(function (t) {
        return '<button type="button" data-set-type="' + t + '" class="' + (q.type === t ? 'active' : '') + '">' + esc(TYPE_SHORT[t]) + '</button>';
      }).join('') + '</div>';
  }

  function renderEditorForm() {
    const form = $('#editor-form');
    if (!form) return;
    const q = getSelectedQuestion();
    if (!q) {
      form.innerHTML = '<div class="card empty-state">왼쪽에서 문제를 고르거나, 새 문제를 추가해 보세요.</div>';
      return;
    }
    const idx = selectedIndex();
    const ytCls = ytStatusClass(q.youtubeUrl);
    const eYtCls = ytStatusClass(q.explanationYoutubeUrl);

    const optCount = (q.options && q.options.length === 5) ? 5 : 4;
    const choiceBlock =
      '<div class="field"><span>보기 ' + optCount + '개 <small>· 정답 왼쪽의 [정답] 동그라미를 눌러 주세요</small></span>' +
      '<div class="opt-edit-grid">' +
      [0, 1, 2, 3, 4].slice(0, optCount).map(function (i) {
        const st = CHOICE_STYLES[i];
        return '<div class="opt-edit ' + st.cls + (q.correctIndex === i ? ' is-correct' : '') + '">' +
          '<span class="opt-symbol" aria-hidden="true">' + st.shape + '</span>' +
          '<input class="input opt-input" data-opt-index="' + i + '" type="text" maxlength="80" placeholder="보기 ' + (i + 1) + '" value="' + esc(q.options[i] || '') + '">' +
          '<label class="correct-pick" title="정답으로 지정"><input type="radio" name="ed-correct" data-correct-index="' + i + '"' + (q.correctIndex === i ? ' checked' : '') + '><span>정답</span></label>' +
          '</div>';
      }).join('') +
      '</div>' +
      '<label class="five-toggle"><input type="checkbox" id="ed-five-toggle"' + (optCount === 5 ? ' checked' : '') + '>' +
      '<span>5지(선택)</span><small>5번째 보기(보라색 · 숫자 5)를 추가해요</small></label>' +
      '</div>';

    const oxBlock =
      '<div class="field"><span>정답</span>' +
      '<div class="ox-pick">' +
      '<button type="button" class="ox-btn o' + (q.answer ? ' active' : '') + '" data-ox-answer="true"><span>O</span>맞다</button>' +
      '<button type="button" class="ox-btn x' + (!q.answer ? ' active' : '') + '" data-ox-answer="false"><span>X</span>아니다</button>' +
      '</div></div>';

    let matchBlock = '';
    if (q.type === 'match') {
      const pairs = (Array.isArray(q.pairs) && q.pairs.length) ? q.pairs : [{ left: '', right: '' }, { left: '', right: '' }, { left: '', right: '' }];
      matchBlock =
        '<div class="field"><span>짝지을 항목 (3~5쌍) <small>· 왼쪽과 오른쪽을 짝지어 주세요</small></span>' +
        '<div class="count-pick">' + [3, 4, 5].map(function (k) {
          return '<button type="button" class="count-btn' + (pairs.length === k ? ' active' : '') + '" data-match-count="' + k + '">' + k + '개</button>';
        }).join('') + '</div>' +
        '<div class="match-edit-grid">' + pairs.map(function (p, i) {
          return '<div class="match-edit-row">' +
            '<span class="opt-symbol c-blue">' + (i + 1) + '</span>' +
            '<input class="input" data-match-left="' + i + '" type="text" maxlength="60" placeholder="왼쪽 ' + (i + 1) + '" value="' + esc(p.left || '') + '">' +
            '<span class="pair-tilde" aria-hidden="true">↔</span>' +
            '<input class="input" data-match-right="' + i + '" type="text" maxlength="60" placeholder="오른쪽 ' + (i + 1) + '" value="' + esc(p.right || '') + '">' +
            '</div>';
        }).join('') + '</div>' +
        '<p class="helper">학생 화면에서는 오른쪽 항목이 섞여서 나와요. 보내진 선을 모두 바르게 이으면 정답!</p>' +
        '</div>';
    }

    let acceptedBlock = '';
    if (q.type === 'short' || q.type === 'blank') {
      const accPlaceholder = q.type === 'blank' ? '예: 세시, 세시풍속, 세시 풍속' : '예: 삼일운동, 31운동, 31 운동';
      const accHelper = q.type === 'blank'
        ? '여러 정답 입력 가능 (예: 세시, 세시풍속, 세시 풍속) — <b>첫 번째 정답의 글자 수(공백 제외)에 맞춰 문제의 * 개수</b>를 정해요. (예: 세시 → **풍속 → □□풍속) 앞뒤·중간 공백과 영어 대소문자는 자동으로 무시해요.'
        : '여러 정답 입력 가능 (예: 삼일운동, 31운동, 31 운동) — 앞뒤·중간 공백과 영어 대소문자는 자동으로 무시해요.';
      acceptedBlock =
        '<div class="field"><span>정답으로 인정할 답 <small>· 쉼표(,)나 줄바꿈으로 여러 개 입력</small></span>' +
        '<textarea id="ed-accepted" class="input textarea accepted-input" rows="3" spellcheck="false" placeholder="' + accPlaceholder + '">' + esc((q.acceptedAnswers || []).join(', ')) + '</textarea>' +
        '<div class="accepted-chips" id="ed-accepted-chips">' + acceptedChipsHTML(q.acceptedAnswers) + '</div>' +
        '<p class="helper">' + accHelper + '</p>' +
        '</div>';
    }

    const blankPreview = q.type === 'blank'
      ? '<div class="blank-preview-box"><span class="card-label">학생 화면에 보이는 문제</span>' +
        '<div id="ed-blank-preview" class="blank-preview">' + esc(transformBlankPrompt(q.prompt)) + '</div>' +
        '<p class="helper">질문에 <b>*</b>를 쓰면 같은 수의 <b>□</b> 빈칸으로 바뀌어요. (예: <b>**풍속</b> → <b>□□풍속</b>) <b>* 개수는 첫 번째 정답의 글자 수(공백 제외)와 똑같이</b> 맞춰 주세요. 초성(ㅅㄱㅅㄱ)은 그대로 보여요.</p>' +
        '<div id="ed-blank-status" class="blank-count-status">' + blankCountStatusHTML(q) + '</div></div>'
      : '';

    let orderBlock = '';
    if (q.type === 'order') {
      const items = (Array.isArray(q.items) && q.items.length) ? q.items : ['', '', ''];
      const ao = Array.isArray(q.answerOrder) ? q.answerOrder : [];
      orderBlock =
        '<div class="field"><span>순서대로 나열할 항목 (3~6개) <small>· 오른쪽 체크 버튼을 정답 순서대로 눌러 1, 2, 3… 번호를 붙여 주세요</small></span>' +
        '<div class="count-pick">' + [3, 4, 5, 6].map(function (k) {
          return '<button type="button" class="count-btn' + (items.length === k ? ' active' : '') + '" data-order-count="' + k + '">' + k + '개</button>';
        }).join('') +
        '<button type="button" class="btn ghost sm order-reset" data-ed-action="order-reset">순서 초기화</button></div>' +
        '<div class="order-edit-grid">' + items.map(function (it, i) {
          const pos = ao.indexOf(i);
          return '<div class="order-edit-row' + (pos >= 0 ? ' numbered' : '') + '">' +
            '<input class="input" data-order-input="' + i + '" type="text" maxlength="60" placeholder="항목 ' + (i + 1) + '" value="' + esc(it || '') + '">' +
            '<button type="button" class="order-check' + (pos >= 0 ? ' numbered' : '') + '" data-order-check="' + i + '" aria-label="' + (i + 1) + '번 항목을 정답 순서에 넣기">' + (pos >= 0 ? String(pos + 1) : '✓') + '</button>' +
            '</div>';
        }).join('') + '</div>' +
        '<p class="helper">체크 버튼을 누른 순서대로 1, 2, 3… 번호가 붙어요. 번호가 붙은 버튼을 다시 누르면 취소되고 남은 번호가 자동으로 다시 매겨져요. (정답 순서 ' + ao.length + '/' + items.length + '개 지정됨)</p>' +
        '</div>';
    }

    const presentBlock = q.type === 'present'
      ? '<div class="present-editor-note"><b>💬 발표형 문제</b><p>정답·점수·정오답 집계가 없는 문제예요. 수업 시간에는 친구들과 이야기를 나누고, 선생님이 [해설 보기] / [다음 문제]로 진행해요. 점수와 정답률에서 제외돼요.</p></div>'
      : '';

    let answerEditor = choiceBlock;
    if (q.type === 'ox') answerEditor = oxBlock;
    else if (q.type === 'match') answerEditor = matchBlock;
    else if (q.type === 'short' || q.type === 'blank') answerEditor = acceptedBlock;
    else if (q.type === 'order') answerEditor = orderBlock;
    else if (q.type === 'present') answerEditor = presentBlock;

    const timePointsRow = q.type === 'present' ? '' :
      '<div class="form-row two">' +
      '<label class="field"><span>제한 시간 (초) <small>기본 30 · 긴 문제 60</small></span><input id="ed-time" class="input" type="number" min="5" max="120" step="1" value="' + q.timeLimit + '"></label>' +
      '<label class="field"><span>배점 (점)</span><input id="ed-points" class="input" type="number" min="100" max="10000" step="100" value="' + q.points + '"></label>' +
      '</div>';

    form.innerHTML =
      '<div class="form-card">' +
      '<div class="form-head"><span class="form-num">문제 ' + (idx + 1) + '</span>' +
      editorTypeSwitchHTML(q) +
      '</div>' +
      '<label class="field"><span>질문</span>' +
      '<textarea id="ed-prompt" class="input textarea" rows="3" maxlength="300" placeholder="' + (q.type === 'blank' ? "예: 해마다 반복하는 풍습을 '**풍속'이라고 합니다. (첫 번째 정답: 세시)" : '학생들에게 보여 줄 질문을 적어 주세요') + '">' + esc(q.prompt) + '</textarea></label>' +
      blankPreview +
      answerEditor +
      timePointsRow +
      '</div>' +

      '<div class="form-card">' +
      '<h3>🖼️ 문제 화면 미디어 <small>선택 · 비워 두어도 돼요</small></h3>' +
      '<label class="field"><span>문제 이미지 URL</span>' +
      '<input id="ed-image" class="input" type="text" placeholder="https://... 또는 images/파일명.jpg" value="' + esc(q.image || '') + '"></label>' +
      '<p class="helper">외부 이미지 주소나 저장소의 <code>images/</code> 폴더에 넣은 파일 경로를 적어 주세요. (예: <code>images/photo.jpg</code>)</p>' +
      '<div class="img-preview" id="ed-image-preview">' + imgPreviewHTML(q.image) + '</div>' +
      '<label class="field"><span>문제 유튜브 URL</span>' +
      '<input id="ed-yt" class="input" type="text" placeholder="https://www.youtube.com/watch?v=... / youtu.be/... / shorts/..." value="' + esc(q.youtubeUrl || '') + '"></label>' +
      '<div class="yt-status ' + ytCls + '" id="ed-yt-status">' + esc(ytStatusText(q.youtubeUrl)) + '</div>' +
      '<div class="form-row two">' +
      '<label class="field"><span>영상 시작 (초)</span><input id="ed-yt-start" class="input" type="number" min="0" step="1" value="' + (q.youtubeStart || 0) + '"></label>' +
      '<label class="field"><span>영상 종료 (초) <small>0이면 끝까지</small></span><input id="ed-yt-end" class="input" type="number" min="0" step="1" value="' + (q.youtubeEnd || 0) + '"></label>' +
      '</div>' +
      '<div class="yt-preview" id="ed-yt-preview">' + mediaHTML('', q.youtubeUrl, q.youtubeStart, q.youtubeEnd) + '</div>' +
      '</div>' +

      '<div class="form-card">' +
      '<h3>💡 해설 화면</h3>' +
      '<label class="field"><span>해설 텍스트</span>' +
      '<textarea id="ed-explain" class="input textarea" rows="4" maxlength="800" placeholder="정답인 이유를 쉽게 설명해 주세요">' + esc(q.explanation || '') + '</textarea></label>' +
      '<label class="field"><span>해설 이미지 URL</span>' +
      '<input id="ed-explain-image" class="input" type="text" placeholder="https://... 또는 images/파일명.jpg" value="' + esc(q.explanationImage || '') + '"></label>' +
      '<div class="img-preview" id="ed-explain-image-preview">' + imgPreviewHTML(q.explanationImage) + '</div>' +
      '<label class="field"><span>해설 유튜브 URL</span>' +
      '<input id="ed-explain-yt" class="input" type="text" placeholder="유튜브 주소를 붙여넣으면 자동으로 인식해요" value="' + esc(q.explanationYoutubeUrl || '') + '"></label>' +
      '<div class="yt-status ' + eYtCls + '" id="ed-explain-yt-status">' + esc(ytStatusText(q.explanationYoutubeUrl)) + '</div>' +
      '<div class="form-row two">' +
      '<label class="field"><span>영상 시작 (초)</span><input id="ed-explain-yt-start" class="input" type="number" min="0" step="1" value="' + (q.explanationYoutubeStart || 0) + '"></label>' +
      '<label class="field"><span>영상 종료 (초) <small>0이면 끝까지</small></span><input id="ed-explain-yt-end" class="input" type="number" min="0" step="1" value="' + (q.explanationYoutubeEnd || 0) + '"></label>' +
      '</div>' +
      '<div class="yt-preview" id="ed-explain-yt-preview">' + mediaHTML('', q.explanationYoutubeUrl, q.explanationYoutubeStart, q.explanationYoutubeEnd) + '</div>' +
      '</div>' +

      '<div class="form-actions">' +
      '<button type="button" class="btn soft sm" data-ed-action="up">↑ 위로</button>' +
      '<button type="button" class="btn soft sm" data-ed-action="down">↓ 아래로</button>' +
      '<button type="button" class="btn soft sm" data-ed-action="dup">⧉ 복제</button>' +
      '<span class="spacer"></span>' +
      '<button type="button" class="btn danger-soft sm" data-ed-action="del">🗑 삭제</button>' +
      '</div>';

    bindBrokenImages(form);
  }

  function updateEditorActiveLabel() {
    const q = getSelectedQuestion();
    const el = document.querySelector('.editor-item.active .item-label');
    if (el && q) el.textContent = q.prompt || '(질문을 입력해 주세요)';
  }
  function updateYtPreview(selector, url, start, end) {
    const box = $(selector);
    if (!box) return;
    box.innerHTML = mediaHTML('', url, start, end);
  }

  function onEditorFormInput(e) {
    const q = getSelectedQuestion();
    if (!q) return;
    const el = e.target;
    if (!el) return;

    if (el.id === 'ed-prompt') {
      q.prompt = el.value;
      if (q.type === 'blank') {
        const pv = $('#ed-blank-preview');
        if (pv) pv.textContent = transformBlankPrompt(q.prompt);
        const st = $('#ed-blank-status');
        if (st) st.innerHTML = blankCountStatusHTML(q);
      }
      updateEditorActiveLabel();
      scheduleSaveQuiz();
      return;
    }
    if (el.dataset && el.dataset.optIndex !== undefined) {
      q.options[Number(el.dataset.optIndex)] = el.value; scheduleSaveQuiz(); return;
    }
    if (el.dataset && el.dataset.matchLeft !== undefined) {
      const i = Number(el.dataset.matchLeft);
      if (!Array.isArray(q.pairs)) q.pairs = [];
      if (!q.pairs[i]) q.pairs[i] = { left: '', right: '' };
      q.pairs[i].left = el.value; scheduleSaveQuiz(); return;
    }
    if (el.dataset && el.dataset.matchRight !== undefined) {
      const i = Number(el.dataset.matchRight);
      if (!Array.isArray(q.pairs)) q.pairs = [];
      if (!q.pairs[i]) q.pairs[i] = { left: '', right: '' };
      q.pairs[i].right = el.value; scheduleSaveQuiz(); return;
    }
    if (el.dataset && el.dataset.orderInput !== undefined) {
      const i = Number(el.dataset.orderInput);
      if (!Array.isArray(q.items)) q.items = [];
      q.items[i] = el.value; scheduleSaveQuiz(); return;
    }
    if (el.id === 'ed-accepted') {
      q.acceptedAnswers = parseAcceptedInput(el.value);
      const chips = $('#ed-accepted-chips');
      if (chips) chips.innerHTML = acceptedChipsHTML(q.acceptedAnswers);
      if (q.type === 'blank') {
        const st = $('#ed-blank-status');
        if (st) st.innerHTML = blankCountStatusHTML(q);
      }
      scheduleSaveQuiz();
      return;
    }
    if (el.id === 'ed-time') { q.timeLimit = clamp(Math.round(Number(el.value) || 20), 5, 120); scheduleSaveQuiz(); return; }
    if (el.id === 'ed-points') { q.points = clamp(Math.round(Number(el.value) || 1000), 100, 10000); scheduleSaveQuiz(); return; }
    if (el.id === 'ed-explain') { q.explanation = el.value; scheduleSaveQuiz(); return; }
    if (el.id === 'ed-image') { q.image = el.value.trim(); updatePreview('#ed-image-preview', q.image); renderEditorList(); scheduleSaveQuiz(); return; }
    if (el.id === 'ed-explain-image') { q.explanationImage = el.value.trim(); updatePreview('#ed-explain-image-preview', q.explanationImage); renderEditorList(); scheduleSaveQuiz(); return; }

    if (el.id === 'ed-yt' || el.id === 'ed-explain-yt') {
      const isExp = el.id === 'ed-explain-yt';
      const parsed = parseYoutube(el.value);
      if (isExp) q.explanationYoutubeUrl = el.value.trim(); else q.youtubeUrl = el.value.trim();
      const statusEl = $(isExp ? '#ed-explain-yt-status' : '#ed-yt-status');
      if (statusEl) {
        statusEl.className = 'yt-status ' + ytStatusClass(el.value);
        statusEl.textContent = ytStatusText(el.value);
      }
      if (parsed) {
        if (parsed.start > 0) {
          const sEl = $(isExp ? '#ed-explain-yt-start' : '#ed-yt-start');
          if (isExp) q.explanationYoutubeStart = parsed.start; else q.youtubeStart = parsed.start;
          if (sEl) sEl.value = String(parsed.start);
        }
        if (parsed.end > 0) {
          const eEl = $(isExp ? '#ed-explain-yt-end' : '#ed-yt-end');
          if (isExp) q.explanationYoutubeEnd = parsed.end; else q.youtubeEnd = parsed.end;
          if (eEl) eEl.value = String(parsed.end);
        }
      }
      updateYtPreview(isExp ? '#ed-explain-yt-preview' : '#ed-yt-preview', isExp ? q.explanationYoutubeUrl : q.youtubeUrl, isExp ? q.explanationYoutubeStart : q.youtubeStart, isExp ? q.explanationYoutubeEnd : q.youtubeEnd);
      renderEditorList();
      scheduleSaveQuiz();
      return;
    }
    if (el.id === 'ed-yt-start') { q.youtubeStart = Math.max(0, Math.round(Number(el.value) || 0)); updateYtPreview('#ed-yt-preview', q.youtubeUrl, q.youtubeStart, q.youtubeEnd); scheduleSaveQuiz(); return; }
    if (el.id === 'ed-yt-end') { q.youtubeEnd = Math.max(0, Math.round(Number(el.value) || 0)); updateYtPreview('#ed-yt-preview', q.youtubeUrl, q.youtubeStart, q.youtubeEnd); scheduleSaveQuiz(); return; }
    if (el.id === 'ed-explain-yt-start') { q.explanationYoutubeStart = Math.max(0, Math.round(Number(el.value) || 0)); updateYtPreview('#ed-explain-yt-preview', q.explanationYoutubeUrl, q.explanationYoutubeStart, q.explanationYoutubeEnd); scheduleSaveQuiz(); return; }
    if (el.id === 'ed-explain-yt-end') { q.explanationYoutubeEnd = Math.max(0, Math.round(Number(el.value) || 0)); updateYtPreview('#ed-explain-yt-preview', q.explanationYoutubeUrl, q.explanationYoutubeStart, q.explanationYoutubeEnd); scheduleSaveQuiz(); return; }
  }

  function onEditorFormChange(e) {
    const q = getSelectedQuestion();
    if (!q) return;
    const el = e.target;
    if (!el) return;

    if (el.dataset && el.dataset.correctIndex !== undefined) {
      q.correctIndex = Number(el.dataset.correctIndex);
      $$('.opt-edit', $('#editor-form')).forEach(function (row, i) { row.classList.toggle('is-correct', i === q.correctIndex); });
      scheduleSaveQuiz();
      return;
    }
    if (el.id === 'ed-five-toggle') {
      if (el.checked) {
        if (!Array.isArray(q.options)) q.options = ['', '', '', ''];
        while (q.options.length < 4) q.options.push('');
        if (q.options.length < 5) q.options.push('');
        else q.options = q.options.slice(0, 5);
      } else {
        if (!Array.isArray(q.options)) q.options = ['', '', '', ''];
        q.options = q.options.slice(0, 4);
        while (q.options.length < 4) q.options.push('');
        if (q.correctIndex === 4) q.correctIndex = 0;
      }
      scheduleSaveQuiz();
      renderEditorForm();
      renderEditorList();
      return;
    }
    // 숫자 입력은 포커스를 벗어날 때 보기 좋게 정리
    if (el.id === 'ed-time') { el.value = String(q.timeLimit); return; }
    if (el.id === 'ed-points') { el.value = String(q.points); return; }
    if (el.id === 'ed-yt-start') { el.value = String(q.youtubeStart); return; }
    if (el.id === 'ed-yt-end') { el.value = String(q.youtubeEnd); return; }
    if (el.id === 'ed-explain-yt-start') { el.value = String(q.explanationYoutubeStart); return; }
    if (el.id === 'ed-explain-yt-end') { el.value = String(q.explanationYoutubeEnd); return; }
  }

  async function onEditorFormClick(e) {
    const q = getSelectedQuestion();
    if (!q) return;
    const el = e.target.closest('button');
    if (!el) return;

    if (el.dataset.setType) {
      const type = el.dataset.setType;
      if (q.type === type) return;
      const oldType = q.type;
      q.type = type;
      if (type === 'choice') {
        if (!Array.isArray(q.options) || q.options.length < 4) {
          const old = Array.isArray(q.options) ? q.options : [];
          q.options = [old[0] || '', old[1] || '', old[2] || '', old[3] || ''];
        }
        if (q.correctIndex >= q.options.length) q.correctIndex = 0;
      } else if (type === 'ox') {
        q.options = ['O', 'X'];
        q.correctIndex = q.answer ? 0 : 1;
      } else if (type === 'match') {
        if (!Array.isArray(q.pairs) || !q.pairs.length) {
          const seed = (Array.isArray(q.options) ? q.options : []).filter(function (s) { return String(s || '').trim(); });
          const pairs = [];
          for (let i = 0; i < 3; i++) pairs.push({ left: seed[i] || '', right: '' });
          q.pairs = pairs;
        }
      } else if (type === 'short' || type === 'blank') {
        if (!Array.isArray(q.acceptedAnswers)) q.acceptedAnswers = [];
      } else if (type === 'order') {
        if (!Array.isArray(q.items) || q.items.length < 3) {
          const seed = (Array.isArray(q.options) ? q.options : []).filter(function (s) { return String(s || '').trim(); });
          q.items = [seed[0] || '', seed[1] || '', seed[2] || ''];
        }
        if (!Array.isArray(q.answerOrder)) q.answerOrder = [];
        q.answerOrder = q.answerOrder.filter(function (i) { return Number.isInteger(i) && i >= 0 && i < q.items.length; });
      } else if (type === 'present') {
        q.points = 0;
      }
      if (oldType === 'present' && type !== 'present' && !q.points) q.points = 1000;
      if (oldType === 'present' && type !== 'present' && q.timeLimit < 5) q.timeLimit = 30;
      scheduleSaveQuiz();
      renderEditorList();
      renderEditorForm();
      return;
    }
    if (el.dataset.matchCount) {
      const k = clamp(Number(el.dataset.matchCount) || 3, 3, 5);
      if (!Array.isArray(q.pairs)) q.pairs = [];
      const pairs = [];
      for (let i = 0; i < k; i++) pairs.push(q.pairs[i] ? { left: q.pairs[i].left || '', right: q.pairs[i].right || '' } : { left: '', right: '' });
      q.pairs = pairs;
      scheduleSaveQuiz();
      renderEditorForm();
      return;
    }
    if (el.dataset.orderCount) {
      const k = clamp(Number(el.dataset.orderCount) || 3, 3, 6);
      if (!Array.isArray(q.items)) q.items = [];
      const items = [];
      for (let i = 0; i < k; i++) items.push(q.items[i] != null ? q.items[i] : '');
      q.items = items;
      q.answerOrder = (Array.isArray(q.answerOrder) ? q.answerOrder : []).filter(function (i) { return i < k; });
      scheduleSaveQuiz();
      renderEditorForm();
      return;
    }
    if (el.dataset.orderCheck !== undefined) {
      const i = Number(el.dataset.orderCheck);
      if (!Array.isArray(q.answerOrder)) q.answerOrder = [];
      q.answerOrder = toggleSequence(q.answerOrder, i);
      scheduleSaveQuiz();
      renderEditorForm();
      return;
    }
    if (el.dataset.oxAnswer !== undefined) {
      q.answer = el.dataset.oxAnswer === 'true';
      scheduleSaveQuiz();
      renderEditorForm();
      return;
    }
    const action = el.dataset.edAction;
    if (!action) return;
    if (action === 'order-reset') {
      q.answerOrder = [];
      scheduleSaveQuiz();
      renderEditorForm();
      return;
    }
    const idx = selectedIndex();
    const qs = state.quiz.questions;

    if (action === 'up' && idx > 0) {
      const t = qs[idx - 1]; qs[idx - 1] = qs[idx]; qs[idx] = t;
      scheduleSaveQuiz(); renderEditorList(); renderEditorForm();
    } else if (action === 'down' && idx >= 0 && idx < qs.length - 1) {
      const t = qs[idx + 1]; qs[idx + 1] = qs[idx]; qs[idx] = t;
      scheduleSaveQuiz(); renderEditorList(); renderEditorForm();
    } else if (action === 'dup' && idx >= 0) {
      const copy = clone(q);
      copy.id = 'q_' + uid();
      copy.prompt = q.prompt;
      qs.splice(idx + 1, 0, copy);
      E.selectedId = copy.id;
      scheduleSaveQuiz(); renderEditorList(); renderEditorForm();
      toast('문제를 복제했어요.');
    } else if (action === 'del' && idx >= 0) {
      const ok = await confirmDialog({
        title: '문제를 삭제할까요?',
        message: '‘' + (q.prompt ? q.prompt.slice(0, 30) : '이 문제') + '’ 문제가 삭제돼요.',
        okText: '삭제', cancelText: '취소',
      });
      if (!ok) return;
      qs.splice(idx, 1);
      const nextQ = qs[Math.min(idx, qs.length - 1)];
      E.selectedId = nextQ ? nextQ.id : null;
      saveQuizNow(); setSaveChip('저장됨 ✓', true);
      renderEditorList(); renderEditorForm();
    }
  }

  function addQuestion(type) {
    const t = TYPE_ORDER.indexOf(type) >= 0 ? type : 'choice';
    const q = normalizeQuestion({
      type: t,
      prompt: '',
      options: t === 'ox' ? ['O', 'X'] : ['', '', '', ''],
      correctIndex: 0,
      answer: true,
      timeLimit: 30,
      points: t === 'present' ? 0 : 1000,
    }, state.quiz.questions.length);
    if (t === 'match' && (!q.pairs || !q.pairs.length)) q.pairs = [{ left: '', right: '' }, { left: '', right: '' }, { left: '', right: '' }];
    if (t === 'order') { q.items = ['', '', '']; q.answerOrder = []; }
    if (t === 'short' || t === 'blank') q.acceptedAnswers = [];
    if (t === 'present') { q.points = 0; q.timeLimit = 0; }
    q.id = 'q_' + uid();
    state.quiz.questions.push(q);
    E.selectedId = q.id;
    saveQuizNow(); setSaveChip('저장됨 ✓', true);
    renderEditorList();
    renderEditorForm();
    const promptEl = $('#ed-prompt');
    if (promptEl) { promptEl.focus(); promptEl.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }

  async function handleImportFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const quiz = parseAndValidateQuizText(text);
      // v1.1: 파일로 가져올 때도 새 퀴즈로 보관함에 저장 / 추가 / 덮어쓰기 중 선택
      openImportChoiceModal(quiz);
    } catch (err) {
      console.error(err);
      toast('가져오지 못했어요: ' + (err && err.message ? err.message : 'JSON 형식을 확인해 주세요.'), 4800);
    } finally {
      e.target.value = '';
    }
  }

  // 내보내기는 AI_PROMPT.md의 '범용 스키마'(mc/ox · question · answerIndex · imageUrl …)로 저장해
  // 어느 AI·도구와도 주고받기 쉬워요. (가져오기는 두 표기 모두 자동 인식)
  function toUniversalQuiz(quiz) {
    const q = normalizeQuiz(quiz);
    const out = {
      title: q.title,
      description: q.description,
    };
    if (q.grade) out.grade = q.grade;
    if (q.difficulty) out.difficulty = q.difficulty;
    out.questions = q.questions.map(function (x) {
      const item = {
        type: x.type === 'choice' ? 'mc' : x.type,
        question: x.prompt,
        timeLimit: x.timeLimit,
        points: x.points,
        imageUrl: x.image,
        youtubeUrl: x.youtubeUrl,
        youtubeStart: x.youtubeStart,
        explanation: x.explanation,
        explanationImageUrl: x.explanationImage,
        explanationYoutubeUrl: x.explanationYoutubeUrl,
        explanationYoutubeStart: x.explanationYoutubeStart,
      };
      if (x.type === 'choice') { item.options = x.options; item.answerIndex = x.correctIndex; }
      else if (x.type === 'ox') { item.options = ['O', 'X']; item.answerIndex = x.answer ? 0 : 1; }
      else if (x.type === 'match') { item.pairs = (x.pairs || []).map(function (p) { return { left: p.left, right: p.right }; }); }
      else if (x.type === 'short' || x.type === 'blank') { item.acceptedAnswers = x.acceptedAnswers || []; }
      else if (x.type === 'order') { item.items = x.items || []; item.answerOrder = x.answerOrder || []; }
      // present: 정답 없음
      if (x.youtubeEnd > 0) item.youtubeEnd = x.youtubeEnd;
      if (x.explanationYoutubeEnd > 0) item.explanationYoutubeEnd = x.explanationYoutubeEnd;
      return item;
    });
    return out;
  }

  function exportQuizJSON() {
    const quiz = toUniversalQuiz(state.quiz);
    const filename = safeFilename(quiz.title || 'quiz') + '.json';
    downloadFile(filename, JSON.stringify(quiz, null, 2), 'application/json;charset=utf-8');
    toast('JSON 파일로 내보냈어요!');
  }

  async function restoreSampleQuiz() {
    const ok = await confirmDialog({
      title: '샘플 퀴즈로 되돌릴까요?',
      message: '지금 편집한 내용은 사라지고 기본 샘플 퀴즈(4문제)로 바뀌어요.',
      okText: '샘플로 되돌리기', cancelText: '취소',
    });
    if (!ok) return;
    const sample = await loadDefaultQuiz();
    state.quiz = sample;
    E.selectedId = sample.questions[0] ? sample.questions[0].id : null;
    saveQuizNow(); setSaveChip('저장됨 ✓', true);
    renderEditorAll();
    renderLibraryPanel();
    toast('샘플 퀴즈로 되돌렸어요.');
  }

  /* ───────────────────────── 퀴즈 불러오기/저장 ───────────────────────── */
  async function loadDefaultQuiz() {
    try {
      const res = await fetch('sample-quiz.json', { cache: 'no-store' });
      if (res.ok) {
        const raw = await res.json();
        const quiz = normalizeQuiz(raw);
        if (quiz.questions.length) return quiz;
      }
    } catch (e) { /* file:// 등에서는 fetch 실패 → 내장 사본 사용 */ }
    return normalizeQuiz(SAMPLE_QUIZ_FALLBACK);
  }

  /* ───────────────────────── 전역 이벤트 ───────────────────────── */
  /* ───────────────────────── v1.2: 발표 도우미 (플로팅 버튼 · 캡슐 추첨) ───────────────────────── */
  function ensurePresentHelper() {
    if ($('#present-helper')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'present-helper';
    btn.className = 'present-helper';
    btn.hidden = true;
    btn.setAttribute('aria-label', '발표 도우미 — 짧게 누르면 발표자를 뽑고, 길게 누르면 중복 허용을 바꿔요');
    btn.innerHTML = '<span class="ph-ico" aria-hidden="true">🎤</span><span class="ph-line ph-line1">발표</span><span class="ph-line ph-line2">중복○</span>';
    document.body.appendChild(btn);

    const clearPress = function () { if (PH.pressTimer) { clearTimeout(PH.pressTimer); PH.pressTimer = null; } };
    // v1.8: 탭 씹힘 버그 수정 — 추첨은 일반 click 이벤트로 100% 동작하고,
    //      길게 누르기(꾹 650ms)만 중복○/× 전환에 써요. (preventDefault / pointerup·pointerleave 간섭 제거)
    btn.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      PH.longFired = false;
      clearPress();
      PH.pressTimer = setTimeout(function () {
        PH.pressTimer = null;
        PH.longFired = true;
        toggleAllowRepeat();
      }, 650);
    });
    btn.addEventListener('pointerup', function () { clearPress(); });
    btn.addEventListener('pointercancel', function () { clearPress(); PH.longFired = false; });
    btn.addEventListener('pointerleave', function () { clearPress(); });
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    btn.addEventListener('click', function () {
      if (PH.longFired) { PH.longFired = false; return; } // 꾹 누르기로 전환한 직후의 click은 무시
      openPresentDraw();
    });
    btn.addEventListener('keydown', function (e) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); openPresentDraw(); }
    });
    updatePresentHelperUI();
  }

  function updatePresentHelperUI() {
    const btn = $('#present-helper');
    if (!btn) return;
    btn.dataset.allowRepeat = PH.allowRepeat ? 'true' : 'false';
    btn.classList.toggle('no-repeat', !PH.allowRepeat);
    const l2 = btn.querySelector('.ph-line2');
    if (l2) l2.textContent = PH.allowRepeat ? '중복○' : '중복×';
    btn.setAttribute('aria-pressed', PH.allowRepeat ? 'false' : 'true');
    btn.setAttribute('aria-label', PH.allowRepeat
      ? '발표 도우미: 중복 허용 중 — 짧게 누르면 발표자 추첨, 길게 누르면 중복 없음으로 바꿔요'
      : '발표 도우미: 중복 없음 — 짧게 누르면 발표자 추첨, 길게 누르면 중복 허용으로 바꿔요');
  }

  function syncPresentHelper() {
    const btn = $('#present-helper');
    if (!btn) return;
    const show = currentScreen === 'teacher' && !!T.pin && !!T.room;
    btn.hidden = !show;
    btn.classList.toggle('visible', show);
    updatePresentHelperUI();
  }

  function toggleAllowRepeat() {
    PH.allowRepeat = !PH.allowRepeat;
    if (PH.allowRepeat) PH.picked = new Set();
    updatePresentHelperUI();
    audio.sfx('pop');
    toast(PH.allowRepeat ? '발표 도우미: 중복 허용 (같은 친구가 다시 뽑힐 수 있어요)' : '발표 도우미: 중복 없음 (한 번 발표한 친구는 다시 안 나와요)');
  }

  function presentOverlayHTML(winner) {
    const caps = ['#ef4444', '#3b82f6', '#f59e0b', '#22c55e', '#a855f7', '#ec4899', '#14b8a6', '#f97316'];
    let capSpans = '';
    caps.forEach(function (c, i) {
      capSpans += '<span class="cm-cap" style="--cap:' + c + ';--i:' + i + '"></span>';
    });
    return '<div class="po-dim" aria-hidden="true"></div>' +
      '<div class="po-stage">' +
      '<div class="capsule-machine" aria-hidden="true">' +
      '<div class="cm-sign">🎤 발표자 추첨</div>' +
      '<div class="cm-dome">' + capSpans + '</div>' +
      '<div class="cm-body"><div class="cm-knob"></div><div class="cm-chute"></div></div>' +
      '<div class="cm-base"></div>' +
      '<div class="capsule-wrap"><span class="cap-half left"></span><span class="cap-half right"></span><span class="cap-star">⭐</span></div>' +
      '</div>' +
      '<div class="present-spotlight">' +
      '<div class="spot-label">🎤 발표자</div>' +
      '<div class="spot-name">' + esc(winner.name) + '</div>' +
      '<div class="spot-hint">화면을 누르면 닫혀요</div>' +
      '</div>' +
      '<div class="po-skip">화면을 누르면 건너뛰어요</div>' +
      '</div>';
  }

  function showPresentOverlay(winner) {
    dismissPresentOverlay();
    PH.winner = winner;
    const ov = document.createElement('div');
    ov.className = 'present-overlay';
    ov.id = 'present-overlay';
    ov.dataset.phase = 'rolling';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', '발표자 추첨');
    ov.innerHTML = presentOverlayHTML(winner);
    ov.addEventListener('click', function () { dismissPresentOverlay(); });
    document.body.appendChild(ov);
    PH.drawing = true;
    audio.sfx('drawRoll');
    clearTimeout(PH.revealTimer);
    PH.revealTimer = setTimeout(function () {
      const o = $('#present-overlay');
      if (!o || o.dataset.phase !== 'rolling') return;
      o.dataset.phase = 'reveal';
      audio.sfx('chime');
    }, 2400);
  }

  function dismissPresentOverlay() {
    clearTimeout(PH.revealTimer);
    PH.revealTimer = null;
    const ov = $('#present-overlay');
    if (ov) ov.remove();
    PH.drawing = false;
  }

  function openPresentDraw() {
    if (PH.drawing) return;
    const room = T.room;
    if (currentScreen !== 'teacher' || !room || !room.meta) return;
    const players = Object.values(room.players || {});
    if (!players.length) { toast('아직 입장한 학생이 없어요!'); return; }
    let pool = players;
    if (!PH.allowRepeat) {
      const remaining = players.filter(function (p) { return !PH.picked.has(p.id); });
      if (!remaining.length) {
        PH.picked = new Set();
        pool = players;
        toast('모두 발표했어요! 추첨함을 다시 채웠습니다.');
      } else {
        pool = remaining;
      }
    }
    const winner = pool[Math.floor(Math.random() * pool.length)];
    if (!PH.allowRepeat) PH.picked.add(winner.id);
    showPresentOverlay(winner);
  }

  function bindGlobalEvents() {
    // 첫 터치에서 오디오 잠금 해제
    document.addEventListener('pointerdown', function () { audio.unlock(); }, { passive: true });
    document.addEventListener('keydown', function () { audio.unlock(); });

    // v1.1: 순위 모달 닫기(Esc) · 설명 시간 [계속] 단축키(Space / Enter)
    document.addEventListener('keydown', function (e) {
      // v1.2: 발표자 추첨 오버레이가 떠 있으면 Esc / Space / Enter 로 바로 닫기
      if (PH.drawing && $('#present-overlay')) {
        if (e.key === 'Escape' || e.key === ' ' || e.code === 'Space' || e.key === 'Enter') {
          e.preventDefault();
          dismissPresentOverlay();
        }
        return;
      }
      // v1.8.1: 코인 러너 PC 조작(Space/↑)은 startCoinRunner의 keydown 핸들러가 직접 처리해요
      // ("가시를 피해서" 이식 — 홀드 연속 점프·입력 버퍼·더블 점프 구슬)
      if (e.key === 'Escape' && T.rankingOpen) { closeRankingModal(); return; }
      if (currentScreen !== 'teacher' || !T.room || !T.room.meta || T.room.meta.state !== 'intro') return;
      if (T.rankingOpen) return;
      const modalRoot = $('#modal-root');
      if (modalRoot && modalRoot.innerHTML) return;
      const tag = (e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '');
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key !== ' ' && e.key !== 'Enter' && e.code !== 'Space') return;
      const btn = (e.target && e.target.closest) ? e.target.closest('button, a, label') : null;
      if (btn && !btn.closest('#btn-begin-question')) return; // 다른 버튼의 Enter/Space는 그 버튼에게
      e.preventDefault();
      beginSolving();
    });

    // 화면 이동 버튼
    document.addEventListener('click', function (e) {
      // v1.8: 학생 입장 화면 조합형 아바타 선택 (탭 · 부위 옵션 · 🎲 랜덤)
      if (onAvatarBuilderClick(e)) return;
      // v1.6: 교사 Google 로그인 게이트 · 교사 로그아웃
      if (e.target.closest('#btn-teacher-google')) { teacherGoogleSignIn(); return; }
      if (e.target.closest('#btn-teacher-signout')) { teacherSignOut(); return; }
      // v1.5: 교사 대기실 — 게임 모드 선택 · 팀 다시 섞기
      const modeBtn = e.target.closest('[data-teacher-mode]');
      if (modeBtn) { setTeacherMode(modeBtn.dataset.teacherMode); return; }
      if (e.target.closest('#btn-team-reshuffle')) { reshuffleTeams(); return; }
      // v1.1: 상단 PIN 바의 순위 보기 · 링크 복사 · 순위 모달 닫기
      if (e.target.closest('#room-pin-rank')) { openRankingModal(); return; }
      if (e.target.closest('#room-pin-copy')) {
        const p = T.pin || S.pin;
        if (p) copyText(buildJoinUrl(p), '학생 접속 링크를 복사했어요!');
        return;
      }
      if (e.target.closest('#ranking-close') || e.target.closest('#ranking-close-btn')) { closeRankingModal(); return; }
      if (e.target.classList && e.target.classList.contains('ranking-overlay')) { closeRankingModal(); return; }

      const goBtn = e.target.closest('[data-go]');
      if (goBtn) { handleGo(goBtn.dataset.go); return; }

      if (e.target.closest('#btn-solo-reveal')) { soloRevealPresent(); return; }

      if (e.target.closest('#present-helper')) return; // v1.8: 추첨은 #present-helper 자체 click 리스너가 처리해요

      const volBtn = e.target.closest('[data-bgm-level]');
      if (volBtn) { audio.unlock(); setSetting('bgmLevel', Number(volBtn.dataset.bgmLevel)); return; }

      // v1.7: 상단 BGM 알약 — ON/OFF 토글 · ⏭ 다음 곡
      if (e.target.closest('#bgm-toggle')) { toggleBgm(); return; }
      if (e.target.closest('#bgm-next')) { audio.unlock(); audio.next(); syncBgmPill(); return; }

      const thumb = e.target.closest('.yt-thumb');
      if (thumb) {
        const card = thumb.closest('.yt-card');
        if (!card) return;
        const id = card.dataset.ytId;
        const start = Number(card.dataset.ytStart) || 0;
        const end = Number(card.dataset.ytEnd) || 0;
        if (!id) return;
        const watchUrl = youtubeWatchUrl(id, start);
        card.innerHTML = '<div class="yt-frame"><iframe src="' + esc(youtubeEmbedSrc(id, start, end)) + '" title="유튜브 영상" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="lazy"></iframe></div>' +
          '<div class="yt-watch-row"><a class="yt-watch-link" href="' + esc(watchUrl) + '" target="_blank" rel="noopener noreferrer">▶ 유튜브에서 직접 보기 ↗</a></div>';
        return;
      }

      const tile = e.target.closest('.answer-tile[data-choice]');
      if (tile && !tile.disabled) {
        const choice = Number(tile.dataset.choice);
        if (tile.closest('#solo-root')) { answerSolo(choice); return; }
        if (tile.closest('#student-root')) { submitStudentAnswer({ choice: choice }); return; }
      }

      // v1.2: 선잇기 · 순서형 · 주관식 제출
      if (handleAnswerAreaClick(e)) return;
    });

    // v1.2: 주관식 입력 → 제출 버튼 활성화 + Enter 제출
    document.addEventListener('input', function (e) {
      const t = e.target;
      if (!t || t.id !== 'answer-text-input') return;
      const stuRoot = t.closest('#student-root');
      const soloRoot = t.closest('#solo-root');
      const root = stuRoot || soloRoot;
      if (!root) return;
      const q = stuRoot
        ? (S.room && S.room.meta && S.room.quiz ? S.room.quiz.questions[S.room.meta.qIndex] : null)
        : SO.questions[SO.idx];
      if (q && (q.type === 'short' || q.type === 'blank')) {
        if (soloRoot) { const d = soloDraftFor(q); d.text = t.value; }
        else { const d = getStudentDraft(S.room.meta.qIndex, q); d.text = t.value; }
      }
      const btn = root.querySelector('#btn-answer-submit');
      if (btn) btn.disabled = !t.value.trim();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      const t = e.target;
      if (!t || t.id !== 'answer-text-input') return;
      const stuRoot = t.closest('#student-root');
      const soloRoot = t.closest('#solo-root');
      if (!stuRoot && !soloRoot) return;
      e.preventDefault();
      const btn = (stuRoot || soloRoot).querySelector('#btn-answer-submit');
      if (btn && !btn.disabled) handleAnswerSubmit(soloRoot ? 'solo' : 'student');
    });

    document.addEventListener('change', function (e) {
      const tg = e.target.closest('[data-toggle]');
      if (tg) { setSetting(tg.dataset.toggle, tg.checked); }
    });

    // 홈으로(브랜드)
    const brand = $('#brand-btn');
    if (brand) brand.addEventListener('click', function () { handleGo('home'); });

    // 편집기 정적 요소
    const quizTitle = $('#editor-quiz-title');
    if (quizTitle) quizTitle.addEventListener('input', function () { state.quiz.title = quizTitle.value; scheduleSaveQuiz(); });
    const quizDesc = $('#editor-quiz-desc');
    if (quizDesc) quizDesc.addEventListener('input', function () { state.quiz.description = quizDesc.value; scheduleSaveQuiz(); });
    const gradeSel = $('#editor-quiz-grade');
    if (gradeSel) gradeSel.addEventListener('change', function () { state.quiz.grade = gradeSel.value; scheduleSaveQuiz(); });
    const diffSel = $('#editor-quiz-difficulty');
    if (diffSel) diffSel.addEventListener('change', function () { state.quiz.difficulty = diffSel.value; scheduleSaveQuiz(); });
    const importEl = $('#editor-import');
    if (importEl) importEl.addEventListener('change', handleImportFile);
    const exportBtn = $('#editor-export');
    if (exportBtn) exportBtn.addEventListener('click', exportQuizJSON);
    const sampleBtn = $('#editor-sample');
    if (sampleBtn) sampleBtn.addEventListener('click', restoreSampleQuiz);
    const startClassBtn = $('#editor-start-class');
    if (startClassBtn) startClassBtn.addEventListener('click', function () { flushEditorSave(); handleGo('teacher'); });

    // AI 출제 통로
    const copyPromptBtn = $('#btn-copy-ai-prompt');
    if (copyPromptBtn) copyPromptBtn.addEventListener('click', copyAiPrompt);
    // v1.3: 문항 수 빠른 선택(5/10/15) + 직접 입력(1~50)
    const aiCountInput = $('#ai-count-custom');
    if (aiCountInput) {
      aiCountInput.addEventListener('input', function () { syncAiCountUI(); });
      aiCountInput.addEventListener('change', function () { readAiCount(); });
      aiCountInput.addEventListener('blur', function () { readAiCount(); });
      aiCountInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); readAiCount(); }
      });
      syncAiCountUI();
    }
    $$('[data-ai-count]').forEach(function (btn) {
      btn.addEventListener('click', function () { setAiCount(Number(btn.dataset.aiCount)); });
    });
    const openPasteBtn = $('#btn-open-paste');
    if (openPasteBtn) openPasteBtn.addEventListener('click', openAiPasteModal);
    const importAiEl = $('#editor-import-ai');
    if (importAiEl) importAiEl.addEventListener('change', handleImportFile);
    const promptDocBtn = $('#btn-download-prompt-md');
    if (promptDocBtn) promptDocBtn.addEventListener('click', downloadPromptDoc);

    const editorList = $('#editor-list');
    if (editorList) editorList.addEventListener('click', function (e) {
      const item = e.target.closest('.editor-item');
      if (!item) return;
      flushEditorSave();
      E.selectedId = item.dataset.eid;
      renderEditorList();
      renderEditorForm();
    });
    const editorAdd = $('#editor-add');
    if (editorAdd) editorAdd.addEventListener('click', function (e) {
      const btn = e.target.closest('[data-add-question]');
      if (!btn) return;
      flushEditorSave();
      addQuestion(btn.dataset.addQuestion);
    });
    const editorForm = $('#editor-form');
    if (editorForm) {
      editorForm.addEventListener('input', onEditorFormInput);
      editorForm.addEventListener('change', onEditorFormChange);
      editorForm.addEventListener('click', onEditorFormClick);
    }

    // v1.1: 편집기의 보관함 퀴즈 전환기
    const edSwitch = $('#editor-quiz-switch');
    if (edSwitch) edSwitch.addEventListener('change', function () {
      const targetId = edSwitch.value;
      flushEditorSave();
      if (!switchActiveQuiz(targetId)) return;
      E.selectedId = state.quiz.questions[0] ? state.quiz.questions[0].id : null;
      renderEditorAll();
      renderHomeQuizInfo();
      renderLibraryPanel();
      toast('보관함에서 퀴즈를 바꿨어요.');
    });
  }

  function handleUrlJoin() {
    const params = new URLSearchParams(location.search);
    const pin = String(params.get('join') || '').replace(/\D/g, '');
    if (/^\d{4,6}$/.test(pin)) enterStudentJoin(pin);
  }

  /* ───────────────────────── 부트 ───────────────────────── */
  async function boot() {
    settings = loadSettings();
    audio.setLevel(settings.bgmLevel);
    ensurePresentHelper();
    loadRobotFace(); // v1.8: 교사 사진 로봇 얼굴 (이 기기 localStorage 전용)
    bindGlobalEvents();
    renderVolumeControls();
    syncSettingsUI();
    window.addEventListener('resize', function () { drawMatchLines(); });

    adapterReady = initAdapter();
    await adapterReady;
    // v1.6: 교사 Google 로그인 상태가 바뀌면(리디렉션 로그인 포함) 교사 게이트를 다시 판단해요
    if (adapter && adapter.teacherAuth) {
      try {
        adapter.teacherAuth.onAuthChange(function (user) {
          if (currentScreen !== 'teacher' || T.pin || !T.gateOpen || T.authBusy) return;
          if (isTeacherUser(user)) { T.gateOpen = false; T.gateDenied = false; enterTeacher(); }
          else { T.gateOpen = true; T.gateDenied = false; renderTeacherGate(null); }
        });
      } catch (e) { console.warn('교사 로그인 상태 감지 실패', e); }
    }
    loadLibraryUIState(); // v1.5: ★ 즐겨찾기 · 🗂 아카이브 목록 불러오기
    await initLibrary();
    await loadRepoQuizzes();
    renderHome();
    showScreen('home');
    handleUrlJoin();
  }

  // 테스트/디버깅용 최소 공개
  window.Quizkiz = {
    parseYoutube: parseYoutube,
    parseYoutubeTime: parseYoutubeTime,
    normalizeQuiz: normalizeQuiz,
    normalizeQuestion: normalizeQuestion,
    buildActiveQuestions: buildActiveQuestions,
    computeRanking: computeRanking,
    buildResultsCSV: buildResultsCSV,
    csvCell: csvCell,
    extractJsonText: extractJsonText,
    parseAndValidateQuizText: parseAndValidateQuizText,
    buildAiPrompt: buildAiPrompt,
    toUniversalQuiz: toUniversalQuiz,
    top5Items: top5Items,
    parseLibraryBackup: parseLibraryBackup,
    buildLibraryFromRaw: buildLibraryFromRaw,
    makeQuizItem: makeQuizItem,
    // v1.2
    GRADES: GRADES,
    DIFFICULTIES: DIFFICULTIES,
    // v1.3
    CHOICE_STYLES: CHOICE_STYLES,
    AI_COUNT_MIN: AI_COUNT_MIN,
    AI_COUNT_MAX: AI_COUNT_MAX,
    TYPE_LABELS: TYPE_LABELS,
    detectQuestionType: detectQuestionType,
    transformBlankPrompt: transformBlankPrompt,
    filledBlankText: filledBlankText,
    normAnswerText: normAnswerText,
    answerTextMatches: answerTextMatches,
    gradeAnswer: gradeAnswer,
    correctAnswerLabel: correctAnswerLabel,
    formatAnswerText: formatAnswerText,
    isScorable: isScorable,
    toggleSequence: toggleSequence,
    // v1.4
    blankStarGroups: blankStarGroups,
    blankCountInfo: blankCountInfo,
    blankCountStatusHTML: blankCountStatusHTML,
    matchPairStats: matchPairStats,
    matchPairReview: matchPairReview,
    matchReviewHTML: matchReviewHTML,
    gradeDetail: gradeDetail,
    matchPartialPoints: matchPartialPoints,
    isPartialRecord: isPartialRecord,
    buildSoloQuestions: buildSoloQuestions,
    safeImageUrl: safeImageUrl,
    youtubeEmbedSrc: youtubeEmbedSrc,
    youtubeWatchUrl: youtubeWatchUrl,
    mediaHTML: mediaHTML,
    // v1.5: 보관함 정리 UX
    LIB_FAV_KEY: LIBRARY_FAV_KEY,
    LIB_ARCHIVE_KEY: LIBRARY_ARCH_KEY,
    SUBJECT_ORDER: SUBJECT_ORDER,
    parsePageRange: parsePageRange,
    detectGrade: detectGrade,
    detectSubject: detectSubject,
    libraryFilterOptions: libraryFilterOptions,
    filterQuizEntries: filterQuizEntries,
    loadLibraryUIState: loadLibraryUIState,
    isFavoriteId: isFavoriteId,
    isArchivedId: isArchivedId,
    toggleFavoriteId: toggleFavoriteId,
    toggleArchiveId: toggleArchiveId,
    // v1.5: 게임 모드 (present 제외 · 스피드 레이스 · 팀 파워업)
    TEACHER_MODES: TEACHER_MODES,
    normalizeTeacherMode: normalizeTeacherMode,
    quizModeInfo: quizModeInfo,
    buildGameQuestions: buildGameQuestions,
    buildModeQuestions: buildModeQuestions,
    RACE_FINISH: RACE_FINISH,
    RACE_BOOSTER_TILES: RACE_BOOSTER_TILES,
    RACE_MAX_MOVE: RACE_MAX_MOVE,
    RACE_MIN_MOVE: RACE_MIN_MOVE,
    raceBaseMove: raceBaseMove,
    raceBoosterTileHit: raceBoosterTileHit,
    computeRaceMove: computeRaceMove,
    racePositionsBefore: racePositionsBefore,
    raceAutoBoostSet: raceAutoBoostSet,
    computeRaceState: computeRaceState,
    TEAM_DEFS: TEAM_DEFS,
    TEAM_CATCHUP_EVERY: TEAM_CATCHUP_EVERY,
    TEAM_CATCHUP_RATIO: TEAM_CATCHUP_RATIO,
    teamCountFor: teamCountFor,
    computeTeamAssignment: computeTeamAssignment,
    nextTeamSeed: nextTeamSeed,
    computeTeamState: computeTeamState,
    // v1.6: Firebase 실연결 · 교사 Google 로그인 잠금
    isTeacherUser: isTeacherUser,
    isPermissionDeniedError: isPermissionDeniedError,
    // v1.8: 반복 모드 TOP 10 랭킹 · 로봇 얼굴(로컬) · 로봇탈출 레이스 · 아바타
    LEADER_MAX: LEADER_MAX,
    LEADER_MAX_SCORE: LEADER_MAX_SCORE,
    leaderboardQuizKey: leaderboardQuizKey,
    leaderNameKey: leaderNameKey,
    sanitizeLeaderEntry: sanitizeLeaderEntry,
    leaderboardRowsFromMap: leaderboardRowsFromMap,
    leaderboardLocalRead: leaderboardLocalRead,
    leaderboardLocalMerge: leaderboardLocalMerge,
    leaderEntryString: leaderEntryString,
    parseLeaderEntry: parseLeaderEntry,
    coinResultString: coinResultString,
    laserResultString: laserResultString,
    parseMiniResult: parseMiniResult,
    LAUNCH_MS: LAUNCH_MS,
    COIN_RUNNER_MS: COIN_RUNNER_MS,
    COIN_BOOST_PER: COIN_BOOST_PER,
    COIN_MAX_BOOST: COIN_MAX_BOOST,
    LASER_BOOST_PER: LASER_BOOST_PER,
    LASER_LANES: LASER_LANES,
    LASER_LEAD_MS: LASER_LEAD_MS,
    LASER_FIRE_MS: LASER_FIRE_MS,
    LASER_GAP_MS: LASER_GAP_MS,
    LASER_CYCLE_MS: LASER_CYCLE_MS,
    LASER_WARN_MS: LASER_WARN_MS,
    LASER_SHOTS: LASER_SHOTS,
    LASER_TOTAL_MS: LASER_TOTAL_MS,
    ROCKET_BOOST: ROCKET_BOOST,
    GOLDEN_JUMP: GOLDEN_JUMP,
    BOTTOM_RATIO: BOTTOM_RATIO,
    raceV18LaserAfter: raceV18LaserAfter,
    raceV18LaserPlan: raceV18LaserPlan,
    raceV18BottomSet: raceV18BottomSet,
    raceV18RobotPos: raceV18RobotPos,
    computeRaceV18: computeRaceV18,
    coinRunnerLevel: coinRunnerLevel,
    // v1.8.1: 「가시를 피해서」 이식 상수 (단위 테스트용)
    CR_COYOTE: CR_COYOTE,
    CR_BUFFER: CR_BUFFER,
    CR_AIR_HALF: CR_AIR_HALF,
    CR_JUMP_H: CR_JUMP_H,
    CR_MAX_COINS: CR_MAX_COINS,
    crPhys: crPhys,
    crRunSpeed: crRunSpeed,
    raceV18MiniKey: raceV18MiniKey,
    avatarShort: avatarShort,
    normalizePlayerAvatar: normalizePlayerAvatar,
    randomPlayerAvatar: randomPlayerAvatar,
    // v1.7: 배경음악 랜덤 10곡 · 저장소 아코디언
    QUIZ_BGM_TRACKS: QUIZ_BGM_TRACKS,
    bgmTrackLabel: bgmTrackLabel,
    bgmTrackIndexSafe: bgmTrackIndexSafe,
    pickRandomTrackIndex: pickRandomTrackIndex,
    repoAccordionToggle: repoAccordionToggle,
    isRepoExpanded: isRepoExpanded,
    version: APP_VERSION,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
