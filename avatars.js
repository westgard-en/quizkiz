/* ═══════════════════════════════════════════════════════════════════
   Quizkiz · avatars.js  (v2.4.2 · 4배 오일파스텔 아바타 80/80/80 = 524,880 조합)
   ───────────────────────────────────────────────────────────────────
   · v2.4.2: 자동 fit 이 축소된 내용을 왼쪽 위(0,0)에 붙이던 버그 수정 → 내용 bounding box 의 가로 중심을 항상 50%(원형 중앙)에 정렬
   · v2.4.1: 후드 일체형 코스튬(split)의 분할선을 캐릭터 목(neckY) 높이에 맞춰 자동 보정 → 앞조각이 얼굴을 가리지 않아요
   · v2 (기본): 캐릭터 80(남20·여20·동물40) + 악세서리 80 + 코스튬 80
     - 3층 레이어 합성(뒤: 망토·날개 / 캐릭터 / 코스튬 / 악세서리·효과)
     - manifest.json 의 앵커 좌표(headY·eyeY·neckY·headW·bodyW·handX·handY·backY)로
       캐릭터마다 자동 크기·위치 보정
     - 저장 형식: 초경량 문자열 `v2:boy-03:cos-12:acc-05` (없음은 `-`)
   · v1 (레거시 폴백): 귀여운 2D 캐릭터 12종 × 배경 링 10색 — 기존 저장값 {f,h,o,c}도
     그대로 표시(assets/avatars/*.webp 13종 유지). 절대 삭제 금지.
   · window.QuizkizAvatars 로 공개
   ═══════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  /* ───────────────────────── v1 레거시 (12종 × 10색) ───────────────────────── */
  var CHAR_COUNT = 12, COLOR_COUNT = 10;
  var AVATAR_BASE = 'assets/avatars/';

  /* 캐릭터 12종 — 백엔드 번호 f (0~11) */
  var CHARS = [
    { id: 'rabbit',  name: '토끼',    file: 'rabbit.webp' },
    { id: 'cat',     name: '고양이',  file: 'cat.webp' },
    { id: 'shiba',   name: '시바견',  file: 'shiba.webp' },
    { id: 'bear',    name: '곰',      file: 'bear.webp' },
    { id: 'duck',    name: '오리',    file: 'duck.webp' },
    { id: 'penguin', name: '펭귄',    file: 'penguin.webp' },
    { id: 'dino',    name: '공룡',    file: 'dino.webp' },
    { id: 'fox',     name: '여우',    file: 'fox.webp' },
    { id: 'panda',   name: '판다',    file: 'panda.webp' },
    { id: 'frog',    name: '개구리',  file: 'frog.webp' },
    { id: 'chick',   name: '병아리',  file: 'chick.webp' },
    { id: 'astro',   name: '우주인',  file: 'astro.webp' }
  ];

  /* 배경 링 10색 — 백엔드 번호 c (0~9) · v2 에서도 같은 팔레트 사용 */
  var COLORS = [
    { id: 'peach',    name: '복숭아', bg: '#ffe9df', ring: '#ff9a76', ringDark: '#d96a48' },
    { id: 'sky',      name: '하늘',   bg: '#e3f2ff', ring: '#4aa8f0', ringDark: '#1f78c4' },
    { id: 'mint',     name: '민트',   bg: '#dff8ee', ring: '#2ec4a0', ringDark: '#128a6e' },
    { id: 'lemon',    name: '레몬',   bg: '#fff6cc', ring: '#f5c518', ringDark: '#b88a00' },
    { id: 'lavender', name: '라벤더', bg: '#efe9ff', ring: '#8b6cf0', ringDark: '#5b3fc4' },
    { id: 'pink',     name: '분홍',   bg: '#ffe4ef', ring: '#f56aa0', ringDark: '#c43b73' },
    { id: 'lime',     name: '라임',   bg: '#ebfad9', ring: '#7cc93a', ringDark: '#4d8a16' },
    { id: 'coral',    name: '코랄',   bg: '#ffe6e2', ring: '#fb7185', ringDark: '#c94459' },
    { id: 'indigo',   name: '남보라', bg: '#e4e9ff', ring: '#5a6ff0', ringDark: '#3345b8' },
    { id: 'choco',    name: '초코',   bg: '#f3e8dc', ring: '#c08a5c', ringDark: '#8a5a30' }
  ];

  /* ───────────────────────── v2 매니페스트 (build_v2.py 자동 생성) ───────────────────────── */
  var V2_BASE = 'assets/avatars/v2/';
  /* __MANIFEST_V2_BEGIN__ */
  var MANIFEST_V2 = {"version":"2.4.2","style":"4x-oilpastel-sticker","canvas":{"char":192,"costume":192,"acc":160},"combos":524880,"counts":{"char":80,"acc":80,"costume":80,"groups":{"boy":20,"girl":20,"animal":40}},"groups":[{"id":"boy","name":"남자","icon":"👦","chars":["boy-01","boy-02","boy-03","boy-04","boy-05","boy-06","boy-07","boy-08","boy-09","boy-10","boy-11","boy-12","boy-13","boy-14","boy-15","boy-16","boy-17","boy-18","boy-19","boy-20"]},{"id":"girl","name":"여자","icon":"👧","chars":["girl-01","girl-02","girl-03","girl-04","girl-05","girl-06","girl-07","girl-08","girl-09","girl-10","girl-11","girl-12","girl-13","girl-14","girl-15","girl-16","girl-17","girl-18","girl-19","girl-20"]},{"id":"animal","name":"동물","icon":"🐾","chars":["animal-01","animal-02","animal-03","animal-04","animal-05","animal-06","animal-07","animal-08","animal-09","animal-10","animal-11","animal-12","animal-13","animal-14","animal-15","animal-16","animal-17","animal-18","animal-19","animal-20","animal-21","animal-22","animal-23","animal-24","animal-25","animal-26","animal-27","animal-28","animal-29","animal-30","animal-31","animal-32","animal-33","animal-34","animal-35","animal-36","animal-37","animal-38","animal-39","animal-40"]}],"slots":["head","eye","neck","prop","back","fx"],"categories":[{"id":"hat","name":"모자·머리","slot":"head"},{"id":"glasses","name":"안경","slot":"eye"},{"id":"neck","name":"목·어깨","slot":"neck"},{"id":"prop","name":"소품","slot":"prop"},{"id":"back","name":"등·날개","slot":"back"},{"id":"fx","name":"효과","slot":"fx"}],"char":{"boy-01":{"file":"char/boy-01.webp","group":"boy","name":"노란 티셔츠 남자아이","headY":0.0208,"eyeY":0.2655,"neckY":0.4427,"headW":0.4688,"bodyW":0.3854,"handX":0.6559,"handY":0.615,"backY":0.5285,"footY":0.9792,"topY":0.0208,"centerY":0.5929},"boy-02":{"file":"char/boy-02.webp","group":"boy","name":"민트 맨투맨 남자아이","headY":0.0208,"eyeY":0.2716,"neckY":0.4531,"headW":0.4948,"bodyW":0.3672,"handX":0.6545,"handY":0.6265,"backY":0.5373,"footY":0.9792,"topY":0.0208,"centerY":0.6004},"boy-03":{"file":"char/boy-03.webp","group":"boy","name":"하늘 티셔츠 남자아이","headY":0.0208,"eyeY":0.2716,"neckY":0.4531,"headW":0.4531,"bodyW":0.3802,"handX":0.654,"handY":0.622,"backY":0.5373,"footY":0.9792,"topY":0.0208,"centerY":0.6004},"boy-04":{"file":"char/boy-04.webp","group":"boy","name":"빨간 티셔츠 남자아이","headY":0.0208,"eyeY":0.2716,"neckY":0.4531,"headW":0.4479,"bodyW":0.3828,"handX":0.655,"handY":0.6227,"backY":0.5373,"footY":0.9792,"topY":0.0208,"centerY":0.6004},"boy-05":{"file":"char/boy-05.webp","group":"boy","name":"베이지 니트 남자아이","headY":0.0208,"eyeY":0.2716,"neckY":0.4531,"headW":0.4896,"bodyW":0.3646,"handX":0.6588,"handY":0.6281,"backY":0.5373,"footY":0.9792,"topY":0.0208,"centerY":0.6004},"boy-06":{"file":"char/boy-06.webp","group":"boy","name":"초록 티셔츠 남자아이","headY":0.0208,"eyeY":0.2685,"neckY":0.4479,"headW":0.4583,"bodyW":0.3854,"handX":0.656,"handY":0.6166,"backY":0.5329,"footY":0.9792,"topY":0.0208,"centerY":0.5967},"boy-07":{"file":"char/boy-07.webp","group":"boy","name":"살구 셔츠 남자아이","headY":0.0208,"eyeY":0.2716,"neckY":0.4531,"headW":0.4635,"bodyW":0.3646,"handX":0.6599,"handY":0.6274,"backY":0.5373,"footY":0.9792,"topY":0.0208,"centerY":0.6004},"boy-08":{"file":"char/boy-08.webp","group":"boy","name":"흰 티셔츠 남자아이","headY":0.0208,"eyeY":0.2716,"neckY":0.4531,"headW":0.4635,"bodyW":0.3802,"handX":0.659,"handY":0.6228,"backY":0.5373,"footY":0.9792,"topY":0.0208,"centerY":0.6004},"boy-09":{"file":"char/boy-09.webp","group":"boy","name":"보라 맨투맨 남자아이","headY":0.0208,"eyeY":0.2716,"neckY":0.4531,"headW":0.474,"bodyW":0.3646,"handX":0.6492,"handY":0.6271,"backY":0.5373,"footY":0.9792,"topY":0.0208,"centerY":0.6004},"boy-10":{"file":"char/boy-10.webp","group":"boy","name":"청록 티셔츠 남자아이","headY":0.0208,"eyeY":0.2655,"neckY":0.4427,"headW":0.4583,"bodyW":0.3854,"handX":0.6602,"handY":0.6152,"backY":0.5285,"footY":0.9792,"topY":0.0208,"centerY":0.5929},"boy-11":{"file":"char/boy-11.webp","group":"boy","name":"주황 티셔츠 남자아이","headY":0.0208,"eyeY":0.2988,"neckY":0.5,"headW":0.5052,"bodyW":0.375,"handX":0.6559,"handY":0.6531,"backY":0.5767,"footY":0.9792,"topY":0.0208,"centerY":0.6342},"boy-12":{"file":"char/boy-12.webp","group":"boy","name":"초록 곱슬 남자아이","headY":0.0208,"eyeY":0.3018,"neckY":0.5052,"headW":0.5573,"bodyW":0.3698,"handX":0.6498,"handY":0.6557,"backY":0.581,"footY":0.9792,"topY":0.0208,"centerY":0.6379},"boy-13":{"file":"char/boy-13.webp","group":"boy","name":"하늘 맨투맨 남자아이","headY":0.0208,"eyeY":0.3018,"neckY":0.5052,"headW":0.5312,"bodyW":0.3646,"handX":0.6553,"handY":0.659,"backY":0.581,"footY":0.9792,"topY":0.0208,"centerY":0.6379},"boy-14":{"file":"char/boy-14.webp","group":"boy","name":"노란 니트 남자아이","headY":0.0208,"eyeY":0.3018,"neckY":0.5052,"headW":0.5052,"bodyW":0.3646,"handX":0.6558,"handY":0.6591,"backY":0.581,"footY":0.9792,"topY":0.0208,"centerY":0.6379},"boy-15":{"file":"char/boy-15.webp","group":"boy","name":"흰 맨투맨 남자아이","headY":0.0208,"eyeY":0.3018,"neckY":0.5052,"headW":0.5208,"bodyW":0.3698,"handX":0.6557,"handY":0.6582,"backY":0.581,"footY":0.9792,"topY":0.0208,"centerY":0.6379},"boy-16":{"file":"char/boy-16.webp","group":"boy","name":"민트 티셔츠 남자아이","headY":0.0208,"eyeY":0.3018,"neckY":0.5052,"headW":0.5469,"bodyW":0.375,"handX":0.6594,"handY":0.6562,"backY":0.581,"footY":0.9792,"topY":0.0208,"centerY":0.6379},"boy-17":{"file":"char/boy-17.webp","group":"boy","name":"남색 티셔츠 남자아이","headY":0.0208,"eyeY":0.2957,"neckY":0.4948,"headW":0.5156,"bodyW":0.3854,"handX":0.6554,"handY":0.648,"backY":0.5723,"footY":0.9792,"topY":0.0208,"centerY":0.6304},"boy-18":{"file":"char/boy-18.webp","group":"boy","name":"살구 티셔츠 남자아이","headY":0.0208,"eyeY":0.3048,"neckY":0.5104,"headW":0.5417,"bodyW":0.375,"handX":0.6535,"handY":0.6592,"backY":0.5854,"footY":0.9792,"topY":0.0208,"centerY":0.6417},"boy-19":{"file":"char/boy-19.webp","group":"boy","name":"연보라 맨투맨 남자아이","headY":0.0208,"eyeY":0.3018,"neckY":0.5052,"headW":0.5104,"bodyW":0.3672,"handX":0.6559,"handY":0.658,"backY":0.581,"footY":0.9792,"topY":0.0208,"centerY":0.6379},"boy-20":{"file":"char/boy-20.webp","group":"boy","name":"올리브 티셔츠 남자아이","headY":0.0208,"eyeY":0.3018,"neckY":0.5052,"headW":0.5,"bodyW":0.375,"handX":0.6549,"handY":0.6553,"backY":0.581,"footY":0.9792,"topY":0.0208,"centerY":0.6379},"girl-01":{"file":"char/girl-01.webp","group":"girl","name":"하늘 티셔츠 여자아이","headY":0.0208,"eyeY":0.2806,"neckY":0.4688,"headW":0.4635,"bodyW":0.3802,"handX":0.664,"handY":0.6291,"backY":0.5504,"footY":0.9792,"topY":0.0208,"centerY":0.6117},"girl-02":{"file":"char/girl-02.webp","group":"girl","name":"노란 니트 여자아이","headY":0.0208,"eyeY":0.2806,"neckY":0.4688,"headW":0.4844,"bodyW":0.3906,"handX":0.6659,"handY":0.6296,"backY":0.5504,"footY":0.9792,"topY":0.0208,"centerY":0.6117},"girl-03":{"file":"char/girl-03.webp","group":"girl","name":"분홍 티셔츠 여자아이","headY":0.0208,"eyeY":0.2534,"neckY":0.4219,"headW":0.4531,"bodyW":0.4427,"handX":0.6796,"handY":0.5779,"backY":0.511,"footY":0.9792,"topY":0.0208,"centerY":0.5779},"girl-04":{"file":"char/girl-04.webp","group":"girl","name":"민트 니트 여자아이","headY":0.0208,"eyeY":0.2534,"neckY":0.4219,"headW":0.5,"bodyW":0.4896,"handX":0.6931,"handY":0.5655,"backY":0.511,"footY":0.9792,"topY":0.0208,"centerY":0.5779},"girl-05":{"file":"char/girl-05.webp","group":"girl","name":"보라 티셔츠 여자아이","headY":0.0208,"eyeY":0.2957,"neckY":0.4948,"headW":0.4635,"bodyW":0.375,"handX":0.6316,"handY":0.6445,"backY":0.5723,"footY":0.9792,"topY":0.0208,"centerY":0.6304},"girl-06":{"file":"char/girl-06.webp","group":"girl","name":"베이지 니트 여자아이","headY":0.0208,"eyeY":0.3139,"neckY":0.526,"headW":0.4635,"bodyW":0.4219,"handX":0.6673,"handY":0.6495,"backY":0.5985,"footY":0.9792,"topY":0.0208,"centerY":0.6529},"girl-07":{"file":"char/girl-07.webp","group":"girl","name":"살구 티셔츠 여자아이","headY":0.0208,"eyeY":0.3078,"neckY":0.5156,"headW":0.6042,"bodyW":0.3906,"handX":0.6638,"handY":0.649,"backY":0.5898,"footY":0.9792,"topY":0.0208,"centerY":0.6454},"girl-08":{"file":"char/girl-08.webp","group":"girl","name":"연두 티셔츠 여자아이","headY":0.0208,"eyeY":0.2836,"neckY":0.474,"headW":0.3854,"bodyW":0.349,"handX":0.6474,"handY":0.6365,"backY":0.5548,"footY":0.9792,"topY":0.0208,"centerY":0.6154},"girl-09":{"file":"char/girl-09.webp","group":"girl","name":"흰 맨투맨 여자아이","headY":0.0208,"eyeY":0.3078,"neckY":0.5156,"headW":0.4792,"bodyW":0.4167,"handX":0.6663,"handY":0.6453,"backY":0.5898,"footY":0.9792,"topY":0.0208,"centerY":0.6454},"girl-10":{"file":"char/girl-10.webp","group":"girl","name":"보라 티셔츠 긴머리 여자아이","headY":0.0208,"eyeY":0.2534,"neckY":0.4219,"headW":0.4583,"bodyW":0.4479,"handX":0.679,"handY":0.5762,"backY":0.511,"footY":0.9792,"topY":0.0208,"centerY":0.5779},"girl-11":{"file":"char/girl-11.webp","group":"girl","name":"빨간 티셔츠 여자아이","headY":0.0208,"eyeY":0.2474,"neckY":0.4115,"headW":0.4219,"bodyW":0.3698,"handX":0.6758,"handY":0.618,"backY":0.5023,"footY":0.9792,"topY":0.0208,"centerY":0.5704},"girl-12":{"file":"char/girl-12.webp","group":"girl","name":"청록 니트 여자아이","headY":0.0208,"eyeY":0.3078,"neckY":0.5156,"headW":0.4948,"bodyW":0.4323,"handX":0.6758,"handY":0.6427,"backY":0.5898,"footY":0.9792,"topY":0.0208,"centerY":0.6454},"girl-13":{"file":"char/girl-13.webp","group":"girl","name":"파란 니트 여자아이","headY":0.0208,"eyeY":0.2565,"neckY":0.4271,"headW":0.4167,"bodyW":0.3802,"handX":0.6794,"handY":0.5975,"backY":0.5154,"footY":0.9792,"topY":0.0208,"centerY":0.5817},"girl-14":{"file":"char/girl-14.webp","group":"girl","name":"빨간 땋은머리 여자아이","headY":0.0208,"eyeY":0.2202,"neckY":0.3646,"headW":0.4219,"bodyW":0.4375,"handX":0.6849,"handY":0.5518,"backY":0.4629,"footY":0.9792,"topY":0.0208,"centerY":0.5367},"girl-15":{"file":"char/girl-15.webp","group":"girl","name":"노란 곱슬 여자아이","headY":0.0208,"eyeY":0.3139,"neckY":0.526,"headW":0.5208,"bodyW":0.4271,"handX":0.6795,"handY":0.6491,"backY":0.5985,"footY":0.9792,"topY":0.0208,"centerY":0.6529},"girl-16":{"file":"char/girl-16.webp","group":"girl","name":"하늘 니트 치마 여자아이","headY":0.0208,"eyeY":0.3139,"neckY":0.526,"headW":0.4375,"bodyW":0.4271,"handX":0.6794,"handY":0.6518,"backY":0.5985,"footY":0.9792,"topY":0.0208,"centerY":0.6529},"girl-17":{"file":"char/girl-17.webp","group":"girl","name":"주황 양머리 여자아이","headY":0.0208,"eyeY":0.2595,"neckY":0.4323,"headW":0.5052,"bodyW":0.3776,"handX":0.6761,"handY":0.6237,"backY":0.5198,"footY":0.9792,"topY":0.0208,"centerY":0.5854},"girl-18":{"file":"char/girl-18.webp","group":"girl","name":"초록 땋은머리 여자아이","headY":0.0208,"eyeY":0.2716,"neckY":0.4531,"headW":0.4219,"bodyW":0.375,"handX":0.6727,"handY":0.6314,"backY":0.5373,"footY":0.9792,"topY":0.0208,"centerY":0.6004},"girl-19":{"file":"char/girl-19.webp","group":"girl","name":"보라 긴머리 여자아이","headY":0.0208,"eyeY":0.3048,"neckY":0.5104,"headW":0.474,"bodyW":0.3984,"handX":0.6732,"handY":0.6461,"backY":0.5854,"footY":0.9792,"topY":0.0208,"centerY":0.6417},"girl-20":{"file":"char/girl-20.webp","group":"girl","name":"갈색 티셔츠 여자아이","headY":0.0208,"eyeY":0.2746,"neckY":0.4583,"headW":0.4896,"bodyW":0.375,"handX":0.6719,"handY":0.6329,"backY":0.5417,"footY":0.9792,"topY":0.0208,"centerY":0.6042},"animal-01":{"file":"char/animal-01.webp","group":"animal","name":"곰돌이","headY":0.0208,"eyeY":0.2897,"neckY":0.4844,"headW":0.6146,"bodyW":0.5521,"handX":0.748,"handY":0.6443,"backY":0.5635,"footY":0.9792,"topY":0.0208,"centerY":0.6229},"animal-02":{"file":"char/animal-02.webp","group":"animal","name":"토끼","headY":0.0208,"eyeY":0.19,"neckY":0.3125,"headW":0.4323,"bodyW":0.4531,"handX":0.6747,"handY":0.4969,"backY":0.4192,"footY":0.9792,"topY":0.0208,"centerY":0.4992},"animal-03":{"file":"char/animal-03.webp","group":"animal","name":"시바견","headY":0.0208,"eyeY":0.3048,"neckY":0.5104,"headW":0.5677,"bodyW":0.5417,"handX":0.772,"handY":0.6912,"backY":0.5854,"footY":0.9792,"topY":0.0208,"centerY":0.6417},"animal-04":{"file":"char/animal-04.webp","group":"animal","name":"고양이","headY":0.0208,"eyeY":0.3018,"neckY":0.5052,"headW":0.6406,"bodyW":0.4974,"handX":0.717,"handY":0.6555,"backY":0.581,"footY":0.9792,"topY":0.0208,"centerY":0.6379},"animal-05":{"file":"char/animal-05.webp","group":"animal","name":"여우","headY":0.0208,"eyeY":0.2957,"neckY":0.4948,"headW":0.599,"bodyW":0.6094,"handX":0.7915,"handY":0.6345,"backY":0.5723,"footY":0.9792,"topY":0.0208,"centerY":0.6304},"animal-06":{"file":"char/animal-06.webp","group":"animal","name":"오리","headY":0.0208,"eyeY":0.3018,"neckY":0.5052,"headW":0.5312,"bodyW":0.4896,"handX":0.712,"handY":0.6519,"backY":0.581,"footY":0.9792,"topY":0.0208,"centerY":0.6379},"animal-07":{"file":"char/animal-07.webp","group":"animal","name":"펭귄","headY":0.0208,"eyeY":0.2625,"neckY":0.4375,"headW":0.5729,"bodyW":0.6302,"handX":0.8143,"handY":0.6371,"backY":0.5242,"footY":0.9792,"topY":0.0208,"centerY":0.5892},"animal-08":{"file":"char/animal-08.webp","group":"animal","name":"판다","headY":0.0208,"eyeY":0.2836,"neckY":0.474,"headW":0.6042,"bodyW":0.5729,"handX":0.7687,"handY":0.6422,"backY":0.5548,"footY":0.9792,"topY":0.0208,"centerY":0.6154},"animal-09":{"file":"char/animal-09.webp","group":"animal","name":"아기양","headY":0.0208,"eyeY":0.3139,"neckY":0.526,"headW":0.7396,"bodyW":0.5,"handX":0.7171,"handY":0.6693,"backY":0.5985,"footY":0.9792,"topY":0.0208,"centerY":0.6529},"animal-10":{"file":"char/animal-10.webp","group":"animal","name":"개구리","headY":0.0208,"eyeY":0.2776,"neckY":0.4635,"headW":0.6146,"bodyW":0.5417,"handX":0.7638,"handY":0.6442,"backY":0.546,"footY":0.9792,"topY":0.0208,"centerY":0.6079},"animal-11":{"file":"char/animal-11.webp","group":"animal","name":"병아리","headY":0.0208,"eyeY":0.3078,"neckY":0.5156,"headW":0.5312,"bodyW":0.4948,"handX":0.7311,"handY":0.6631,"backY":0.5898,"footY":0.9792,"topY":0.0208,"centerY":0.6454},"animal-12":{"file":"char/animal-12.webp","group":"animal","name":"햄스터","headY":0.0208,"eyeY":0.3048,"neckY":0.5104,"headW":0.6667,"bodyW":0.5729,"handX":0.7548,"handY":0.6585,"backY":0.5854,"footY":0.9792,"topY":0.0208,"centerY":0.6417},"animal-13":{"file":"char/animal-13.webp","group":"animal","name":"코알라","headY":0.0208,"eyeY":0.2957,"neckY":0.4948,"headW":0.8177,"bodyW":0.5052,"handX":0.7326,"handY":0.6537,"backY":0.5723,"footY":0.9792,"topY":0.0208,"centerY":0.6304},"animal-14":{"file":"char/animal-14.webp","group":"animal","name":"너구리","headY":0.0208,"eyeY":0.2836,"neckY":0.474,"headW":0.6562,"bodyW":0.6458,"handX":0.8127,"handY":0.6162,"backY":0.5548,"footY":0.9792,"topY":0.0208,"centerY":0.6154},"animal-15":{"file":"char/animal-15.webp","group":"animal","name":"다람쥐","headY":0.0208,"eyeY":0.187,"neckY":0.3073,"headW":0.474,"bodyW":0.6562,"handX":0.7874,"handY":0.4911,"backY":0.4148,"footY":0.9792,"topY":0.0208,"centerY":0.4954},"animal-16":{"file":"char/animal-16.webp","group":"animal","name":"아기사슴","headY":0.0208,"eyeY":0.3139,"neckY":0.526,"headW":0.6562,"bodyW":0.4167,"handX":0.6936,"handY":0.6824,"backY":0.5985,"footY":0.9792,"topY":0.0208,"centerY":0.6529},"animal-17":{"file":"char/animal-17.webp","group":"animal","name":"알파카","headY":0.0208,"eyeY":0.2988,"neckY":0.5,"headW":0.4427,"bodyW":0.4219,"handX":0.6901,"handY":0.6666,"backY":0.5767,"footY":0.9792,"topY":0.0208,"centerY":0.6342},"animal-18":{"file":"char/animal-18.webp","group":"animal","name":"수달","headY":0.0208,"eyeY":0.2897,"neckY":0.4844,"headW":0.651,"bodyW":0.526,"handX":0.7162,"handY":0.643,"backY":0.5635,"footY":0.9792,"topY":0.0208,"centerY":0.6229},"animal-19":{"file":"char/animal-19.webp","group":"animal","name":"호랑이","headY":0.0208,"eyeY":0.2957,"neckY":0.4948,"headW":0.6146,"bodyW":0.5,"handX":0.7316,"handY":0.6556,"backY":0.5723,"footY":0.9792,"topY":0.0208,"centerY":0.6304},"animal-20":{"file":"char/animal-20.webp","group":"animal","name":"사자","headY":0.0208,"eyeY":0.3139,"neckY":0.526,"headW":0.6562,"bodyW":0.4688,"handX":0.7103,"handY":0.6742,"backY":0.5985,"footY":0.9792,"topY":0.0208,"centerY":0.6529},"animal-21":{"file":"char/animal-21.webp","group":"animal","name":"아기돼지","headY":0.0208,"eyeY":0.2716,"neckY":0.4531,"headW":0.6198,"bodyW":0.5417,"handX":0.7469,"handY":0.6309,"backY":0.5373,"footY":0.9792,"topY":0.0208,"centerY":0.6004},"animal-22":{"file":"char/animal-22.webp","group":"animal","name":"젖소","headY":0.0208,"eyeY":0.2836,"neckY":0.474,"headW":0.6615,"bodyW":0.4896,"handX":0.7215,"handY":0.6425,"backY":0.5548,"footY":0.9792,"topY":0.0208,"centerY":0.6154},"animal-23":{"file":"char/animal-23.webp","group":"animal","name":"조랑말","headY":0.0208,"eyeY":0.2534,"neckY":0.4219,"headW":0.4896,"bodyW":0.4375,"handX":0.7102,"handY":0.5947,"backY":0.511,"footY":0.9792,"topY":0.0208,"centerY":0.5779},"animal-24":{"file":"char/animal-24.webp","group":"animal","name":"기린","headY":0.0208,"eyeY":0.2897,"neckY":0.4844,"headW":0.5312,"bodyW":0.3594,"handX":0.6825,"handY":0.6719,"backY":0.5635,"footY":0.9792,"topY":0.0208,"centerY":0.6229},"animal-25":{"file":"char/animal-25.webp","group":"animal","name":"코끼리","headY":0.0208,"eyeY":0.2897,"neckY":0.4844,"headW":0.8385,"bodyW":0.5807,"handX":0.7677,"handY":0.6388,"backY":0.5635,"footY":0.9792,"topY":0.0208,"centerY":0.6229},"animal-26":{"file":"char/animal-26.webp","group":"animal","name":"하마","headY":0.0208,"eyeY":0.2776,"neckY":0.4635,"headW":0.5312,"bodyW":0.5729,"handX":0.7674,"handY":0.6378,"backY":0.546,"footY":0.9792,"topY":0.0208,"centerY":0.6079},"animal-27":{"file":"char/animal-27.webp","group":"animal","name":"원숭이","headY":0.0208,"eyeY":0.2897,"neckY":0.4844,"headW":0.6771,"bodyW":0.4844,"handX":0.7203,"handY":0.649,"backY":0.5635,"footY":0.9792,"topY":0.0208,"centerY":0.6229},"animal-28":{"file":"char/animal-28.webp","group":"animal","name":"늑대","headY":0.0208,"eyeY":0.2957,"neckY":0.4948,"headW":0.5573,"bodyW":0.5833,"handX":0.7663,"handY":0.6427,"backY":0.5723,"footY":0.9792,"topY":0.0208,"centerY":0.6304},"animal-29":{"file":"char/animal-29.webp","group":"animal","name":"부엉이","headY":0.0208,"eyeY":0.2746,"neckY":0.4583,"headW":0.5833,"bodyW":0.5625,"handX":0.7398,"handY":0.6152,"backY":0.5417,"footY":0.9792,"topY":0.0208,"centerY":0.6042},"animal-30":{"file":"char/animal-30.webp","group":"animal","name":"고슴도치","headY":0.0208,"eyeY":0.2051,"neckY":0.3385,"headW":0.6615,"bodyW":0.6823,"handX":0.7971,"handY":0.5271,"backY":0.441,"footY":0.9792,"topY":0.0208,"centerY":0.5179},"animal-31":{"file":"char/animal-31.webp","group":"animal","name":"코기 강아지","headY":0.0208,"eyeY":0.3108,"neckY":0.5208,"headW":0.5885,"bodyW":0.4948,"handX":0.7327,"handY":0.684,"backY":0.5942,"footY":0.9792,"topY":0.0208,"centerY":0.6492},"animal-32":{"file":"char/animal-32.webp","group":"animal","name":"푸들","headY":0.0208,"eyeY":0.3048,"neckY":0.5104,"headW":0.7031,"bodyW":0.487,"handX":0.7159,"handY":0.658,"backY":0.5854,"footY":0.9792,"topY":0.0208,"centerY":0.6417},"animal-33":{"file":"char/animal-33.webp","group":"animal","name":"삼색 고양이","headY":0.0208,"eyeY":0.2988,"neckY":0.5,"headW":0.6458,"bodyW":0.5,"handX":0.7125,"handY":0.6523,"backY":0.5767,"footY":0.9792,"topY":0.0208,"centerY":0.6342},"animal-34":{"file":"char/animal-34.webp","group":"animal","name":"레서판다","headY":0.0208,"eyeY":0.3018,"neckY":0.5052,"headW":0.625,"bodyW":0.5104,"handX":0.7543,"handY":0.7323,"backY":0.581,"footY":0.9792,"topY":0.0208,"centerY":0.6379},"animal-35":{"file":"char/animal-35.webp","group":"animal","name":"나무늘보","headY":0.0208,"eyeY":0.2746,"neckY":0.4583,"headW":0.5521,"bodyW":0.5625,"handX":0.7532,"handY":0.6328,"backY":0.5417,"footY":0.9792,"topY":0.0208,"centerY":0.6042},"animal-36":{"file":"char/animal-36.webp","group":"animal","name":"카피바라","headY":0.0208,"eyeY":0.2716,"neckY":0.4531,"headW":0.5521,"bodyW":0.5755,"handX":0.7506,"handY":0.6197,"backY":0.5373,"footY":0.9792,"topY":0.0208,"centerY":0.6004},"animal-37":{"file":"char/animal-37.webp","group":"animal","name":"아기 고래","headY":0.0208,"eyeY":0.2414,"neckY":0.401,"headW":0.599,"bodyW":0.5964,"handX":0.7934,"handY":0.5956,"backY":0.4935,"footY":0.9792,"topY":0.0208,"centerY":0.5629},"animal-38":{"file":"char/animal-38.webp","group":"animal","name":"공룡","headY":0.0208,"eyeY":0.2776,"neckY":0.4635,"headW":0.5625,"bodyW":0.6354,"handX":0.8123,"handY":0.6307,"backY":0.546,"footY":0.9792,"topY":0.0208,"centerY":0.6079},"animal-39":{"file":"char/animal-39.webp","group":"animal","name":"북극곰","headY":0.0208,"eyeY":0.2655,"neckY":0.4427,"headW":0.5677,"bodyW":0.5885,"handX":0.7639,"handY":0.6179,"backY":0.5285,"footY":0.9792,"topY":0.0208,"centerY":0.5929},"animal-40":{"file":"char/animal-40.webp","group":"animal","name":"물범","headY":0.0208,"eyeY":0.2534,"neckY":0.4219,"headW":0.6094,"bodyW":0.6615,"handX":0.8096,"handY":0.6127,"backY":0.511,"footY":0.9792,"topY":0.0208,"centerY":0.5779}},"acc":{"acc-01":{"file":"acc/acc-01.webp","name":"빨간 베레모","slot":"head","category":"hat","bbox":[0.025,0.1625,0.975,0.8438],"anchor":"eye","ref":"bottom","rel":"head","size":1.05,"dx":0.0,"dy":-0.03,"z":4},"acc-02":{"file":"acc/acc-02.webp","name":"폼폼 비니","slot":"head","category":"hat","bbox":[0.0875,0.025,0.9187,0.975],"anchor":"eye","ref":"bottom","rel":"head","size":1.12,"dx":0.0,"dy":-0.02,"z":4},"acc-03":{"file":"acc/acc-03.webp","name":"파란 야구모자","slot":"head","category":"hat","bbox":[0.025,0.05,0.975,0.9563],"anchor":"eye","ref":"bottom","rel":"head","size":1.12,"dx":0.0,"dy":-0.025,"z":4},"acc-04":{"file":"acc/acc-04.webp","name":"밀짚모자","slot":"head","category":"hat","bbox":[0.025,0.2125,0.975,0.7937],"anchor":"eye","ref":"bottom","rel":"head","size":1.36,"dx":0.0,"dy":-0.03,"z":4},"acc-05":{"file":"acc/acc-05.webp","name":"황금 왕관","slot":"head","category":"hat","bbox":[0.025,0.1125,0.975,0.8938],"anchor":"eye","ref":"bottom","rel":"head","size":0.98,"dx":0.0,"dy":-0.03,"z":4},"acc-06":{"file":"acc/acc-06.webp","name":"마법사 모자","slot":"head","category":"hat","bbox":[0.025,0.1125,0.975,0.8938],"anchor":"eye","ref":"bottom","rel":"head","size":1.3,"dx":0.0,"dy":-0.03,"z":4},"acc-07":{"file":"acc/acc-07.webp","name":"토끼귀 머리띠","slot":"head","category":"hat","bbox":[0.125,0.025,0.8688,0.975],"anchor":"eye","ref":"bottom","rel":"head","size":1.05,"dx":0.0,"dy":0.055,"z":4},"acc-08":{"file":"acc/acc-08.webp","name":"고양이귀 머리띠","slot":"head","category":"hat","bbox":[0.025,0.05,0.975,0.9437],"anchor":"eye","ref":"bottom","rel":"head","size":1.05,"dx":0.0,"dy":0.055,"z":4},"acc-09":{"file":"acc/acc-09.webp","name":"꽃 화관","slot":"head","category":"hat","bbox":[0.025,0.2188,0.975,0.7812],"anchor":"eye","ref":"bottom","rel":"head","size":1.1,"dx":0.0,"dy":-0.055,"z":4},"acc-10":{"file":"acc/acc-10.webp","name":"분홍 리본 머리띠","slot":"head","category":"hat","bbox":[0.1062,0.025,0.8938,0.975],"anchor":"eye","ref":"bottom","rel":"head","size":1.18,"dx":0.0,"dy":0.035,"z":4},"acc-11":{"file":"acc/acc-11.webp","name":"학사모","slot":"head","category":"hat","bbox":[0.025,0.1562,0.975,0.8438],"anchor":"eye","ref":"bottom","rel":"head","size":1.28,"dx":0.0,"dy":-0.03,"z":4},"acc-12":{"file":"acc/acc-12.webp","name":"체크 사냥모자","slot":"head","category":"hat","bbox":[0.025,0.1375,0.975,0.8688],"anchor":"eye","ref":"bottom","rel":"head","size":1.2,"dx":0.0,"dy":-0.02,"z":4},"acc-13":{"file":"acc/acc-13.webp","name":"요리사 모자","slot":"head","category":"hat","bbox":[0.025,0.0875,0.975,0.9125],"anchor":"eye","ref":"bottom","rel":"head","size":1.18,"dx":0.0,"dy":-0.03,"z":4},"acc-14":{"file":"acc/acc-14.webp","name":"비행사 모자","slot":"head","category":"hat","bbox":[0.075,0.025,0.925,0.975],"anchor":"eye","ref":"bottom","rel":"head","size":1.22,"dx":0.0,"dy":-0.015,"z":4},"acc-15":{"file":"acc/acc-15.webp","name":"선장 모자","slot":"head","category":"hat","bbox":[0.025,0.1625,0.975,0.8375],"anchor":"eye","ref":"bottom","rel":"head","size":1.22,"dx":0.0,"dy":-0.025,"z":4},"acc-16":{"file":"acc/acc-16.webp","name":"은빛 티아라","slot":"head","category":"hat","bbox":[0.025,0.1313,0.975,0.8688],"anchor":"eye","ref":"bottom","rel":"head","size":0.98,"dx":0.0,"dy":-0.055,"z":4},"acc-17":{"file":"acc/acc-17.webp","name":"별 머리핀","slot":"head","category":"hat","bbox":[0.025,0.1625,0.975,0.8313],"anchor":"eye","ref":"center","rel":"head","size":0.55,"dx":-0.155,"dy":-0.085,"z":4},"acc-18":{"file":"acc/acc-18.webp","name":"하트 머리핀","slot":"head","category":"hat","bbox":[0.025,0.2125,0.975,0.7875],"anchor":"eye","ref":"center","rel":"head","size":0.55,"dx":-0.155,"dy":-0.085,"z":4},"acc-19":{"file":"acc/acc-19.webp","name":"구름 머리핀","slot":"head","category":"hat","bbox":[0.025,0.2375,0.975,0.7688],"anchor":"eye","ref":"center","rel":"head","size":0.55,"dx":-0.155,"dy":-0.085,"z":4},"acc-20":{"file":"acc/acc-20.webp","name":"새싹 머리핀","slot":"head","category":"hat","bbox":[0.025,0.0625,0.975,0.9437],"anchor":"eye","ref":"center","rel":"head","size":0.58,"dx":-0.155,"dy":-0.085,"z":4},"acc-21":{"file":"acc/acc-21.webp","name":"갈색 둥근 안경","slot":"eye","category":"glasses","bbox":[0.025,0.2875,0.975,0.7125],"anchor":"eye","ref":"center","rel":"head","size":0.88,"dx":0.0,"dy":0.008,"z":4},"acc-22":{"file":"acc/acc-22.webp","name":"금테 안경","slot":"eye","category":"glasses","bbox":[0.025,0.2938,0.975,0.7063],"anchor":"eye","ref":"center","rel":"head","size":0.88,"dx":0.0,"dy":0.008,"z":4},"acc-23":{"file":"acc/acc-23.webp","name":"하트 선글라스","slot":"eye","category":"glasses","bbox":[0.025,0.275,0.975,0.725],"anchor":"eye","ref":"center","rel":"head","size":0.88,"dx":0.0,"dy":0.008,"z":4},"acc-24":{"file":"acc/acc-24.webp","name":"별 선글라스","slot":"eye","category":"glasses","bbox":[0.025,0.25,0.975,0.75],"anchor":"eye","ref":"center","rel":"head","size":0.88,"dx":0.0,"dy":0.008,"z":4},"acc-25":{"file":"acc/acc-25.webp","name":"블랙 선글라스","slot":"eye","category":"glasses","bbox":[0.025,0.3,0.975,0.6937],"anchor":"eye","ref":"center","rel":"head","size":0.88,"dx":0.0,"dy":0.008,"z":4},"acc-26":{"file":"acc/acc-26.webp","name":"파일럿 고글","slot":"eye","category":"glasses","bbox":[0.025,0.2875,0.975,0.7063],"anchor":"eye","ref":"center","rel":"head","size":0.88,"dx":0.0,"dy":0.008,"z":4},"acc-27":{"file":"acc/acc-27.webp","name":"모노클","slot":"eye","category":"glasses","bbox":[0.15,0.025,0.85,0.975],"anchor":"eye","ref":"center","rel":"head","size":0.6,"dx":0.125,"dy":0.02,"z":4},"acc-28":{"file":"acc/acc-28.webp","name":"갈색 뿔테 안경","slot":"eye","category":"glasses","bbox":[0.025,0.3125,0.975,0.6937],"anchor":"eye","ref":"center","rel":"head","size":0.88,"dx":0.0,"dy":0.008,"z":4},"acc-29":{"file":"acc/acc-29.webp","name":"민트 뿔테 안경","slot":"eye","category":"glasses","bbox":[0.025,0.3,0.975,0.7],"anchor":"eye","ref":"center","rel":"head","size":0.88,"dx":0.0,"dy":0.008,"z":4},"acc-30":{"file":"acc/acc-30.webp","name":"픽셀 선글라스","slot":"eye","category":"glasses","bbox":[0.025,0.3375,0.975,0.6562],"anchor":"eye","ref":"center","rel":"head","size":0.94,"dx":0.0,"dy":0.008,"z":4},"acc-31":{"file":"acc/acc-31.webp","name":"빨간 목도리","slot":"neck","category":"neck","bbox":[0.1625,0.025,0.8438,0.975],"anchor":"neck","ref":"top","rel":"body","size":1.3,"dx":0.0,"dy":-0.05,"z":4},"acc-32":{"file":"acc/acc-32.webp","name":"체크 목도리","slot":"neck","category":"neck","bbox":[0.125,0.025,0.8812,0.975],"anchor":"neck","ref":"top","rel":"body","size":1.32,"dx":0.0,"dy":-0.05,"z":4},"acc-33":{"file":"acc/acc-33.webp","name":"파란 나비넥타이","slot":"neck","category":"neck","bbox":[0.025,0.2125,0.975,0.7875],"anchor":"neck","ref":"top","rel":"body","size":0.8,"dx":0.0,"dy":-0.012,"z":4},"acc-34":{"file":"acc/acc-34.webp","name":"파란 줄무늬 넥타이","slot":"neck","category":"neck","bbox":[0.2687,0.025,0.7312,0.975],"anchor":"neck","ref":"top","rel":"body","size":0.56,"dx":0.0,"dy":-0.012,"z":4},"acc-35":{"file":"acc/acc-35.webp","name":"진주 목걸이","slot":"neck","category":"neck","bbox":[0.0563,0.025,0.9437,0.975],"anchor":"neck","ref":"top","rel":"body","size":1.0,"dx":0.0,"dy":-0.035,"z":4},"acc-36":{"file":"acc/acc-36.webp","name":"방울 초커","slot":"neck","category":"neck","bbox":[0.025,0.075,0.975,0.925],"anchor":"neck","ref":"top","rel":"body","size":0.92,"dx":0.0,"dy":-0.01,"z":4},"acc-37":{"file":"acc/acc-37.webp","name":"별 목걸이","slot":"neck","category":"neck","bbox":[0.175,0.025,0.8313,0.975],"anchor":"neck","ref":"top","rel":"body","size":0.82,"dx":0.0,"dy":-0.04,"z":4},"acc-38":{"file":"acc/acc-38.webp","name":"꽃 화환","slot":"neck","category":"neck","bbox":[0.075,0.025,0.9187,0.975],"anchor":"neck","ref":"top","rel":"body","size":1.28,"dx":0.0,"dy":-0.05,"z":4},"acc-39":{"file":"acc/acc-39.webp","name":"빨간 망토","slot":"back","category":"back","bbox":[0.025,0.0875,0.975,0.9187],"anchor":"neck","ref":"top","rel":"body","size":1.72,"dx":0.0,"dy":-0.02,"z":1},"acc-40":{"file":"acc/acc-40.webp","name":"금메달","slot":"neck","category":"neck","bbox":[0.2313,0.025,0.7688,0.975],"anchor":"neck","ref":"top","rel":"body","size":0.52,"dx":0.03,"dy":-0.012,"z":4},"acc-41":{"file":"acc/acc-41.webp","name":"연필","slot":"prop","category":"prop","bbox":[0.1812,0.025,0.8187,0.975],"anchor":"hand","ref":"center","rel":"box","size":0.5,"dx":0.03,"dy":-0.01,"z":4},"acc-42":{"file":"acc/acc-42.webp","name":"붓","slot":"prop","category":"prop","bbox":[0.2062,0.025,0.7937,0.975],"anchor":"hand","ref":"center","rel":"box","size":0.46,"dx":0.03,"dy":-0.01,"z":4},"acc-43":{"file":"acc/acc-43.webp","name":"돋보기","slot":"prop","category":"prop","bbox":[0.125,0.025,0.8688,0.975],"anchor":"hand","ref":"center","rel":"box","size":0.42,"dx":0.04,"dy":-0.01,"z":4},"acc-44":{"file":"acc/acc-44.webp","name":"별 요술봉","slot":"prop","category":"prop","bbox":[0.1625,0.025,0.8313,0.975],"anchor":"hand","ref":"center","rel":"box","size":0.46,"dx":0.03,"dy":-0.02,"z":4},"acc-45":{"file":"acc/acc-45.webp","name":"하트 풍선","slot":"prop","category":"prop","bbox":[0.175,0.025,0.8187,0.975],"anchor":"hand","ref":"bottom","rel":"box","size":0.5,"dx":0.01,"dy":0.0,"z":4},"acc-46":{"file":"acc/acc-46.webp","name":"별 풍선","slot":"prop","category":"prop","bbox":[0.175,0.025,0.8187,0.975],"anchor":"hand","ref":"bottom","rel":"box","size":0.5,"dx":0.01,"dy":0.0,"z":4},"acc-47":{"file":"acc/acc-47.webp","name":"빨간 책","slot":"prop","category":"prop","bbox":[0.0688,0.025,0.9313,0.975],"anchor":"hand","ref":"center","rel":"box","size":0.34,"dx":0.04,"dy":0.01,"z":4},"acc-48":{"file":"acc/acc-48.webp","name":"깃발","slot":"prop","category":"prop","bbox":[0.075,0.025,0.9313,0.975],"anchor":"hand","ref":"bottom","rel":"box","size":0.5,"dx":0.02,"dy":0.0,"z":4},"acc-49":{"file":"acc/acc-49.webp","name":"아이스크림","slot":"prop","category":"prop","bbox":[0.275,0.025,0.7312,0.975],"anchor":"hand","ref":"bottom","rel":"box","size":0.4,"dx":0.02,"dy":0.01,"z":4},"acc-50":{"file":"acc/acc-50.webp","name":"사탕","slot":"prop","category":"prop","bbox":[0.025,0.075,0.975,0.9187],"anchor":"hand","ref":"center","rel":"box","size":0.34,"dx":0.04,"dy":0.0,"z":4},"acc-51":{"file":"acc/acc-51.webp","name":"카메라","slot":"prop","category":"prop","bbox":[0.025,0.125,0.975,0.8812],"anchor":"hand","ref":"center","rel":"box","size":0.34,"dx":0.04,"dy":0.0,"z":4},"acc-52":{"file":"acc/acc-52.webp","name":"마이크","slot":"prop","category":"prop","bbox":[0.1437,0.025,0.8562,0.975],"anchor":"hand","ref":"center","rel":"box","size":0.44,"dx":0.03,"dy":-0.01,"z":4},"acc-53":{"file":"acc/acc-53.webp","name":"우쿨렐레","slot":"prop","category":"prop","bbox":[0.1,0.025,0.9,0.975],"anchor":"hand","ref":"center","rel":"box","size":0.48,"dx":0.03,"dy":-0.02,"z":4},"acc-54":{"file":"acc/acc-54.webp","name":"헤드폰","slot":"head","category":"hat","bbox":[0.0375,0.025,0.9688,0.975],"anchor":"eye","ref":"center","rel":"head","size":1.12,"dx":0.0,"dy":0.0,"z":4},"acc-55":{"file":"acc/acc-55.webp","name":"트로피","slot":"prop","category":"prop","bbox":[0.0875,0.025,0.9062,0.975],"anchor":"hand","ref":"bottom","rel":"box","size":0.42,"dx":0.02,"dy":0.01,"z":4},"acc-56":{"file":"acc/acc-56.webp","name":"꽃다발","slot":"prop","category":"prop","bbox":[0.1125,0.025,0.8812,0.975],"anchor":"hand","ref":"bottom","rel":"box","size":0.44,"dx":0.02,"dy":0.0,"z":4},"acc-57":{"file":"acc/acc-57.webp","name":"우산","slot":"prop","category":"prop","bbox":[0.0563,0.025,0.9437,0.975],"anchor":"hand","ref":"bottom","rel":"box","size":0.5,"dx":0.02,"dy":0.01,"z":4},"acc-58":{"file":"acc/acc-58.webp","name":"컵케이크","slot":"prop","category":"prop","bbox":[0.1625,0.025,0.8313,0.975],"anchor":"hand","ref":"bottom","rel":"box","size":0.38,"dx":0.02,"dy":0.01,"z":4},"acc-59":{"file":"acc/acc-59.webp","name":"게임기","slot":"prop","category":"prop","bbox":[0.1625,0.025,0.8375,0.975],"anchor":"hand","ref":"center","rel":"box","size":0.34,"dx":0.04,"dy":0.0,"z":4},"acc-60":{"file":"acc/acc-60.webp","name":"망원경","slot":"prop","category":"prop","bbox":[0.025,0.0625,0.975,0.9375],"anchor":"hand","ref":"center","rel":"box","size":0.44,"dx":0.03,"dy":-0.01,"z":4},"acc-61":{"file":"acc/acc-61.webp","name":"천사 날개","slot":"back","category":"back","bbox":[0.025,0.2313,0.975,0.7688],"anchor":"back","ref":"center","rel":"body","size":1.7,"dx":0.0,"dy":0.0,"z":1},"acc-62":{"file":"acc/acc-62.webp","name":"주황 나비 날개","slot":"back","category":"back","bbox":[0.025,0.1,0.975,0.9062],"anchor":"back","ref":"center","rel":"body","size":1.85,"dx":0.0,"dy":0.0,"z":1},"acc-63":{"file":"acc/acc-63.webp","name":"분홍 요정 날개","slot":"back","category":"back","bbox":[0.025,0.0938,0.975,0.9062],"anchor":"back","ref":"center","rel":"body","size":1.7,"dx":0.0,"dy":0.0,"z":1},"acc-64":{"file":"acc/acc-64.webp","name":"빨간 책가방","slot":"back","category":"back","bbox":[0.05,0.025,0.95,0.975],"anchor":"back","ref":"center","rel":"body","size":1.2,"dx":0.0,"dy":0.0,"z":4},"acc-65":{"file":"acc/acc-65.webp","name":"쌍둥이 로켓","slot":"back","category":"back","bbox":[0.075,0.025,0.925,0.975],"anchor":"back","ref":"center","rel":"body","size":1.6,"dx":0.0,"dy":-0.07,"z":1},"acc-66":{"file":"acc/acc-66.webp","name":"구름 망토","slot":"back","category":"back","bbox":[0.025,0.0563,0.975,0.9437],"anchor":"neck","ref":"top","rel":"body","size":1.5,"dx":0.0,"dy":-0.02,"z":1},"acc-67":{"file":"acc/acc-67.webp","name":"별빛 망토","slot":"back","category":"back","bbox":[0.025,0.0625,0.975,0.9437],"anchor":"neck","ref":"top","rel":"body","size":1.5,"dx":0.0,"dy":-0.02,"z":1},"acc-68":{"file":"acc/acc-68.webp","name":"분홍 큰 리본","slot":"back","category":"back","bbox":[0.025,0.0938,0.975,0.9062],"anchor":"back","ref":"center","rel":"body","size":1.6,"dx":0.0,"dy":-0.01,"z":4},"acc-69":{"file":"acc/acc-69.webp","name":"공룡 등껍질","slot":"back","category":"back","bbox":[0.025,0.1938,0.975,0.8063],"anchor":"back","ref":"center","rel":"body","size":1.55,"dx":0.0,"dy":-0.03,"z":1},"acc-70":{"file":"acc/acc-70.webp","name":"하트 백팩","slot":"back","category":"back","bbox":[0.05,0.025,0.9563,0.975],"anchor":"back","ref":"center","rel":"body","size":1.35,"dx":0.0,"dy":-0.02,"z":4},"acc-71":{"file":"acc/acc-71.webp","name":"빛나는 황금 링","slot":"fx","category":"fx","bbox":[0.025,0.1875,0.975,0.8063],"anchor":"eye","ref":"center","rel":"box","size":0.52,"dx":0.0,"dy":-0.265,"z":5},"acc-72":{"file":"acc/acc-72.webp","name":"반짝 별가루","slot":"fx","category":"fx","bbox":[0.025,0.05,0.975,0.95],"anchor":"body","ref":"center","rel":"box","size":0.92,"dx":0.0,"dy":-0.02,"z":5},"acc-73":{"file":"acc/acc-73.webp","name":"음표","slot":"fx","category":"fx","bbox":[0.025,0.1,0.975,0.9],"anchor":"body","ref":"center","rel":"box","size":0.92,"dx":0.0,"dy":-0.02,"z":5},"acc-74":{"file":"acc/acc-74.webp","name":"하트","slot":"fx","category":"fx","bbox":[0.025,0.0375,0.975,0.9563],"anchor":"body","ref":"center","rel":"box","size":0.92,"dx":0.0,"dy":-0.02,"z":5},"acc-75":{"file":"acc/acc-75.webp","name":"무지개","slot":"fx","category":"fx","bbox":[0.025,0.175,0.975,0.8313],"anchor":"head","ref":"center","rel":"box","size":0.98,"dx":0.0,"dy":0.05,"z":1},"acc-76":{"file":"acc/acc-76.webp","name":"구름","slot":"fx","category":"fx","bbox":[0.025,0.175,0.975,0.8187],"anchor":"body","ref":"center","rel":"box","size":1.02,"dx":0.0,"dy":0.05,"z":1},"acc-77":{"file":"acc/acc-77.webp","name":"벚꽃","slot":"fx","category":"fx","bbox":[0.025,0.0375,0.975,0.9625],"anchor":"body","ref":"center","rel":"box","size":0.95,"dx":0.0,"dy":-0.02,"z":5},"acc-78":{"file":"acc/acc-78.webp","name":"눈꽃","slot":"fx","category":"fx","bbox":[0.0875,0.025,0.9125,0.975],"anchor":"back","ref":"center","rel":"box","size":1.32,"dx":0.0,"dy":0.0,"z":1},"acc-79":{"file":"acc/acc-79.webp","name":"반짝 리본","slot":"fx","category":"fx","bbox":[0.025,0.0312,0.975,0.9688],"anchor":"back","ref":"center","rel":"box","size":1.12,"dx":0.0,"dy":-0.02,"z":1},"acc-80":{"file":"acc/acc-80.webp","name":"네잎클로버","slot":"fx","category":"fx","bbox":[0.05,0.025,0.9437,0.975],"anchor":"back","ref":"center","rel":"box","size":1.08,"dx":0.0,"dy":0.03,"z":1}},"costume":{"cos-01":{"file":"costume/cos-01.webp","name":"노란 반팔 티","bbox":[0.0208,0.0208,0.974,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-02":{"file":"costume/cos-02.webp","name":"민트 맨투맨","bbox":[0.026,0.0208,0.974,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-03":{"file":"costume/cos-03.webp","name":"하늘 후드티","bbox":[0.0625,0.0208,0.9375,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-04":{"file":"costume/cos-04.webp","name":"빨간 줄무늬 티","bbox":[0.026,0.0208,0.974,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-05":{"file":"costume/cos-05.webp","name":"체크 남방","bbox":[0.0521,0.0208,0.9531,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-06":{"file":"costume/cos-06.webp","name":"베이지 케이블 니트","bbox":[0.0312,0.0208,0.974,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-07":{"file":"costume/cos-07.webp","name":"분홍 가디건","bbox":[0.0417,0.0208,0.9583,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-08":{"file":"costume/cos-08.webp","name":"청 데님 재킷","bbox":[0.0208,0.0208,0.974,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-09":{"file":"costume/cos-09.webp","name":"흰 셔츠","bbox":[0.0729,0.0208,0.9323,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-10":{"file":"costume/cos-10.webp","name":"노란 카라 티","bbox":[0.0625,0.0208,0.9427,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-11":{"file":"costume/cos-11.webp","name":"청 멜빵바지","bbox":[0.2812,0.0208,0.7135,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-12":{"file":"costume/cos-12.webp","name":"청 멜빵 치마","bbox":[0.1979,0.0208,0.7969,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-13":{"file":"costume/cos-13.webp","name":"분홍 원피스","bbox":[0.1562,0.0208,0.8438,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.3,"dx":0.0,"dy":-0.012,"z":3},"cos-14":{"file":"costume/cos-14.webp","name":"노란 우비","bbox":[0.1458,0.0208,0.849,0.9792],"anchor":"head","ref":"top","rel":"body","size":1.42,"dx":0.0,"dy":-0.005,"z":3,"split":0.4},"cos-15":{"file":"costume/cos-15.webp","name":"베이지 패딩","bbox":[0.0208,0.0417,0.9792,0.9583],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-16":{"file":"costume/cos-16.webp","name":"하늘 패딩 조끼","bbox":[0.1458,0.0208,0.849,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-17":{"file":"costume/cos-17.webp","name":"야구 점퍼","bbox":[0.0312,0.0208,0.974,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-18":{"file":"costume/cos-18.webp","name":"민트 바람막이","bbox":[0.0521,0.0208,0.9427,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-19":{"file":"costume/cos-19.webp","name":"트렌치코트","bbox":[0.1354,0.0208,0.8646,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.3,"dx":0.0,"dy":-0.012,"z":3},"cos-20":{"file":"costume/cos-20.webp","name":"교복 니트 조끼","bbox":[0.0573,0.0208,0.9427,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-21":{"file":"costume/cos-21.webp","name":"세일러 교복","bbox":[0.1354,0.0208,0.8698,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.3,"dx":0.0,"dy":-0.012,"z":3},"cos-22":{"file":"costume/cos-22.webp","name":"교복 블레이저","bbox":[0.1771,0.0208,0.8229,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-23":{"file":"costume/cos-23.webp","name":"의사 가운","bbox":[0.125,0.0208,0.8802,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-24":{"file":"costume/cos-24.webp","name":"요리사 옷","bbox":[0.1354,0.0208,0.8698,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-25":{"file":"costume/cos-25.webp","name":"소방관복","bbox":[0.0677,0.0208,0.9323,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-26":{"file":"costume/cos-26.webp","name":"경찰복","bbox":[0.0521,0.0208,0.9531,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-27":{"file":"costume/cos-27.webp","name":"우주복","bbox":[0.1146,0.0208,0.8906,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-28":{"file":"costume/cos-28.webp","name":"과학자 가운","bbox":[0.125,0.0208,0.8802,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-29":{"file":"costume/cos-29.webp","name":"탐정 코트","bbox":[0.1354,0.0208,0.8698,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.28,"dx":0.0,"dy":-0.012,"z":3},"cos-30":{"file":"costume/cos-30.webp","name":"물감 앞치마","bbox":[0.2031,0.0208,0.7969,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-31":{"file":"costume/cos-31.webp","name":"파일럿 제복","bbox":[0.1719,0.0208,0.8281,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-32":{"file":"costume/cos-32.webp","name":"남방 세일러복","bbox":[0.0677,0.0208,0.9323,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-33":{"file":"costume/cos-33.webp","name":"구명조끼","bbox":[0.1146,0.0208,0.8906,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-34":{"file":"costume/cos-34.webp","name":"정비공 작업복","bbox":[0.1615,0.0208,0.8385,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-35":{"file":"costume/cos-35.webp","name":"초록 멜빵바지","bbox":[0.2604,0.0208,0.7344,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-36":{"file":"costume/cos-36.webp","name":"줄무늬 앞치마","bbox":[0.125,0.0208,0.8698,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-37":{"file":"costume/cos-37.webp","name":"턱시도","bbox":[0.1875,0.0208,0.8073,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-38":{"file":"costume/cos-38.webp","name":"발레리나","bbox":[0.0208,0.0417,0.9792,0.9531],"anchor":"neck","ref":"top","rel":"body","size":1.3,"dx":0.0,"dy":-0.012,"z":3},"cos-39":{"file":"costume/cos-39.webp","name":"태권도복","bbox":[0.1562,0.0208,0.849,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-40":{"file":"costume/cos-40.webp","name":"유도복","bbox":[0.1458,0.0208,0.849,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-41":{"file":"costume/cos-41.webp","name":"빨간 체육복","bbox":[0.125,0.0208,0.8698,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-42":{"file":"costume/cos-42.webp","name":"파란 농구복","bbox":[0.2188,0.0208,0.7812,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-43":{"file":"costume/cos-43.webp","name":"야구 유니폼","bbox":[0.1458,0.0208,0.8542,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-44":{"file":"costume/cos-44.webp","name":"청록 트레이닝복","bbox":[0.0208,0.0312,0.9792,0.9688],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-45":{"file":"costume/cos-45.webp","name":"테니스복","bbox":[0.1354,0.0208,0.8594,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-46":{"file":"costume/cos-46.webp","name":"오렌지 등산복","bbox":[0.1354,0.0208,0.8594,0.974],"anchor":"head","ref":"top","rel":"body","size":1.48,"dx":0.0,"dy":-0.005,"z":3,"split":0.4},"cos-47":{"file":"costume/cos-47.webp","name":"스키복","bbox":[0.1771,0.0208,0.8281,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-48":{"file":"costume/cos-48.webp","name":"보라 스케이팅 드레스","bbox":[0.0781,0.0208,0.9219,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.28,"dx":0.0,"dy":-0.012,"z":3},"cos-49":{"file":"costume/cos-49.webp","name":"노란 사이클복","bbox":[0.0729,0.0208,0.9323,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-50":{"file":"costume/cos-50.webp","name":"치어리더","bbox":[0.1667,0.0208,0.8333,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.28,"dx":0.0,"dy":-0.012,"z":3},"cos-51":{"file":"costume/cos-51.webp","name":"별빛 마법사 망토","bbox":[0.125,0.0208,0.8802,0.9792],"anchor":"head","ref":"top","rel":"body","size":1.5,"dx":0.0,"dy":-0.008,"z":3,"split":0.42},"cos-52":{"file":"costume/cos-52.webp","name":"기사 갑옷","bbox":[0.1042,0.0208,0.8906,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-53":{"file":"costume/cos-53.webp","name":"공주 드레스","bbox":[0.099,0.0208,0.901,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.36,"dx":0.0,"dy":-0.03,"z":3},"cos-54":{"file":"costume/cos-54.webp","name":"군악대 제복","bbox":[0.1562,0.0208,0.8438,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-55":{"file":"costume/cos-55.webp","name":"요정 드레스","bbox":[0.0521,0.0208,0.9531,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.34,"dx":0.0,"dy":-0.012,"z":3},"cos-56":{"file":"costume/cos-56.webp","name":"해적 옷","bbox":[0.0938,0.0208,0.9062,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.3,"dx":0.0,"dy":-0.012,"z":3},"cos-57":{"file":"costume/cos-57.webp","name":"닌자복","bbox":[0.1458,0.0208,0.849,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-58":{"file":"costume/cos-58.webp","name":"용 코스튬","bbox":[0.1458,0.0208,0.8594,0.9792],"anchor":"head","ref":"top","rel":"body","size":1.52,"dx":0.0,"dy":-0.005,"z":3,"split":0.48},"cos-59":{"file":"costume/cos-59.webp","name":"슈퍼히어로","bbox":[0.0833,0.0208,0.9167,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-60":{"file":"costume/cos-60.webp","name":"천사 드레스","bbox":[0.1042,0.0208,0.8958,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.32,"dx":0.0,"dy":-0.012,"z":3},"cos-61":{"file":"costume/cos-61.webp","name":"한복 바지","bbox":[0.1354,0.0208,0.8698,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-62":{"file":"costume/cos-62.webp","name":"한복 치마","bbox":[0.1354,0.0208,0.8594,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.34,"dx":0.0,"dy":-0.012,"z":3},"cos-63":{"file":"costume/cos-63.webp","name":"꽃자수 배자","bbox":[0.1771,0.0208,0.8281,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-64":{"file":"costume/cos-64.webp","name":"하와이 셔츠","bbox":[0.0469,0.0208,0.9531,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-65":{"file":"costume/cos-65.webp","name":"줄무늬 판초","bbox":[0.0312,0.0208,0.9688,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-66":{"file":"costume/cos-66.webp","name":"킬트 교복","bbox":[0.1458,0.0208,0.849,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-67":{"file":"costume/cos-67.webp","name":"꽃 기모노","bbox":[0.125,0.0208,0.875,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.3,"dx":0.0,"dy":-0.012,"z":3},"cos-68":{"file":"costume/cos-68.webp","name":"중국 붉은 옷","bbox":[0.0365,0.0208,0.9635,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-69":{"file":"costume/cos-69.webp","name":"레더호젠","bbox":[0.1406,0.0208,0.8594,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-70":{"file":"costume/cos-70.webp","name":"카우보이 재킷","bbox":[0.0521,0.0208,0.9479,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-71":{"file":"costume/cos-71.webp","name":"구름 잠옷","bbox":[0.125,0.0208,0.8698,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-72":{"file":"costume/cos-72.webp","name":"별잠옷","bbox":[0.1354,0.0208,0.8698,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-73":{"file":"costume/cos-73.webp","name":"산타복","bbox":[0.1146,0.0208,0.8854,0.9792],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-74":{"file":"costume/cos-74.webp","name":"눈사람 스위터","bbox":[0.0208,0.0521,0.9792,0.9427],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3},"cos-75":{"file":"costume/cos-75.webp","name":"호박 망토","bbox":[0.0208,0.0365,0.9792,0.9635],"anchor":"head","ref":"top","rel":"body","size":1.55,"dx":0.0,"dy":-0.01,"z":3,"split":0.4},"cos-76":{"file":"costume/cos-76.webp","name":"곰돌이 옷","bbox":[0.2083,0.0208,0.7917,0.9792],"anchor":"head","ref":"top","rel":"body","size":1.5,"dx":0.0,"dy":-0.005,"z":3,"split":0.44},"cos-77":{"file":"costume/cos-77.webp","name":"토끼 옷","bbox":[0.2396,0.0208,0.7552,0.9792],"anchor":"head","ref":"top","rel":"body","size":1.5,"dx":0.0,"dy":-0.005,"z":3,"split":0.42},"cos-78":{"file":"costume/cos-78.webp","name":"개구리 우비","bbox":[0.1458,0.0208,0.8542,0.9792],"anchor":"head","ref":"top","rel":"body","size":1.52,"dx":0.0,"dy":-0.005,"z":3,"split":0.44},"cos-79":{"file":"costume/cos-79.webp","name":"공룡 옷","bbox":[0.1823,0.0208,0.8177,0.9792],"anchor":"head","ref":"top","rel":"body","size":1.55,"dx":0.0,"dy":-0.005,"z":3,"split":0.48},"cos-80":{"file":"costume/cos-80.webp","name":"무지개 니트","bbox":[0.0208,0.0625,0.9792,0.9375],"anchor":"neck","ref":"top","rel":"body","size":1.16,"dx":0.0,"dy":-0.012,"z":3}}};
  /* __MANIFEST_V2_END__ */

  var V2 = MANIFEST_V2 || { char: {}, acc: {}, costume: {}, groups: [], categories: [] };
  var ALL_CHARS = Object.keys(V2.char);
  var ALL_ACCS = Object.keys(V2.acc);
  var ALL_COS = Object.keys(V2.costume);
  var GROUP_IDS = (V2.groups || []).map(function (g) { return g.id; });

  /* ───────────────────────── 공통 헬퍼 ───────────────────────── */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clampIdx(v, n) {
    var x = Number(v);
    if (!isFinite(x)) return 0;
    x = Math.floor(x);
    if (x < 0 || x >= n) return ((x % n) + n) % n;
    return x;
  }
  function clampN(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rndPick(n, rnd) {
    if (n <= 0) return 0;
    var r = Number(rnd());
    if (!isFinite(r)) r = 0;
    r = r - Math.floor(r);
    return Math.floor(r * n) % n;
  }

  /* ───────────────────────── v2 문자열 규격 `v2:<char>:<cos|->:<acc|->` ───────────────────────── */
  function isV2(a) { return typeof a === 'string' && a.indexOf('v2:') === 0; }

  function v2Parts(a) {
    var s = String(a).split(':');
    var ch = s[1] || '';
    var cos = s[2] || '';
    var acc = s[3] || '';
    if (cos === '-' || cos === '0') cos = '';
    if (acc === '-' || acc === '0') acc = '';
    return { char: ch, cos: cos, acc: acc };
  }
  function v2Build(charId, cosId, accId) {
    return 'v2:' + charId + ':' + (cosId || '-') + ':' + (accId || '-');
  }
  function normalizeV2(a) {
    var p = v2Parts(a);
    var ch = V2.char[p.char] ? p.char : null;
    if (!ch) ch = randomCharId(null);
    var cos = V2.costume[p.cos] ? p.cos : '';
    var acc = V2.acc[p.acc] ? p.acc : '';
    return v2Build(ch, cos, acc);
  }

  /* v1.8 저장값 {f,h,o,c} → v1.8.1 (f 0~11, h 0, o 0, c 0~9). v2 문자열은 그대로 v2 정규화. */
  function normalizeAvatar(a) {
    if (isV2(a)) return normalizeV2(a);
    if (typeof a === 'string') {
      var p = v2Parts(a);
      if (V2.char[p.char]) return normalizeV2(v2Build(p.char, p.cos, p.acc));
      return randomAvatar();
    }
    if (!a || typeof a !== 'object') return randomAvatar();
    if (a.v === 2 && V2.char[a.char]) return normalizeV2(v2Build(a.char, a.cos, a.acc));
    return {
      f: clampIdx(a.f != null ? a.f : a.char, CHAR_COUNT),
      h: 0,
      o: 0,
      c: clampIdx(a.c != null ? a.c : a.color, COLOR_COUNT)
    };
  }

  /* ───────────────────────── v2 랜덤·그룹 ───────────────────────── */
  function groupOfChar(charId) {
    if (!charId) return '';
    var i = charId.indexOf('-');
    return i > 0 ? charId.slice(0, i) : '';
  }
  function charsOfGroup(group) {
    var gs = V2.groups || [];
    for (var i = 0; i < gs.length; i++) {
      if (gs[i].id === group) return gs[i].chars;
    }
    return ALL_CHARS;
  }
  function randomCharId(group, rand) {
    var rnd = typeof rand === 'function' ? rand : Math.random;
    var list = (group && GROUP_IDS.indexOf(group) >= 0) ? charsOfGroup(group) : ALL_CHARS;
    return list[rndPick(list.length, rnd)] || 'boy-01';
  }
  /* 기본값 = '기본 옷 착용' 원칙: 캐릭터만 랜덤(코스튬·악세서리 없음) */
  function randomAvatar(rand, group) {
    if (typeof rand === 'string') { group = rand; rand = null; }
    var rnd = typeof rand === 'function' ? rand : Math.random;
    var g = (group && GROUP_IDS.indexOf(group) >= 0) ? group : '';
    return v2Build(randomCharId(g, rnd), '', '');
  }
  /* 🎲 다시 뽑기 — 고른 그룹 안에서 캐릭터 + (가끔) 악세서리·코스튬 */
  function randomFullAvatar(rand, group) {
    if (typeof rand === 'string') { group = rand; rand = null; }
    var rnd = typeof rand === 'function' ? rand : Math.random;
    var g = (group && GROUP_IDS.indexOf(group) >= 0) ? group : '';
    var ch = randomCharId(g, rnd);
    var acc = rnd() < 0.45 ? ALL_ACCS[rndPick(ALL_ACCS.length, rnd)] : '';
    var cos = rnd() < 0.35 ? ALL_COS[rndPick(ALL_COS.length, rnd)] : '';
    return v2Build(ch, cos, acc);
  }

  /* ───────────────────────── v2 레이아웃 (manifest 앵커 기반) ───────────────────────── */
  function anchorPoint(name, ch) {
    if (name === 'head') return [0.5, ch.headY];
    if (name === 'eye') return [0.5, ch.eyeY];
    if (name === 'neck') return [0.5, ch.neckY];
    if (name === 'hand') return [ch.handX, ch.handY];
    if (name === 'back') return [0.5, ch.backY];
    if (name === 'body') return [0.5, ch.centerY];
    return [0.5, 0.5];
  }
  /* 매니페스트 항목(코스튬/악세서리) → 아바타 박스 안 (left, top, width) 0..1 비율 */
  function placeItem(item, ch) {
    var ap = anchorPoint(item.anchor, ch);
    var ax = ap[0] + (item.dx || 0), ay = ap[1] + (item.dy || 0);
    var base = 1;
    if (item.rel === 'head') base = clampN(ch.headW, 0.44, 0.64);
    else if (item.rel === 'body') base = clampN(ch.bodyW, 0.34, 0.62);
    var sizeFrac = item.size * base;
    var b = item.bbox;
    var bw = b[2] - b[0], bh = b[3] - b[1];
    var imgW = sizeFrac / Math.max(bw, bh);
    var ccx = (b[0] + b[2]) / 2, ccy = (b[1] + b[3]) / 2;
    var rx = ccx, ry = ccy;
    if (item.ref === 'bottom') { rx = ccx; ry = b[3]; }
    else if (item.ref === 'top') { rx = ccx; ry = b[1]; }
    else if (item.ref === 'left') { rx = b[0]; ry = ccy; }
    else if (item.ref === 'right') { rx = b[2]; ry = ccy; }
    return { left: ax - rx * imgW, top: ay - ry * imgW, width: imgW };
  }

  /* 아바타 → 그릴 레이어 목록 (z 오름차순) */
  function layoutLayers(a) {
    if (!isV2(a)) a = normalizeAvatar(a);
    if (!isV2(a)) return [];
    var av = normalizeV2(a);
    var p = v2Parts(av);
    var ch = V2.char[p.char];
    var out = [];
    if (!ch) return out;
    var acc = p.acc ? V2.acc[p.acc] : null;
    if (acc && (acc.z != null ? acc.z : 4) <= 1) {
      var ap = placeItem(acc, ch);
      out.push({ kind: 'acc', file: acc.file, left: ap.left, top: ap.top, width: ap.width, z: acc.z != null ? acc.z : 4 });
    }
    out.push({ kind: 'char', file: ch.file, left: 0, top: 0, width: 1, z: 2 });
    if (p.cos) {
      var c = V2.costume[p.cos];
      if (c) {
        var cp = placeItem(c, ch);
        if (c.split != null) {
          // v2.4.1: 분할선을 캐릭터 목(neckY) 높이에 맞춰 자동 보정 — 후드 앞조각이 얼굴을 가리지 않게
          var sp = c.split;
          if (cp.width > 0 && ch.neckY > 0) {
            var neckFrac = (ch.neckY - cp.top) / cp.width;
            if (isFinite(neckFrac)) sp = clampN(neckFrac + 0.02, 0.12, 0.94);
          }
          out.push({ kind: 'cos', file: c.file, left: cp.left, top: cp.top, width: cp.width, z: 1,
            clip: 'inset(0 0 ' + ((1 - sp) * 100).toFixed(2) + '% 0)' });
          out.push({ kind: 'cos', file: c.file, left: cp.left, top: cp.top, width: cp.width, z: 3,
            clip: 'inset(' + (sp * 100).toFixed(2) + '% 0 0 0)' });
        } else {
          out.push({ kind: 'cos', file: c.file, left: cp.left, top: cp.top, width: cp.width, z: c.z != null ? c.z : 3 });
        }
      }
    }
    if (acc && (acc.z != null ? acc.z : 4) > 1) {
      var ap2 = placeItem(acc, ch);
      out.push({ kind: 'acc', file: acc.file, left: ap2.left, top: ap2.top, width: ap2.width, z: acc.z != null ? acc.z : 4 });
    }
    out.sort(function (x, y) { return x.z - y.z; });
    return out;
  }

  function v2ColorIdx(av) {
    var s = v2Parts(av).char, h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 10;
    return h;
  }

  function innerHtmlV2(av, size) {
    var col = COLORS[v2ColorIdx(av)];
    var ringW = Math.max(1.5, Math.round(size * 0.045 * 10) / 10);
    var h = '<span class="qa-v2-bg" style="background:' + col.bg + ';box-shadow:inset 0 0 0 ' + ringW + 'px ' + col.ring + ', 0 2px 5px rgba(20,30,70,0.22)"></span>';
    var ls = layoutLayers(av);
    // v2.4.1: 높은 모자·왕관·날개가 박스 밖으로 넘쳐 이름표·글자를 가리지 않게, 레이어 전체가 박스 안에 딲 맞도록 자동 축소·이동
    var fL = 0, fT = 0, fR = 1, fB = 1;
    for (var i0 = 0; i0 < ls.length; i0++) {
      var q0 = ls[i0];
      if (q0.left < fL) fL = q0.left;
      if (q0.top < fT) fT = q0.top;
      if (q0.left + q0.width > fR) fR = q0.left + q0.width;
      if (q0.top + q0.width > fB) fB = q0.top + q0.width;
    }
    var spanX = Math.max(0.01, fR - fL), spanY = Math.max(0.01, fB - fT);
    var k = Math.min(1, 1 / spanX, 1 / spanY);
    // v2.4.2: 예전엔 축소한 내용을 박스 왼쪽 위(0,0)에 붙여서, 높은 모자로 k<1 이 되면 가로 중심이 50%가 아니라 k*50% 로 왼쪽에 쏠렸어요.
    //          남는 공간의 절반만큼 더 옮겨 내용 bounding box 의 중심((minX+maxX)/2, (minY+maxY)/2)이 항상 박스 중앙(50%, 50% = 원형 중앙)에 오게 해요.
    var offX = (1 - spanX * k) / 2;
    var offY = (1 - spanY * k) / 2;
    for (var i = 0; i < ls.length; i++) {
      var L = ls[i];
      var lx = (L.left - fL) * k + offX, ly = (L.top - fT) * k + offY, lw = L.width * k;
      var st = 'left:' + (lx * 100).toFixed(2) + '%;top:' + (ly * 100).toFixed(2) + '%;width:' + (lw * 100).toFixed(2) + '%;z-index:' + L.z + ';';
      if (L.clip) st += 'clip-path:' + L.clip + ';';
      h += '<img class="qa-v2-layer qa-v2-' + L.kind + '" src="' + V2_BASE + L.file + '" alt="" draggable="false" style="' + st + '">';
    }
    return h;
  }

  /* ───────────────────────── 조회 도우미 ───────────────────────── */
  function charOf(a) {
    var av = normalizeAvatar(a);
    if (isV2(av)) {
      var id = v2Parts(av).char, e = V2.char[id];
      return { id: id, name: e ? e.name : id, group: e ? e.group : groupOfChar(id) };
    }
    return CHARS[av.f];
  }
  function colorOf(a) {
    var av = normalizeAvatar(a);
    if (isV2(av)) return COLORS[v2ColorIdx(av)];
    return COLORS[av.c];
  }
  function url(a) {
    var av = normalizeAvatar(a);
    if (isV2(av)) {
      var e = V2.char[v2Parts(av).char];
      return V2_BASE + (e ? e.file : 'char/boy-01.webp');
    }
    return AVATAR_BASE + CHARS[av.f].file;
  }
  function assetUrl(kind, id) {
    if (kind === 'acc') return V2.acc[id] ? V2_BASE + V2.acc[id].file : '';
    if (kind === 'costume') return V2.costume[id] ? V2_BASE + V2.costume[id].file : '';
    return V2.char[id] ? V2_BASE + V2.char[id].file : '';
  }
  function displayName(a) {
    var av = normalizeAvatar(a);
    if (!isV2(av)) return CHARS[av.f].name;
    var p = v2Parts(av);
    var ch = V2.char[p.char], acc = p.acc ? V2.acc[p.acc] : null, cos = p.cos ? V2.costume[p.cos] : null;
    var s = ch ? ch.name : p.char;
    if (acc) s += ' + ' + acc.name;
    if (cos) s += ' + ' + cos.name;
    return s;
  }

  /* 원형 배경 + 링 테두리 + 레이어 마크업 (v1 호환: svg(a) 는 .qa-disc/레이어 내부만) */
  function svg(a) {
    var av = normalizeAvatar(a);
    if (isV2(av)) return innerHtmlV2(av, 44);
    var ch = CHARS[av.f], col = COLORS[av.c];
    return '<span class="qa-disc" style="background:' + col.bg + ';box-shadow:inset 0 0 0 3px ' + col.ring + ', 0 2px 5px rgba(20,30,70,0.22)" data-char="' + ch.id + '" data-ring="' + col.id + '">' +
      '<img class="qa-img" src="' + AVATAR_BASE + ch.file + '" alt="" draggable="false">' +
      '</span>';
  }

  function shortName(name) {
    var chars = Array.from(String(name == null ? '' : name).trim());
    return chars.slice(0, 2).join('') || '?';
  }

  /* html(avatar, { size: 44, badge: '지우', cls: '' }) → 아바타 + 머리 위 2글자 배지 */
  function html(a, opts) {
    var o = opts || {};
    var size = Math.max(16, Math.round(Number(o.size) || 44));
    var av = normalizeAvatar(a);
    var cls = 'qa' + (isV2(av) ? ' qa-v2' : '') + (o.cls ? ' ' + o.cls : '');
    var badge = (o.badge != null && o.badge !== '') ? '<span class="qa-badge">' + esc(o.badge) + '</span>' : '';
    if (isV2(av)) {
      return '<span class="' + cls + '" style="width:' + size + 'px;height:' + size + 'px" role="img" aria-label="' + esc(displayName(av)) + ' 아바타">' + innerHtmlV2(av, size) + badge + '</span>';
    }
    var ch = CHARS[av.f];
    return '<span class="' + cls + '" style="width:' + size + 'px;height:' + size + 'px" role="img" aria-label="' + esc(ch.name) + ' 캐릭터">' + svg(av) + badge + '</span>';
  }

  /* v1.8 호환 헬퍼 (코인 러너 파편 색 등에 사용) */
  function skinOf(a) { return colorOf(a).bg; }
  function clothOf(a) { return colorOf(a).ring; }
  function bgOf(a) { return colorOf(a).bg; }
  function ringOf(a) { return colorOf(a).ring; }
  function ringDarkOf(a) { return colorOf(a).ringDark; }

  global.QuizkizAvatars = {
    version: '2.4.2',
    CHARS: CHARS, COLORS: COLORS,
    manifest: V2,
    groups: V2.groups || [],
    categories: V2.categories || [],
    allChars: ALL_CHARS,
    allAccs: ALL_ACCS,
    allCostumes: ALL_COS,
    counts: {
      chars: ALL_CHARS.length, accs: ALL_ACCS.length, costumes: ALL_COS.length,
      colors: COLOR_COUNT, faces: ALL_CHARS.length,
      groups: { boy: 20, girl: 20, animal: 40 }
    },
    total: (ALL_CHARS.length * (ALL_ACCS.length + 1) * (ALL_COS.length + 1)) || 524880,
    avatarBase: AVATAR_BASE,
    v2Base: V2_BASE,
    isV2: isV2,
    v2Parts: v2Parts,
    v2Build: v2Build,
    normalizeAvatar: normalizeAvatar,
    randomAvatar: randomAvatar,
    randomFullAvatar: randomFullAvatar,
    randomCharId: randomCharId,
    charsOfGroup: charsOfGroup,
    groupOfChar: groupOfChar,
    charOf: charOf,
    colorOf: colorOf,
    url: url,
    assetUrl: assetUrl,
    displayName: displayName,
    layoutLayers: layoutLayers,
    svg: svg,
    html: html,
    shortName: shortName,
    skinOf: skinOf,
    clothOf: clothOf,
    bgOf: bgOf,
    ringOf: ringOf,
    ringDarkOf: ringDarkOf
  };
})(window);
