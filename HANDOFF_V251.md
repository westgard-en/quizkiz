# Quizkiz HANDOFF — v2.5.1 작업 지시서

| 기준 시각 | 라이브 버전 | 최신 커밋 | 저장소 퀴즈 | 열린 이슈 |
|---|---|---|---|---|
| 2026-12-28 16:00 KST | `v2.5.0` | `2392859` (`STATUS.md` `c1e71fb`) | **24개** (`quizzes/index.json`) | **0개** (`#1`~`#8` 전부 CLOSED) |

- 라이브: https://westgard-en.github.io/quizkiz/ · 저장소: https://github.com/westgard-en/quizkiz
- 읽는 순서: `STATUS.md` → 이 문서. v2.5.1은 이 문서가 스펙 원본입니다.
- **확정 선택**: 「가시를 피해서」 코인은 **C안 — 햇살 링 메달** (A 햇살 8줄기 / B 별빛 크리스탈 / C 메달 중 **C**). 시안은 저장소 밖 별첨(`quizkiz-coin-sunburst-options.png`)이고, 구현 수치는 이 문서 §2-[1]의 C안 값이 기준입니다.

---

## 1. 현재 상태 (v2.5.0 기준)

- 버전 표기: `js/utils.js:17` `APP_VERSION = '2.5.0'` · `index.html:7` `<meta name="quizkiz-version" content="2.5.0">` · `index.html:13` `<body ... data-app-version="2.5.0">` · `index.html:93` `.soon-badge`.
- `v2.5.0`(`7e818a6`·`2392859`)에서 네온 「가시를 피해서」(테마 6종 랜덤 · 매 판 새 맵 · 16:9 중앙 · 7색 네모) · 똥피하기 화살표 제거 · `🧪 미니게임 테스트` · 교사 홈 모드·퀴즈 분리 선택이 들어갔습니다.
- **v2.5.0 실기기 피드백에서 나온 문제**:
  1. 「가시를 피해서」 맵에 **가시+코인뿐** — 원작의 **벽 · 자동점프 부스터 · 더블점프 오브** 3요소가 전부 없음(코드에도 없음).
  2. 테스트 창에서 **`다음 게임: …` 예고 배너가 캔버스 한가운데를 1.5초 가림** (`miniBanner()` 는 `window.__qkNoMiniBanner` 가 참이면 안 뜨는데, 테스트 창은 이 플래그를 세우지 않고 `startSpikeGame`/`startPoopGame` 을 직접 호출).
  3. 똥피하기 테스트 창 캐릭터가 **연두색 `?` 동그라미** — `S.avatar`·`S.name` 을 세팅하지 않아 `avatarBadgeHTML` 이 폴백(`.avatar-fallback`)을 그림.
  4. 똥피하기가 **맞아도 아무 반응 없음** — 카운터 숫자만 증가(화면·소리·속도·머리 표시 없음). 바닥도 없어 떨어진 똥은 `y > 100%` 에서 그냥 증발.

### 이번에 손대는 파일

| 파일 | 맡은 부분 (v2.5.0 기준 줄) |
|---|---|
| `js/spike-runner.js` | `SP_MAX_COINS`(22) · `spikeRunBasicLevel`(51~115) · `spShatter`(174) · 시작 `startSpikeGame`(191~) · 기본 레벨 호출(251) · `spPress`(345~355) · `spJump`(358~369) · `spStepBasic`(468~513) · `spCollectCoins`(611~640) · 결과 저장(900~934) |
| `js/neon-spike.js` | `NEON_THEMES`(14~36, `wallTop/wallBody/wallEdge` 토큰 이미 있음) · `spDrawBasic`(51~86) · `spDrawCoins`(88~105) · `spDrawAvatar`(107~122) — `spike-runner.js` 의 기본 그리기를 덮어씀 |
| `js/minigames-v2.js` | `miniBanner`(3~7) · `startPoopGame`(8~84) — 똥피하기 DOM(12~13)·루프 |
| `js/home-tools.js` | 교사 홈 도구 · `#ht-mini`(64~89) · `saved`(68) · `run()`(72~83) · `close`(84~87) |
| `style.css` | `.dd-stage`~`.dd-info`(2486~2496, 2521, 2536~2537) · `.sp-*`(2409~2419, 2561~2565) · `.avatar-fallback`(1739) |
| `js/utils.js` · `index.html` | 버전 표기 4곳(§2-[4]) |
| `js/audio.js` | **변경 없음** — `audio.sfx('spring')`(301) · `audio.sfx('wrong')`(290) 이 이미 있음 |

- 로드 순서(`index.html` 285~300행): `audio.js` → … → `spike-runner.js` → `minigames-v2.js` → … → `neon-spike.js` → `home-tools.js`. `neon-spike.js` 가 뒤라 `spDrawBasic`·`spDrawCoins`·`spDrawAvatar` 를 덮어쓰는 구조 그대로 유지.
- 좌표 규약: 캔버스는 CSS px, `U = spMetrics().unit`(24~42), 지면 `g.groundY`, 바닥 기준 높이 `h`(기본 모드 코인). **위쪽 속도는 음수 `vy`**(`spJump` 가 `vy = -(2*jumpH)/CR_AIR_HALF`). `CR_JUMP_H = 2.55`, `CR_AIR_HALF = 0.295`, `CR_COYOTE = 0.08`, `CR_BUFFER = 0.12` (`js/coin-runner.js` 26~29).

---

## 2. v2.5.1 스펙

**공통**: 버전 표기 4곳을 `2.5.1` 로. 새 js 파일은 만들지 말고 기존 파일 안에 넣습니다(로드 순서 변경 없음). **보호 파일(§3)은 절대 수정 금지.** 결과 저장 형식(`c|개수|스턴|2배|at|이름`, `mini/l…`)·`SP_MAX_COINS(30)`·`LASER_TOTAL_MS(8000)` 은 그대로.

---

### [1] 「가시를 피해서」 — 원작 3요소 복원 + C안 코인 (`js/spike-runner.js`, `js/neon-spike.js`)

현재 기본 모드 레벨은 `{ spikes, coins }` 뿐이고 `spStepBasic`·`neon-spike.js` 의 `spDrawBasic` 도 가시·코인만 다룹니다. 원작 「가시를 피해서」의 4종(`spikes, walls, pads, orbs`)을 이식합니다. 비행기·웨이브·화살표 모드는 건드리지 않습니다.

#### 1-A. 레벨 데이터 확장 (`spikeRunBasicLevel`, `spike-runner.js` 51~115)

```js
// 호출(251행): g.level = spikeRunBasicLevel(rnd, U, startX, endX, g.groundY);
function spikeRunBasicLevel(rnd, U, startX, endX, floorY) {
  const lv = { spikes: [], coins: [], walls: [], pads: [], orbs: [] };
  // ...
}
```

| 배열 | 항목 모양 | 비고 |
|---|---|---|
| `spikes` | `{ x, w, h, y? }` | **`y` = 밑변(생략 시 지면)**. 이번에 `y` 추가 — 벽 위 가시는 `y = wall.y`. 기존 충돌·그리기의 `groundY` 를 `s.y || g.groundY` 로 바꿀 것 |
| `walls` | `{ x, y(윗면), w, h }` | `y` 는 윗면(지면 위면 `floorY - h`) |
| `pads` | `{ x, y(붙는 면), w, h, used:false, bounce:0 }` | `padW = U * 1.15`, `padH = Math.max(10, U * 0.34)` |
| `orbs` | `{ x, y(중심), r: U * 0.56, used:false, pulse:0 }` | 가시 △△△ 위 `y = floorY - U * 2.05` |

**패턴 가중치 (합 1.00)** — 가시 크기 `spW = U * 0.72`, `spH = U * 0.86`, `x` = 청크 시작:

| 패턴 | 가중치 | 구성 (U 단위, `floorY` 기준) | 다음 청크까지 `x` 진행 |
|---|---|---|---|
| △ single | .22 | spike `(x, w spW, h spH)` | `U * (8.6 + rnd*1.4)` |
| △△ double | .18 | spike `x`, `x + spW` | `spW*2 + U * (8.0 + rnd*1.4)` |
| △△△ triple | .08 | spike `x`, `x+spW`, `x+2spW` | `spW*3 + U * (8.2 + rnd*1.4)` |
| 부스터+벽 | .16 | pad `(x, floorY, padW, padH)` + wall `(x+2.2U, floorY-2.25U, 2.1U, 2.25U)` | `U * (9.3 + rnd*1.4)` (벽 끝 `x+4.3U` 뒤 여백 포함) |
| 벽 위 부스터→높은 벽 | .08 | wall1 `(x, floorY-1.25U, 2.6U, 1.25U)` + pad `(x+2.6U-padW-6px, floorY-1.25U, padW, padH)` + wall2 `(x+2.6U+1.85U, floorY-2.95U, 2.3U, 2.95U)` | `U * (10.15 + rnd*1.2)` |
| 오브+△△△ | .14 | orb `(x+2.05U, floorY-2.05U, r 0.56U)` + spike `(x+0.9U+i*0.72U)` i=0..2. **50%** 로 착지 벽 wall `(x+2.05U+2.4U, floorY-1.85U, 2.4U, 1.85U)` | 벽 있으면 `U * (10.45 + rnd*1.2)`, 없으면 `U * (9.2 + rnd*1.4)` |
| 계단벽 | .14 | wall `(x, floorY-1.32U, w = 2.4U+rnd*1.2U, h 1.32U)`; `w > 3.1U` 이고 `rnd() < 0.5` 면 꼭대기에 spike `(x + w*0.52, y = floorY-1.32U, w 0.72U, h 0.86U*0.92)` | `w + U * (7.0 + rnd*1.4)` |

- 시작: 지금처럼 `x = startX + U*1.1` 에 코인 3개(`h = U*0.54`) → `x += 3*0.82U + U*(2.6 + rnd*0.7)` 뒤부터 청크 시작. `while (x < endX - U * 2.4 && guard++ < 80)`.
- **8초(≈55U) 안에 5~6청크**가 나오도록 위 진행 거리(평균 ≈10U)를 사용. `endX - startX ≈ estSpeed * 8 + 6U ≈ 54~60U` 이므로 약 5~6청크가 들어감. (원작 간격은 더 좁아 8초에 7~9청크가 됨 → 위 값으로 늘림)
- **코인 아크**: 지금 코드의 `arcN = 2 + floor(rnd*2)`, `peak = U*(2.15 + rnd*0.45)`, `h = U*1.0 + peak*sin(πt)` 공식을 청크 `span` 에 그대로 적용(청크 폭 = 그 패턴이 차지하는 가로 범위: single .72U / double 1.44U / triple 2.16U / 패드+벽 4.3U / 벽위+벽 6.75U / 오브+가시 3.06U(+벽 6.85U) / 계단벽 w). 청크 뒤 40% 확률 바닥 코인 줄(`h = U*0.54`)도 유지. `lv.coins.length < SP_MAX_COINS` 가드 유지.
- 시드: `startSpikeGame` 236행 `seedBase`(매 판 랜덤) 그대로 — 추가 시드 변경 없음.

#### 1-B. 물리 (`spStepBasic` 468~513 · `spPress` 345~355 · `spJump` 358~369)

기준 속도: `jumpH = U * CR_JUMP_H`, `half = CR_AIR_HALF` → 일반 점프 초기 속도 `v = 2 * jumpH / half ≈ 17.29 U/s` (위로 −). 아래 식의 `−(2*jumpH/half)` 가 원작의 음수 `v` 에 해당합니다.

**① 벽 (walls)** — `spStepBasic` 에서 적분 직후 `const prevY = g.py;` 를 잡아 두고, 지면 착지 뒤·가시 충돌 앞에 처리. 그리고 현재의 `if (landed) {…}` 블록을 **벽 충돌 뒤로 옮겨** 벽 윗면 착지에서도 코요테·버퍼 점프가 이어지게 함:

```js
const prevBottom = prevY + U;
for (const w of g.level.walls) {
  const wx = w.x - g.scrollX;
  if (wx > g.px + U + 12 || wx + w.w < g.px - 12) continue;
  if (!spOverlap(g.px + 2, g.py + 2, U - 4, U - 4, wx, w.y, w.w, w.h)) continue;
  if (prevBottom <= w.y + 18 && g.vy >= 0) {           // 윗면 착지
    if (!g.onGround && g.vy > 160) { g.scaleX = 1.16; g.scaleY = 0.86; spDust(g, g.px + U*0.5, w.y, 6, 'rgba(148,163,184,0.8)'); }
    g.py = w.y - U; g.vy = 0; g.onGround = true; landed = true;
  } else {                                              // 옆면·아래 충돌 = 실패
    spShatter(g, now, '벽에 부딪혔어요!'); return;
  }
}
```
- 지면 착지 블록(`if (g.py + U >= g.groundY)`)은 그대로 앞에 둠. 벽 위에 서 있을 땐 `py + U = w.y < groundY` 라 지면에 안 닿음. 벽 끝을 넘어가면 다음 프레임 `landed=false` → 기존 `else if (g.onGround) { g.coyote = CR_COYOTE; g.onGround = false; }` 로 낙하(코요테 유지).
- 착지 후 `if (landed) { g.coyote = CR_COYOTE; if (g.holding || g.buffer > 0) spJump(g); }` 는 지금 코드 그대로 벽 충돌 뒤에 두면 됨.

**② 자동점프 부스터 (pads)** — 벽 충돌 뒤, 가시 충돌 앞:

```js
for (const pad of g.level.pads) {
  if (pad.used) continue;
  const padX = pad.x - g.scrollX;
  if (!spOverlap(g.px + 2, g.py + 4, U - 4, U - 2, padX - 4, pad.y - pad.h - 6, pad.w + 8, pad.h + 10)) continue;
  g.vy = -(2 * jumpH / half) * Math.sqrt(1.5);   // 점프 높이 +50%
  g.onGround = false; g.coyote = 0; g.buffer = 0;
  g.scaleX = 0.74; g.scaleY = 1.34;
  pad.used = true; pad.bounce = 1.0;             // 1회용
  spDust(g, padX + pad.w * 0.5, pad.y - pad.h, 8, '#4ade80');
  spDust(g, padX + pad.w * 0.5, pad.y - pad.h, 8, '#bbf7d0');
  audio.sfx('spring');
  break;
}
```
- `pad.bounce` 감쇠: `spStepBasic` 끝에 `for (const p of g.level.pads) if (p.bounce > 0) p.bounce = Math.max(0, p.bounce - dt * 4.5);`
- 오브 `pulse` 감쇠: `for (const o of g.level.orbs) if (o.pulse > 0) o.pulse = Math.max(0, o.pulse - dt * 3.5);`

**③ 더블점프 햇살 오브 (orbs)** — `spPress(g)` 의 `basic` 분기 맨 위(점프 판정 **전에**)에 터치 판정:

```js
function spFindTouchedOrb(g) {
  const U = g.U, cx = g.px + U * 0.5, cy = g.py + U * 0.5, hitPad = U * 0.62;
  for (const o of g.level.orbs) {
    if (o.used) continue;
    const dx = cx - (o.x - g.scrollX), dy = cy - o.y, lim = o.r + hitPad;
    if (dx * dx + dy * dy <= lim * lim) return o;
  }
  return null;
}
// spPress — mode.key === 'basic':
const orb = spFindTouchedOrb(g);
if (orb) {
  g.vy = -(2 * g.U * CR_JUMP_H / CR_AIR_HALF) * 1.02;   // 공중 2차 점프
  g.onGround = false; g.coyote = 0; g.buffer = 0;
  g.scaleX = 0.78; g.scaleY = 1.28;
  orb.used = true; orb.pulse = 1.0;
  spSparkle(g, orb.x - g.scrollX, orb.y, '#fde047');
  audio.sfx('spring');
  return;
}
if (g.onGround || g.coyote > 0) spJump(g); else g.buffer = CR_BUFFER;
```
- 닿는 것만으로는 먹히지 않음 — **탭(pointerdown / Space·↑·W keydown)에서만** 발동. 테스트 창 `#sp-wrap` pointerdown → `onDown` → `spPress`(이미 연결됨).
- `g.level.orbs` 는 `.used` 전환은 되지만 `spShatter` 스턴(`g.stunned`) 중에는 `spPress` 가 early-return(346행)이라 발동 안 함.

#### 1-C. 렌더 (`js/neon-spike.js` — `spDrawBasic` 51~86행 수정 + 새 그리기 함수 3개)

`spDrawBasic` 의 그리기 순서를 **벽 → 패드 → 가시 → 오브 → 코인 → 캐릭터** 로(`ctx.save/restore` 각각). 기존 가시 루프는 `s.y || gy` 를 밑변으로 쓰게 고침(벽 위 가시). 배경·언덕·바닥·`spDrawAvatar` 는 그대로.

**벽 `spDrawWall(ctx, th, w, sx)`** (원작 그대로, `sx = w.x - g.scrollX`):
```js
ctx.fillStyle = th.wallBody; ctx.fillRect(sx, w.y, w.w, w.h);
ctx.fillStyle = th.wallTop;  ctx.fillRect(sx, w.y, w.w, Math.min(10, w.h));
ctx.strokeStyle = th.wallEdge; ctx.lineWidth = 2.5; ctx.strokeRect(sx + 1, w.y + 1, w.w - 2, w.h - 2);
ctx.fillStyle = 'rgba(255,255,255,0.08)';
if (w.w > 24 && w.h > 24) ctx.fillRect(sx + 6, w.y + 14, w.w - 12, Math.max(0, w.h - 22));
```
토큰 `wallTop/wallBody/wallEdge` 는 `NEON_THEMES` 6종에 이미 있음.

**패드 `spDrawPad(ctx, pad, sx, t)`** (원작 그대로. `pad.x` → `sx`, `animTimer` → `g.animT`):
```js
const cx = sx + pad.w * 0.5;
const bounceLift = pad.bounce > 0 ? Math.sin(pad.bounce * Math.PI) * 8 : 0;
const h = pad.h + bounceLift, yTop = pad.y - h;
const rayAlpha = pad.used ? 0.25 : (0.55 + 0.35 * Math.sin(t * 8));
ctx.strokeStyle = 'rgba(134,239,172,' + rayAlpha.toFixed(3) + ')';
ctx.lineWidth = 2.4; ctx.lineCap = 'round';
for (let i = -2; i <= 2; i++) {                      // 5줄기 글로우 광선
  const rx = cx + i * (pad.w * 0.17);
  const lift = ((t * 28 + (i + 2) * 9) % 16);
  ctx.beginPath(); ctx.moveTo(rx, yTop - 2); ctx.lineTo(rx, yTop - 8 - lift * 0.55); ctx.stroke();
}
const grad = ctx.createLinearGradient(sx, yTop, sx, pad.y);   // 반타원 스프링 몸통
grad.addColorStop(0, '#bbf7d0'); grad.addColorStop(0.5, '#22c55e'); grad.addColorStop(1, '#15803d');
ctx.fillStyle = grad;
ctx.beginPath(); ctx.moveTo(sx, pad.y); ctx.quadraticCurveTo(cx, yTop - h * 0.55, sx + pad.w, pad.y); ctx.closePath(); ctx.fill();
ctx.strokeStyle = '#052e16'; ctx.lineWidth = 2.2; ctx.stroke();
```

**오브 `spDrawOrb(ctx, o, sx, g, px, py, U, t)`** (원작 `drawOrb` 그대로 — 10줄기 광선):
```js
const cx = px + U * 0.5, cy = py + U * 0.5;
const ox = o.x - g.scrollX, oy = o.y;
const inRange = !o.used && Math.hypot(cx - ox, cy - oy) <= (o.r + U * 0.62);
const pulseScale = 1 + (o.pulse > 0 ? Math.sin(o.pulse * Math.PI) * 0.45 : (inRange ? 0.16 : 0.06 * Math.sin(t * 6)));
ctx.save(); ctx.translate(ox, oy); ctx.scale(pulseScale, pulseScale);
ctx.globalAlpha = o.used ? 0.35 : 1;
if (!o.used) {
  const reach = o.r * (inRange ? 2.0 : 1.55);
  const glow = ctx.createRadialGradient(0, 0, o.r * 0.2, 0, 0, reach);
  glow.addColorStop(0, inRange ? 'rgba(254,240,138,0.85)' : 'rgba(253,224,71,0.45)');
  glow.addColorStop(1, 'rgba(253,224,71,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, reach, 0, Math.PI * 2); ctx.fill();
}
ctx.save(); ctx.rotate(t * (inRange ? 3.5 : 1.4));
ctx.strokeStyle = inRange ? '#fef9c3' : '#fde047'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
for (let i = 0; i < 10; i++) {
  const a = (Math.PI * 2 * i) / 10;
  ctx.beginPath(); ctx.moveTo(Math.cos(a) * o.r * 0.92, Math.sin(a) * o.r * 0.92);
  ctx.lineTo(Math.cos(a) * o.r * 1.32, Math.sin(a) * o.r * 1.32); ctx.stroke();
}
ctx.restore();
ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.82, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = '#713f12'; ctx.lineWidth = 2.2; ctx.stroke();
ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.56, 0, Math.PI * 2); ctx.fill();
ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, o.r * 0.25, 0, Math.PI * 2); ctx.fill();
ctx.restore();
```

**코인 — C안 햇살 링 메달 (`spDrawCoins` 교체, `neon-spike.js` 88~105)**

- 판정·점수·`sparkle`·`pop` 사운드·`g.collected`·`SP_MAX_COINS` 는 그대로. 그리기만 교체.
- 반지름 `r = g.U * 0.32 * (1 + Math.sin(t * 5 + c.x) * 0.06)` 유지(작은 화면에서 지름 ≈27px). 화면 밖 컬(`x < -24 || x > g.w + 24`)은 `r * 1.6` 여유로.
- `ctx.save(); ctx.translate(x, y);` 후 **모든 좌표·굵기를 `r` 배수**로. 색은 아래 그대로.

1. **방사형 후광** (r × 1.34, 가산 느낌):
   - `rgba(255,140,0,·)` 반지름 `r*1.34`: stop `0` α0 → `0.55` α.06 → `0.71` α.24 → `0.80` α.29 → `0.90` α.11 → `1` α0
   - `rgba(255,192,36,·)` 반지름 `r*1.15`: stop `0`~`0.70` α0 → `0.86` α.20 → `0.94` α.07 → `1` α0
2. **허니 골드 필드** (동전 판): 원 `r*0.99` 클립 후 방사형(중심 0,0 → `r*1.06`): `0` `#fff3c4` · `.22` `#fde68a` · `.50` `#fbbf24` · `.78` `#f59e0b` · `1.00` `#d97706`.
3. **따뜻한 골드 림 + 베벨**: 안뉼러스 `0.775r`~`0.99r` (바깥 원 시계방향 + 안쪽 원 반시계 + `'evenodd'` fill)에 선형 그라디언트 `(-0.75r,-0.9r)→(+0.75r,+0.9r)`: `0` `#fffbe6` · `.24` `#fde68a` · `.52` `#fbbf24` · `.78` `#d97706` · `1.00` `#92400e`.
   - 베벨 하이라이트 아크: 반지름 `0.895r`, 각 `196°`→`286°`(라디안 변환), `rgba(255,252,235,0.73)`, 굵기 `0.030r`
   - 베벨 섀도 아크: 반지름 `0.875r`, 각 `16°`→`106°`, `rgba(120,53,15,0.45)`, 굵기 `0.030r`
   - 바깥 테두리 원 `r`: `#713f12`, 굵기 `0.059r` · 안쪽 테두리 원 `0.775r`: `#78350f`, 굵기 `0.030r`
4. **이중 동심원**: 원 `0.635r` `rgba(255,247,214,0.92)` 굵기 `0.030r` · 원 `0.545r` `rgba(255,247,214,0.43)` 굵기 `0.016r`
5. **빛나는 코어**: 방사형(반지름 `0.50r`): `0` `rgba(255,255,255,1)` · `.26` `rgba(255,251,235,0.94)` · `.58` `rgba(254,240,138,0.59)` · `1` `rgba(253,224,71,0)`. 그 위 흰 점 `0.195r` `#fff` · 흰 링 `0.285r` `rgba(255,255,255,0.55)` 굵기 `0.023r`.
- `ctx.restore()`.
- **코인(메달)과 오브(10줄기 광선)는 다른 물건** — 오브는 탭 더블점프, 코인은 닿으면 +1. C안은 광선이 없어 오브와 헷갈리지 않음.
- 성능: 화면에 보이는 코인만 그리고(기존 컬), 코인당 그라디언트는 3~4개(후광·필드·림·코어) — 8초 판에 화면 동시 표시 5~6개 수준이라 문제 없음. 필요하면 `r`·시간을 키로 캐시해도 되지만 필수 아님.

---

### [2] 테스트 창: 예고 배너 숨김 + 아바타 세팅 (`js/home-tools.js`, `js/minigames-v2.js`)

**① 예고 배너 가림 해결** — `js/home-tools.js` `run()`(72~83행)에서 미니게임 시작 호출을 `window.__qkNoMiniBanner` 로 감쌈:
```js
const prevBanner = window.__qkNoMiniBanner;
window.__qkNoMiniBanner = true;
try {
  if (poop) startPoopGame(S.room, meta, {}, 0, 'test' + now);
  else startSpikeGame(S.room, meta, {}, 0, 'test' + now);
} finally {
  window.__qkNoMiniBanner = prevBanner;
}
```
`miniBanner()` 는 `startPoopGame`(15행)·`startSpikeGame`(199행) 안에서 동기 호출되므로 try/finally 즉시 원복해도 충분. `js/v23.js` 490~494행의 기존 패턴과 동일.

**② 똥피하기 동그라미(`?`) 해결** — 테스트 창에서 `S.avatar`·`S.name` 을 세팅하고 종료 시 원복:
- `saved`(68행)에 `avatar: S.avatar, name: S.name` 추가.
- `run(kind)` 안, `S.playerId = 'test'` 옆에:
  ```js
  const avMod = AV();
  S.avatar = (avMod && avMod.randomAvatar) ? avMod.randomAvatar() : null;
  S.name = '테스트';
  ```
  (`AV().randomAvatar()` 는 v2 레이어 아바타 문자열. `S.avatar` 가 있으면 `avatarBadgeHTML(S.avatar, '', 52)` → 아바타 표시, `?` 배지 없음)
- `close`(84~87행)에서 `S.avatar = saved.avatar; S.name = saved.name;` 도 원복.
- **안전망**: `js/minigames-v2.js` `startPoopGame` 13행을
  ```js
  const av = S.avatar || playerAvatarOf(S.room, S.playerId) || (AV() && AV().randomAvatar && AV().randomAvatar()) || null;
  ```
  로 바꾸고 `avatarBadgeHTML(av, av ? '' : S.name, 52)` (실제 학생은 입장 때 `S.avatar` 세팅 — `js/student.js:348` — 이라 영향 없음).
- 아바타 크기는 52px 유지(머리 💩 얹을 여유 충분). `avatarBadgeHTML`·`avatars.js`·`assets/avatars/` 는 건드리지 않음.

---

### [3] 「똥피하기」 맞았을 때 3단 피드백 (`js/minigames-v2.js` `startPoopGame` + `style.css`)

DOM 골격·결과 형식(`finishLaserGame` payload: `key, dodged, hit, shield, at, name`)·`g.hit/g.dodged/g.shield/g.shieldUsed`·`LASER_TOTAL_MS(8000)`·`startMiniCountdown` 은 그대로. **이름 주의**: 기존 `slowUntil` 은 🌈 아이템의 **낙하 속도 0.5배 3초**(62행) 용 → 건드리지 말고, 이동 둔화는 **`g.slowMoveUntil`** 로 분리.

**0) 마크업 (12~13행)** — `#dd-me` 안에 `.dd-hats`, `#dd-stage` 안에 `.dd-floor`·`#dd-piles` 추가:
```html
<div class="dd-stage" id="dd-stage">
  <div class="dd-robot">…</div>
  <div class="dd-me" id="dd-me"><span class="dd-hats" id="dd-hats"></span>…avatarBadgeHTML…</div>
  <div class="dd-floor" aria-hidden="true"></div>
  <div class="dd-piles" id="dd-piles" aria-hidden="true"></div>
  <b class="dd-info" id="dd-info"></b>
</div>
```
> `#dd-piles` 는 `.dd-floor` 안이 아니라 **`.dd-stage` 의 직접 자식**으로 둡니다. `.dd-pile` 의 `bottom: calc(10% - 3px + Npx)` 백분율이 스테이지 높이 기준이어야 바닥선(90%)에 맞습니다(`.dd-floor` 높이 10% 안에 넣으면 10%가 1%로 계산됨). `.dd-piles { position:absolute; inset:0; pointer-events:none; }`

**1) 1.5초 이동 0.5배** (`g.slowMoveUntil`, `now` = `requestAnimationFrame` 시각 ms)
- `g` 초기화에 `slowMoveUntil: 0, lastHitAt: 0` 추가.
- 루프: `const mv = now < g.slowMoveUntil ? 0.5 : 1;` → 키보드 이동 `g.x = clamp(g.x + g.dir * 75 * dt * mv, 6, 94);` (44행).
- 드래그(`point`, 48~52행): `const mv = performance.now() < g.slowMoveUntil ? 0.5 : 1;` → `g.x = clamp(g.x + (e.clientX - lastX) / stage.clientWidth * 100 * mv, 6, 94);`
- 표시: `me.classList.toggle('slowed', now < g.slowMoveUntil);` + `info.textContent` 뒤에 남은 시간 `🐢`:
  ```js
  const left = g.slowMoveUntil - now;
  info.textContent = (g.shield ? '☂️ ' : '') + '맞음 ' + g.hit + '/3' +
    (left > 0 ? ' · 🐢 ' + (left / 1000).toFixed(1) + 's' : '');
  ```
- CSS: `.dd-me.slowed { filter: grayscale(.25) brightness(.92) drop-shadow(0 0 10px #60a5fa); }`
- `3/3` 이면 `info.classList.toggle('full', g.hit >= 3)` + `.dd-info.full { background: #fee2e2; color: #b91c1c; }`

**2) 머리에 💩 1~3개 (맞은 횟수만큼 누적)** — `#dd-me` 가 `style.left` 로 움직이면 자식 모자도 자동으로 따라옴.
- 맞을 때: `if (hats.childElementCount < 3) { const s = document.createElement('span'); s.className = 'dd-hat'; s.textContent = '💩'; hats.appendChild(s); }`
- CSS:
```css
.dd-hats { position: absolute; left: 50%; bottom: 100%; transform: translateX(-50%); width: 0; height: 0; pointer-events: none; }
.dd-hat { position: absolute; left: 0; bottom: 0; font-size: 22px; line-height: 1; transform-origin: 50% 100%;
  transform: translate(var(--tx), var(--ty)) rotate(var(--rot, 0deg));
  animation: ddHatWob 1.05s ease-in-out infinite; filter: drop-shadow(0 2px 2px rgba(0,0,0,.3)); }
.dd-hat:nth-child(1) { --tx: -58%; --ty: -6px;  --rot: -12deg; }
.dd-hat:nth-child(2) { --tx: -28%; --ty: -20px; --rot: 8deg;   font-size: 20px; animation-delay: .16s; }
.dd-hat:nth-child(3) { --tx: -78%; --ty: -30px; --rot: -20deg; font-size: 18px; animation-delay: .32s; }
@keyframes ddHatWob {
  0%, 100% { transform: translate(var(--tx), var(--ty)) rotate(calc(var(--rot, 0deg) - 7deg)); }
  50%      { transform: translate(var(--tx), calc(var(--ty) - 2px)) rotate(calc(var(--rot, 0deg) + 7deg)); }
}
```
> 구형 크로미움 호환 때문에 개별 속성 `rotate:`/`translate:` 대신 `--tx`/`--ty`/`--rot` 변수 + `transform` 조합으로 적었습니다(키프레임에서 `var()` 는 상속·계산됨).

**3) 바닥(10%) + 떨어진 똥 납작하게 쌓임**
- CSS:
```css
.dd-floor { position: absolute; left: 0; right: 0; bottom: 0; height: 10%; border-top: 3px solid rgba(255,255,255,.55);
  background: linear-gradient(to bottom, rgba(0,0,0,.10), rgba(0,0,0,.18)); pointer-events: none; }
.dd-stage[data-sky="morning"] .dd-floor { border-top-color: #86efac; }
.dd-stage[data-sky="sunset"]  .dd-floor { border-top-color: #f59e0b; }
.dd-stage[data-sky="night"]   .dd-floor { border-top-color: #818cf8; }
.dd-piles { position: absolute; inset: 0; pointer-events: none; }
.dd-pile { position: absolute; font-size: 24px; line-height: 1; pointer-events: none; opacity: .95; transition: opacity .3s;
  transform: translate(-50%, 55%) scale(1.28, .55) rotate(var(--rot, 0deg)); transform-origin: 50% 100%; }
.dd-pile.out { opacity: 0; }
```
  (`[data-sky]` 는 루프에서 `morning/sunset/night` 로 바뀜 — 59행)
- 루프 필터(65~77행): 맞음 판정 `d.y > 78 && d.y < 94 && Math.abs(d.x - g.x) < 8` 은 그대로. 바닥 도달 조건을 `d.y > 100` → **`d.y >= 90`** 으로: 떨어졌으면 `d.el.remove(); addPile(d.x); return false;`. (특수 아이템 `gold/rainbow/umbrella` 는 `d.type === 'poop'` 일 때만 `addPile` — 권장)
- `addPile(x)` (`startPoopGame` 안, `pilesEl = $('#dd-piles')`):
```js
let piles = []; // { el, x }
function addPile(x) {
  const layer = piles.filter(function (p) { return Math.abs(p.x - x) < 7; }).length; // 같은 자리 누적 단수
  const el = document.createElement('span');
  el.className = 'dd-pile'; el.textContent = '💩';
  const jx = Math.random() * 8 - 4, rot = Math.random() * 30 - 15;
  el.style.left = clamp(x + jx, 4, 96) + '%';
  el.style.bottom = 'calc(10% - 3px + ' + (layer * 8) + 'px)';
  el.style.setProperty('--rot', rot.toFixed(1) + 'deg');
  el.style.fontSize = (24 - Math.min(6, layer * 2)) + 'px';
  pilesEl.appendChild(el); piles.push({ el: el, x: x });
  if (piles.length > 26) { const old = piles.shift(); old.el.classList.add('out'); setTimeout(function () { old.el.remove(); }, 350); }  // 최대 26개 FIFO
}
```
- `.dd-me { top: 86%; }` 유지(아바타 52px 아랫변 ≈ 91%, 바닥 윗선 90% → 발이 바닥에 닿는 느낌).

**4) 맞은 순간 피드백 (같이 반드시)**
- 맞음 처리부(70~75행의 `else g.hit = Math.min(3, g.hit + 1);`):
  ```js
  else { g.hit = Math.min(3, g.hit + 1); onPoopHit(now, d.x); }
  ```
  `onPoopHit(now, x)` = ① `g.slowMoveUntil = now + 1500; g.lastHitAt = now;` ② 머리 💩 추가 ③ `stage.classList.add('hit')`(리트리거 시 `remove` → `void stage.offsetWidth` → `add`) + `me.classList.add('hit')` + 220~280ms 뒤 해제 ④ `audio.sfx('wrong')`.
- CSS:
```css
.dd-stage.hit::after { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(circle, transparent 55%, rgba(239,68,68,.38)); }
@keyframes ddMeHit { 0%, 100% { transform: translate(-50%, -50%); }
  20% { transform: translate(-58%, -50%) rotate(-8deg); } 40% { transform: translate(-42%, -50%) rotate(8deg); }
  60% { transform: translate(-54%, -50%); } 80% { transform: translate(-46%, -50%); } }
.dd-me.hit { animation: ddMeHit .28s; }
```
- `audio.sfx('wrong')` 는 `js/audio.js:290` 에 이미 있음(교사 테스트에서 사운드 레벨 0 이면 무음 — 문제없음).

**바뀌는 결과/기록: 없음.** `g.hit`·`g.dodged`·`g.shield`·`g.shieldUsed` 만 그대로 사용 → `finishLaserGame()`(race-mode.js 1149~)·`laserResultString`(firebase-sync.js 51~) 무변경. 플레이 중 연출만 추가.

---

### [4] 버전 표기 `2.5.1`

- `js/utils.js:17` `APP_VERSION = '2.5.1'`
- `index.html:7` `<meta name="quizkiz-version" content="2.5.1">`
- `index.html:13` `<body ... data-app-version="2.5.1">`
- `index.html:93` `.soon-badge` 문구 (예: `🆕 v2.5.1 — 원작 3요소 복원 · 똥피하기 3단 피드백`)

---

## 3. 보호 파일 & 패치 제출 규칙

- **절대 수정 금지 (보호 파일)**:
  - `quizzes/*.json` (전부) · `quizzes/index.json` (현재 **24개**)
  - `assets/avatars/*` (모든 하위 폴더 포함 — `robot-default.webp`, `v2/` 등)
  - `avatars.js`
- 이번 패치에서 건드리지 않는 것: 비행기·웨이브·화살표 모드 로직, 결과 저장 형식(`c|…`, `mini/l…`), `SP_MAX_COINS(30)`, `LASER_TOTAL_MS(8000)`, `finishLaserGame`·`laserResultString`, 챌린지/퀴즈·교사 홈 흐름, `js/utils.js` 의 `avatarBadgeHTML`, `index.html` 스크립트 순서(새 js 파일 없음).
- **패치 제출 (Claude = GitHub 직접 푸시 금지)**:
  - `.patch` + 같은 이름의 `.md` 메모를 Google Drive **`Projects/Quizkiz/patches/`** 에 업로드 — 예: `quizkiz-v2.5.1.patch` + `quizkiz-v2.5.1.md`.
  - `.patch` 기준: 코드 커밋 `2392859`(또는 문서 커밋 `c1e71fb`). 문서 커밋은 `HANDOFF_V251.md`·`STATUS.md` 만 건드리므로 어느 쪽 기준이어도 `git am` 됩니다. 형식은 `git format-patch` 또는 `git diff`.
  - 같은 이름 `.md` 메모에 아래 세 제목을 **그대로**:
    `## 완료 항목` / `## 미완료 항목` / `## 다음 요청(피클 피드백)`
- 피클의 **30분 주기 0토큰 감시**가 자동 검증(`git am` → QuickJS 구문 검사 → 보호 파일 무변경 확인 → 푸시 → `STATUS.md` 갱신)합니다.
- 한 커밋으로 내도, 항목별 여러 커밋으로 내도 됩니다. 빠진 항목은 `.md` 의 `## 미완료 항목` 에 반드시 적어 주세요. 막힌 점·질문은 `## 다음 요청(피클 피드백)` 에.

---

## 4. 완료 체크리스트 (Claude 자가 확인용)

- [ ] 테스트 창 「가시를 피해서」: `다음 게임: …` 배너가 캔버스를 가리지 않음. 8초 안에 5~6청크(벽·부스터·오브가 실제로 보임). 코인은 C안 메달(광선 없음), 오브는 10줄기 광선(탭 범위에서 밝아짐).
- [ ] 벽: 윗면 착지(서서 달리기·점프 가능) / 옆면 충돌 시 `쨍그랑! 벽에 부딪혔어요!` 스턴. 벽 위 가시도 충돌·렌더.
- [ ] 부스터: 닿으면 초록 파티클 + `spring` 소리 + 점프 높이 +50%, 한 번만. 벽 위 부스터 → 더 높은 벽 도달.
- [ ] 오브: 공중에서 탭해야 2차 점프(닿기만 하면 안 됨), `used` 후 반투명(0.35).
- [ ] 똥피하기 테스트 창: 연두색 `?` 동그라미 대신 랜덤 아바타. 테스트 종료 후 교사 `S.avatar/S.name` 원복.
- [ ] 똥피하기 맞음: 1.5초 이동 0.5배(키보드·드래그 모두) + `🐢 x.xs` + `.slowed` / 머리 💩 1→2→3개 흔들림 / 레드 비네트 220ms + 캐릭터 흔들림 + `wrong` 소리 / 3/3 빨간 배지.
- [ ] 똥피하기 바닥: 높이 10%(윗선 90%), 떨어진 똥이 납작하게(1.28×0.55, 회전 ±15°) 쌓이고 같은 자리 ±7% 면 8px씩 위로, 총 26개 FIFO. 🌈 낙하 감속(`slowUntil`)은 예전처럼 3초.
- [ ] 결과 형식·`g.hit` 기록 무변경. QuickJS 구문 오류 0건. 보호 파일(`quizzes/*.json`, `quizzes/index.json`, `assets/avatars/*`, `avatars.js`) 무변경. 버전 표기 4곳 `2.5.1`.

---

## 5. 참고

- 이 문서의 수치는 2026-12-28 v2.5.0(`2392859`) 코드와 원작 「가시를 피해서」 토큰을 기준으로 정리한 값입니다. 시안 이미지(`downloads/quizkiz-coin-sunburst-options.png`)·원작 소스는 저장소에 없으므로 **이 문서에 적힌 값이 구현 기준**입니다.
- 열린 GitHub Issue 0개 — v2.5.1은 새 이슈 없이 이 문서가 스펙 원본입니다.
