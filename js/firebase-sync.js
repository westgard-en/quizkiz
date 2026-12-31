/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/firebase-sync.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김)
   ───────────────────────────────────────────────────────────────────
   · 실시간 동기화 어댑터(로컬 데모/Firebase RTDB) · TOP 10 리더보드 · 교사 Google 로그인 게이트
   · LocalAdapter(BroadcastChannel + localStorage) · createFirebaseAdapter · initAdapter · updateConnBadge
   · 우리 반 TOP 10 랭킹 도우미 (leaderboardQuizKey · leaderboardRowsFromMap · leaderboardSubscribe/Submit …)
   · isTeacherUser · isPermissionDeniedError · renderTeacherGate · teacherGoogleSignIn · teacherSignOut
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → student → editor → app
   · 모든 모듈은 같은 전역 스코프를 공유해요 (함수 이름으로 바로 서로 호출 · 빌드 도구 없음).
   ═══════════════════════════════════════════════════════════════════ */
'use strict';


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
// v3.9.0: 별빛 디저트 디펜스 — 한 칸에 1타워만 쓰는 동시성 보장 (fn 이 undefined 를 돌려주면 취소)
LocalAdapter.prototype.transaction = function (pin, path, fn) {
  const self = this;
  return this._locked(pin, function () {
    const room = self._read(pin) || {};
    const parts = String(path || '').split('/').filter(Boolean);
    let cur = room;
    for (let i = 0; i < parts.length; i++) {
      if (cur == null || typeof cur !== 'object') { cur = null; break; }
      cur = cur[parts[i]];
    }
    const curVal = (cur === undefined || cur === null) ? null : clone(cur);
    let next;
    try { next = fn(curVal); } catch (e) { next = undefined; }
    if (next === undefined) return { committed: false, value: curVal };
    setAtPath(room, path, next === null ? null : clone(next));
    self._write(pin, room);
    return { committed: true, value: next === null ? null : clone(next) };
  });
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
    // v3.9.0: 별빛 디저트 디펜스 — 타워 칸 transaction (fn 이 undefined 를 돌려주면 취소)
    transaction: function (pin, path, fn) {
      return dbMod.runTransaction(subRef(pin, path), function (cur) {
        const next = fn(cur === undefined ? null : cur);
        if (next === undefined) return; // abort
        return next;
      }).then(function (res) {
        const committed = !!(res && res.committed);
        let value = null;
        try { value = (res && res.snapshot && res.snapshot.exists && res.snapshot.exists()) ? res.snapshot.val() : null; } catch (e) {}
        return { committed: committed, value: value };
      });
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
    '<button type="button" class="btn ghost" data-go="home">← 학생 화면으로</button>' +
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
    // v1.9 입구 B: 교사 로그인 성공 → 교사 홈(수업하기 · 퀴즈 저장소)
    authRole = 'teacher'; T.authUser = user;
    await enterTeacherHome();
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
  // v1.9 입구 B: 로그아웃 → 학생 참가 화면(비로그인 입구)으로
  authRole = 'student'; T.authUser = null;
  enterStudentJoin();
}
