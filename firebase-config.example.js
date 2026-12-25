// ─────────────────────────────────────────────────────────────
// Quizkiz (퀴즈키즈) · firebase-config.example.js — 실제 연결용 템플릿 (참고용)
// ─────────────────────────────────────────────────────────────
// 1) Firebase 콘솔 → 프로젝트 설정(⚙️) → 내 앱 → 웹 앱 → SDK 설정 및 구성에서 값을 복사해
//    firebase-config.js 에 채우세요.
// 2) databaseURL 은 Firebase 콘솔 → 빌드 → Realtime Database 화면 맨 위의 주소를 넣으면 됩니다.
//    (예: https://quizkiz-class-default-rtdb.asia-southeast1.firebasedatabase.app)
// 3) 방 개설(교사) 잠금은 Firebase Authentication(Google) + Realtime Database 규칙으로 강제해요.
//    규칙 원본은 database.rules.json 을 보세요.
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

// 교사(방 개설) 잠금: 이 Google 계정으로 로그인했을 때만 '수업용' 방을 열 수 있어요.
window.QUIZKIZ_TEACHER_EMAIL = "westgadn@gmail.com";

/*
[ Realtime Database 규칙 ]

Firebase 콘솔 → 빌드 → Realtime Database → 규칙 탭에서 database.rules.json 내용을 붙여넣고 [게시]하세요.
 · 읽기: PIN을 아는 사람은 방을 읽을 수 있어요 (학생 입장·실시간 동기화)
 · 방 개설·진행·점수·삭제: Google 계정이 QUIZKIZ_TEACHER_EMAIL 인 교사만
 · 학생(로그인 없음): players/$pid 입장·닉네임 변경·로비 퇴장 + answers/$qIndex/$pid 채점 전 1회 제출만

{
  "rules": {
    "rooms": {
      "$pin": {
        ".read": true,
        ".write": "auth != null && auth.token.email == 'westgadn@gmail.com' && auth.token.email_verified == true",
        "players": {
          "$pid": {
            ".write": "root.child('rooms').child($pin).child('meta').exists() && ((!data.exists() && newData.exists() && newData.child('id').val() == $pid && newData.child('name').isString() && newData.child('name').val().length > 0 && newData.child('name').val().length <= 20 && newData.child('joinedAt').isNumber() && newData.child('score').val() == 0 && newData.child('correctCount').val() == 0) || (data.exists() && (!newData.exists() || (newData.child('id').val() == data.child('id').val() && newData.child('joinedAt').val() == data.child('joinedAt').val() && newData.child('name').isString() && newData.child('name').val().length > 0 && newData.child('name').val().length <= 20 && newData.child('score').val() == data.child('score').val() && newData.child('correctCount').val() == data.child('correctCount').val() && newData.child('answers').val() == data.child('answers').val()))))"
          }
        },
        "answers": {
          "$qIndex": {
            "$pid": {
              ".write": "root.child('rooms').child($pin).child('meta').exists() && root.child('rooms').child($pin).child('players').child($pid).exists() && (!data.exists() || data.child('correct').val() == null) && (!newData.exists() || (newData.child('at').isNumber() && newData.child('name').isString() && newData.child('correct').val() == null && newData.child('partial').val() == null && newData.child('gained').val() == null && newData.child('ms').val() == null && newData.child('pos').val() == null && newData.child('move').val() == null && newData.child('boost').val() == null && newData.child('matchCorrect').val() == null && newData.child('matchTotal').val() == null))"
            }
          }
        }
      }
    }
  }
}
*/
