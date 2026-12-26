// ─────────────────────────────────────────────────────────────
// Quizkiz (퀴즈키즈) · firebase-config.example.js — 실제 연결용 템플릿 (참고용)
// ─────────────────────────────────────────────────────────────
// 1) Firebase 콘솔 → 프로젝트 설정(⚙️) → 내 앱 → 웹 앱 → SDK 설정 및 구성에서 값을 복사해
//    firebase-config.js 에 채우세요.
// 2) databaseURL 은 Firebase 콘솔 → 빌드 → Realtime Database 화면 맨 위의 주소를 넣으면 됩니다.
//    (예: https://quizkiz-class-default-rtdb.asia-southeast1.firebasedatabase.app)
// 3) 방 개설(교사) 잠금은 Firebase Authentication(Google) + Realtime Database 규칙으로 강제해요.
//    규칙 예시는 database.rules.example.json 을 보세요. (실제 규칙은 Firebase 콘솔에만 게시)
//    · 실제 규칙에는 선생님 Google 계정 이메일이 들어가지만, 공개 소스에는 이메일을 적지 않아요.
//
// ⚠️ 이 파일(firebase-config.example.js)은 참고용이며 실제로 불러오지 않습니다.
//    실제 적용은 firebase-config.js 에서 하세요.

window.FIREBASE_CONFIG = {
  apiKey: "AIzaSy...여기에-웹-API-키...",
  authDomain: "quizkiz-class.firebaseapp.com",
  databaseURL: "https://quizkiz-class-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "quizkiz-class",
  storageBucket: "quizkiz-class.firebasestorage.app",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef1234567890"
};

/*
[ Realtime Database 규칙 ]  — 자세한 예시는 database.rules.example.json

Firebase 콘솔 → 빌드 → Realtime Database → 규칙 탭에서 규칙을 붙여넣고 [게시]하세요.
 · 읽기: PIN을 아는 사람은 방을 읽을 수 있어요 (학생 입장·실시간 동기화)
 · 방 개설·진행·점수·삭제: Google 계정이 '선생님 계정'인 교사만 (auth.token.email == '<TEACHER_EMAIL>')
 · 학생(로그인 없음): players/$pid 입장·닉네임 변경·아바타 선택·로비 퇴장
     + answers/$qIndex/$pid 채점 전 1회 제출만
     + mini/$key/$pid 미니게임 결과 1회 제출만 (코인 0~60 · 레이저 회피/감전 0~3)
 · leaderboard/$quizKey/$nameKey: 닉네임별 최고 점수만 올리기 (0~1,000,000점 · 점수/시각은 이전 기록 이상만)
*/
