/* ═══════════════════════════════════════════════════════════════════
   Quizkiz (퀴즈키즈) · js/audio.js  (v1.8.2 모듈 분리 · app.js에서 그대로 옮김)
   ───────────────────────────────────────────────────────────────────
   · 효과음 & Web Audio 10곡 배경음악 엔진
   · QUIZ_BGM_TRACKS(랜덤 10곡 패턴) · bgmTrackIndexSafe / bgmTrackLabel / pickRandomTrackIndex
   · audio — Web Audio 신디사이저(BGM 10곡 · 효과음 sfx · 볼륨 5단계 · 외부 mp3 0개)
   · 불러오는 순서 (index.html): utils → audio → quiz-data → firebase-sync → library →
     solo-and-choices → teacher-live → race-mode → coin-runner → student → editor → app
   · 모든 모듈은 같은 전역 스코프를 공유해요 (함수 이름으로 바로 서로 호출 · 빌드 도구 없음).
   ═══════════════════════════════════════════════════════════════════ */
'use strict';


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

/* ───────────────────────── 사운드 (Web Audio) ───────────────────────── */
const audio = (function () {
  const LEVEL_SCALE = [0, 0.3, 0.55, 0.8, 1.0];
  const BGM_MASTER = 0.2;

  let ctx = null, master = null, bgmBus = null, delay = null, noiseBuf = null;
  let level = 2, unlocked = false, bgmAllowed = true, playing = false;
  // v1.8.4: 학생 화면(실시간 수업 · ?solo= 학생 공유)은 기기 소리를 완전히 죽여요 (교사 칠판 스피커만)
  let silent = false;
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
    if (playing || level === 0 || !bgmAllowed || silent) return;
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
    if (level > 0 && bgmAllowed && !playing && !silent) start();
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
    else if (unlocked && level > 0 && !silent) start();
  }
  // v1.8.4: 학생 기기 무음 모드 — BGM·효과음 모두 재생하지 않아요
  function setSilent(v) {
    silent = !!v;
    if (silent) stop();
    else if (unlocked && level > 0 && bgmAllowed && !playing) start();
  }
  function isSilent() { return silent; }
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
    if (level === 0 || silent) return;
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
    unlock: unlock, setLevel: setLevel, setBgmAllowed: setBgmAllowed, setSilent: setSilent, isSilent: isSilent, sfx: sfx,
    next: next, newRound: newRound, currentTrack: currentTrack, label: label, isEnabled: isEnabled,
  };
})();