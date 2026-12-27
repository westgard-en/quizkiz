'use strict';
/* v2.0 (#3): 문제 화면 연습장 — 문제가 바뀌면 자동으로 비워요 */
(function () {
  const btn = document.createElement('button'), pad = document.createElement('div');
  btn.type = 'button'; btn.className = 'sc-open'; btn.textContent = '✏️ 연습장'; btn.hidden = true;
  pad.className = 'sc-pad'; pad.hidden = true;
  pad.innerHTML = '<div class="sc-tools">' + [['#111827', '⚫ 펜'], ['#2563eb', '🔵 펜'], ['erase', '🧽 지우개'], ['undo', '↩ 되돌리기'], ['clear', '🗑 전체 지우기'], ['close', '✕ 닫기']]
    .map(function (b) { return '<button type="button" data-sc="' + b[0] + '">' + b[1] + '</button>'; }).join('') + '</div><canvas></canvas>';
  document.body.append(btn, pad);
  const cv = pad.querySelector('canvas'), ctx = cv.getContext('2d');
  let strokes = [], cur = null, tool = '#111827', lastKey = '';
  function line(s) {
    ctx.globalCompositeOperation = s.tool === 'erase' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = s.tool; ctx.lineWidth = s.tool === 'erase' ? 28 : 3; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(s.pts[0][0], s.pts[0][1]);
    s.pts.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
    ctx.stroke();
  }
  function redraw() {
    cv.width = cv.clientWidth; cv.height = cv.clientHeight;
    strokes.forEach(line);
  }
  function show(open) {
    pad.hidden = !open;
    document.body.style.paddingBottom = open ? '46vh' : '';
    if (open) redraw();
  }
  const pos = function (e) { return [e.offsetX, e.offsetY]; };
  cv.onpointerdown = function (e) { cv.setPointerCapture(e.pointerId); cur = { tool: tool, pts: [pos(e)] }; strokes.push(cur); line(cur); };
  cv.onpointermove = function (e) { if (cur) { cur.pts.push(pos(e)); line(cur); } };
  cv.onpointerup = cv.onpointercancel = function () { cur = null; };
  btn.onclick = function () { show(pad.hidden); };
  pad.onclick = function (e) {
    const v = e.target.dataset.sc;
    if (!v) return;
    if (v === 'close') show(false);
    else if (v === 'undo') { strokes.pop(); redraw(); }
    else if (v === 'clear') { strokes = []; redraw(); }
    else tool = v;
  };
  window.addEventListener('resize', function () { if (!pad.hidden) redraw(); });
  setInterval(function () {
    const name = document.body.dataset.screen;
    let on = false, key = '', quiz = state.quiz;
    const pill = function (sel) { const el = $(sel); return el ? (el.closest('.stage').querySelector('.stage-pill') || el).textContent : null; };
    if (name === 'student') {
      const meta = (S.room && S.room.meta) || {};
      on = S.phase === 'in' && meta.state === 'question';
      key = 's' + meta.qIndex; quiz = (S.room && S.room.quiz) || {};
    } else if (name === 'solo' || name === 'teacher') {
      const t = pill(name === 'solo' ? '#solo-root .stage-solo' : '#teacher-root .stage-question');
      on = t !== null; key = name + t;
    }
    btn.hidden = !on;
    if (!on) { if (!pad.hidden) show(false); return; }
    btn.classList.toggle('math', /수학/.test([quiz && quiz.title, (quiz && quiz.tags || []).join(' ')].join(' ')));
    if (key !== lastKey) { lastKey = key; strokes = []; if (!pad.hidden) redraw(); }
  }, 400);
})();
