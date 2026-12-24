// ─────────────────────────────────────────────────────────────
// Quizkiz (퀴즈키즈) · firebase-config.example.js — 실제 연결용 템플릿
// ─────────────────────────────────────────────────────────────
// 1) firebase-config.js 를 열고 아래처럼 window.FIREBASE_CONFIG 값을 채우세요.
// 2) 값은 Firebase 콘솔 → 프로젝트 설정(⚙️) → 내 앱 → 웹 앱 → SDK 설정 및 구성에서 복사할 수 있어요.
// 3) databaseURL 은 Firebase 콘솔 → 빌드 → Realtime Database 화면 맨 위의 주소를 넣으면 됩니다.
//    (예: https://quizkiz-default-rtdb.asia-southeast1.firebasedatabase.app)
//
// ⚠️ 이 파일(firebase-config.example.js)은 참고용이며 실제로 불러오지 않습니다.
//    실제 적용은 firebase-config.js 에서 하세요.

window.FIREBASE_CONFIG = {
  apiKey: "AIzaSy...여기에-웹-API-키...",
  authDomain: "quizkiz.firebaseapp.com",
  databaseURL: "https://quizkiz-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "quizkiz",
  storageBucket: "quizkiz.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef1234567890"
};

/*
[ Realtime Database 규칙 예시 ]

Firebase 콘솔 → 빌드 → Realtime Database → 규칙 탭에서 아래처럼 설정하고 [게시]하세요.
(방 PIN을 아는 사람은 누구나 참여할 수 있는 수업용 규칙이에요. 개인 정보는 넣지 마세요!)

{
  "rules": {
    "rooms": {
      "$pin": {
        ".read": true,
        ".write": true
      }
    }
  }
}
*/
