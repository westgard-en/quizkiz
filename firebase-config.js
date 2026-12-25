// ─────────────────────────────────────────────────────────────
// Quizkiz (퀴즈키즈) · Firebase Realtime Database 설정 파일 (v1.6)
// ─────────────────────────────────────────────────────────────
// Firebase 프로젝트: quizkiz-class (Spark 무료 요금제 · 싱가포르 asia-southeast1)
// 여기 적힌 값은 Firebase 웹 앱에서 원래 공개되는 "설정 식별자"예요 (비밀번호 아님).
//  → 진짜 보안은 Firebase Authentication(Google 로그인) + Realtime Database 보안 규칙으로 해요.
//    · 방 개설·진행·점수 반영·방 삭제: Google 계정 westgadn@gmail.com으로 로그인한 선생님만
//    · 학생 참가(PIN + 닉네임): 로그인 필요 없음 (players·answers 쓰기만 허용)
//    규칙 원본은 database.rules.json 을 참고하세요.
//
// 값을 비워 두면(null) 예전처럼 '로컬 데모 모드'(같은 브라우저 탭끼리만 연결)로 실행돼요.

window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyC8gscnkVBBucTFqqje3iy56KeOXmnTj9k",
  authDomain: "quizkiz-class.firebaseapp.com",
  databaseURL: "https://quizkiz-class-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "quizkiz-class",
  storageBucket: "quizkiz-class.firebasestorage.app",
  messagingSenderId: "470836417536",
  appId: "1:470836417536:web:37c5a2724ce8474431f4e5"
};

// 교사(방 개설) 잠금: 이 Google 계정으로 로그인했을 때만 '수업용' 방을 열 수 있어요.
window.QUIZKIZ_TEACHER_EMAIL = "westgadn@gmail.com";
