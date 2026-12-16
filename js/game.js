/* 산타의 집 지키기 — 게임 엔진 (좌표는 모두 1920x1080 논리 해상도) */
(() => {
'use strict';

const L = window.LAYOUT, DEF = window.DEFENSES, ORDER = window.DEFENSE_ORDER;
const TH = window.THIEVES, QUIZ = window.QUIZ, A = window.ASSETS;
const W = L.W, H = L.H, Y1 = L.Y1, Y2 = L.Y2, Y3 = L.Y3, YB = L.YB, GRAV = 2200;
const X0 = L.world.x0, X1 = L.world.x1, WW = X1 - X0, HB = L.world.bottom, AY = L.view.anchorY;   // 월드 범위, 카메라 기준 높이
const UP = window.SANTA_UP, CLONE = window.CLONE, NIGHTS = window.NIGHTS, SLOT_NAMES = window.SLOT_NAMES;
const MODES = window.MODES, LAST = window.LAST_NIGHT, MID_FROM = window.MID_FROM, MIDS = window.MID_BOSSES, SCORE = window.SCORE, CATS = window.DEF_CATS;
const SFX = window.SFX || { play() {}, music() {}, toggle() { return false; }, unlock() {} };
const TS = 0.62;                       // 캐릭터 기본 배율 (서 있는 키 약 84px)
const CLICK_DMG = 6, CLICK_CD = 0.28;
const QUIZ_EVERY = 3, QUIZ_MID = 2;       // 3의 배수인 밤을 넘기면 퀴즈 · 3으로 나눠 2가 남는 밤(2, 5, 8 …)에는 밤 도중에도 퀴즈

const $ = s => document.querySelector(s);
const cv = $('#cv'), ctx = cv.getContext('2d');
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const slotById = {}, entrySlot = {};
L.slots.forEach(s => { slotById[s.id] = s; if (s.type === 'entry') entrySlot[s.entry] = s.id; });
const roofEntry = s => s.type === 'entry' && L.entries[s.entry].y < 300;

const S = {
  phase: 'title',            // title | build | wave | clear | quiz | over
  mode: 'easy', score: 0, earned: 0, quizOk: 0, element: null, tab: CATS[0].id, keys: [], mid: null,
  stage: 0, cookies: 0, gifts: 0, ousted: 0,
  thieves: [], shots: [], fx: [], placed: {},
  queue: [], waveT: 0, waveTotal: 0, autoStart: 0, clearT: 0, bonus: 0,
  selected: null, santaCd: 0, santaThrow: 0, santaAim: 1, santaMood: 0, santaMoodKind: 'cheer', hover: null,
  time: 0, speed: 1, speedK: 1, shake: 0, flashRed: 0,
  mouse: { x: 0, y: 0 }, scr: { x: W / 2, y: H / 2 }, over: false, drag: null, usedQuiz: [], quizAt: 0, quizOn: false,
  unlocked: {}, up: { power: 0, speed: 0, ice: 0, fire: 0, auto: 0 }, night: null, trains: [], hot: null, met: {}, upg: null,
  autoT: 0, clones: 0, streak: 0, cloneT: 0, cloneCd: 0, cloneThrow: 0, cloneAim: 1,
  debug: /[?&]debug/.test(location.search)
};

/* ───────── 화면 맞춤 ───────── */
const stageEl = $('#stage');
const viewport = window.visualViewport;
let fitK = 1;                                                               // 무대 1px이 실제 화면에서 몇 px인가 (10인치 태블릿은 0.5~0.7)
const fullRender = /[?&](full|blockout)\b/.test(location.search);
let canvasScale = 1, backgroundReady = false, gameReady = false;
// 휴대폰처럼 무대가 많이 줄어드는 화면에서는 HUD · 도구 모음 · 안내창만 따로 키운다 (--ui, 도구 모음은 무대 폭에 맞춰 --pal)
let uiK = 1;
function fitPalette() {
  const p = document.getElementById('palette'), w = p ? p.offsetWidth : 0;
  const k = uiK > 1.05 ? uiK : 1;                                           // 큰 화면에서는 키우지 않고, 무대 폭을 넘을 때만 줄인다
  stageEl.style.setProperty('--pal', w ? Math.min(k, (W - 20) / w).toFixed(3) : k);
}
const hudBottom = () => 84 * uiK;                                           // HUD 아랫선 (무대 px)
const palTop = () => { const p = document.getElementById('palette'); return H - 10 - (p ? p.offsetHeight : 126) * (parseFloat(stageEl.style.getPropertyValue('--pal')) || 1); };
function fit() {
  const root = getComputedStyle(document.documentElement);
  const safe = side => parseFloat(root.getPropertyValue('--safe-' + side)) || 0;
  const left = safe('left'), right = safe('right'), top = safe('top'), bottom = safe('bottom');
  const vw = Math.max(1, (viewport?.width || innerWidth) - left - right);
  const vh = Math.max(1, (viewport?.height || innerHeight) - top - bottom);
  const s = fitK = Math.min(vw / W, vh / H);
  stageEl.style.left = (viewport?.offsetLeft || 0) + left + vw / 2 + 'px';
  stageEl.style.top = (viewport?.offsetTop || 0) + top + vh / 2 + 'px';
  stageEl.style.transform = `translate(-50%,-50%) scale(${s})`;
  canvasScale = fullRender ? 1 : Math.min(1, s * Math.min(devicePixelRatio || 1, 1.5));
  uiK = Math.max(1, Math.min(1.6, 0.56 / s));
  stageEl.style.setProperty('--ui', uiK.toFixed(3));
  stageEl.style.setProperty('--modal-ui', Math.min(uiK, 1.35).toFixed(3));
  document.body.classList.toggle('compact', uiK > 1.05);
  fitPalette();
  if (S.upg) placeUpg();
  if (backgroundReady && !gameReady) drawLoadingScene();
}
function sizeCanvasForDraw() {
  // 크기를 바꾸면 그림이 지워지므로 실제로 그리는 프레임에만 반영한다.
  const width = Math.max(1, Math.round(W * canvasScale)), height = Math.max(1, Math.round(H * canvasScale));
  if (cv.width !== width || cv.height !== height) { cv.width = width; cv.height = height; }
}
let fitFrame = 0;
function scheduleFit() {
  if (fitFrame) return;
  fitFrame = requestAnimationFrame(() => { fitFrame = 0; fit(); });
}
// 브라우저가 사용자 입력을 요구하므로 첫 클릭에서만 요청한다. 나간 뒤에는 다시 강제하지 않는다.
document.addEventListener('click', async () => {
  const root = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement ||
      navigator.standalone || matchMedia('(display-mode: standalone)').matches) return;
  try {
    if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
    else root.webkitRequestFullscreen?.();
  } catch { /* 전체화면이 차단돼도 현재 창에서 계속 플레이한다. */ }
}, { once: true });
document.addEventListener('fullscreenchange', scheduleFit);
document.addEventListener('webkitfullscreenchange', scheduleFit);
addEventListener('resize', scheduleFit);
addEventListener('pageshow', restoreView);
viewport?.addEventListener('resize', scheduleFit);
viewport?.addEventListener('scroll', scheduleFit);
document.addEventListener('visibilitychange', () => { if (!document.hidden) restoreView(); });
fit();
if (window.ResizeObserver) new ResizeObserver(fitPalette).observe(document.getElementById('palette'));

/* ───────── 카메라 ───────── */
// 화면 = (월드 - 카메라) × 배율.  cx = 화면 가운데에 오는 월드 x.  세로는 AY(지하실 바닥)를 붙박아 둔다.
const cam = { cx: W / 2, z: L.view.zoom, tcx: W / 2, tz: L.view.zoom };
const ZMIN = Math.max(W / WW, L.view.zooms[0]), ZMAX = 1, keys = {};
const toWorld = p => ({ x: (p.x - W / 2) / cam.z + cam.cx, y: (p.y - AY) / cam.z + AY });
const toScr = (x, y) => ({ x: W / 2 + (x - cam.cx) * cam.z, y: AY + (y - AY) * cam.z });
const onScreenX = (x, margin) => Math.abs(x - cam.cx) <= (W / 2 + S.shake) / cam.z + margin;
function applyCam(g) { g.translate(W / 2, AY); g.scale(cam.z, cam.z); g.translate(-cam.cx, -AY); }
function updCam(dt) {
  if (keys.left) cam.tcx -= 1100 * dt / cam.z;
  if (keys.right) cam.tcx += 1100 * dt / cam.z;
  cam.tz = Math.max(ZMIN, Math.min(ZMAX, cam.tz));
  const lim = z => { const half = W / 2 / z; return [X0 + half, Math.max(X0 + half, X1 - half)]; };
  let [a, b] = lim(cam.tz);
  cam.tcx = Math.max(a, Math.min(b, cam.tcx));
  const k = Math.min(1, dt * 10);
  cam.z += (cam.tz - cam.z) * k; cam.cx += (cam.tcx - cam.cx) * k;
  [a, b] = lim(cam.z);
  cam.cx = Math.max(a, Math.min(b, cam.cx));
  S.mouse = toWorld(S.scr);
}
function setZoom(z) {
  cam.tz = Math.max(ZMIN, Math.min(ZMAX, z));
  const b = $('#zoomBtn');
  if (b) b.innerHTML = '🔍<span class="lbl"> ' + (cam.tz >= 0.94 ? '크게' : cam.tz >= 0.79 ? '보통' : '넓게') + '</span>';
}

/* ───────── 그리기 도우미 ───────── */
function rr(g, x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
function line(g, x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
function poly(g, pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); }
function seeded(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

/* ───────── 배경 (이미지가 없으면 임시 그림) ───────── */
const bg = document.createElement('canvas');
bg.width = WW; bg.height = HB;
const bgx = bg.getContext('2d');
const layered = () => !!A.img.bg_house;
let bgLost = false;
bg.addEventListener('contextlost', () => { bgLost = true; });
bg.addEventListener('contextrestored', () => { bgLost = false; restoreView(); });
cv.addEventListener('contextrestored', restoreView);
const backgroundLost = () => bgLost || bgx.isContextLost?.();

function restoreView() {
  if (backgroundReady) renderBG();
  scheduleFit();
}

function drawLoadingScene() {
  if (/[?&]blockout/.test(location.search)) return;
  sizeCanvasForDraw();
  ctx.save();
  ctx.scale(cv.width / W, cv.height / H);
  drawBackdrop();
  applyCam(ctx);
  drawWorldBG();
  ctx.restore();
}

function drawWorldBG() {
  if (backgroundLost()) paintWorldBG(ctx);
  else ctx.drawImage(bg, X0, 0);
}

// 마당 소품: 눈 위 그림자 + 그림
function drawYardProps(g) {
  const put = (im, x, y, h, flip) => {
    if (!im) return;
    const w = h * im.width / im.height;
    g.save(); g.translate(x, y);
    g.fillStyle = 'rgba(40,60,125,.2)'; g.beginPath(); g.ellipse(0, -3, w * 0.5, Math.max(5, w * 0.08), 0, 0, Math.PI * 2); g.fill();
    if (flip) g.scale(-1, 1);
    g.drawImage(im, -w / 2, -h, w, h); g.restore();
  };
  for (const k of ['L', 'R']) { const F = L.fences[k]; put(A.img.yard_fence, F.x + F.w / 2, Y1 + 8, Y1 - F.top + 22, k === 'R'); }
  for (const p of L.yard || []) put(A.img['yard_' + p.key], p.x, p.y, p.h, p.flip);
}
function renderBG() {
  if (backgroundLost()) return;
  bgx.setTransform(1, 0, 0, 1, 0, 0);
  bgx.clearRect(0, 0, WW, HB);
  bgx.translate(-X0, 0);
  paintWorldBG(bgx);
}
// 배경 캐시가 복구될 때까지 같은 눈밭 · 마당 소품 · 집을 화면에 직접 그린다.
function paintWorldBG(g) {
  if (layered()) {
    const G = L.groundTop - 14;
    if (A.img.bg_ground) g.drawImage(A.img.bg_ground, X0, G, WW, HB - G);
    else { g.fillStyle = '#dfe9fb'; g.fillRect(X0, L.groundTop, WW, HB - L.groundTop); }
    g.save(); g.filter = 'blur(16px)'; g.fillStyle = 'rgba(30,50,120,.34)';        // 집이 눈 위에 드리우는 그림자
    g.beginPath(); g.ellipse(L.wallL - 40, Y1 + 18, 210, 26, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(L.wallR + 170, Y1 + 18, 330, 26, 0, 0, Math.PI * 2); g.fill();
    g.restore();
    drawYardProps(g);
    g.fillStyle = L.earth; g.fillRect(L.wallL - 28, H - 4, L.wallR - L.wallL + 56, HB - H + 4);
    g.drawImage(A.img.bg_house, 0, 0, W, H);
    return;
  }
  if (A.img.bg_scene) {                                                        // 한 장짜리 배경(예전 방식)
    g.drawImage(A.img.bg_scene, 0, 0, W, H);
    coldHearth(g);
    return;
  }
  for (const draw of [drawSky, drawFar, drawYard, drawHouse]) draw(g);
}

function drawSky(g) {
  const gr = g.createLinearGradient(0, 0, 0, Y1);
  gr.addColorStop(0, '#16245a'); gr.addColorStop(0.7, '#3a5fa8'); gr.addColorStop(1, '#6f8fcb');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const r = seeded(7);
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; circ(g, r() * W, r() * 520, 0.8 + r() * 2); g.fill(); }
  const mg = g.createRadialGradient(190, 150, 30, 190, 150, 170);
  mg.addColorStop(0, 'rgba(255,246,200,.5)'); mg.addColorStop(1, 'rgba(255,246,200,0)');
  g.fillStyle = mg; circ(g, 190, 150, 170); g.fill();
  g.fillStyle = '#fff6cf'; circ(g, 190, 150, 52); g.fill();
}
function drawFar(g) {
  g.fillStyle = '#2f4a8c';
  g.beginPath(); g.moveTo(0, 660);
  g.bezierCurveTo(300, 560, 520, 620, 760, 640); g.bezierCurveTo(1100, 560, 1500, 580, 1920, 650);
  g.lineTo(1920, Y1); g.lineTo(0, Y1); g.fill();
  const r = seeded(21);
  for (let i = 0; i < 30; i++) {
    const x = r() * W, y = 650 + r() * 60, h = 60 + r() * 80;
    g.fillStyle = '#1f3672';
    g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - h * 0.3, y); g.lineTo(x + h * 0.3, y); g.fill();
  }
}
function drawYard(g) {
  // 눈밭
  const gr = g.createLinearGradient(0, Y1 - 30, 0, H);
  gr.addColorStop(0, '#f2f7ff'); gr.addColorStop(1, '#c2d3ef');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(0, Y1 - 22); g.bezierCurveTo(200, Y1 - 36, 320, Y1 - 12, 420, Y1 - 16);
  g.lineTo(1500, Y1 - 16); g.bezierCurveTo(1640, Y1 - 12, 1780, Y1 - 36, 1920, Y1 - 24);
  g.lineTo(1920, H); g.lineTo(0, H); g.fill();
  g.fillStyle = 'rgba(140,165,215,.35)'; g.fillRect(0, Y1 - 3, W, 16);
  // 담장
  for (const k of ['L', 'R']) {
    const F = L.fences[k];
    for (let i = 0; i < 3; i++) {
      const x = F.x + i * (F.w / 3) + 1, w = F.w / 3 - 3;
      g.fillStyle = '#7a4c2c'; rr(g, x, F.top + 6, w, Y1 - F.top - 6, 3); g.fill();
      g.fillStyle = '#fff'; rr(g, x - 2, F.top, w + 4, 10, 5); g.fill();
    }
    g.fillStyle = '#5f3a20'; g.fillRect(F.x, F.top + 30, F.w, 7); g.fillRect(F.x, Y1 - 28, F.w, 7);
  }
  // 왼쪽: 사다리 + 홈통
  const [la, lb] = L.ladders.outside, [pa, pb] = L.ladders.pipe;
  g.strokeStyle = '#b9c2cf'; g.lineWidth = 8; g.lineCap = 'round'; line(g, pa.x, pa.y, pb.x, pb.y);
  g.strokeStyle = '#a8793f'; g.lineWidth = 5;
  line(g, la.x - 12, la.y, lb.x - 12, lb.y - 10); line(g, la.x + 12, la.y, lb.x + 12, lb.y - 10);
  for (let i = 1; i < 9; i++) {
    const t = i / 9, x = la.x + (lb.x - la.x) * t, y = la.y + (lb.y - la.y) * t;
    line(g, x - 12, y, x + 12, y);
  }
  // 오른쪽: 마당 나무
  const T = L.yardTree;
  g.strokeStyle = '#6b4a34'; g.lineWidth = 22; line(g, T.x, Y1, T.x, T.top - 20);
  g.lineWidth = 12; line(g, T.x, T.branchWin.y + 6, T.branchWin.x + 4, T.branchWin.y + 8);
  line(g, T.x, T.top + 8, T.branchRoof.x + 6, T.branchRoof.y + 8);
  g.fillStyle = '#e9f2ff';
  [[T.x, T.top - 50, 70], [T.x + 60, T.top - 10, 54], [T.x + 40, T.top + 70, 46], [T.x + 90, T.top + 40, 40]].forEach(c => { circ(g, c[0], c[1], c[2]); g.fill(); });
  // 지하실 덧문
  const hx = L.entries.hatch.x;
  g.fillStyle = '#5f3a20'; poly(g, [[hx - 48, Y1], [hx - 40, Y1 - 22], [hx + 40, Y1 - 22], [hx + 48, Y1]]); g.fill();
  g.fillStyle = '#8a5a34'; g.fillRect(hx - 36, Y1 - 18, 72, 5); g.fillRect(hx - 40, Y1 - 9, 80, 5);
}
function drawHouse(g) {
  const wl = L.wallL, wr = L.wallR, R = L.roof;
  // 땅속 + 지하실 벽
  g.fillStyle = '#4a3b33'; g.fillRect(wl - 30, Y1 + 10, wr - wl + 60, H - Y1);
  const [h0, h1] = L.stairs.hatch;
  g.fillStyle = '#3a2e28'; poly(g, [[h0.x - 44, Y1], [h0.x + 44, Y1], [wr + 6, h1.y + 4], [wr + 6, h1.y - 110]]); g.fill();
  // 방
  for (const rm of L.rooms) {
    if (rm.id === 'attic') continue;
    g.fillStyle = rm.color; g.fillRect(rm.x, rm.top, rm.w, rm.floor - rm.top);
    g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(rm.x, rm.floor - 46, rm.w, 46);
  }
  // 다락 (지붕 아래 삼각형)
  g.fillStyle = '#6b5240'; poly(g, [[R.eaveL.x + 40, Y3 + 20], [R.ridge.x, R.ridge.y + 26], [R.eaveR.x - 40, Y3 + 20]]); g.fill();
  // 굴뚝 기둥
  const c = L.chimney;
  g.fillStyle = '#8a4a3c'; g.fillRect(c.x, c.top, c.w, 700 - c.top);
  g.fillStyle = 'rgba(255,255,255,.08)'; for (let y = c.top + 10; y < 690; y += 24) g.fillRect(c.x, y, c.w, 3);
  g.fillStyle = '#fff'; rr(g, c.x - 6, c.top - 8, c.w + 12, 16, 8); g.fill();
  // 바닥 슬래브
  g.fillStyle = '#6b4a34';
  g.fillRect(wl, Y2, wr - wl, 20); g.fillRect(wl, Y1, wr - wl, 20); g.fillRect(520, Y3, 880, 20);
  g.fillStyle = '#5a5552'; g.fillRect(wl - 12, YB, wr - wl + 24, 18);
  // 실내 벽 (아래쪽은 문틈)
  g.fillStyle = '#8a6a4f';
  [[640, 600, Y1], [1320, 600, Y1], [760, 400, Y2], [1160, 400, Y2]].forEach(w => g.fillRect(w[0] - 5, w[1], 10, w[2] - w[1] - 112));
  // 계단
  g.strokeStyle = '#7a5a3c'; g.lineWidth = 7; g.lineCap = 'butt';
  for (const k of ['main', 'cellar', 'hatch']) {
    const [a, b] = L.stairs[k], n = 10;
    g.beginPath(); g.moveTo(a.x, a.y);
    for (let i = 1; i <= n; i++) { g.lineTo(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * (i - 1) / n); g.lineTo(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n); }
    g.stroke();
  }
  // 다락 사다리
  const [aa, ab] = L.ladders.attic;
  g.strokeStyle = '#a8793f'; g.lineWidth = 5;
  line(g, aa.x - 12, aa.y, ab.x - 12, ab.y); line(g, aa.x + 12, aa.y, ab.x + 12, ab.y);
  for (let y = aa.y + 18; y < ab.y; y += 22) line(g, aa.x - 12, y, aa.x + 12, y);
  // 벽난로
  const hx = L.hearth.x;
  g.fillStyle = '#7b3b30'; rr(g, hx - 50, Y1 - 96, 100, 96, 6); g.fill();
  g.fillStyle = '#2a1a16'; rr(g, hx - 32, Y1 - 66, 64, 66, 8); g.fill();
  g.fillStyle = '#fff5e0'; g.fillRect(hx - 58, Y1 - 104, 116, 10);
  // 선물 트리
  const tx = L.giftTree.x;
  g.fillStyle = '#6b4a34'; g.fillRect(tx - 7, Y1 - 24, 14, 24);
  g.fillStyle = '#2f8a55';
  [[150, 62], [110, 50], [70, 38]].forEach(([top, half], i) => { poly(g, [[tx, Y1 - top - 28], [tx - half, Y1 - top + 46 - i * 4], [tx + half, Y1 - top + 46 - i * 4]]); g.fill(); });
  g.fillStyle = '#ffd24a'; circ(g, tx, Y1 - 180, 9); g.fill();
  [['#e8503a', -46, 26], ['#3f7fd6', -18, 22], ['#ffd24a', 14, 24], ['#c05ad6', 42, 20]].forEach(([col, dx, s]) => {
    g.fillStyle = col; rr(g, tx + dx - s / 2, Y1 - s, s, s, 3); g.fill();
    g.fillStyle = '#fff'; g.fillRect(tx + dx - 2, Y1 - s, 4, s);
  });
  // 외벽 + 문 + 창
  g.fillStyle = '#9a5443';
  g.fillRect(wl - 12, 400, 12, Y1 - 400); g.fillRect(wr, 400, 12, Y1 - 400);
  g.fillStyle = '#6d6763'; g.fillRect(wl - 12, Y1 + 20, 12, YB - Y1); g.fillRect(wr, Y1 + 20, 12, YB - Y1);
  g.fillStyle = '#2f7a55'; g.fillRect(wl - 13, Y1 - 124, 14, 124); g.fillRect(wr - 1, Y1 - 124, 14, 124);
  g.fillStyle = '#bfe6ff'; g.fillRect(wl - 13, Y2 - 100, 14, 92); g.fillRect(wr - 1, Y2 - 100, 14, 92);
  // 지붕
  g.strokeStyle = '#3c2a3d'; g.lineWidth = 22; g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); g.moveTo(R.eaveL.x - 14, R.eaveL.y + 6); g.lineTo(R.ridge.x, R.ridge.y); g.lineTo(R.eaveR.x + 14, R.eaveR.y + 6); g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 9;
  g.beginPath(); g.moveTo(R.eaveL.x - 14, R.eaveL.y - 4); g.lineTo(R.ridge.x, R.ridge.y - 10); g.lineTo(R.eaveR.x + 14, R.eaveR.y - 4); g.stroke();
  // 천창
  const sk = L.entries.sky;
  g.save(); g.translate(sk.x, sk.y + 4); g.rotate(-Math.atan2(L.roof.eaveL.y - L.roof.ridge.y, L.roof.ridge.x - L.roof.eaveL.x));
  g.fillStyle = '#bfe6ff'; rr(g, -34, -8, 68, 16, 4); g.fill(); g.restore();
}
// 그림 속 벽난로는 불이 붙어 있다. '벽난로 불'을 설치하기 전에는 꺼진 모습으로 덮는다.
function coldHearth(g) {
  const o = L.hearthOpening;
  if (!o) return;
  g.save();
  g.fillStyle = '#21110c'; rr(g, o.x, o.y, o.w, o.h, 5); g.fill();
  const cx = o.x + o.w / 2, by = o.y + o.h;
  g.fillStyle = '#3a2418'; g.beginPath(); g.ellipse(cx, by - 4, 30, 6, 0, 0, Math.PI * 2); g.fill();      // 재
  g.lineCap = 'round';
  [[-16, -9, 14, -13], [16, -9, -12, -15], [-20, -5, 20, -5]].forEach(([x1, y1, x2, y2]) => {
    g.strokeStyle = '#1a0d08'; g.lineWidth = 11; line(g, cx + x1, by + y1, cx + x2, by + y2);
    g.strokeStyle = '#5a3a24'; g.lineWidth = 7; line(g, cx + x1, by + y1, cx + x2, by + y2);
  });
  g.restore();
}
function drawFG() {
  if (A.img.fg_over) ctx.drawImage(A.img.fg_over, 0, 0, W, H);
}
// 굴뚝 속을 지나는 도둑: 지붕 위 굴뚝은 완전히 가리고, 집 안 기둥은 비쳐 보이게 덮는다
const inChimney = th => (th.state === 'rocket' || (th.state === 'move' && th.mode === 'drop')) && Math.abs(th.x - L.hearth.x) < 10;
function drawChimneyFront() {
  const c = L.chimneyFront;
  const house = A.img.bg_house || A.img.bg_scene;
  if (!c || !house) return;
  const lost = backgroundLost(), source = lost ? house : bg;
  const x = lost ? c.x : c.x - X0, sx = lost ? house.naturalWidth / W : 1, sy = lost ? house.naturalHeight / H : 1;
  const strip = (top, height) => ctx.drawImage(source, x * sx, top * sy, c.w * sx, height * sy, c.x, top, c.w, height);
  strip(c.top, c.roof - c.top);
  ctx.globalAlpha = 0.66;
  strip(c.roof, c.bottom - c.roof);
  ctx.globalAlpha = 1;
}

/* ───────── 분위기 효과: 배경 그림 위에 덧그리는 빛·연기·눈 ───────── */
const AMB = L.ambient || {};
const glowCache = {};
// 부드러운 빛 덩어리. 색마다 한 장씩 만들어 두고 크기·투명도만 바꿔 찍는다.
function glow(g, x, y, r, rgb, a) {
  let c = glowCache[rgb];
  if (!c) {
    c = glowCache[rgb] = document.createElement('canvas'); c.width = c.height = 128;
    const cg = c.getContext('2d'), gr = cg.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.3, `rgba(${rgb},.38)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    cg.fillStyle = gr; cg.fillRect(0, 0, 128, 128);
  }
  g.globalAlpha = Math.max(0, Math.min(1, a)); g.drawImage(c, x - r, y - r, r * 2, r * 2);
}
const insideHouse = (x, y) => x > L.roof.eaveL.x - 30 && x < L.roof.eaveR.x + 30 && y > L.roofY(x) - 24;
const stars = [], treeLights = [], eaveLights = [];
(() => {
  const rnd = seeded(20261224);
  while (stars.length < 80) {                                              // 화면 좌표 (하늘 레이어 위)
    const x = rnd() * (W + 60) - 30, y = rnd() * 560;
    if (AMB.moon && Math.hypot(x - AMB.moon.x, y - AMB.moon.y) < AMB.moon.r * 1.25) continue;
    stars.push({ x, y, v: 0.6 + rnd() * 1.6, p: rnd() * 6.28 });
  }
  const T = AMB.tree, colors = ['255,96,80', '255,214,96', '120,205,255', '140,255,160'];
  if (T) for (let i = 0; i < 18; i++) {
    const v = 0.12 + rnd() * 0.85, y = T.top + v * (T.bottom - T.top), half = v * T.half;
    treeLights.push({ x: T.x + (rnd() * 2 - 1) * half, y, c: colors[i % 4], p: rnd() * 6.28, v: 2 + rnd() * 2.5 });
  }
  const R = L.roof, off = AMB.eaveOffset;
  if (off) for (let i = 0; i < 2; i++) {
    const e = i ? R.eaveR : R.eaveL;
    for (let u = 0.04; u < 0.97; u += 0.05) {
      const x = e.x + (R.ridge.x - e.x) * u;
      eaveLights.push({ x, y: L.roofY(x) + off, i: eaveLights.length });
    }
  }
})();
// 네 갈래 별빛: 끝이 가늘어지는 마름모 두 개
function sparkle(g, x, y, r, a) {
  g.globalAlpha = a; g.fillStyle = '#fff';
  const w = Math.max(0.8, r * 0.16);
  poly(g, [[x - r, y], [x, y - w], [x + r, y], [x, y + w]]); g.fill();
  poly(g, [[x, y - r], [x + w, y], [x, y + r], [x - w, y]]); g.fill();
}
// 하늘 · 먼 산 · 중간 숲: 카메라가 움직여도 조금씩만 따라와서 멀리 있는 것처럼 보인다 (화면 좌표)
function drawBackdrop() {
  const par = cam.cx - W / 2, hz = AY + (L.groundTop - AY) * cam.z, t = S.time;      // hz = 지평선의 화면 높이
  ctx.fillStyle = '#132052'; ctx.fillRect(0, 0, W, H);
  if (!layered()) return;
  if (A.img.bg_sky) ctx.drawImage(A.img.bg_sky, -40 - par * 0.03, -45, 2000, 1125);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const m = AMB.moon;
  if (m) glow(ctx, m.x - par * 0.03, m.y, m.r * (1.95 + Math.sin(t * 0.6) * 0.1), '255,240,190', 0.2);
  for (const s of stars) {
    const k = Math.sin(t * s.v + s.p);
    if (k > 0.8) { const a = (k - 0.8) * 5, x = s.x - par * 0.03; glow(ctx, x, s.y, 5 + a * 4, '220,235,255', a * 0.5); sparkle(ctx, x, s.y, 2 + a * 5, a * 0.85); }
  }
  ctx.restore();
  const far = A.img.bg_far;
  if (far) { const w = 2100, h = w * far.height / far.width; ctx.drawImage(far, W / 2 - w / 2 - par * 0.1, hz + 30 - h, w, h); }
  let gr = ctx.createLinearGradient(0, hz - 340, 0, hz);                               // 먼 산을 감싸는 푸른 안개
  gr.addColorStop(0, 'rgba(96,128,210,0)'); gr.addColorStop(1, 'rgba(96,128,210,.5)');
  ctx.fillStyle = gr; ctx.fillRect(0, hz - 340, W, 350);
  const mid = A.img.bg_mid;
  if (mid) {                                                                           // 두 장을 거울처럼 이어 붙인다(이음매는 집 뒤)
    const w = 1170, h = w * mid.height / mid.width, x = W / 2 - w - par * 0.28, y = hz + 46 - h;
    ctx.drawImage(mid, x, y, w, h);
    ctx.save(); ctx.translate(x + 2 * w, y); ctx.scale(-1, 1); ctx.drawImage(mid, 0, 0, w, h); ctx.restore();
  }
  gr = ctx.createLinearGradient(0, hz - 120, 0, hz + 12);
  gr.addColorStop(0, 'rgba(176,200,245,0)'); gr.addColorStop(1, 'rgba(176,200,245,.36)');
  ctx.fillStyle = gr; ctx.fillRect(0, hz - 120, W, 136);
}
// 카메라 바로 앞의 나뭇가지와 덤불: 월드보다 빨리 밀려서 가까이 있는 것처럼 보인다 (화면 좌표)
function drawFore() {
  const par = (cam.cx - W / 2) * 1.3 * cam.z;
  for (const p of L.fore || []) {
    const im = A.img['fore_' + p.key];
    if (!im) continue;
    const w = p.h * im.width / im.height, x = p.x - par - w / 2;
    if (x < W && x + w > 0) ctx.drawImage(im, x, p.top ? p.y : p.y - p.h, w, p.h);
  }
}
// 정전의 밤에는 전등이 꺼진다
const powerOn = () => !((S.night === 'dark'||S.night==='fog') && (S.phase === 'wave' || S.phase === 'clear'));
// 인물보다 뒤에 깔리는 빛 (월드 좌표)
function drawAmbient() {
  if (!(layered() || A.img.bg_scene) || !AMB.lamps) return;
  const t = S.time;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (powerOn()) {
    AMB.lamps.forEach((l, i) => {                                          // 전등·랜턴: 살짝 일렁인다
      const f = 0.84 + 0.1 * Math.sin(t * 6.1 + i * 1.7) + 0.06 * Math.sin(t * 14.3 + i * 0.9);
      glow(ctx, l[0], l[1], (l[2] || 80) * (0.9 + 0.1 * f), '255,190,100', 0.24 * f);
    });
    for (const p of L.yard || []) if (p.glow) glow(ctx, p.x, p.y - p.h * p.glow, 105, '255,200,110', 0.42 + 0.05 * Math.sin(t * 5));
    for (const p of treeLights) glow(ctx, p.x, p.y, 11, p.c, 0.2 + 0.8 * Math.max(0, Math.sin(t * p.v + p.p)));
    for (const p of eaveLights) glow(ctx, p.x, p.y, 13, '255,210,120', 0.12 + 0.6 * Math.max(0, Math.sin(t * 2.4 - p.i * 0.75)));
  }
  if (S.placed.HEARTH && S.placed.HEARTH.key === 'fire') {                // 벽난로가 타는 밤
    const f = 0.8 + 0.2 * Math.sin(t * 11) * Math.sin(t * 7.3);
    glow(ctx, L.hearth.x, L.hearth.y - 34, 170, '255,140,60', 0.34 * f);
  }
  ctx.restore();
}
// 마당 눈 위의 발자국
const prints = [];
function updPrints(dt) {
  for (const th of S.thieves) {
    if (th.state !== 'move' || th.mode !== 'walk' || th.y !== Y1 || (th.x > L.wallL - 10 && th.x < L.wallR + 10)) continue;
    if (Math.abs(th.x - (th.lastPrint === undefined ? -999 : th.lastPrint)) > 17 * th.t.size) {
      th.lastPrint = th.x; th.printSide = !th.printSide;
      prints.push({ x: th.x - th.dir * 10, y: th.y + th.depth + (th.printSide ? 2 : 6), life: 9, s: th.t.size });
    }
  }
  for (const p of prints) p.life -= dt;
  while (prints.length && prints[0].life <= 0) prints.shift();
  if (prints.length > 400) prints.splice(0, prints.length - 400);
}
function drawPrints() {
  ctx.fillStyle = '#5b76b0';
  for (const p of prints) {
    if (!onScreenX(p.x, 6 * p.s)) continue;
    ctx.globalAlpha = Math.min(0.4, p.life * 0.12);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 6 * p.s, 2.4 * p.s, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
// 굴뚝 연기: 벽난로에 불을 붙인 밤에 피어오른다
const smoke = [];
let smokeT = 0;
function drawSmoke(dt) {
  const lit = S.placed.HEARTH && S.placed.HEARTH.key === 'fire';
  smokeT -= dt;
  if (lit && smokeT <= 0) {
    smokeT = 0.16;
    smoke.push({ x: L.hearth.x + rand(-10, 10), y: L.chimney.top - 6, r: rand(9, 14), vx: rand(6, 22), vy: -rand(34, 52), life: 3.4, max: 3.4 });
  }
  for (const p of smoke) { p.life -= dt; p.x += (p.vx + Math.sin(S.time + p.y * 0.02) * 10) * dt; p.y += p.vy * dt; p.r += 13 * dt; }
  while (smoke.length && smoke[0].life <= 0) smoke.shift();
  ctx.fillStyle = '#dfe6f2';
  for (const p of smoke) { ctx.globalAlpha = 0.3 * Math.min(1, p.life / p.max * 1.6) * Math.min(1, (p.max - p.life) * 3); circ(ctx, p.x, p.y, p.r); ctx.fill(); }
  ctx.globalAlpha = 1;
}
// 눈: 멀리(작고 느림)부터 가까이(크고 빠름)까지 세 겹, 바람에 따라 쏠린다 (화면 좌표)
const flakes = [];
[[150, 1.2, 2.2, 30, 60, 0.55], [130, 2, 3.4, 55, 105, 0.8], [30, 3.4, 5, 120, 190, 0.42]].forEach(([n, r0, r1, v0, v1, a], layer) => {
  for (let i = 0; i < n; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: rand(r0, r1), v: rand(v0, v1), p: Math.random() * 6, a, layer, k: Math.random() });
});
for (let i = 0; i < 300; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: rand(1.4, 3), v: rand(70, 150), p: Math.random() * 6, a: 0.7, layer: i % 3, k: 2 });   // 눈보라 치는 밤에만 내리는 눈
let snowCam = cam.cx;
function drawSnow(dt) {
  const stormy = S.night === 'storm' && S.phase !== 'title';
  const wind = (18 + Math.sin(S.time * 0.21) * 30 + Math.sin(S.time * 0.07) * 20) * (stormy ? 2.5 : 1) + (stormy ? 230 : 0);   // 바람이 천천히 바뀐다
  const amount = stormy ? 2 : Math.min(0.6, 0.3 + S.stage * 0.03);                     // 밤이 깊을수록 눈발이 굵어진다
  if (stormy) { ctx.fillStyle = 'rgba(190,210,245,.17)'; ctx.fillRect(0, 0, W, H); }      // 눈보라로 뿌옇다
  const gy = AY + (Y1 + 4 - AY) * cam.z, pan = (cam.cx - snowCam) * cam.z;
  snowCam = cam.cx;
  ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.lineCap = 'round';
  const batches = new Map();
  for (const f of flakes) {
    f.y += f.v * dt * (stormy ? 1.6 : 1); f.p += dt;
    f.x += (Math.sin(f.p) * 18 + wind * (0.4 + f.layer * 0.4)) * dt - pan * (0.45 + f.layer * 0.4);
    if (f.y > (f.layer === 2 ? H : gy)) { f.y = -8; f.x = Math.random() * W; }
    if (f.x > W + 8) f.x -= W + 14; else if (f.x < -8) f.x += W + 14;
    if (f.k > amount) continue;
    const w = toWorld(f);
    if (insideHouse(w.x, w.y) && w.x > L.wallL - 20 && w.x < L.wallR + 20) continue;   // 집 안에는 눈이 내리지 않는다
    if (f.layer === 2 && w.y > Y1 && w.x > L.wallL - 40 && w.x < L.hatchEdge) continue;  // 지하 단면 앞도 건너뛴다
    const width = stormy ? Math.round(f.r * 1.5) : 0, key = f.a * 100 + width * 100;
    let batch = batches.get(key);
    if (!batch) { batch = { alpha: f.a, width, path: new Path2D() }; batches.set(key, batch); }
    const p = batch.path;
    if (stormy) {
      p.moveTo(f.x, f.y);
      p.lineTo(f.x - wind * (0.4 + f.layer * 0.4) * 0.06, f.y - f.v * 0.08);
    } else {
      p.moveTo(f.x + f.r, f.y);
      p.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    }
  }
  for (const { alpha, width, path } of batches.values()) {
    ctx.globalAlpha = alpha;
    if (width) { ctx.lineWidth = width; ctx.stroke(path); }
    else ctx.fill(path);
  }
  ctx.globalAlpha = 1;
}
// 화면 가장자리를 살짝 어둡게
const vignette = document.createElement('canvas');
vignette.width = W / 4; vignette.height = H / 4;
(() => {
  const g = vignette.getContext('2d'), gr = g.createRadialGradient(W / 8, H / 8 * 0.92, H / 8 * 0.9, W / 8, H / 8, W / 8 * 1.16);
  gr.addColorStop(0, 'rgba(4,8,30,0)'); gr.addColorStop(1, 'rgba(4,8,30,.5)');
  g.fillStyle = gr; g.fillRect(0, 0, W / 4, H / 4);
})();

/* ───────── 이펙트 ───────── */
function puff(x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), v = rand(40, 200);
    S.fx.push({ k: 'p', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: rand(2, 6), life: rand(0.25, 0.5), max: 0.5, color: color || '#fff' });
  }
}
// 그림 한 장을 잠깐 띄우는 이펙트(눈 터짐·먼지·충격 별). 그림이 없으면 아무것도 하지 않는다.
function burst(key, x, y, size, life, rot) {
  if (A.img[key]) S.fx.push({ k: 'i', key, x, y, size, life: life || 0.3, max: life || 0.3, rot: rot === undefined ? rand(-0.4, 0.4) : rot });
}
function float(x, y, text, color, size) { S.fx.push({ k: 't', x, y, text, color: color || '#fff', size: size || 26, life: 1.0, max: 1.0 }); }
function updFx(dt) {
  for (const f of S.fx) {
    f.life -= dt;
    if (f.k === 'p') { f.vy += 500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; } else if (f.k === 't') f.y -= 40 * dt;
    else if (f.k === 'm') { f.x += (f.vx + Math.sin(S.time * 3 + f.y * 0.05) * 20) * dt; f.y += f.vy * dt; }
  }
  S.fx = S.fx.filter(f => f.life > 0);
}
function drawFx() {
  for (const f of S.fx) {
    ctx.globalAlpha = Math.min(1, f.life / f.max * 1.6);
    if (f.k === 'p') { ctx.fillStyle = f.color; circ(ctx, f.x, f.y, f.r); ctx.fill(); }
    else if (f.k === 'i' || f.k === 'm') {
      const im = A.img[f.key], k = f.k === 'm' ? 1 : 0.55 + 0.45 * (1 - f.life / f.max), w = f.size * k, h = w * im.height / im.width;
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rot); ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
    } else {
      ctx.font = `${f.size * uiK}px Jua, sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 6 * uiK; ctx.strokeStyle = 'rgba(10,20,46,.85)'; ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    }
  }
  ctx.globalAlpha = 1;
}

/* ───────── 신 모드 · 밤 사이의 선택 ───────── */
const G = window.GodMode;
const lastNight = () => M().last || LAST;
const lv = (id) => S.god?.levels[id] || 0;
const mainIs = (i) => S.god?.main === i;
const combo = () => (S.god?.sub != null ? G.combos[S.god.main][S.god.sub] : '');
const trapTool = (d) => ['trap', 'magic'].includes(DEF[d.key].cat) || !DEF[d.key].permanent;
const synergy = (a, b, n = 4) => !!S.god && S.god.points[a] >= n && S.god.points[b] >= n / 2;
function collection() {
  try {
    const book = JSON.parse(store.get('santa_god_book')) || {};
    return Object.fromEntries(Object.entries(book).filter(([key, ids]) => Object.hasOwn(G.effects, key) && Array.isArray(ids)));
  } catch {
    return {};
  }
}
function earnedTitles() {
  const flags = store.get('santa_god_titles') || '';
  const titles = ['산타의 신', '기계의 신', '함정의 신', '완벽한 수호자'].filter((_, i) => flags.includes(String(i)));
  if (['0', '1', '2'].every((k) => flags.includes(k))) titles.push('크리스마스의 신');
  return titles;
}
function remember(key) {
  const book = collection();
  if (!book[key]) book[key] = S.god.history.map((h) => h.id);
  store.set('santa_god_book', JSON.stringify(book));
}
function recordPage(home = false) {
  const book = collection(),
    g = home ? null : S.god;
  const titles = earnedTitles();
  const records = Object.keys(book).filter((k) => G.effects[k]);
  const list = g
    ? Object.entries(g.levels)
        .filter(([id]) => G.byId[id])
        .map(([id, n]) => {
          const c = G.byId[id];
          return '<p>' + G.labels[c.group] + ' · <b>' + c.name + ' ×' + n + '</b> ' + c.text + '</p>';
        })
        .join('')
    : '';
  const discoveries = records
    .map(
      (k) =>
        '<details><summary>' +
        Ascension.modes[k][0] +
        '</summary>' +
        G.effects[k] +
        '<p>' +
        book[k].map((id) => G.byId[id]?.name).join(' · ') +
        '</p></details>'
    )
    .join('');
  if (g) S.quizOn = true;
  showOverlay(
    '<div class="panel godPanel"><h2>' +
      (home ? '산타의 비밀 기록' : '이번 판의 성장') +
      '</h2><div class="godList">' +
      (g
        ? '<p>' +
          buildInfo() +
          '</p>' +
          list +
          (list ? '' : '<p>두 번째 밤을 지키고 첫 카드를 골라 보세요.</p>') +
          g.synergies.map((k) => '<p>✨ ' + esc(k) + '</p>').join('')
        : '') +
      (titles.length ? '<p>🏆 ' + titles.join(' · ') + '</p>' : '') +
      (discoveries ? '<h3>발견한 능력</h3>' + discoveries : '') +
      '</div><button class="go">돌아가기</button></div>'
  );
  $('.godPanel .go').onclick = () => {
    if (home) showTitle();
    else {
      S.quizOn = false;
      hideOverlay();
    }
  };
}
function buildInfo() {
  const g = S.god;
  const points = g.points.map((p, i) => G.labels[i] + ' ' + p + '장').join('　');
  if (g.main === null) return points + '<br>각성까지 한 계열 10장 · 이후 다른 계열 5장으로 초월';
  const main = Ascension.modes[G.skills[g.main]][0];
  if (g.sub === null) {
    const ready = g.points.some((p, i) => i !== g.main && p >= 5);
    return points + '<br>각성 · ' + main + '　→　' + (ready ? '5장 이상 모은 보조 계열을 한 번 더 고르면 초월' : '다른 계열 5장으로 초월');
  }
  return points + '<br>각성 · ' + main + '　→　초월 · ' + Ascension.modes[combo()][0] + (g.divine ? '　✦ 신격화' : '');
}
function growthHint(g, group) {
  const awakening = g.main === null;
  const name = Ascension.modes[awakening ? G.skills[group] : G.combos[g.main][group]][0];
  const left = (awakening ? 10 : 5) - g.points[group] - 1;
  return (awakening ? '각성' : '초월') + ' · ' + name + (left > 0 ? '까지 ' + left + '장' : ' 달성!');
}
function setupRewards() {
  const g = S.god,
    n = S.stage;
  g.tasks = [];
  if (n % 2 === 0) g.tasks.push({ type: 'card', min: 0 });
  if (n % 10 === 0) g.tasks.push({ type: 'card', min: [0, 2, 3, 4, 4][n / 10], boss: true });
  for (let i = 0; i < g.extra; i++) g.tasks.push({ type: 'card', min: 0, loot: true });
  g.extra = 0;
  if (n % 5 === 0) g.tasks.push({ type: 'machine' });
  if (n % 10 === 7) g.tasks.push({ type: 'deal', deal: Math.floor(n / 10) % 4 });
  if (n % QUIZ_EVERY === 0) g.tasks.push({ type: 'quiz' });
  // 새로고침하더라도 보상과 뒤집은 카드가 그대로 남는다.
  if (g.tasks.length) saveCheckpoint(n, true);
  else saveCheckpoint(n + 1);
}
function autoUpgrade(evolve = false) {
  const pool = Object.values(S.placed).filter((d) => (evolve ? DEF[d.key].evo : d.lv === 1 && DEF[d.key].up));
  if (!pool.length) return false;
  const d = pick(pool);
  if (evolve) {
    d.key = DEF[d.key].evo;
    d.lv = 3;
  } else d.lv = 2;
  if (stat(d).hp) d.hp = stat(d).hp;
  return true;
}
function rewardStep() {
  const g = S.god,
    task = g.tasks[0];
  hideOverlay();
  S.quizOn = false;
  if (!task) {
    $('#overlay').replaceChildren();
    toBuild();
    return;
  }
  S.phase = 'quiz';
  S.quizOn = true;
  toggleShop(false);
  closeUpg();
  const next = (...tasks) => {
    g.tasks.splice(0, 1, ...tasks);
    rewardStep();
  };
  if (task.type === 'quiz') {
    saveCheckpoint(S.stage, true);
    showQuiz(() => next());
    return;
  }
  if (task.type === 'reveal') {
    saveCheckpoint(S.stage, true);
    SFX.play('unlock');
    Ascension.play(task.key, stageEl, combo())
      .catch(() => toast('연출을 불러오지 못했어요. 능력은 적용됐어요.'))
      .finally(() => {
        if (S.god !== g) return;
        task.type = 'message';
        const phase = G.skills.includes(task.key) ? '각성' : '초월';
        task.title = task.key === 'crown' ? '신격화' : phase + ' · ' + Ascension.modes[task.key][0];
        task.text = G.effects[task.key];
        rewardStep();
      });
    return;
  }
  const panel = (title, content) => {
    saveCheckpoint(S.stage, true);
    showOverlay(
      '<div class="panel godPanel"><small>👑 신 · ' +
        S.stage +
        '번째 밤 완료　🍪 ' +
        S.cookies +
        '</small><h2>' +
        title +
        '</h2>' +
        content +
        '</div>'
    );
  };
  const message = (title, text) => ({ type: 'message', title, text });
  if (task.type === 'message') {
    panel(esc(task.title), '<p>' + esc(task.text) + '</p><button class="go">계속하기</button>');
    $('.godPanel button').onclick = () => next();
    return;
  }
  if (task.type === 'machine' || task.type === 'deal') {
    const machine = task.type === 'machine';
    const offers = [
      '선물 1개로 전설 이상 카드 한 번 뽑기',
      '보유 쿠키 절반으로 성장 카드 두 번 뽑기',
      '앞으로 적 20% 추가 · 모든 피해 +30%',
      '다음 밤 두목 한 명 추가 · 폭주 주기 15% 단축'
    ];
    const disabled = machine ? S.cookies < 80 : task.deal === 0 ? S.gifts < 2 : task.deal === 1 && S.cookies < 2;
    panel(
      machine ? '수상한 장난감 자판기' : '악마의 거래',
      '<p>' +
        (machine ? '🍪 80개로 한 번 뽑아요. 쿠키, 강화 또는 성장 카드가 나와요.' : offers[task.deal]) +
        '</p>' +
        '<div class="btns"><button class="go" ' +
        (disabled ? 'disabled' : '') +
        '>' +
        (machine ? '🎰 뽑기' : '거래하기') +
        '</button><button class="go plain">지나가기</button></div>'
    );
    $('.godPanel .plain').onclick = () => next();
    $('.godPanel .go').onclick = () => {
      if (!machine) {
        if (task.deal === 0) {
          S.gifts--;
          next({ type: 'card', min: 4 });
        }
        if (task.deal === 1) {
          S.cookies = Math.floor(S.cookies / 2);
          next({ type: 'card', min: 0 }, { type: 'card', min: 0 });
        }
        if (task.deal === 2) {
          g.greed++;
          next();
        }
        if (task.deal === 3) {
          g.curse = 1;
          g.pack++;
          next();
        }
        return;
      }
      S.cookies -= 80;
      const r = Math.random();
      if (r < 0.45) {
        const amount = r < 0.25 ? 30 : 100;
        earn(amount);
        next(message('🍪 쿠키 ' + amount + '개', '쿠키를 받았어요.'));
      } else if (r < 0.65 || (r >= 0.8 && r < 0.9)) {
        const evo = r >= 0.8,
          done = autoUpgrade(evo);
        if (!done) earn(100);
        next(message('🎁 장난감 자판기', done ? (evo ? '무료 진화 성공!' : '무료 강화 성공!') : '대상이 없어 쿠키 100개를 받았어요.'));
      } else next({ type: 'card', min: r < 0.9 ? 0 : r < 0.97 ? 3 : r < 0.995 ? 4 : 5 });
    };
    return;
  }
  if (!task.hand) {
    task.hand = G.deal(g, task.min);
    if (task.boss && S.stage === 40) task.hand.forEach((h) => (h.rank = Math.max(4, h.rank)));
  }
  const recommended = G.recommend(g, task.hand);
  const hand = task.hand
    .map((h, i) => {
      const c = G.byId[h.id];
      return (
        '<button class="fate' + (i === recommended ? ' recommended' : '') + '" data-index="' +
        i +
        '" style="--rarity:' +
        G.colors[h.rank] +
        ';--delay:' +
        i * 90 +
        'ms">' + (i === recommended ? '<strong>추천</strong>' : '') + '<small>' +
        G.ranks[h.rank] +
        ' · ' +
        G.labels[c.group] +
        '</small><b>' +
        c.name +
        '</b><span>' +
        c.text +
        '</span><em>' +
        (h.rank ? '모든 피해 +' + [0, 2, 4, 7, 12, 18][h.rank] + '%' : '성장 +1') +
        '</em></button>'
      );
    })
    .join('');
  panel(
    task.boss ? '두목의 보물' : task.loot ? '고블린의 보물' : '운명 카드 한 장을 고르세요',
    '<p>' +
      buildInfo() +
      '</p><div class="fateDeck">' +
      hand +
      '</div>' +
      (recommended < 0 ? '' : '<p class="growthHint">추천 카드 선택 시　' + growthHint(g, G.byId[task.hand[recommended].id].group) + '</p>') +
      '<button class="go plain" ' +
      (!g.rerolls ? 'disabled' : '') +
      '>다시 뽑기 · ' +
      g.rerolls +
      '회 남음</button>'
  );
  $('.godPanel .plain').onclick = () => {
    if (g.rerolls) {
      g.rerolls--;
      delete task.hand;
      rewardStep();
    }
  };
  document.querySelectorAll('.fate').forEach(
    (b) =>
      (b.onclick = () => {
        if (g.tasks[0] !== task) return;
        const h = task.hand[b.dataset.index],
          copies = g.mirror ? 2 : 1;
        g.dry = task.hand.some((x) => x.rank >= 3) ? 0 : g.dry + 1;
        const events = G.collect(g, h);
        const unlocked = G.specials.filter(([key, , , need]) => g.points[2] >= need && !S.unlocked[key]);
        for (const [key] of unlocked) S.unlocked[key] = true;
        if (h.id === 'auto') {
          g.autoBonus = (g.autoBonus || 0) + Math.max(0, S.up.auto + copies - 3);
          S.up.auto = Math.min(3, S.up.auto + copies);
        }
        if (h.id === 'gift') {
          S.gifts += copies;
          earn(80 * copies);
        }
        if (h.id === 'dual') {
          S.up.ice = Math.max(1, S.up.ice);
          S.up.fire = Math.max(1, S.up.fire);
          S.element ||= 'ice';
        }
        const tasks = events.map((key) => {
          remember(key);
          if (key === 'crown') return message('신격화 · 추가 효과', G.effects.crown);
          return { type: 'reveal', key };
        });
        if (unlocked.length) tasks.push(message('🔮 특수 함정 해금', unlocked.map((d) => d[1]).join(' · ') + '을 특수 탭에서 설치해 보세요.'));
        const pairs = [
          [0, 1, '산타의 조준 · 공격 장치 피해 +15%', '공동 전선 · 산타의 공격력 일부를 장치에 추가'],
          [0, 2, '사냥꾼의 본능 · 함정에 걸린 적에게 눈덩이 피해 2배', '재충전 · 치명타로 함정 재장전'],
          [1, 2, '공진 · 함정 근처 공격 장치 속도 +30%', '연쇄 회로 · 처치 시 함정 대기시간 감소']
        ];
        for (const [a, d, first, second] of pairs)
          for (const [n, text] of [
            [4, first],
            [6, second]
          ]) {
            if ((synergy(a, d, n) || synergy(d, a, n)) && !g.synergies.includes(text)) {
              g.synergies.push(text);
              tasks.push(message('✨ 새로운 시너지 발견', text));
            }
          }
        const group = G.byId[h.id].group;
        if (g.main === null && group < 3 && g.points[group] === 7)
          tasks.push(
            message(
              '낯선 기운',
              ['산타의 그림자가 미세하게 움직여요.', '장난감이 스스로 움직이려 해요.', '집 전체가 하나의 함정처럼 느껴져요.'][group]
            )
          );
        SFX.play('unlock');
        next(...tasks);
      })
  );
}

/* 신 모드 전투. 밤에만 존재하는 타이머와 마법진은 준비 상태 저장에서 제외한다. */
let battle;
const paired = (a, b, n) => synergy(a, b, n) || synergy(b, a, n);
const price = (cost, study = false) => (S.god ? Math.ceil(cost * (1 - (study ? 0.15 : 0.1) * lv(study ? 'study' : 'sale'))) : cost);
const boost = (i) => S.phase === 'wave' && mainIs(i) && battle?.until > S.waveT;
function prepareBattle() {
  const g = S.god;
  battle = {
    until: 0,
    next: 3,
    cast: 0,
    bolt: 4,
    hit: 0,
    fury: 0,
    zones: [],
    storm: 0,
    damage: 1 + 0.3 * g.greed + (g.divine ? 0.35 : 0) + g.history.reduce((s, h) => s + [0, 0.02, 0.04, 0.07, 0.12, 0.18][h.rank], 0)
  };
  g.curse = 0;
  for (const d of Object.values(S.placed)) {
    d.magicAt = 0;
    d.disabled = 0;
    d.mini = 0;
  }
}
function summon(type, delay = 0.25, target = pick(TH[type].targets)[0], echo = false) {
  S.queue.push({ at: S.waveT + delay, type, target, side: sideOf(target), echo });
  S.queue.sort((a, b) => a.at - b.at);
  S.waveTotal++;
}
function bossTick(th, dt) {
  const key = th.type;
  if (!th.t.god || !active(th) || th.state === 'leave') return;
  const ratio = th.hp / th.maxHp;
  if (key === 'evil') {
    if (!th.phase && ratio <= 0.7) {
      th.phase = 2;
      // 2단계에서는 입구를 넘어 같은 쪽 1층으로 이동한다. 이미 더 가까우면 후퇴하지 않는다.
      if (th.next < th.route.length-1) {
        puff(th.x, th.y-60, 20, '#cf9dff');
        th.x = th.side === 'L' ? 448 : 1472;
        th.y = Y1;
        th.next = th.route.length - 1;
        th.mode = 'walk';
        th.state = 'move';
        th.breachT = th.rot = th.slide = th.stun = 0;
        th.after = null;
        burst('fx_iceburst',th.x,Y1-70,225,.55);
      }
      summon('wolf');
      summon('witch', 1);
      toast('👿 2단계 · 악신이 집 안으로 들어왔어요! 두목 부활!', 3600, 'boss');
      th.skill = 0;
    }
    if (th.phase === 2 && ratio <= 0.3) {
      th.phase = 3;
      th.skill = 0;
      battle.next = 0;
      toast('🔥 최후의 공세! 악신을 먼저 쫓아내세요.', 3500, 'boss');
    }
  }
  th.skill = (th.skill ?? 1.4) - dt;
  if (th.skill > 0) return;
  th.skill = key === 'evil' && th.phase === 3 ? 2.8 : 5;
  if (key === 'healer' || key === 'clock') {
    for (const o of S.thieves)
      if (active(o) && Math.hypot(o.x - th.x, o.y - th.y) < 350) {
        if (key === 'healer') o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.1);
        else o.haste = S.time + 3;
        puff(o.x, o.y - 54, 5, '#80ffc7');
      }
  }
  if (key === 'wolf' || key === 'deer') {
    th.haste = S.time + 1.2;
    const target = th.side === 'L' ? 'back' : 'front';
    if (key === 'deer' && !th.split) {
      th.split = true;
      summon('deer', 0.2, target, true);
    } else if (key === 'wolf' && (S.stage > 5 || !th.packCalled)) {
      th.packCalled = true;
      summon('runner', 0.2, target);
    }
  }
  if (key === 'ghost' && !th.split && inYard(th)) {
    summon('ninja');
    th.split = true;
  }
  if (key === 'evil') {
    const types = th.phase === 3 ? ['runner', 'climber', 'chimney', 'digger', 'balloon', 'bruiser'] : ['climber', 'runner'];
    types.forEach((type, i) => summon(type, 0.2 + i * 0.28));
  }
  if (key === 'fallen') {
    if (mainIs(0)) summon('ninja');
    else if (mainIs(2)) th.haste = S.time + 2;
    else th.shield = th.shieldMax = Math.max(th.shield, 4);
  }
  if (['witch', 'spider', 'dragon', 'breaker', 'fallen'].includes(key) || (key === 'evil' && th.phase)) {
    const tools = Object.values(S.placed)
      .filter((d) => kind(d.key) !== 'wall')
      .sort((a, b) => Math.abs(a.slot.x - th.x) - Math.abs(b.slot.x - th.x));
    for (const d of tools.slice(0, key === 'dragon' ? 5 : 3)) {
      d.disabled = S.waveT + 2.4;
      burst('fx_iceburst', d.slot.x, d.slot.y - 30, 104, 0.5);
    }
  }
}
function fieldBosses(n) {
  if (n < 3 || n === 5 || G.night(n) === 'rush') return [];
  const pool = S.god.loot >= 3 || n === 50 ? G.fields.filter(k => k !== 'goblin') : G.fields;
  return Array.from({ length: n >= 40 ? 3 : n >= 25 ? 2 : 1 }, (_, j) => pool[(S.god.fieldSeed + n + j * 2) % pool.length]);
}
function godWave(q, n, end, add) {
  if (G.night(n) === 'rush') {
    q.length = 0;
    for (let i = 0; i < (n < 35 ? 6 : 9); i++) add(pick(['boss', 'shield', 'ninja', ...G.bosses.slice(0, Math.floor(n / 10))]), 1 + i * 4);
  } else {
    if (n % 5 === 0) add(G.bosses[n / 5 - 1], end * 0.55);
    fieldBosses(n).forEach((type, j) => add(type, end * (0.22 + 0.28 * j)));
  }
  if (S.god.curse) add('boss', end * 0.7);
}
function magicZone(x, y, fire) {
  battle.zones.push({ x, y, fire, until: S.waveT + 2.5, next: 0 });
  if (battle.zones.length > 20) battle.zones.shift();
}
function pulse(x, y, r, amount, freeze = 0) {
  for (const o of S.thieves)
    if (clickable(o) && Math.hypot(o.x - x, o.y - y) < r) {
      hurt(o, amount);
      if (freeze && active(o) && !airborne(o)) stagger(o, freeze);
    }
}
function trapMagic(d, th) {
  const g = S.god,
    now = S.waveT;
  d.magicAt = now + 2.1 / (1 + 0.3 * lv('reset')) / (boost(2) ? 5 : 1);
  const x = d.slot.tx ?? d.slot.x,
    y = d.slot.ty ?? d.slot.y;
  const power = (6 + S.stage * 0.6 + Math.min(10, g.points[2]) * 4) * (1 + 0.5 * lv('trap')) * (mainIs(2) ? 1.65 : 1) * (d.lv === 4 ? 2 : 1);
  const radius = 100 * (1 + 0.3 * lv('wide'));
  th.mark = S.time + 3;
  pulse(x, y, radius, power, 0.55 * lv('freeze'));
  burst('fx_impact', x, y - 32, 94, 0.26);
  if (lv('mine') || d.key === 'lava') magicZone(x, y, true);
  if (DEF[d.key].need) {
    const group = S.thieves.filter((o) => clickable(o) && o.mode === 'walk' && Math.abs(o.y - y) < 40 && Math.abs(o.x - x) < 230);
    const companion = (key) => Object.values(S.placed).some((o) => o.key === key && Math.hypot(o.slot.x - x, o.slot.y - y) < 220);
    if (d.key === 'vortex')
      for (const o of group) {
        if (!o.t.boss && o.state === 'move') {
          const prev = o.route[o.next - 1],
            next = o.route[o.next];
          if (prev && next && prev.y === next.y) o.x = Math.max(Math.min(prev.x, next.x), Math.min(Math.max(prev.x, next.x), x));
        }
        if (lv('mine')) hurt(o, power * 2);
      }
    if (d.key === 'stasis' || d.key === 'magnet')
      for (const o of group) {
        stagger(o, d.key === 'stasis' ? 2 : 1.25);
        if (d.key === 'magnet' && (companion('oil') || companion('lava'))) hurt(o, power * 2);
      }
    if (d.key === 'bear' && active(th) && !th.t.boss) {
      th.charm = S.time + 3;
      th.charmAt = 0;
      stagger(th, 3);
    }
    if (d.key === 'lava' && companion('oil')) pulse(x, y, radius * 2, power * 2);
    d.magicAt = now + 4 / (1 + 0.3 * lv('reset')) / (boost(2) ? 5 : 1);
  }
  if (lv('venom')) {
    th.burnT = 3;
    th.burn = power * 0.28 * lv('venom');
  }
  if (lv('shock')) {
    for (const o of S.thieves.filter((o) => o !== th && clickable(o) && Math.hypot(o.x - x, o.y - y) < 330).slice(0, 3)) {
      hurt(o, power * 0.75 * lv('shock'));
      burst('fx_iceburst', o.x, o.y - 30, 80, 0.22);
    }
  }
  if (active(th) && !th.t.boss && (d.key === 'warp' || Math.random() < 0.15 * lv('portal')) && !th.ported && !airborne(th)) {
    th.ported = true;
    th.next = 1;
    th.x = th.route[0].x;
    th.y = th.route[0].y;
    th.mode = th.route[1].mode;
    th.state = 'move';
    th.breached = -1;
  }
  const tools = Object.values(S.placed);
  if (combo() === 'loop') for (const e of tools) if (!trapTool(e) && !(e.disabled > now)) e.cd = 0;
  if (combo() === 'storm' && now >= battle.storm) {
    battle.storm = now + 1.8;
    for (const o of S.thieves)
      if (clickable(o)) {
        hurt(o, power * 0.65);
        o.slowT = 2;
        o.slowK = 0.4;
        burst('fx_iceburst', o.x, o.y - 25, 96, 0.42);
      }
  }
  const count = lv('chain') + (combo() === 'maze' ? 3 : 0);
  if (count)
    for (const other of tools
      .filter((e) => e !== d && !(e.disabled > now) && trapTool(e))
      .sort((a, b) => Math.abs(a.slot.x - x) - Math.abs(b.slot.x - x))
      .slice(0, count)) {
      const s = other.slot;
      other.cd = 0;
      burst('fx_fireburst', s.x, s.ty ?? s.y, 128, 0.35);
      pulse(s.x, s.ty ?? s.y, radius * 1.5, power);
    }
}
// 자동 조준은 카메라 확대/축소와 무관하게 마당 진입 후에만 시작한다.
const inYard = th => !S.god || (th.x >= 0 && th.x <= W);
function extraShot(th, x, y, helper = false) {
  const p = aimAt(th);
  S.shots.push({ x, y, tx: p.x, ty: p.y, target: th, speed: 2150, kind: 'santa', el: S.element, helper });
}
function impactMagic(th) {
  const amount = santaDmg();
  if (lv('crit') && Math.random() < 0.12 * lv('crit')) {
    hurt(th, amount * 2);
    float(th.x, th.y - 135, '치명타!', '#ffe276');
    if (paired(0, 2, 6)) for (const d of Object.values(S.placed)) if (trapTool(d)) d.cd = 0;
  }
  if (paired(0, 2) && th.mark > S.time) hurt(th, amount);
  if (lv('pierce'))
    for (const o of S.thieves.filter((o) => clickable(o) && th !== o && Math.hypot(o.x - th.x, o.y - th.y) < 200).slice(0, 2))
      hurt(o, amount * 0.5 * lv('pierce'));
  if (lv('giant') && ++battle.hit % 5 === 0) {
    pulse(th.x, th.y, 180, amount * 2 * lv('giant'));
    burst('fx_splat', th.x, th.y - 30, 235, 0.4);
  }
  if (combo() === 'mage') magicZone(th.x, th.y, Math.random() < 0.5);
  if (lv('dual')) applyElement(active(th) ? th : null, S.element === 'fire' ? 'ice' : 'fire', th.x, th.y - 40);
}
function assistants() {
  return (mainIs(0) ? 3 : 0) + (boost(0) ? 5 : 0) + lv('clone');
}
function godTick(dt) {
  const now = S.waveT,
    tools = Object.values(S.placed);
  if (S.god.main !== null && now >= battle.next) {
    battle.until = now + (mainIs(0) ? 20 : 15);
    battle.next = now + 60 * Math.pow(0.85, S.god.pack);
    toast('✨ ' + Ascension.modes[combo() || G.skills[S.god.main]][0] + ' 발동!', 2200, 'boss');
    if (mainIs(2))
      for (const d of tools)
        if (trapTool(d) && !(d.disabled > now)) {
          d.cd = 0;
          d.magicAt = 0;
          const x = d.slot.tx ?? d.slot.x,
            y = d.slot.ty ?? d.slot.y;
          pulse(x, y, 165, 55 + S.stage * 2);
          burst('fx_fireburst', x, y - 24, 120, 0.38);
        }
  }
  const targets = S.thieves
    .filter((o) => inYard(o) && clickable(o) && (!o.cloaked || lv('eye')))
    .sort((a, b) => b.next / b.route.length - a.next / a.route.length);
  if (targets.length) {
    if (now >= battle.cast) {
      battle.cast = now + 0.76 / (1 + 0.2 * lv('fast') + 0.35 * lv('time'));
      for (let i = 0; i < assistants(); i++)
        extraShot(targets[i % targets.length], L.santa.x + (i % 2 ? 1 : -1) * (75 + Math.floor(i / 2) * 52), L.santa.y - 62, true);
    }
    if (lv('lightning') && now >= battle.bolt) {
      const o = targets[0];
      battle.bolt = now + 5;
      burst('fx_iceburst', o.x, o.y, 260, 0.4);
      pulse(o.x, o.y, 260, 145);
    }
    for (const d of tools) {
      if (d.disabled > now) continue;
      const s = d.slot;
      if (trapTool(d)) {
        if (d.magicAt > now) continue;
        const th = targets.find((o) => Math.abs(o.x - (s.tx ?? s.x)) < 62 && Math.abs(o.y - (s.ty ?? s.y)) < 64);
        if (th) trapMagic(d, th);
      } else if (['wings', 'factory'].includes(combo()) && d.mini <= now && DEF[d.key].cat === 'attack') {
        const target = targets.find((o) => Math.hypot(o.x - s.x, o.y - s.y) < 500);
        if (target) {
          extraShot(target, s.x, s.y - 48, true);
          d.mini = now + 1.3;
        }
      }
    }
  }
  battle.zones = battle.zones.filter((z) => z.until > now);
  for (const z of battle.zones)
    if (now >= z.next) {
      z.next = now + 0.6;
      burst(z.fire ? 'fx_fireburst' : 'fx_iceburst', z.x, z.y - 22, 138, 0.48);
      pulse(z.x, z.y, 126, (12 + S.stage * 0.46) * (1 + lv('mine') * 0.3), z.fire ? 0 : 0.4);
    }
}
function drawGrowth() {
  if (!S.god || S.phase !== 'wave') return;
  const im = A.img.santa_throw;
  ctx.save();
  ctx.globalAlpha = 0.73;
  for (let i = 0; im && i < assistants(); i++) {
    const x = L.santa.x + (i % 2 ? 1 : -1) * (75 + Math.floor(i / 2) * 52);
    ctx.drawImage(im, x - 41, L.santa.y - 89 + Math.sin(S.time * 4 + i) * 4, 82, 88);
  }
  for (const d of Object.values(S.placed)) {
    const s = d.slot;
    if (boost(1) && !trapTool(d)) {
      ctx.strokeStyle = '#ffb946';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - 2, 36 + 5 * Math.sin(S.time * 10), 10, 0, 0, 2 * Math.PI);
      ctx.stroke();
    }
    if (d.disabled > S.waveT) {
      ctx.fillStyle = '#94ebff';
      circ(ctx, s.x, s.y - 24, 37);
      ctx.fill();
    } else if (combo() === 'wings' && DEF[d.key].cat === 'attack' && im) ctx.drawImage(im, s.x - 26, s.y - 98, 52, 54);
  }
  ctx.restore();
}
/* ───────── 웨이브 ───────── */
const M = () => MODES[S.mode];
const effNight = n => 1 + (n - 1) * M().ramp;                              // 난이도 곡선 위의 밤 (쉬움은 천천히 어려워진다)
// 그날 밤의 중간보스: 새로 등장하는 날은 그 두목, 그 밖에는 차례로 돌아가며 한 명
function midBossOf(n) {
  if (n < MID_FROM) return null;
  const avail = MIDS.filter(k => TH[k].from <= n);
  return avail.find(k => TH[k].from === n) || avail[n % avail.length];
}
const sideOf = target => window.TARGET_SIDE[target] || (Math.random() < 0.5 ? 'L' : 'R');
function makeWave(n) {
  const m = M(), e = effNight(n);
  const horde = S.god && G.night(n) === 'horde';
  const density = S.god ? (1 + .2 * S.god.greed) * (horde ? 3 : 1) : 1;
  const count = Math.round(Math.min(6 + e * 2, 46) * m.count * density);
  // 신 모드에서 20밤 이후도 압박이 늘도록 50밤까지 등장 간격을 최대 15% 줄인다.
  const gap = Math.max(0.55, 2.3 - e * 0.11) * m.gap / (horde ? 3 : 1) * (S.god ? 1 - Math.max(0, n - 20) * .005 : 1);
  const pool = Object.keys(TH).filter(k => TH[k].from <= n && TH[k].weight > 0);
  const total = pool.reduce((s, k) => s + TH[k].weight, 0);
  const q = [];
  let t = 1.2;
  for (let i = 0; i < count; i++) {
    let r = Math.random() * total, type = pool[0];
    for (const k of pool) { r -= TH[k].weight; if (r <= 0) { type = k; break; } }
    const target = pick(TH[type].targets.filter(tg => n >= tg[1]))[0];
    const side = window.TARGET_SIDE[target] || (type === 'balloon' || Math.random() < 0.5 ? 'L' : 'R');   // 풍선은 지붕 왼쪽으로만 내려앉는다
    q.push({ at: t, type, side, target });
    t += gap * rand(0.55, 1.4);
  }
  const bossAt = (type, at) => { const target = pick(TH[type].targets)[0]; q.push({ at, type, side: sideOf(target), target }); };
  const mid = midBossOf(n);
  if (mid&&(!S.god||n%5)) bossAt(mid, t * (n >= lastNight() ? 0.25 : 0.5));                       // 중간보스: 밤마다 한 명
  if(S.god)godWave(q,n,t,bossAt);
  else if (n >= LAST) bossAt('king', t * 0.55);                                  // 마지막 밤: 도둑 대왕
  q.sort((a, b) => a.at - b.at);
  return q;
}
function spawn(q) {
  let t=TH[q.type];
  const m=M();
  if(S.god&&q.type==='king')t={...t,boss:'mid',steals:3,hp:285};
  if(S.god&&!t.boss&&S.night==='haunt')t={...t,cloak:[3,1.1]};
  let k = (1 + 0.08 * (effNight(S.stage) - 1)) * m.hp;
  if (t.boss) k *= m.boss * (1 + 0.025 * Math.max(0, S.stage - MID_FROM));   // 보스는 밤이 깊을수록 더 튼튼하다
  if(S.god){
    if(!t.boss&&S.night==='horde')k*=.5;
    k *= 1 + Math.max(0, S.stage - 20) * (t.boss ? .036 : .024);
    // 후반 덩치와 두목이 방어선을 밀도록 한다. 다른 도둑의 맷집은 유지한다.
    if (q.type==='bruiser' || (t.boss && q.type!=='evil')) k *= 1 + Math.max(0, S.stage-15)*.035;
    // 첫 8밤은 공격력과 방어 도구를 장만할 시간을 준다.
    k *= 1 - Math.max(0, 9 - S.stage) * .034;
    if(q.type==='wolf'&&S.stage===5)k*=.82;
    // 초반은 유지하고 후반부 체력을 점진적으로 높인다. 마지막 밤 일반 +45%, 두목 +60%.
    k *= 1 + Math.max(0, S.stage - 20) * (t.boss ? .02 : .015);
  }
  const route = window.buildRoute(q.side,q.target,q.type==='dragon'?'balloon':q.type);
  const hp = Math.round(t.hp * k);
  const th = {
    type: q.type, t, side: q.side, target: q.target, route, next: 1, breached: -1,
    x: route[0].x, y: route[0].y, dir: q.side === 'L' ? 1 : -1, hp, maxHp: hp,
    state: 'move', mode: route[1].mode, stun: 0, slide: 0, slipping: false, stuck: false, frozen: false, scorched: false, squash: 0,
    balloons: q.type === 'balloon' ? 3 : 0, eating: false, alpha: 1,
    anim: Math.random() * 10, depth: rand(-3, 5), breachT: 0, breachNeed: 1,
    vx: 0, vy: 0, vs: 0, rot: 0, spin: 0, flash: 0, landY: Y1, fallDmg: 0, fallStun: 1, after: null,
    tx: 0, ty: 0, tumbleAdv: false, slideDir: 1, scale: 1, imm: new Map(), wallId: null,
    slowT: 0, slowK: 1, burnT: 0, burn: 0, freezeAt: 0, guardAt: 0, tingAt: 0,            // 얼음 · 불꽃 · 보스의 버티기
    cloaked: false, cloakT: t.cloak ? t.cloak[0] : 0,                                    // 그림자 두목의 연막
    shield: t.shield ? m.shield : 0, shieldMax: t.shield ? m.shield : 0,                 // 방패 두목의 방패
    calls: q.type === 'king' ? [0.75, 0.5, 0.25] : null                                 // 도둑 대왕이 부하를 부르는 체력
  };
  if(q.echo){th.split=true;th.hp=th.maxHp=Math.round(th.hp*.3);}
  S.thieves.push(th);
  if (t.boss && S.phase === 'wave') {
    const fin = t.boss === 'final';
    toast(fin ? '👑 '+t.name+' 등장!' : `⚠️ ${t.name}이 나타났어요!`, 4200, 'boss');
    S.shake = fin ? 12 : 8; SFX.play('boss');
    if (fin) SFX.music('boss');
  }
  return th;
}

/* ───────── 도둑 행동 ───────── */
const airborne = th => th.state === 'fall' || th.state === 'slide' || th.state === 'tumble' || th.state === 'rocket';
const active = th => th.state !== 'flee' && th.state !== 'gone';

// 쫓겨남: 만화처럼 화면 밖으로 날아간다
function addScore(n) { S.score += Math.round(n * M().score); }
// 도둑 한 명이 떨어뜨리는 쿠키의 배율. 도둑이 많은 모드는 설치물이 쌓이는 후반에 쿠키가 남아돌지 않게 서서히 줄인다
function rewardK() {
  if (S.god) {
    const k = M().reward + .19 * Math.max(0,1-S.stage/15) - .18 * Math.min(1, Math.max(0,S.stage-12)/15);
    return k * (1 + .2 * lv('income')) * (S.night === 'gold' ? 2 : S.night === 'horde' ? 1/3 : 1);
  }
  const [a, b] = window.REWARD_TAPER;
  return 1 - (1 - M().reward) * Math.min(1, Math.max(0, (S.stage - a) / (b - a)));
}
// 쿠키를 번다 (벌어들인 쿠키는 점수에도 더해진다)
function earn(n) { S.cookies += n; S.earned += n; addScore(n * SCORE.cookie); bump('#cookiePill'); }
function oust(th) {
  if (!active(th)) return;
  // 동시에 맞은 폭발·도트 피해가 다음 단계까지 건너뛰지 않게 한다.
  if (th.type==='evil' && th.phase!==3) {
    th.hp = th.maxHp * (th.phase===2 ? .3 : .7);
    return;
  }
  th.state = 'flee'; th.rot = 0; th.scale = 1; th.cloaked = false; th.burnT = 0;
  th.vx = (th.x < W / 2 ? -1 : 1) * rand(520, 700); th.vy = -rand(850, 1050); th.spin = rand(8, 14) * Math.sign(th.vx);
  if(S.god){
    if(th.type==='evil'&&battle)battle.finished=true;
    if(th.type==='golden')earn(100);
    if(th.type==='goblin'&&S.god.loot<3){S.god.extra++;S.god.loot++;}
    if(th.type==='snowman'&&!battle?.finished)for(let i=0;i<3;i++)summon('sneak',.1+i*.3);
    if(lv('fury')&&battle)battle.fury=S.time+2;
    if(paired(1,2,6)||combo()==='loop')for(const d of Object.values(S.placed))if(trapTool(d))d.cd-=combo()==='loop'?1:.3;
  }
  let payout = th.t.reward * rewardK() * (lv('goldRush') && Math.random()<.1 ? 5 : 1);
  if (S.god) {
    // 대침공 후반에도 1개 미만의 보상을 누적해 반올림으로 인한 과지급·누락을 막는다.
    payout += S.god.fraction || 0;
    S.god.fraction = payout % 1;
  }
  const got = S.god ? Math.floor(payout) : Math.round(payout);
  if(got) earn(got); S.ousted++; addScore(th.t.reward * SCORE.oust + (th.t.reward - got) * SCORE.cookie);   // 줄어든 쿠키만큼 점수는 채워 준다 (랭킹이 달라지지 않게)
  if(got) float(th.x, th.y - 110, `🍪 +${got}`, '#ffe27a');
  puff(th.x, th.y - 40, 10, '#ffe27a'); SFX.play('oust');
  if (th.balloons) releaseBalloons(th);
  if (th.t.boss === 'final') {                                            // 대왕이 쫓겨나면 부하들도 달아난다
    S.queue.length = 0; S.shake = 14; S.santaMood = 2.5; S.santaMoodKind = 'cheer';
    toast('🎉 '+th.t.name+' 격파! 부하들도 달아나요!', 4200, 'boss');
    for (const o of S.thieves) if (o !== th && active(o) && o.state !== 'leave') oust(o);
  } else if (th.t.boss) toast(`💪 ${th.t.name}을 쫓아냈어요!`, 2600, 'boss');
}
function damageFactor(th){
  return S.god ? (battle?.damage||1)*(th.t.boss?1+.25*lv('hunter'):1) : 1;
}
function hurt(th, n) {
  if (!active(th)) return;
  th.hp -= n * damageFactor(th) * (th.weakT > S.time ? th.weakK : 1); th.flash = 0.12;       // 눈꽃 봉인에 언 동안은 더 아프다
  if (th.hp <= 0 && !airborne(th)) oust(th);
}
// 방패 두목: 방패가 남아 있으면 설치물의 공격을 튕겨 낸다
function ting(th) {
  if (S.time < th.tingAt) return;
  th.tingAt = S.time + 0.4;
  float(th.x, th.y - 120, '팅!', '#cfe3ff', 24); SFX.play('ting'); burst('fx_impact', th.x + th.dir * 24, th.y - 56, 46, 0.14);
}
function stagger(th, t, force) {
  if (th.mode === 'fly' || hiddenTh(th)) return;
  if (th.t.boss && !force) {                                               // 보스는 한 번 비틀거리면 한동안 버틴다
    if (S.time < th.guardAt) return;
    th.guardAt = S.time + (th.t.boss === 'final' ? 3.2 : 2.2);
  }
  if (th.state === 'move' || th.state === 'breach' || th.state === 'attack' || th.state === 'stun' || th.state === 'steal') {
    th.state = 'stun'; th.stun = Math.max(th.stun, t);
  }
}
// 바깥(사다리·나무·지붕)에서 떨어뜨리기 → 마당에 떨어진 뒤 그쪽 마당에서 다시 접근한다
function extKnock(th, baseDmg) {
  if (airborne(th)) return;
  th.breachT = 0; th.after = 'reroute'; th.landY = Y1; th.fallStun = 1.3; th.spin = rand(-7, 7);
  th.fallDmg = (baseDmg === undefined ? 6 : baseDmg) + (Y1 - th.y) / 30;
  const R = L.roof;
  if (th.mode === 'roof' && th.x > R.eaveL.x && th.x < R.eaveR.x) {      // 지붕: 처마까지 미끄러진 뒤 추락
    th.state = 'slide'; th.slideDir = th.x < R.ridge.x ? -1 : 1; th.vs = 120;
  } else {
    th.state = 'fall'; th.vy = -220; th.vx = (th.x < W / 2 ? -1 : 1) * rand(20, 60);
  }
}
// 실내 계단·사다리에서 굴러떨어지기 → 아래쪽 끝으로
function tumble(th, dmg) {
  if (airborne(th)) return;
  const a = th.route[th.next - 1], b = th.route[th.next], low = a.y >= b.y ? a : b;
  th.state = 'tumble'; th.tx = low.x; th.ty = low.y; th.tumbleAdv = low === b; th.fallDmg = dmg; th.breachT = 0;
}
// 담 넘는 중에 맞으면 담 바깥으로
function fenceKnock(th, damage = 7) {
  // 긴 사거리의 대포가 담 밖 같은 지점으로 무한히 밀어내는 것을 막는다.
  if (S.god) {
    if (th.fenceUntil > S.time) { hurt(th, damage); return; }
    th.fenceUntil = S.time + 6;
  }
  const left = th.x < W / 2, out = th.route[1].x + (left ? -24 : 24);
  th.fallDmg = S.god ? Math.max(7, damage) : 7; th.fallStun = 0.9; th.after = 'fence'; th.landY = Y1;
  th.state = 'fall'; th.vy = -340; th.breachT = 0;
  const a = 0.5 * GRAV, b = th.vy, c = th.y - Y1, t = (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
  th.vx = (out - th.x) / t; th.spin = left ? -7 : 7;
}
// 같은 바닥에서 뒤로 튕겨 날리기 (깜짝 상자 · 스프링 장갑)
function fling(th, dist, dmg, stun) {
  const prev = th.route[th.next - 1];
  const back = Math.sign(prev.x - th.x) || -th.dir;
  const d = Math.min(th.t.tough ? dist * 0.4 : dist, Math.max(20, Math.abs(prev.x - th.x)));
  th.fallDmg = dmg; th.fallStun = stun; th.after = null; th.landY = th.y; th.breachT = 0;
  th.state = 'fall'; th.vy = -520; th.vx = back * d / (2 * 520 / GRAV); th.spin = back * 9;
}
function land(th) {
  if (th.after === 'roof') {                                              // 지붕 위에 떨어졌다 → 처마까지 미끄러진 뒤 다시 떨어진다
    th.y = th.landY; th.hp -= th.fallDmg * damageFactor(th); th.flash = 0.15; puff(th.x, th.y, 6); SFX.play('thud');
    th.after = 'reroute'; th.landY = Y1; th.fallDmg = 6 + (Y1 - th.y) / 30; th.fallStun = 1.3;
    th.state = 'slide'; th.slideDir = th.x < L.roof.ridge.x ? -1 : 1; th.vs = 120; th.mode = 'roof';
    return;
  }
  th.y = th.landY; th.rot = 0; th.vx = 0; th.vy = 0; th.squash = 0.2; SFX.play('thud');
  puff(th.x, th.y, 8); burst('fx_dust2', th.x, th.y - 12, 110 * th.t.size, 0.4, 0); S.shake = Math.max(S.shake, 4);
  float(th.x, th.y - 100, '쿵!', '#fff');
  th.hp -= th.fallDmg * damageFactor(th); th.flash = 0.15;
  if (th.after === 'reroute') {
    const side = th.x < W / 2 ? 'L' : 'R';
    let rest = window.routeFrom(th.x, side, th.target);
    if (!rest) { th.target = side === 'L' ? 'front' : 'back'; rest = window.routeFrom(th.x, side, th.target); }
    th.route = rest; th.next = 1; th.breached = -1;
  } else if (th.after === 'fence') th.next = 1;
  th.after = null; th.mode = 'walk';
  th.state = 'stun'; th.stun = th.fallStun; th.slipping = false; th.slide = 0;
  if (th.hp <= 0) oust(th);
}
function slip(th, def) {
  th.imm.set(def, S.time + 6);
  float(th.x, th.y - 100, '미끌!', '#bfe3ff'); SFX.play('slip');
  hurt(th, DEF.oil.dmg);
  if (!active(th)) return;
  th.state = 'stun'; th.stun = DEF.oil.stun; th.slipping = true; th.slide = th.dir * 110;
}
function steal(th) {
  th.state = 'gone';
  if(S.god)S.god.stolen=true;
  const took = Math.min(S.gifts, th.t.steals || 1);
  S.gifts -= took; S.flashRed = 0.5; S.shake = 9; S.santaMood = 1.4; S.santaMoodKind = 'shock';
  puff(th.x, th.y - 40, 16, '#ff8a70'); SFX.play('steal');
  float(L.giftTree.x, L.giftTree.y - 210, `🎁 -${took}`, '#ff8a70', 44);
  bump('#giftPill');
  toast(`🎁 ${L.entries[th.target].label} 쪽으로 들어온 ${th.t.name}이 선물을 훔쳐 갔어요!`, 3200, 'bad');
  if(S.gifts<=0&&lv('life')&&!S.god.revived&&th.type!=='evil'){
    S.god.revived=true;S.gifts=3;toast('🎁 크리스마스의 기적! 선물 3개로 부활했어요.');
  }
  if (S.gifts <= 0) gameOver();
}

// 도둑 대왕: 체력이 깎일 때마다 부하를 불러낸다
function callMinions(th) {
  const n = M().minions, pool = ['sneak', 'runner', 'climber', 'bruiser', 'chimney'];
  toast('📣 도둑 대왕이 부하들을 불렀어요!', 3200, 'boss'); S.shake = Math.max(S.shake, 9); SFX.play('boss');
  float(th.x, th.y - 200, '얘들아, 나와라!', '#ffe27a', 34);
  for (let i = 0; i < n; i++) {
    const type = pick(pool), target = pick(TH[type].targets.filter(tg => S.stage >= tg[1]))[0];
    S.queue.push({ at: S.waveT + 0.5 + i * 0.8, type, side: sideOf(target), target });
  }
  S.queue.sort((a, b) => a.at - b.at); S.waveTotal += n;
  th.guardAt = S.time + 2;
}
// 풍선 도둑: 풍선이 하나만 남으면 떨어진다
function releaseBalloons(th) {
  const cols = ['r', 'y', 'g'];
  for (let i = 0; i < th.balloons; i++)
    S.fx.push({ k: 'm', key: 'fx_balloon_' + cols[i], x: th.x + (i - 1) * 20, y: th.y - 150 * th.t.size, vx: rand(-24, 24), vy: -rand(120, 190), size: 30, life: 2.6, max: 2.6, rot: rand(-0.3, 0.3) });
  th.balloons = 0;
}
function popBalloon(th, n) {
  if (airborne(th) || !th.balloons) return;
  for (let i = 0; i < n && th.balloons > 0; i++) { th.balloons--; burst('fx_impact', th.x + rand(-24, 24), th.y - (150 + rand(0, 30)) * th.t.size, 54, 0.18); }
  SFX.play('pop'); float(th.x, th.y - 175, '펑!', '#ff8a70', 32);
  if (th.balloons > 1) return;
  releaseBalloons(th);
  th.breachT = 0; th.fallStun = 1.3; th.spin = rand(-6, 6);
  const R = L.roof;
  if (th.x > R.eaveL.x + 6 && th.x < R.eaveR.x - 6 && th.y <= L.roofY(th.x) + 4) { th.landY = L.roofY(th.x); th.after = 'roof'; th.fallDmg = 3; }
  else { th.landY = Y1; th.after = 'reroute'; th.fallDmg = 6 + (Y1 - th.y) / 30; }
  th.state = 'fall'; th.vy = -160; th.vx = 0; th.mode = 'walk';
}
// 두더지 도둑: 눈 밑에 있다가 들키면 튀어나와 현관으로 걸어간다
function unearth(th) {
  float(th.x, th.y - 90, '들켰다!', '#fff'); burst('fx_dust2', th.x, th.y - 10, 120, 0.4, 0); puff(th.x, th.y - 6, 10, '#8a5a34'); SFX.play('pop');
  th.target = 'front'; th.after = 'reroute'; th.landY = Y1; th.fallDmg = 8; th.fallStun = 1.4;
  th.state = 'fall'; th.vy = -620; th.vx = 0; th.spin = 7; th.mode = 'walk';
}
// 폭발·장갑처럼 센 충격: 있는 곳에 따라 떨어뜨리거나 다치게 한다
function knock(th, dmg) {
  if (airborne(th)) { hurt(th, 3); return; }
  const m = th.mode;
  if (m === 'fly') { hurt(th, dmg / 2); if (active(th)) popBalloon(th, 3); }
  else if (m === 'fence' && !th.t.boss) fenceKnock(th, dmg);
  else if (m === 'climb' || m === 'roof') extKnock(th, dmg);
  else if (m === 'stairs' || m === 'ladder') tumble(th, dmg);
  else { hurt(th, dmg); if (active(th) && m !== 'drop') stagger(th, 0.6); }
}
function blast(x, y, r, dmg) {
  for (const th of S.thieves) {
    if (!targetable(th) || Math.hypot(th.x - x, th.y - 45 * th.t.size - y) >= r + 18 * th.t.size) continue;
    if (th.shield > 0) ting(th); else knock(th, dmg);
  }
}
function revealShadow(th) {
  if (!th.cloaked) return;
  th.cloaked = false;
  th.cloakT = th.t.cloak[0];
  float(th.x, th.y - 125, '들켰다!', '#ffe27a');
  puff(th.x, th.y - 45, 8, '#ffe27a');
}
function firePopbox(def) {
  const volley = def.volley, s = def.slot, st = stat(def);
  const radius = st.splash * [0.55, 0.78, 1][volley.round];
  const color = ['#ffcb45', '#ff6d77', '#89e2ff'][volley.round];
  def.anim = 0.34;
  float(s.x, s.y - 80, ['펑!', '퍼펑!', '콰쾅!'][volley.round], color, 34 + volley.round * 5);
  burst('fx_fireburst', s.x, s.y - 36, radius * 1.75, 0.3);
  puff(s.x, s.y - 28, 20, color);
  S.shake = Math.max(S.shake, 4 + volley.round * 2); SFX.play('boom');
  for (const th of S.thieves) {
    if (volley.hit.has(th) || !trapTarget(th, true) || airborne(th) || th.mode !== 'walk' ||
      Math.abs(th.y - s.y) > 26 || Math.abs(th.x - s.x) > radius) continue;
    volley.hit.add(th);
    revealShadow(th);
    fling(th, st.back, st.dmg, 1.1);
  }
  volley.round++;
  if (volley.round === 3) delete def.volley;
  else volley.at += 0.24;
}
// 장난감 기차: 놓인 자리에서 도둑이 오는 쪽으로 달려 나가 같은 층의 도둑을 밀어낸다
function launchTrain(def, id, dir) {
  const s = def.slot, st = stat(def);
  const [lo, hi] = s.x > L.wallL && s.x < L.wallR ? [L.wallL + 28, L.wallR - 28] : s.x < L.wallL ? [X0 + 20, L.wallL - 36] : [L.wallR + 36, X1 - 20];
  const express = def.key === 'express', hit = new Set(), departures = express ? [-1, 1] : [dir];
  def.trips = departures.length;
  for (const heading of departures) {
    const to = Math.max(lo, Math.min(hi, s.x + heading * st.reach));
    S.trains.push({ id, def, x: s.x, y: s.y, dir: heading, home: s.x, to, speed: st.speed || 560, push: st.push, dmg: st.dmg, express, back: false, hit, smoke: 0 });
  }
  def.away = true; def.face = dir;
  float(s.x, s.y - 70, express ? '양쪽으로 출발!' : '칙칙폭폭!', '#ffd24a', 30); SFX.play('train');
}
function updTrains(dt) {
  for (const tr of S.trains) {
    const def = S.placed[tr.id];
    if (def !== tr.def) { tr.dead = true; continue; }
    if (!tr.back) {
      const prevX = tr.x;
      tr.x += Math.min(Math.abs(tr.to - tr.x), tr.speed * dt) * tr.dir;
      const radius = tr.express ? 70 : 36, left = Math.min(prevX, tr.x) - radius, right = Math.max(prevX, tr.x) + radius;
      for (const th of S.thieves) {
        if (tr.hit.has(th) || !trapTarget(th, tr.express) || airborne(th) || th.mode !== 'walk' || Math.abs(th.y - tr.y) > 26 || th.x < left || th.x > right) continue;
        tr.hit.add(th);
        revealShadow(th);
        float(th.x, th.y - 100, tr.express ? '우당탕!' : '빵빵!', '#ffd24a'); burst('fx_impact', th.x, th.y - 40, tr.express ? 100 : 64, 0.16); SFX.play('bonk');
        fling(th, tr.push, tr.dmg, 0.9);
      }
      tr.smoke -= dt;
      if (tr.smoke <= 0) { tr.smoke = 0.05; S.fx.push({ k: 'p', x: tr.x - tr.dir * 18, y: tr.y - 44, vx: -tr.dir * 40, vy: -120, r: rand(4, 7), life: 0.4, max: 0.5, color: '#e8eef8' }); }
      if (Math.abs(tr.x - tr.to) < 0.01) { tr.x = tr.to; tr.back = true; }
    } else {
      tr.x -= tr.dir * 230 * dt;
      if ((tr.x - tr.home) * tr.dir <= 0) {
        tr.dead = true;
        def.trips--;
        def.away = def.trips > 0;
      }
    }
  }
  S.trains = S.trains.filter(tr => !tr.dead);
}
function drawTrains() {
  for (const tr of S.trains) {
    const def = S.placed[tr.id], own = def && A.img['def_' + def.key], im = own || A.img.def_train;
    ctx.save(); ctx.translate(tr.x, tr.y + Math.sin(S.time * 40) * 1); ctx.scale(tr.dir, 1);
    if (tr.express && !tr.back) {
      glow(ctx, 50, -22, 72, '255,224,136', 0.72);
      ctx.fillStyle = 'rgba(255,226,140,.28)'; poly(ctx, [[22, -27], [102, -41], [102, -8], [22, -19]]); ctx.fill();
    }
    RIM.on = true;
    if (im) spr(ctx, im, 0, 0, 46); else { ctx.fillStyle = '#d6402c'; rr(ctx, -26, -30, 52, 30, 6); ctx.fill(); }
    RIM.on = false;
    ctx.restore();
    if (def && !own && DEF[def.key].emb) emblem(ctx, tr.x + 24, tr.y - 50, DEF[def.key].emb);
  }
}
// 선풍기 바람 안에 있으면 느려진다
function windSlow(th) {
  if (th.t.manualOnly) return 1;
  for (const id in S.placed) {
    const d = S.placed[id];
    if (kind(d.key) === 'fan' && !(d.disabled>S.waveT) && Math.hypot(th.x - d.slot.x, th.y - 45 - (d.slot.y - 30)) < stat(d).range) { th.chill = 0.25; return 1 - stat(d).slow; }
  }
  return 1;
}

// 설치물 발동 검사. true를 돌려주면 이번 프레임 이동을 멈춘다.
function checkTraps(th, mode, d) {
  for (const id in S.placed) {
    const def = S.placed[id], s = def.slot, k = kind(def.key), st = stat(def);
    if(S.god&&def.disabled>S.waveT)continue;
    if (th.t.manualOnly && def.key !== 'popbox' && def.key !== 'express') continue;
    const tx = s.tx === undefined ? s.x : s.tx, ty = s.ty === undefined ? s.y : s.ty;
    const ax = Math.abs(tx - th.x), ay = Math.abs(ty - th.y), free = !(th.imm.get(def) > S.time);
    if (mode === 'walk') {
      if (ay > 26) continue;
      if (k === 'wall') {
        const rel = (s.x - th.x) * th.dir;
        if (rel > 0 && rel < 46 && d > rel) { th.state = 'attack'; th.wallId = id; return true; }
      } else if (k === 'oil' && s.type === 'floor' && ax < 34 && free) { slip(th, def); return true; }
      else if (k === 'glue' && ax < 30 && free) {
        th.imm.set(def, Infinity); th.state = 'stun'; th.stun = DEF.glue.hold * (th.t.boss === 'final' ? 0.5 : 1); th.stuck = true;
        float(th.x, th.y - 100, '끈적!', '#b8f08a'); SFX.play('splash'); return true;
      } else if (k === 'jack' && ax < 30 && def.cd <= 0) {
        def.cd = st.cd; def.anim = 0.5;
        if (def.key === 'popbox') {
          def.volley = { round: 0, at: S.time + 0.2, hit: new Set() };
          float(s.x, s.y - 45, '치이익…', '#ffe27a'); SFX.play('sizzle');
        } else {
          float(th.x, th.y - 100, '뿅!', '#ffd24a', 34); SFX.play('boing');
          fling(th, st.back, st.dmg, 1.0); return true;
        }
      } else if (k === 'bucket' && ax < 30 && def.cd <= 0) {
        def.cd = st.cd; def.anim = 1.0;
        puff(th.x, th.y - 60, 18); float(th.x, th.y - 110, st.splash ? '꽁꽁!' : '철퍼덕!', st.splash ? '#bfe9ff' : '#fff'); SFX.play(st.splash ? 'ice' : 'splash');
        if (st.splash) burst('fx_iceburst', s.x, th.y - 50, 200, 0.34);      // 얼음물 양동이: 주변 도둑도 함께 얼린다
        for (const o of [th].concat(st.splash ? nearOnFloor(th, s.x, st.splash) : [])) {
          hurt(o, st.dmg);
          if (active(o)) { o.state = 'stun'; o.stun = st.stun; o.frozen = true; }
        }
        return true;
      } else if (k === 'bauble' && ax < 32 && free) {                       // 장식 방울: 밟으면 아파서 한동안 절뚝거린다
        th.imm.set(def, S.time + st.again); def.anim = 0.4;
        float(th.x, th.y - 100, '아야!', '#ffd9d0'); SFX.play('tick'); burst('fx_shard', th.x, th.y - 14, 46, 0.35);
        hurt(th, st.dmg);
        if (active(th)) { th.limpT = S.time + st.limp * (th.t.boss ? 0.5 : 1); th.limpK = st.limpK; stagger(th, 0.35); }
        return true;
      } else if (k === 'marble' && ax < 30 && def.cd <= 0) {                // 구슬 주머니: 쏟아진 구슬에 주변 도둑이 모두 미끄러져 뒤로 밀린다
        def.cd = st.cd; def.anim = 1.5;
        float(th.x, th.y - 110, '와르르!', '#ffe27a'); SFX.play('slip');
        const [lo, hi] = spillSpan(s, st.splash);
        for (const o of [th].concat(nearOnFloor(th, s.x, st.splash).filter(o => o.x > lo && o.x < hi))) {
          hurt(o, st.dmg);
          if (active(o)) { o.state = 'stun'; o.stun = st.stun; o.slipping = true; o.slide = -o.dir * 130; }
        }
        return true;
      } else if (k === 'cookie' && ax < 30 && free && def.uses > 0 && th.t.boss !== 'final') {   // 멈춰 서서 쿠키를 먹는다
        th.imm.set(def, Infinity); def.uses--; def.anim = 0.3;
        th.state = 'stun'; th.stun = DEF.cookie.eat; th.eating = true;
        float(th.x, th.y - 100, '냠냠! 🍪', '#ffd9a0'); SFX.play('munch');
        if(def.uses<=0){if(mainIs(2))def.uses=3;else removeDef(id);}
        return true;
      } else if (k === 'decoy' && ax < 30 && !th.t.tough) {                  // 가짜 선물을 들고 좋아하며 돌아간다
        if(!mainIs(2))removeDef(id);
        th.state = 'leave'; th.leaveT = 1.6; th.dir = -th.dir;
        const half = Math.ceil(th.t.reward / 2), got = Math.ceil(th.t.reward * rewardK() / 2);
        earn(got); S.ousted++; addScore(th.t.reward * SCORE.oust / 2 + (half - got) * SCORE.cookie);
        th.burnT = 0; th.cloaked = false;
        float(th.x, th.y - 110, '히히, 선물이다!', '#ffe27a', 28); SFX.play('fooled');
        return true;
      } else if (k === 'train' && ax < 30 && def.cd <= 0 && !def.away) {
        def.cd = st.cd; launchTrain(def, id, -th.dir);
      }
    } else if (k === 'oil' && free && ax < 34 && ay < 32) {
      if (mode === 'stairs' && s.type === 'stair') { th.imm.set(def, Infinity); float(th.x, th.y - 100, '미끌!', '#bfe3ff'); tumble(th, 12); return true; }
      if (mode === 'ladder' && s.type === 'climb') { th.imm.set(def, Infinity); float(th.x, th.y - 100, '미끌!', '#bfe3ff'); tumble(th, 10); return true; }
      if (mode === 'climb' && s.type === 'climb') { th.imm.set(def, Infinity); float(th.x, th.y - 100, '미끌!', '#bfe3ff'); extKnock(th); return true; }
      if (mode === 'roof' && s.type === 'roof') { th.imm.set(def, Infinity); float(th.x, th.y - 100, '미끌!', '#bfe3ff'); extKnock(th); return true; }
    } else if (k === 'swing' && def.cd <= 0 && ax < 40 && ay < 44) {         // 석탄 양말: 오르는 도둑을 쳐서 떨어뜨리고, 흔들리다 제자리로 돌아온다
      const out = mode === 'climb' && s.type === 'climb';                    // 바깥 사다리 · 나무
      if (out || (mode === 'stairs' && s.type === 'stair') || (mode === 'ladder' && s.type === 'climb')) {
        def.cd = st.cd; def.anim = 1.2; def.swing = th.x < s.x ? -1 : 1;
        float(th.x, th.y - 100, '퍽!', '#ffd24a', 32); SFX.play('bonk'); burst('fx_soot', th.x, th.y - 52, 84, 0.42);
        if (out) extKnock(th, st.dmg); else tumble(th, st.dmg);
        return true;
      }
    }
  }
  return false;
}

function arrive(th, p) {
  if (p.hearth && !th.t.manualOnly && S.placed.HEARTH && !(S.placed.HEARTH.disabled > S.waveT) && S.placed.HEARTH.key === 'fire') { // 벽난로 불
    float(th.x, th.y - 110, '앗 뜨거!', '#ff9d3a', 34); puff(th.x, th.y - 20, 14, '#ff9d3a'); SFX.play('sizzle');
    th.state = 'rocket'; th.scorched = true; return;
  }
  if (p.breach && th.breached !== th.next) {
    const E = L.entries[p.breach];
    th.state = 'breach';
    th.dir = E.y < 300 ? (Math.sign(E.x - th.x) || 1) : -E.out;
    return;
  }
  if (p.steal) { th.state = 'steal'; th.breachT = 0; return; }
  th.next++;
}

function stepMove(th, dt) {
  const p = th.route[th.next], mode = p.mode;
  th.mode = mode;
  const t = th.t;
  let sp = mode === 'walk' ? t.speed : mode === 'stairs' ? t.speed * 0.7 : mode === 'climb' || mode === 'ladder' ? t.climb
    : mode === 'drop' ? 520 : mode === 'fence' ? t.speed * 0.6 + 20 : mode === 'fly' ? t.fly : mode === 'dig' || mode === 'burrow' ? t.dig : t.speed * 0.6;
  if (mode !== 'drop') {
    const slow = windSlow(th) * (th.slowT > 0 ? th.slowK : 1) * (th.limpT > S.time ? th.limpK : 1);
    sp *= S.speedK * (th.haste>S.time?1.55:1) * (S.god && t.boss ? Math.max(.68,slow) : slow) * (th.cloaked ? 1.5 : 1);
  }
  if (th.balloons && mode !== 'fly') releaseBalloons(th);                 // 창으로 들어서면 풍선을 놓는다
  if (mode === 'dig' && Math.random() < dt * 9) S.fx.push({ k: 'p', x: th.x + rand(-16, 16), y: th.y - 8, vx: rand(-60, 60), vy: -rand(60, 160), r: rand(2, 5), life: 0.4, max: 0.5, color: Math.random() < 0.5 ? '#8a5a34' : '#fff' });
  const dx = p.x - th.x, dy = p.y - th.y, d = Math.hypot(dx, dy);
  if (mode === 'climb' || mode === 'ladder') th.dir = th.x < W / 2 ? 1 : -1;
  else if (Math.abs(dx) > 2) th.dir = Math.sign(dx);
  if (mode !== 'drop' && mode !== 'fence' && mode !== 'fly' && mode !== 'dig' && mode !== 'burrow' && checkTraps(th, mode, d)) return;
  const step = sp * dt;
  if (d <= step) { th.x = p.x; th.y = p.y; arrive(th, p); }
  else { th.x += dx / d * step; th.y += dy / d * step; }
  th.anim += dt * Math.min(sp, 200) / 22;
}

function updThief(th, dt) {
  if(S.god&&battle)bossTick(th,dt);
  if(th.charm>S.time&&th.charmAt<=S.time&&active(th)){
    th.charmAt=S.time+.65;
    for(const o of nearOnFloor(th,th.x,210))hurt(o,20+S.stage*2);
    float(th.x,th.y-100,'♥','#ff92cd');
  }
  th.flash = Math.max(0, th.flash - dt);
  th.squash = Math.max(0, th.squash - dt);
  th.chill = Math.max(0, (th.chill || 0) - dt);
  if (th.slowT > 0) th.slowT -= dt;
  if (th.burnT > 0 && active(th)) {                                         // 불이 붙었다
    th.burnT -= dt; th.hp -= th.burn * dt * damageFactor(th);
    if (Math.random() < dt * 6) S.fx.push({ k: 'p', x: th.x + rand(-14, 14), y: th.y - rand(30, 90) * th.t.size * TS * 1.4, vx: rand(-20, 20), vy: -rand(60, 130), r: rand(2, 4), life: 0.35, max: 0.4, color: Math.random() < 0.5 ? '#ffb347' : '#ff6a2a' });
    if (th.hp <= 0 && !airborne(th) && th.state !== 'leave') { oust(th); return; }
  }
  if (th.t.cloak) {                                                         // 그림자 두목: 걷는 동안 주기적으로 연막 속에 숨는다
    const can = th.state === 'move' || th.state === 'breach' || th.state === 'attack';
    if (!can) { if (th.cloaked) { th.cloaked = false; th.cloakT = th.t.cloak[0]; } }
    else if ((th.cloakT -= dt) <= 0) {
      th.cloaked = !th.cloaked; th.cloakT = th.t.cloak[th.cloaked ? 1 : 0];
      puff(th.x, th.y - 50, 14, '#6c7699');
      if (th.cloaked) { float(th.x, th.y - 120, '슉!', '#cfd6ee', 26); SFX.play('cloak'); }
    }
  }
  if (th.calls && th.calls.length && active(th) && th.hp / th.maxHp <= th.calls[0]) { th.calls.shift(); callMinions(th); }
  switch (th.state) {
    case 'move': stepMove(th, dt); break;
    case 'stun':
      th.stun -= dt * (th.t.tough ? 1.8 : 1);                               // 대장은 금방 털고 일어난다
      if (th.slide) { th.x += th.slide * dt; th.slide *= Math.pow(0.03, dt); }
      if (th.stun <= 0) { th.state = 'move'; th.stun = 0; th.slipping = th.stuck = th.frozen = th.scorched = th.eating = false; th.slide = 0; }
      break;
    case 'fall':
      th.vy += GRAV * dt; th.x += th.vx * dt; th.y += th.vy * dt; th.rot += th.spin * dt;
      if (th.vy > 0 && th.y >= th.landY) land(th);
      break;
    case 'slide': {
      const R = L.roof;
      th.vs += 1400 * dt; th.x += th.slideDir * th.vs * dt; th.y = L.roofY(th.x); th.rot += th.slideDir * 9 * dt;
      if (th.x <= R.eaveL.x || th.x >= R.eaveR.x) { th.state = 'fall'; th.vx = th.slideDir * Math.min(th.vs, 240); th.vy = 60; }
      break;
    }
    case 'tumble': {
      const dx = th.tx - th.x, dy = th.ty - th.y, d = Math.hypot(dx, dy), step = 460 * dt;
      th.rot += 13 * dt;
      if (d <= step) {
        th.x = th.tx; th.y = th.ty; th.rot = 0; th.squash = 0.2;
        puff(th.x, th.y, 8); burst('fx_dust2', th.x, th.y - 12, 100 * th.t.size, 0.4, 0); float(th.x, th.y - 100, '데굴데굴 쿵!', '#fff');
        th.hp -= th.fallDmg * damageFactor(th); th.flash = 0.15;
        if (th.tumbleAdv) th.next++;
        th.mode = 'walk'; th.state = 'stun'; th.stun = 1.3;
        if (th.hp <= 0) oust(th);
      } else { th.x += dx / d * step; th.y += dy / d * step; }
      break;
    }
    case 'rocket':
      th.y -= 1300 * dt; th.rot += 16 * dt;
      if (th.y <= 165) {
        th.state = 'fall'; th.vx = 430; th.vy = -250; th.spin = 10; th.landY = Y1;
        th.fallDmg = DEF.fire.dmg; th.fallStun = 1.3; th.after = 'reroute'; th.breachT = 0;
      }
      break;
    case 'attack': {
      const w = S.placed[th.wallId];
      if (!w || kind(w.key) !== 'wall') { th.state = 'move'; break; }
      if(!boost(1)) w.hp -= (th.t.wallDps || 9) * dt; w.anim = 0.1; th.anim += dt * 7;
      if (w.hp <= 0) { float(w.slot.x, w.slot.y - 90, '와장창!', '#fff'); SFX.play('crash'); removeDef(th.wallId); th.state = 'move'; updateHint(); }
      else if (stat(w).thorn) {                                              // 가시 리본 벽: 부수는 동안 찔린다
        th.hp -= stat(w).thorn * dt * damageFactor(th);
        if ((th.prickT = (th.prickT || 0) - dt) <= 0) { th.prickT = 0.7; th.flash = 0.1; float(th.x, th.y - 100, '따끔!', '#9be08a', 22); }
        if (th.hp <= 0) oust(th);
      }
      break;
    }
    case 'breach': {
      th.breachT += dt; th.anim += dt * 8;
      const entry = th.route[th.next].breach, device = S.placed[entrySlot[entry]];
      const lk = device?.disabled > S.waveT ? null : device;
      const lock = !th.t.manualOnly && lk && kind(lk.key) === 'lock' ? stat(lk) : null, bell = lock && lock.bell;
      th.breachNeed = L.entries[entry].breach * (lock ? lock.mult : 1) * (th.type === 'bruiser' ? 0.8 : 1);
      if (lk && kind(lk.key) === 'frost' && lk.cd <= 0 && !th.t.manualOnly && th.mode !== 'fly' && !hiddenTh(th) && !(th.imm.get(lk) > S.time)) {   // 눈꽃 봉인: 손이 얼어붙는다
        const st = stat(lk);
        lk.cd = st.cd; lk.anim = 0.6; th.imm.set(lk, S.time + st.again); th.breachT = 0;
        float(th.x, th.y - 115, '꽁꽁!', '#bfe9ff', 30); SFX.play('ice'); burst('fx_iceburst', th.x - th.dir * 6, th.y - 60, 120, 0.34);
        hurt(th, st.dmg);
        if (!active(th)) break;
        th.state = 'stun'; th.stun = st.hold * (th.t.boss ? 0.6 : 1); th.frozen = true; th.weakT = S.time + st.hold; th.weakK = st.weak;
        break;
      }
      if (bell && (th.bellT = (th.bellT === undefined ? bell : th.bellT) - dt) <= 0) {      // 경보 자물쇠: 종이 울릴 때마다 놀라서 손을 놓친다
        th.bellT = bell; lk.anim = 0.5; th.breachT = Math.max(0, th.breachT - 0.9);
        float(th.x, th.y - 120, '땡땡!', '#ffe27a', 26); SFX.play('bell'); hurt(th, lk.lv===4 ? 8 : 4);
        if (!active(th)) break;
      }
      if (th.breachT >= th.breachNeed) {
        if (th.mode === 'burrow') {                                          // 지하실 벽을 뚫고 나온다
          S.tunnel = true; S.shake = Math.max(S.shake, 6);
          burst('fx_dust2', th.x + 26, th.y - 34, 150, 0.5, 0); puff(th.x + 20, th.y - 30, 16, '#8a5a34'); float(th.x + 30, th.y - 110, '와르르!', '#fff');
          SFX.play('crash');
        } else SFX.play('alarm');
        th.breached = th.next; th.next++; th.breachT = 0; th.state = 'move';
      }
      break;
    }
    case 'leave':                                                           // 가짜 선물에 속아 돌아가는 중
      th.leaveT -= dt; th.x += th.dir * th.t.speed * 1.2 * dt; th.anim += dt * 9; th.alpha = Math.max(0, Math.min(1, th.leaveT / 0.7));
      if (th.leaveT <= 0) th.state = 'gone';
      break;
    case 'steal':
      th.breachT += dt; th.anim += dt * 8;
      if (th.breachT >= 1.2) steal(th);
      break;
    case 'flee':
      th.vy += 1500 * dt; th.x += th.vx * dt; th.y += th.vy * dt; th.rot += th.spin * dt;
      th.scale = Math.max(0.35, th.scale - dt * 0.45);
      if (th.x < X0 - 140 || th.x > X1 + 140 || th.y > HB + 140 || th.y < -1200) th.state = 'gone';
      break;
  }
}

/* ───────── 방어 도구 ───────── */
// 설치물은 눌러서 키운다: ★(lv 1) → ★★(lv 2 = DEF[key].up 의 능력치) → 진화(DEF[key].evo = 다른 도구의 키. 그 종류의 진화 연구가 먼저다)
const UPSTAT = {};
for (const k in DEF) if (DEF[k].up) UPSTAT[k] = Object.assign({}, DEF[k], DEF[k].up);
function stat(d){
  const base=(d.lv>1&&UPSTAT[d.key])||DEF[d.key];
  if(!S.god||!d.slot)return base;
  if(d.statsAt===S.time&&d.statsKey===d.key&&d.statsLevel===d.lv)return d.stats;
  d.statsAt=S.time;d.statsKey=d.key;d.statsLevel=d.lv;
  const trap=trapTool(d),four=d.lv===4;
  const near=lv('link')&&!trap&&Object.values(S.placed).some(o=>o!==d&&!trapTool(o)&&Math.abs(o.slot.x-d.slot.x)<240&&Math.abs(o.slot.y-d.slot.y)<80);
  const factor=trap?1+.5*lv('trap'):(1+.35*lv('force')+(paired(0,1) ? .15:0)+(near ? .45:0))*(boost(1)?2:1);
  const bonus=trap?0:santaDmg()*(combo()==='factory' ? .8:paired(0,1,6) ? .15:0);
  return d.stats={...base,dmg:base.dmg?(base.dmg*factor+bonus)*(four?2:1):base.dmg,
    hp:base.hp&&base.hp*(four?2:1),thorn:base.thorn&&base.thorn*(four?2:1),
    bell:base.bell&&base.bell/(four?1.5:1),sneeze:base.sneeze&&base.sneeze/(four?1.5:1),
    range:base.range&&base.range*(1+.2*lv('scope'))*(boost(1)?1.5:1),
    reach:base.reach&&base.reach*(1+.2*lv('scope'))};
}                // 지금 단계의 능력치
const kind = key => DEF[key].like || key;                                   // 진화형은 바탕 도구처럼 움직인다 (대포만 따로 있다)
// 같은 층에서 x 둘레 r 안을 걷고 있는 다른 도둑들 (폭죽 상자 · 얼음물 양동이가 함께 휩쓴다)
// 구슬이 굴러가는 범위: 집 안에서 쏟으면 바깥벽을 넘지 않는다
function spillSpan(s, r) {
  const inside = s.x > L.wallL && s.x < L.wallR;
  return [inside ? Math.max(s.x - r, L.wallL + 8) : s.x - r, inside ? Math.min(s.x + r, L.wallR - 8) : s.x + r];
}
const nearOnFloor = (th, x, r) => S.thieves.filter(o => o !== th && targetable(o) && !airborne(o) && o.mode === 'walk' && Math.abs(o.y - th.y) < 26 && Math.abs(o.x - x) < r);
function slotRect(s) {
  switch (s.type) {
    case 'floor': return { x: s.x - 40, y: s.y - 66, w: 80, h: 76 };
    case 'stair': return { x: s.x - 40, y: s.y - 44, w: 80, h: 80 };
    case 'climb': return { x: s.x - 32, y: s.y - 52, w: 64, h: 104 };
    case 'roof': return { x: s.x - 42, y: s.y - 50, w: 84, h: 72 };
    case 'mount': return { x: s.x - 34, y: s.y - 62, w: 68, h: 72 };
    case 'ceil': return { x: s.x - 36, y: s.y - 6, w: 72, h: 70 };
    case 'hearth': return { x: s.x - 50, y: s.y - 100, w: 100, h: 104 };
    default: return roofEntry(s) ? { x: s.x - 40, y: s.y - 62, w: 80, h: 74 } : { x: s.x - 34, y: s.y - 126, w: 68, h: 130 };
  }
}
const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
function slotAngle(s) {
  if (s.type === 'roof') return (s.x < L.roof.ridge.x ? -1 : 1) * Math.atan2(L.roof.eaveL.y - L.roof.ridge.y, L.roof.ridge.x - L.roof.eaveL.x);
  if (s.type !== 'stair') return 0;
  let best = null, bd = 1e9;
  for (const k in L.stairs) {
    const [a, b] = L.stairs[k], d = Math.hypot((a.x + b.x) / 2 - s.x, (a.y + b.y) / 2 - s.y);
    if (d < bd) { bd = d; best = [a, b]; }
  }
  let ang = Math.atan2(best[1].y - best[0].y, best[1].x - best[0].x);
  if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
  return ang;
}

function place(id, key, free=false) {
  const d = DEF[key];
  const payment=free?0:price(d.cost);
  if (S.cookies < payment) { toast('쿠키가 모자라요!'); SFX.play('deny'); return false; }
  S.cookies -= payment;
  const s = slotById[id];
  S.placed[id] = { key, lv: 1, spent: payment, age:0, mini:0, magicAt:0, disabled:0, slot: s, hp: d.hp || 0, cd: 0.4, anim: 0, angle: -0.6, ang: slotAngle(s), uses: d.uses || 0, face: s.x < W / 2 ? -1 : 1 };
  if(!free&&lv('copy')&&S.god.copied!==S.stage){
    const dest=L.slots.find(o=>!S.placed[o.id]&&d.slots.includes(o.type));
    if(dest){S.god.copied=S.stage;place(dest.id,key,true);}
  }
  puff(s.x, s.y - 20, 10, '#ffe27a'); SFX.play('place');
  bump('#cookiePill');
  saveBuild();
  return true;
}
function removeDef(id) {
  const d = S.placed[id];
  if (!d) return;
  puff(d.slot.x, d.slot.y - 20, 12);
  delete S.placed[id];
  if (S.upg === id) closeUpg();
}
function sell(id) {
  const d = S.placed[id], back = DEF[d.key].permanent ? Math.floor((d.spent ?? DEF[d.key].cost) / 2) : 0;      // 강화에 쓴 쿠키도 절반 돌려준다
  S.cookies += back;
  float(d.slot.x, d.slot.y - 70, back ? `🍪 +${back}` : '철거', '#ffe27a');
  removeDef(id);
  saveBuild();
}
const inWorld = th => th.x > X0 + 10 && th.x < X1 - 10;
const hiddenTh = th => th.mode === 'dig' || th.mode === 'burrow';
const clickable = th => active(th) && inWorld(th) && th.state !== 'leave' && (!th.cloaked || th.t.manualOnly || lv('eye')) && !(th.mode === 'burrow' && th.state === 'move'); // 직접 맞힐 수 있는가
const targetable = th => clickable(th) && !hiddenTh(th) && !th.t.manualOnly; // 설치물이나 눈덩이의 범위 효과가 닿는가
const trapTarget = (th, reveals) => targetable(th) || (reveals && th.t.manualOnly && clickable(th));
const aimY = th => th.y - 45 * th.t.size;

function updDefenses(dt) {
  for (const id in S.placed) {
    const d = S.placed[id], s = d.slot;
    d.anim = Math.max(0, d.anim - dt);
    if(S.god&&S.phase==='wave'){
      if(d.disabled>S.waveT)continue;
      const trap=trapTool(d);
      const near=!trap&&paired(1,2)&&Object.values(S.placed).some(o=>trapTool(o)&&Math.hypot(o.slot.x-s.x,o.slot.y-s.y)<250);
      d.cd-=dt*(1+.35*lv('time')+(trap ? .3*lv('reset'):.25*lv('reload')))*(trap?(boost(2)?5:1):(boost(1)?3:1))*(near?1.3:1)*(d.lv===4?1.5:1);
    }else d.cd -= dt;
    if (d.volley && S.time >= d.volley.at) firePopbox(d);
    if (d.key === 'sling' || d.key === 'cannon') {
      const big = d.key === 'cannon', st = stat(d), ox = s.x, oy = s.y - 26;
      let best = null, bd = rangeOf(d.key, d);
      for (const th of S.thieves) {
        if (!targetable(th)) continue;
        const dist = Math.hypot(th.x - ox, aimY(th) - oy);
        if (dist < bd) { bd = dist; best = th; }
      }
      if (best) {
        d.angle = Math.atan2(aimY(best) - oy, best.x - ox);
        d.face = best.x < ox ? -1 : 1;
        if (d.cd <= 0) {
          d.cd = lv('double')&&Math.random()<.2*lv('double')?0:st.rate; d.anim = big ? 0.3 : 0.18;
          S.shots.push({ x: ox + (big ? d.face * 22 : 0), y: oy - (big ? 8 : 0), tx: best.x, ty: aimY(best), target: best, speed: big ? 780 : 1000, kind: d.key, dmg: st.dmg, splash: st.splash });
          SFX.play(big ? 'cannon' : 'twang');
        }
      }
    } else if (kind(d.key) === 'nut' && d.cd <= 0) {                         // 호두까기 병정: 가까운 도둑을 망치로 (병정 대장은 닿는 도둑을 모두)
      const st = stat(d), near = S.thieves.filter(th => targetable(th) && !airborne(th) && th.mode !== 'fly' && Math.abs(th.y - s.y) <= 30 && Math.abs(th.x - s.x) < st.reach)
        .sort((a, b) => Math.abs(a.x - s.x) - Math.abs(b.x - s.x));
      if (near.length) {
        d.cd = lv('double')&&Math.random()<.2*lv('double')?0:st.rate; d.anim = 0.32; d.face = near[0].x < s.x ? -1 : 1;
        for (const th of st.area ? near : near.slice(0, 1)) {
          if (th.shield > 0) { ting(th); continue; }
          float(th.x, th.y - 100, '쾅!', '#ffd24a'); burst('fx_impact', th.x, th.y - 50, 62, 0.16); SFX.play('bonk');
          hurt(th, st.dmg);
          if (active(th)) stagger(th, st.stun);
        }
      }
    } else if (kind(d.key) === 'glove' && d.cd <= 0) {
      const st = stat(d), hits = S.thieves.filter(t => !t.t.manualOnly && t.state === 'breach' && t.route[t.next].breach === s.entry);
      if (hits.length) {
        d.cd = st.cd; d.anim = 0.35;
        float(hits[0].x, hits[0].y - 110, st.all ? '쾅!!' : '펑!', '#ffd24a', st.all ? 44 : 36); SFX.play(st.all ? 'boom' : 'boing');
        const crowd = st.all ? [...new Set(hits.concat(nearOnFloor(hits[0], hits[0].x, st.all)))] : hits.slice(0, 1);
        for (const th of crowd) {                                            // 왕주먹 장갑: 그 문을 따는 도둑과 바로 곁의 도둑을 모두
          if (th.mode === 'climb' || th.mode === 'roof' || th.mode === 'fly') knock(th, st.dmg);
          else if (th.mode === 'burrow') { hurt(th, st.dmg); th.breachT = 0; }
          else fling(th, st.back, st.dmg, st.all ? 1.5 : 1.0);
        }
      }
    } else if (kind(d.key) === 'lantern') {                                  // 그림자 등불: 불빛 안에 들어온 도둑이 그림자에 놀라 뒷걸음질 친다
      const st = stat(d), r = rangeOf(d.key, d);
      for (const th of S.thieves) {
        if (!targetable(th) || th.state !== 'move' || th.scareAt > S.time || Math.hypot(th.x - s.x, th.y - 45 - (s.y - 30)) >= r) continue;
        th.scareAt = S.time + st.again; stagger(th, st.scare);
        if (th.state !== 'stun') continue;                                   // 버틴 보스
        if (th.mode === 'walk') th.slide = -th.dir * st.back;
        d.anim = 0.5; float(th.x, th.y - 110, '헉!', '#ffe9a8', 30); SFX.play('miss');
      }
    } else if (kind(d.key) === 'fan' && stat(d).sneeze) {                    // 깃털 선풍기: 바람 속 도둑이 재채기하느라 멈춘다
      const st = stat(d);
      for (const th of S.thieves) {
        if (!targetable(th) || th.state !== 'move' || Math.hypot(th.x - s.x, th.y - 45 - (s.y - 30)) >= st.range) continue;
        if (th.sneezeAt === undefined) th.sneezeAt = S.time + 1.2;
        else if (S.time >= th.sneezeAt) {
          th.sneezeAt = S.time + st.sneeze; stagger(th, st.stun);
          if (th.state === 'stun') { float(th.x, th.y - 105, '에취!', '#eaf4ff', 26); burst('fx_feather', th.x + th.dir * 16, th.y - 66 * th.t.size, 30, 0.5); SFX.play('pop'); }
        }
      }
    }
  }
}

function updShots(dt) {
  for (const s of S.shots) {
    const th = s.target;
    const hit = th && (s.kind === 'santa' ? clickable(th) : targetable(th));
    if (hit) { s.tx = th.x; s.ty = aimY(th); }
    else s.target = null;
    const dx = s.tx - s.x, dy = s.ty - s.y, d = Math.hypot(dx, dy), step = s.speed * dt;
    if (d <= step + 6) {
      s.dead = true;
      puff(s.tx, s.ty, s.kind === 'sling' ? 3 : 7);
      if (s.kind === 'cannon') {                                             // 대포: 둘레의 도둑을 한꺼번에
        burst('fx_splat', s.tx, s.ty, 170, 0.34); S.shake = Math.max(S.shake, 3); SFX.play('boom');
        blast(s.tx, s.ty, s.splash || DEF.cannon.splash, s.dmg || DEF.cannon.dmg);
      } else if (s.kind === 'santa') {
        burst('fx_splat', s.tx, s.ty, 92 + S.up.power * 6, 0.28);
        if (hit) { burst('fx_impact', s.tx, s.ty, 70, 0.16); clickHit(th, s.el, s.helper); } else SFX.play('miss');
        if (s.el) applyElement(hit ? th : null, s.el, s.tx, s.ty);
      } else {
        burst('fx_splat', s.tx, s.ty, 40, 0.2);
        if (hit) {
          if (th.shield > 0) ting(th);
          else {
            hurt(th, s.dmg || DEF.sling.dmg);
            if (th.mode === 'fly') popBalloon(th, 1);
            else if (th.state === 'move' && th.mode === 'walk') stagger(th, 0.12);
          }
        }
      }
    } else {
      s.x += dx / d * step; s.y += dy / d * step;
      if (s.el) S.fx.push({ k: 'p', x: s.x, y: s.y, vx: rand(-40, 40), vy: rand(-40, 40), r: rand(3, 6), life: 0.22, max: 0.25, color: s.el === 'ice' ? '#bfe9ff' : Math.random() < 0.5 ? '#ffb347' : '#ff6a2a' });
    }
  }
  S.shots = S.shots.filter(s => !s.dead);
}

/* ───────── 클릭 = 산타의 눈덩이 ───────── */
function clickHit(th, el, helper = false) {
  // 분신과 미니 산타는 본체의 속성은 이어받되 추가 타격을 재귀적으로 발동하지 않는다.
  if (S.god && helper) {
    if (th.shield > 0) { ting(th); return; }
    if (th.t.manualOnly && th.cloaked && !lv('eye')) return;
    hurt(th, santaDmg() * .7);
    if (active(th) && th.balloons) popBalloon(th,1);
    if (lv('dual')) applyElement(active(th)?th:null,el==='fire'?'ice':'fire',th.x,th.y-40);
    return;
  }
  if (S.god && battle && !th.shield) { impactMagic(th); if (!active(th)) return; }
  SFX.play('hit');
  if (th.t.manualOnly) {
    revealShadow(th);
    float(th.x, th.y - 100, '퍽!', '#fff');
    hurt(th, santaDmg());
    if (active(th)) stagger(th, 0.4);
    return;
  }
  if (th.shield > 0 && !airborne(th)) {                                     // 방패부터 부숴야 한다
    th.shield=Math.max(0,th.shield-(lv('eye')?3:1)); SFX.play('ting'); burst('fx_impact', th.x + th.dir * 26, th.y - 60, 60, 0.16);
    hurt(th, santaDmg() * 0.3);
    if (!active(th)) return;
    if (th.shield <= 0) {
      float(th.x, th.y - 130, '방패가 부서졌다!', '#ffe27a', 30); SFX.play('crash'); S.shake = Math.max(S.shake, 5);
      burst('fx_dust2', th.x, th.y - 50, 130, 0.4, 0); stagger(th, 1.4, true);
    } else float(th.x, th.y - 120, `방패 ${th.shield}`, '#cfe3ff', 24);
    return;
  }
  if (airborne(th)) { hurt(th, 3 + S.up.power); return; }
  const m = th.mode;
  if (m === 'fly') { hurt(th, santaDmg() / 2); if (active(th)) popBalloon(th, el === 'fire' ? 3 : 1); }
  else if (m === 'dig') unearth(th);
  else if (m === 'burrow') { float(th.x + 30, th.y - 90, '쿵!', '#fff'); hurt(th, santaDmg()); th.breachT = Math.max(0, th.breachT - 1.6); }
  else if (m === 'fence' && !th.t.boss) { float(th.x, th.y - 100, '어이쿠!', '#fff'); fenceKnock(th, santaDmg()); }
  else if (m === 'climb' || m === 'roof') { float(th.x, th.y - 100, '으악!', '#fff'); extKnock(th); }
  else if (m === 'stairs' || m === 'ladder') { float(th.x, th.y - 100, '으악!', '#fff'); tumble(th, 10); }
  else {
    float(th.x, th.y - 100, '퍽!', '#fff');
    hurt(th, santaDmg());
    if (active(th) && m !== 'drop') {
      // 보스가 비틀거림을 버티는 동안 연사로 문 따기까지 무한 초기화되던 문제.
      const resists = S.god && th.t.boss && S.time < th.guardAt;
      stagger(th, 0.4);
      if (!resists) th.breachT = Math.max(0, th.breachT - (th.t.boss ? 0.3 : 1));
    }
  }
}
// 속성 눈덩이: (x, y)에 터진다. th = 바로 맞은 도둑(빗나갔으면 null)
function applyElement(th, el, x, y) {
  const lv = S.up[el] - 1;
  if (lv < 0) return;
  const u = UP[el], R = u.radius[lv], near = o => o === th || (R > 0 && Math.hypot(o.x - x, o.y - 45 * o.t.size - y) < R + 14 * o.t.size);
  if (el === 'ice') {
    burst('fx_iceburst', x, y, 96 + R * 1.5, 0.3); SFX.play('ice');
    for (const o of S.thieves) {
      if (!targetable(o) || o.shield > 0 || !near(o)) continue;
      o.slowT = u.time[lv]; o.slowK = o.t.boss ? 0.75 : u.slow; if(!S.god?.levels.dual)o.burnT = 0;
      if (o === th && u.freeze[lv] && !o.t.boss && S.time > o.freezeAt && !airborne(o) && o.mode === 'walk') {   // 꽁꽁!
        o.freezeAt = S.time + 4; stagger(o, u.freeze[lv]);
        if (o.state === 'stun') { o.frozen = true; float(o.x, o.y - 120, '꽁꽁!', '#bfe9ff', 26); }
      }
    }
  } else if (el === 'fire') {
    burst('fx_fireburst', x, y, 90 + R * 1.5, 0.32); SFX.play('flame');
    for (const o of S.thieves) {
      if (!targetable(o) || o.shield > 0 || !near(o)) continue;
      o.burnT = u.time; o.burn = u.burn[lv]; if(!S.god?.levels.dual)o.slowT = 0;
      if (o !== th) { hurt(o, santaDmg() * 0.4); if (active(o) && o.mode === 'fly' && !airborne(o)) popBalloon(o, 1); }
    }
  }
}
// 눈덩이 한 방 (시험·자동 진행에서도 쓴다)
function santaHit(th) { const x = th.x, y = th.y - 45 * th.t.size; clickHit(th, S.element); if (S.element) applyElement(active(th) ? th : null, S.element, x, y); }
const touchPad = n => S.touch ? n / fitK / cam.z : 0;                       // 손가락은 마우스보다 굵다: 실제 화면에서 n px만큼 판정을 넓힌다
function thiefAt(p) {
  let best = null, bd = 1e9;
  const pad = touchPad(20);
  for (const th of S.thieves) {
    if (!clickable(th)) continue;
    const s = th.t.size, fly = th.mode === 'fly' && th.balloons, cx = th.x, cy = th.y - (fly ? 95 : 45) * s;   // 풍선까지 맞힐 수 있게
    if (Math.abs(p.x - cx) < (fly ? 48 : 38) * s + pad && Math.abs(p.y - cy) < (fly ? 120 : 62) * s + pad) {
      const d = Math.hypot(p.x - cx, p.y - cy);
      if (d < bd) { bd = d; best = th; }
    }
  }
  return best;
}
function santaThrow(p, th, auto) {
  if (!auto) { if (S.santaCd > 0) return; S.santaCd = santaCdTime(); }
  S.santaThrow = 0.22; SFX.play('throw');
  const ox = L.santa.x, oy = L.santa.y - 60;
  S.santaAim = p.x < ox ? -1 : 1;
  if(lv('multi'))for(const o of S.thieves.filter(o=>o!==th&&inYard(o)&&clickable(o)).slice(0,lv('multi')))extraShot(o,ox,oy,auto);
  S.shots.push({ x: ox, y: oy, tx: p.x, ty: p.y, target: th || null, speed: 2400, kind: 'santa', el: S.element });
}
// 알아서 던질 때 고르는 도둑: 선물을 집는 도둑 → 선물 더미에 가장 가까이 온 도둑
function autoTarget(all) {
  let best = null, bs = -1;
  for (const th of S.thieves) {
    if (!clickable(th) || (!all && !inYard(th)) || (!all && !lv('eye') && (th.cloaked || hiddenTh(th)))) continue;   // 숨은 도둑은 직접 찾아 눌러야 한다
    const sc = (th.state === 'steal' ? 2 : 0) + th.next / th.route.length;
    if (sc > bs) { bs = sc; best = th; }
  }
  return best;
}
const aimAt = th => ({ x: th.x, y: th.y - (th.mode === 'fly' && th.balloons ? 95 : 45) * th.t.size });
const CLONE_X = -92;                                                         // 분신이 서는 자리 (산타 기준)
function updSantaHelpers(dt) {
  if (S.phase !== 'wave') { if (S.cloneT > 0) { S.cloneT = 0; refreshCards(); } return; }       // 밤이 끝나면 분신도 사라진다
  if (S.up.auto > 0 && (S.autoT += dt) >= UP.auto.every[S.up.auto - 1] * Math.pow(0.93, S.up.speed)/handSpeed()) {   // 자동 던지기
    const th = autoTarget();
    if (th) { S.autoT = 0; santaThrow(aimAt(th), th, true); }
  }
  S.cloneThrow = Math.max(0, S.cloneThrow - dt);
  if (S.cloneT > 0) {                                                       // 분신술
    S.cloneT -= dt;
    if (S.cloneT <= 0) { puff(L.santa.x + CLONE_X, L.santa.y - 60, 18, '#bfe9ff'); refreshCards(); }
    else if ((S.cloneCd -= dt) <= 0) {
      const th = autoTarget();
      if (th) {
        const p = aimAt(th), ox = L.santa.x + CLONE_X;
        S.cloneCd = CLONE.every * Math.pow(0.93, S.up.speed); S.cloneThrow = 0.22; S.cloneAim = p.x < ox ? -1 : 1;
        S.shots.push({ x: ox, y: L.santa.y - 60, tx: p.x, ty: p.y, target: th, speed: 2400, kind: 'santa', el: S.element });
      }
    }
  }
}
function useClone() {
  if (S.cloneT > 0) return;
  if (S.phase !== 'wave') { toast('도둑이 오는 밤에 쓸 수 있어요'); SFX.play('deny'); return; }
  if (S.clones <= 0) return;
  S.clones--; S.cloneT = CLONE.time; S.cloneCd = 0.3;
  puff(L.santa.x + CLONE_X, L.santa.y - 60, 22, '#bfe9ff'); float(L.santa.x + CLONE_X, L.santa.y - 150, '분신술!', '#bfe9ff', 36); SFX.play('unlock');
  refreshCards();
}

/* ───────── 단계 진행 ───────── */
let checkpoint = null, saveWarned = false;
function storageError() {
  if (saveWarned) return;
  saveWarned = true;
  toast('이 브라우저에서는 진행 상태를 저장할 수 없어요');
}
function campaignSnapshot(stage, postQuiz = false) {
  return {
    version: 1, stage, postQuiz, mode: S.mode, god:S.god?JSON.parse(JSON.stringify(S.god)):null,
    cookies: S.cookies, gifts: S.gifts, score: S.score, earned: S.earned, ousted: S.ousted, quizOk: S.quizOk,
    element: S.element, up: { ...S.up }, unlocked: { ...S.unlocked }, usedQuiz: [...S.usedQuiz], clones: S.clones, streak: S.streak,
    placed: Object.entries(S.placed).map(([id, { key, lv, spent, hp, uses, cd, age }]) => ({ id, key, lv, spent, hp, uses, age, cd: Math.max(0, cd) }))
  };
}
// 수동 저장은 전투 중인 객체를 한 번에 복제한다. 발사체의 표적, 기차와 설치물,
// 함정 면역(Map) 및 타격 기록(Set)이 복원 뒤에도 같은 객체를 가리켜야 한다.
const pauseFields = [
  'phase', 'time', 'speed', 'speedK', 'night', 'mid', 'tunnel', 'autoStart',
  'waveT', 'waveTotal', 'queue', 'quizAt', 'thieves', 'placed', 'shots', 'trains', 'fx',
  'santaCd', 'santaThrow', 'santaAim', 'santaMood', 'santaMoodKind', 'autoT',
  'cloneT', 'cloneCd', 'cloneThrow', 'cloneAim', 'shake', 'flashRed', 'tab', 'selected', 'scr', 'mouse'
];
function pausedSnapshot() {
  const data = campaignSnapshot(S.stage);
  const state = Object.fromEntries(pauseFields.map(key => [key, S[key]]));
  data.pause = structuredClone({ state, battle, cam, darkK, prints });
  return data;
}
function validPause(saved) {
  const p = saved.pause, s = p?.state;
  if (!s || !['build', 'wave'].includes(s.phase) || saved.postQuiz || !p.cam ||
      !pauseFields.every(k => Object.hasOwn(s, k)) || ![1, 2].includes(s.speed) ||
      ![s.time, s.waveT, s.waveTotal, s.autoStart, s.quizAt, p.cam.cx, p.cam.z].every(Number.isFinite) ||
      ![s.queue, s.thieves, s.shots, s.trains, s.fx, p.prints].every(Array.isArray)) return false;
  if (s.phase === 'wave' && saved.mode === 'god' && !Array.isArray(p.battle?.zones)) return false;
  return s.placed && Object.entries(s.placed).every(([id, d]) => slotById[id] && DEF[d?.key] && d.slot?.id === id) &&
    s.queue.every(q => TH[q?.type]) &&
    s.thieves.every(th => TH[th?.type] && th.t && th.imm instanceof Map && Array.isArray(th.route));
}
function restorePause(saved) {
  const p = structuredClone(saved.pause);
  for (const key of pauseFields) S[key] = p.state[key];
  S.stage = saved.stage;
  battle = p.battle;
  darkK = p.darkK;
  prints.splice(0, prints.length, ...p.prints);
  for (const [id, d] of Object.entries(S.placed)) d.slot = slotById[id];
  Object.assign(cam, p.cam);
  setZoom(cam.tz);
  syncSpeedButton();
  syncNight();
  refreshCards();
  updateHint();
  syncHUD();
  pauseGame(true);
}
function saveCheckpoint(stage = S.stage, postQuiz = false) {
  checkpoint = campaignSnapshot(stage, postQuiz);
  window.CAMPAIGN_SAVE.write(checkpoint).catch(storageError);
}
function saveBuild() {
  if (S.phase === 'build') saveCheckpoint();
}
function validCheckpoint(saved) {
  if(saved?.mode==='god'&&!G.valid(saved.god))return false;
  if (saved?.pause && !validPause(saved)) return false;
  return saved?.version === 1 && Object.hasOwn(MODES, saved.mode) && Number.isInteger(saved.stage) &&
    saved.stage >= 1 && saved.stage <= (MODES[saved.mode].last||LAST) && Array.isArray(saved.placed) && Array.isArray(saved.usedQuiz) &&
    saved.up && saved.unlocked && ['cookies', 'gifts', 'score', 'earned', 'ousted', 'quizOk'].every(key => Number.isFinite(saved[key])) && saved.gifts > 0;
}
function restoreCampaign(saved) {
  for (const key of ['cookies', 'gifts', 'score', 'earned', 'ousted', 'quizOk']) S[key] = saved[key];
  for (const key in UP) S.up[key] = Math.min(UP[key].cost.length, Math.max(0, saved.up[key] | 0));
  for (const key in DEF) if (saved.unlocked[key] === true) S.unlocked[key] = true;
  S.element = ['ice', 'fire'].includes(saved.element) && S.up[saved.element] > 0 ? saved.element : null;
  S.usedQuiz = saved.usedQuiz.filter(i => Number.isInteger(i) && i >= 0 && i < QUIZ.length);
  S.clones = Math.min(CLONE.max, Math.max(0, saved.clones | 0)); S.streak = Math.min(CLONE.need - 1, Math.max(0, saved.streak | 0));
  if (saved.pause) return; // 일시정지 저장은 restorePause에서 설치물과 전투 상태를 함께 복원한다.
  // 손상된 설치물만 건너뛰고 나머지 진행은 복원한다.
  for (const item of saved.placed) {
    if (!item || typeof item.id !== 'string' || typeof item.key !== 'string') continue;
    const { id, key, lv, spent, hp, uses, cd } = item;
    if (!(S.god?[1,2,3,4]:[1,2,3]).includes(lv) || ![spent, hp, uses, cd].every(v => Number.isFinite(v) && v >= 0)) continue;
    const s = slotById[id], d = DEF[key];
    if (!s || !d?.slots?.includes(s.type) || S.placed[id]) continue;
    S.placed[id] = { key, lv, spent, hp, uses, cd, age:item.age||0, slot: s, anim: 0, angle: -0.6, ang: slotAngle(s), face: s.x < W / 2 ? -1 : 1 };
  }
  S.stage = saved.postQuiz ? saved.stage : saved.stage - 1;
}
function newGame(mode, saved) {
  if (mode && MODES[mode]) S.mode = mode;
  const m = M();
  Object.assign(S, {
    stage: 0, cookies: m.cookies, gifts: m.gifts, ousted: 0, score: 0, earned: 0, quizOk: 0, thieves: [], shots: [], fx: [],
    placed: {}, queue: [], usedQuiz: [], quizAt: 0, quizOn: false, selected: null, trains: [], met: {},
    santaCd: 0, santaThrow: 0, santaMood: 0, shake: 0, flashRed: 0,
    unlocked: {}, up: { power: 0, speed: 0, ice: 0, fire: 0, auto: 0 }, element: null, tab: CATS[0].id, saved: null, win: false,
    autoT: 0, clones: 0, streak: 0, cloneT: 0, cloneCd: 0, cloneThrow: 0
  });
  ORDER.forEach(k => { if (!DEF[k].research && DEF[k].from <= 1) S.unlocked[k] = true; });      // 처음부터 쓸 수 있는 도구
  battle=null;
  S.god=S.mode==='god'?Object.assign(G.fresh(),saved?.god):null;
  if(S.god){G.initArt();S.god.fieldSeed??=Math.floor(Math.random()*6);}
  if(S.god||!/[?&]ascend/.test(location.search))Ascension.restore(combo());
  if (saved) restoreCampaign(saved);
  $('#lastNo').textContent=lastNight();
  $('#growthBtn').classList.toggle('hidden',!S.god);
  $('#hud').classList.toggle('divine',!!S.god);
  $('#modeIco').textContent = m.icon;
  cam.tcx = W / 2;
  select(null);
  toggleShop(false);
  hideOverlay(); clearNotes();
  fitPalette();
  if (saved?.pause) { restorePause(saved); return; }
  if (S.god&&saved?.postQuiz) {rewardStep();return;}
  if (saved?.postQuiz) {
    S.phase = 'quiz';
    showQuiz(toBuild);
  } else toBuild();
}
function syncNight() {
  $('#startBtn').classList.toggle('hidden', S.phase !== 'build');
  const tag = $('#nightTag'), nk = S.night && NIGHTS[S.night];
  tag.textContent = nk ? `${nk.icon} ${nk.name}` : ''; tag.classList.toggle('hidden', !nk);
}
function toBuild() {
  S.phase = 'build'; S.stage++; battle=null;
  S.night = S.god?G.night(S.stage):window.nightKind(S.stage);
  S.mid = midBossOf(S.stage);
  S.speedK = Math.min(1.35, 1 + 0.02 * (effNight(S.stage) - 1)) * M().speed*(S.night==='red'?1.15:1);
  S.tunnel = false;
  S.autoStart = S.stage > 1 ? 35 : 0;
  if(lv('supply')&&S.god.supplied!==S.stage){
    S.god.supplied=S.stage;
    const options=L.slots.filter(s=>!S.placed[s.id]&&['floor','mount','entry','ceil'].includes(s.type));
    if(options.length){
      const dest=pick(options);
      place(dest.id,{floor:'jack',mount:'sling',entry:'lock',ceil:'bucket'}[dest.type],true);
    }
  }
  syncNight();
  showBrief(); refreshCards(); updateHint();
  SFX.music('build');
  saveBuild();
}
// 밤 안내 모달: 그 밤에 새로 나오는 것만 짧게 알린다 (새 도둑 · 두목은 그림과 한 줄). 새로울 것이 없는 밤에는 띄우지 않는다.
// again = HUD의 「안내」 버튼으로 열었다 → 오늘 밤에 오는 도둑을 모두 보여 준다
function showBrief(again) {
  const n = S.stage, nk = S.night && NIGHTS[S.night], news = [];
  const who = Object.keys(TH).filter(k => TH[k].from === n&&(!TH[k].god||S.god));
  const condNew = nk && (S.god||!Array.from({ length: n - 1 }, (_, i) => window.nightKind(i + 1)).includes(S.night));      // 이런 밤은 처음이다
  const line = (ico, html) => news.push(`<li><span class="ico">${ico}</span><div>${html}</div></li>`);
  // 새 침입로 = 오늘 밤 처음으로 도둑이 노리는 곳
  const firstUse = e => Math.min(...Object.values(TH).filter(t => t.weight > 0).flatMap(t => t.targets.filter(tg => tg[0] === e).map(tg => Math.max(tg[1], t.from))));
  const fresh = n > 1 ? Object.keys(L.entries).filter(e => firstUse(e) === n) : [];
  if (fresh.length) line('🚪', `<b>새 침입로</b> ${fresh.map(e => L.entries[e].label).join(', ')}`);
  const res = ORDER.filter(k => DEF[k].from === n && DEF[k].research > 0);
  if (res.length) line('🔬', `<b>새 연구</b> ${res.map(k => `<span class="chip"><canvas data-def="${k}" width="128" height="128"></canvas>${DEF[k].name}</span>`).join('')}`);
  const ups = Object.keys(UP).filter(k => UP[k].from === n && n > 1);
  if (ups.length) line('🎅', `<b>새 강화</b> ${ups.map(k => `<span class="chip">${UP[k].icon} ${UP[k].name}</span>`).join('')}`);
  const evos = Object.keys(DEF).filter(k => DEF[k].of && DEF[k].from === n);
  if (evos.length) line('✨', `<b>새 진화</b> ${evos.map(k => `<span class="pair">${DEF[DEF[k].of].name} ▶ <span class="chip"><canvas data-def="${k}" width="128" height="128"></canvas>${DEF[k].name}</span></span>`).join('')}`);
  if(S.god&&n===1)line('🎴','두 밤마다 성장 카드 한 장을 골라요. 서로 다른 힘을 조합해 숨은 능력을 발견하세요.');
  if(S.god&&again){
    for(const type of fieldBosses(n))line('⚠️','<b>'+TH[type].name+'</b> '+TH[type].intro);
  }
  if(S.god&&n===30)line('👑','도둑 대왕을 넘어서 50번째 밤 악신까지 막으세요.');
  if (n === 2) line('⬆', '<b>설치물을 누르면</b> 강화할 수 있어요');
  if (n === 1) {
    line('👆', '<b>도둑을 누르면</b> 눈덩이를 던져요');
    line('🍪', '<b>카드를 고르고</b> 빛나는 자리에 설치해요');
  }
  const all = again ? Object.keys(TH).filter(k => !who.includes(k) && TH[k].from < n && (TH[k].weight > 0 || k === S.mid)) : [];
  if (!again && !who.length && !condNew && !news.length) return;
  note({
    host: 'santa_quiz', cls: 'brief', btn: again ? '닫기' : n === 1 ? '시작 ▶' : '확인',
    html: `<h2>${nk ? nk.icon : '🌙'} ${n}번째 밤${n >= lastNight() ? ' — 마지막 밤!' : ''}</h2>
      ${nk && (condNew || again) ? `<p class="cond"><b>${nk.name}</b> — ${S.touch && nk.touch || nk.desc}</p>` : ''}
      ${who.length ? `<div class="whos">${who.map(k => `<div class="who${TH[k].boss ? ' boss' : ''}"><canvas data-face="${k}" width="320" height="320"></canvas>
        <div><span class="tag">${TH[k].boss ? '⚠️ 새 두목' : '🆕 새 도둑'}</span><b>${TH[k].name}</b><p>${S.god&&k==='king'?'부하를 부르는 도둑 대왕이 나타나요. 오늘 밤을 지키면 다음 밤으로 이어져요.':TH[k].intro}</p></div></div>`).join('')}</div>` : ''}
      ${all.length ? `<div class="roster">${all.map(k => `<span class="mini${TH[k].boss ? ' boss' : ''}"><canvas data-face="${k}" width="144" height="144"></canvas>${TH[k].name}</span>`).join('')}</div>` : ''}
      ${news.length ? `<ul class="news">${news.join('')}</ul>` : ''}`
  });
}
// 마지막 밤까지 한 계열에 집중하지 않은 판과 이전 버전의 저장본도 끝까지 진행할 수 있다.
// 부족한 변신만 직접 고른다. 카드 수나 카드 자체의 효과는 추가하지 않는다.
function finalPath(done) {
  const g = S.god;
  if (!g || S.stage !== lastNight() || combo()) { done(); return; }
  S.quizOn = true;
  dropPointers();
  toggleShop(false);
  closeUpg();
  const first = g.main === null;
  const choices = [0, 1, 2].filter(i => i !== g.main).sort((a, b) => g.points[b] - g.points[a]);
  const cards = choices.map((i, index) => {
    const key = first ? G.skills[i] : G.combos[g.main][i];
    return `<button class="fate${index ? '' : ' recommended'}" data-path="${i}" style="--rarity:#ffe2a0;--delay:0s">
      ${index ? '' : '<strong>추천</strong>'}<small>${G.labels[i]} · ${g.points[i]}장</small>
      <b>${Ascension.modes[key][0]}</b><span>${G.effects[key]}</span></button>`;
  }).join('');
  showOverlay(`<div class="panel godPanel"><small>50번째 밤 · 마지막 선택</small>
    <h2>${first ? '각성할 계열을 고르세요' : '초월할 능력을 고르세요'}</h2>
    <p>${first ? '각성한 뒤 다른 계열을 더해 초월해요.' : Ascension.modes[G.skills[g.main]][0] + '에서 이어지는 초월이에요.'}</p>
    <div class="fateDeck">${cards}</div></div>`);
  document.querySelectorAll('[data-path]').forEach(button => {
    button.onclick = async () => {
      document.querySelectorAll('[data-path]').forEach(b => { b.disabled = true; });
      const group = Number(button.dataset.path);
      if (first) g.main = group;
      else g.sub = group;
      const key = first ? G.skills[group] : combo();
      remember(key);
      hideOverlay();
      SFX.play('unlock');
      try { await Ascension.play(key, stageEl); }
      catch { toast('연출을 불러오지 못했어요. 능력은 적용됐어요.'); }
      if (S.god !== g) return;
      S.quizOn = false;
      saveBuild();
      finalPath(done);
    };
  });
}
function startWave() {
  if (S.phase !== 'build'||(S.god&&held())) return;
  if (S.god && S.stage === lastNight() && !combo()) { finalPath(startWave); return; }
  saveBuild();
  S.phase = 'wave'; S.queue = makeWave(S.stage); if(S.god)prepareBattle(); S.waveT = 0; S.waveTotal = S.queue.length; S.autoStart = 0;
  // 밤 도중의 산타 퀴즈: 도둑이 열에 넷쯤 나왔을 때 (두목은 한가운데에 나오므로 겹치지 않는다)
  S.quizAt = S.stage % QUIZ_EVERY === QUIZ_MID && S.queue.length ? S.queue[Math.floor(S.queue.length * 0.4)].at + 0.8 : 0;
  $('#startBtn').classList.add('hidden');
  warmFaces(S.stage + 1);
  SFX.play('start'); SFX.music('wave');
}
/* ───────── 설치물 강화 · 진화 ─────────
 * 카드를 고르지 않은 채 설치물을 누르면 그 위에 작은 창(#upg)이 뜬다: ★ → ★★ 강화 → (진화 연구) → 진화
 */
// 이 설치물의 다음 단계. null = 더 키울 수 없다 (한 밤만 쓰는 도구 · 끝까지 키운 것)
function nextStep(d) {
  const D = DEF[d.key], e = D.evo && DEF[D.evo];
  if(mainIs(1)&&d.lv===3)return {act:'four',cost:price(180,true),name:'★★★★',label:'4성 강화',text:d.key==='feather'?'재채기 발동 속도 +50%':d.key==='bell'?'종 피해 2배 · 발동 속도 +50%':d.key==='thorn'?'가시 피해와 내구도 2배':'피해 2배 · 재장전 속도 +50%',stats:stat({...d,lv:4})};
  if (d.lv < 2 && D.up) return { act: 'up', cost: price(D.up.cost,true), label: '강화', name: '★★', text: D.up.tip, stats: UPSTAT[d.key] };
  if (!e) return null;
  const next = { name: `✨ ${e.name}`, text: e.desc, stats: e };
  if (S.stage < e.from) return { ...next, act: 'wait', label: `${e.from}번째 밤부터 연구` };
  if (!S.unlocked[D.evo]) return { ...next, act: 'research', cost: price(e.research,true), label: '진화 연구', evolveCost: price(e.cost,true) };
  return { ...next, act: 'evolve', cost: price(e.cost,true), label: '진화' };
}
function upgradeCue(id, d) {
  if (S.phase !== 'build' || S.upg === id) return null;
  const n = nextStep(d);
  if (!n || n.act === 'wait' || S.cookies < n.cost) return null;
  return { x: d.slot.x, y: slotRect(d.slot).y - 12 - Math.abs(Math.sin(S.time * 4 + d.slot.x * 0.02)) * 9, evolution: n.act !== 'up' };
}
function stepUp(id) {
  const d = S.placed[id], n = d && nextStep(d), s = d && d.slot;
  if (!n || n.act === 'wait') return;
  if (n.act === 'research') { research(DEF[d.key].evo); renderUpg(); return; }
  if (S.cookies < n.cost) { toast('쿠키가 모자라요!'); SFX.play('deny'); return; }
  S.cookies -= n.cost; d.spent = (d.spent || 0) + n.cost; bump('#cookiePill');
  if(n.act==='four'){d.lv=4;float(s.x,s.y-96,'★★★★','#ffdc77');}
  else if (n.act === 'up') { d.lv = 2; float(s.x, s.y - 96, '★★ 강화!', '#ffe27a', 30); }
  else {
    d.key = DEF[d.key].evo; d.lv = 3;
    float(s.x, s.y - 100, `✨ ${DEF[d.key].name}!`, '#ffe27a', 32); burst('fx_impact', s.x, s.y - 40, 120, 0.3); S.shake = Math.max(S.shake, 4);
  }
  if (stat(d).hp) d.hp = stat(d).hp;                                        // 방어벽은 새것처럼 튼튼해진다
  puff(s.x, s.y - 30, 18, '#ffe27a'); SFX.play('unlock');
  renderUpg();
  saveBuild();
}
function openUpg(id) { S.upg = id; toggleShop(false); $('#tip').classList.add('hidden'); SFX.play('tick'); renderUpg(); }
function closeUpg() { S.upg = null; $('#upg').classList.add('hidden'); }
const upgradeStats = {
  hp: ['내구도', ''], dmg: ['피해', ''], range: ['사거리', 'px'], rate: ['공격 간격', '초'],
  cd: ['재사용', '초'], mult: ['침입 지연', '배'], stun: ['기절', '초'], back: ['날리는 거리', 'px'],
  slow: ['감속', '%'], splash: ['효과 반경', 'px'], reach: ['도달 거리', 'px'], push: ['밀치는 거리', 'px'],
  hold: ['얼리는 시간', '초'], limp: ['절뚝거림', '초'], again: ['다시 걸리기까지', '초']
};
function upgradePreview(current, next) {
  const rows = [];
  for (const [key, [label, unit]] of Object.entries(upgradeStats)) {
    if (next[key] === undefined || current[key] === next[key]) continue;
    const value = n => (unit === '%' ? Math.round(n * 100) : n) + unit;
    rows.push(`<li><span>${label}</span><strong>${current[key] === undefined ? '' : `${value(current[key])} → `}${value(next[key])}</strong></li>`);
  }
  return rows.length ? `<ul class="upgrade-stats">${rows.join('')}</ul>` : '';
}
function renderUpg() {
  const d = S.placed[S.upg], box = $('#upg');
  if (!d) { closeUpg(); return; }
  const D = DEF[d.key], n = nextStep(d);
  const short = S.cookies < n?.cost;
  box.innerHTML = `<b>${D.name} <i>${D.of ? '✨' : d.lv > 1 ? '★★' : '★'}</i></b>` + (!n
    ? `<p class="max">${D.of || D.up ? '최고 단계' : D.desc}</p>`
    : `<p><em>${n.name}</em> ${n.text}</p>${upgradePreview(stat(d), n.stats)}
      ${n.act === 'wait' ? `<p class="max">${n.label}</p>` : `<button${short ? ' disabled' : ''}>${n.label} 🍪${n.cost}</button>`}
      ${short ? `<p class="upgrade-cost">쿠키 ${n.cost - S.cookies}개가 더 필요해요</p>` : ''}
      ${n.evolveCost ? `<p class="upgrade-cost">연구 후 설치물마다 진화 🍪${n.evolveCost}</p>` : ''}`);
  const b = box.querySelector('button');
  if (b) b.onclick = () => stepUp(S.upg);
  box.classList.remove('hidden');
  placeUpg();
}
// 창을 설치물 바로 위에 붙여 둔다 (화면을 옮기면 따라간다. 위가 좁으면 아래에 단다)
function placeUpg() {
  const d = S.placed[S.upg], box = $('#upg');
  if (!d || (S.phase !== 'build' && S.phase !== 'wave')) { closeUpg(); return; }
  const r = slotRect(d.slot), top = toScr(r.x + r.w / 2, r.y - 22), bot = toScr(r.x + r.w / 2, r.y + r.h + 22);
  const inset = 12, half = box.offsetWidth * uiK / 2, height = box.offsetHeight * uiK;
  const topLimit = hudBottom() + inset, bottomLimit = palTop() - inset;
  const minTop = topLimit + height, maxBottom = bottomLimit - height;
  const below = top.y < minTop && bottomLimit - bot.y > top.y - topLimit;
  box.classList.toggle('below', below);
  box.style.left = Math.max(inset + half, Math.min(W - inset - half, top.x)) + 'px';
  const y = below ? Math.max(topLimit, Math.min(maxBottom, bot.y)) : Math.max(minTop, Math.min(bottomLimit, top.y));
  box.style.top = y + 'px';
}

function clearStage() {
  S.phase = 'clear'; S.clearT = 2.6;
  S.bonus = S.god?15+Math.min(25,S.stage*2):window.NIGHT_BONUS.base + S.stage * window.NIGHT_BONUS.step; earn(S.bonus); addScore(SCORE.night + SCORE.nightStep * S.stage);
  for (const id in S.placed) {
    const d = S.placed[id];
    if (!DEF[d.key].permanent && !mainIs(2) && (!S.god || (d.age=(d.age||0)+1)>lv('recycle'))) delete S.placed[id];
    if(S.god&&d.hp&&lv('repair'))d.hp=Math.min(stat(d).hp,d.hp+.35*lv('repair')*stat(d).hp);
    delete d.volley;
    d.away = false; d.trips = 0;
  }
  S.trains = [];
  if(S.god&&S.stage<lastNight()){if(lv('tune'))autoUpgrade();setupRewards();}
  else if (S.stage < lastNight()) {
    const postQuiz = S.stage % QUIZ_EVERY === 0;
    saveCheckpoint(postQuiz ? S.stage : S.stage + 1, postQuiz);
  }
  SFX.play('clear'); SFX.music('build'); updateHint();
}
function afterClear() {
  if (S.stage >= lastNight()) finalPath(() => finish(true));
  else if(S.god)rewardStep();
  else if (S.stage % QUIZ_EVERY === 0) showQuiz(toBuild);
  else toBuild();
}

/* ───────── 끝 · 랭킹 ───────── */
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 저장할 수 없는 환경 */ } }
};
const hardOpen = () => store.get('santa_hard') === '1';                     // 쉬움을 깨면 열린다
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 랭킹: 브라우저에 저장해 두고, 한 판이 끝나거나 랭킹을 열 때 서버에 물어서 모두가 함께 쓰는 순위로 바꾼다.
//   배포본은 RANK_API(js/data.js → rank-server/), 내 컴퓨터 · 같은 와이파이에서 tools/serve.py 로 띄웠으면 그 서버(api/rank)를 쓴다.
//   플레이 중에는 순위를 요청하지 않는다.
const RANK = {
  KEY: 'santa_rank_v1', WAIT: 'santa_rank_wait', AT: 'santa_rank_at', MAX: 10, data: {}, shared: false, at: 0, wait: [],
  url: !/^https?:$/.test(location.protocol) ? ''
    : /^(localhost$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\]$)|\.local$/.test(location.hostname) ? 'api/rank' : window.RANK_API || '',
  norm(d) {
    const o = {};
    for (const m in MODES) {
      const seen = new Set();
      o[m] = (d && Array.isArray(d[m]) ? d[m] : [])
        .filter(e => e && typeof e.name === 'string' && Number.isFinite(e.score) && !seen.has(e.id) && seen.add(e.id))
        .sort((a, b) => b.score - a.score).slice(0, this.MAX);
    }
    return o;
  },
  set(d) { this.data = this.norm(d); store.set(this.KEY, JSON.stringify(this.data)); },
  keep() { this.wait = this.wait.slice(-5); store.set(this.WAIT, JSON.stringify(this.wait)); },
  // 서버가 돌려준 순위를 받아 둔다. 아직 못 보낸 내 기록은 그 위에 얹어 보여 준다.
  issued: 0, applied: 0,
  take(d, seq) {
    // 먼저 보낸 조회가 늦게 끝나도 새로 등록한 순위를 덮지 않는다.
    if (seq < this.applied) return;
    this.applied = seq;
    const s = this.norm(d), o = {};
    for (const m in MODES) o[m] = s[m].concat(this.wait.filter(w => w.mode === m));
    this.set(o); this.shared = true; this.at = Date.now(); store.set(this.AT, String(this.at));
  },
  // 저장해 둔 것만 읽는다 (서버에는 묻지 않는다)
  load() {
    const read = k => { try { return JSON.parse(store.get(k)); } catch (e) { return null; } };   // 깨진 기록은 버린다
    this.data = this.norm(read(this.KEY));
    const w = read(this.WAIT);
    this.wait = Array.isArray(w) ? w.filter(e => e && MODES[e.mode] && typeof e.id === 'string') : [];
    this.at = +store.get(this.AT) || 0;
  },
  // 서버에 한 번 묻는다. 기록을 주면 보내고(POST), 안 주면 순위만 받는다(GET). 어느 쪽이든 새 순위가 돌아온다.
  ask(entry) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8000);
    const opt = entry ? { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(entry) } : { cache: 'no-store' };   // text/plain: 다른 주소의 서버에도 사전 확인 요청 없이 한 번에 간다
    return fetch(this.url, Object.assign(opt, { signal: ctl.signal })).then(r => r.ok ? r.json() : Promise.reject(r.status)).finally(() => clearTimeout(timer));
  },
  sent(id) { this.wait = this.wait.filter(e => e.id !== id); this.keep(); },
  // 결과 화면과 랭킹에서 미전송 기록을 순서대로 재시도한다.
  pull(done) {
    if (!this.url) return;
    const w = this.wait[0], seq = ++this.issued;
    this.ask(w).then(d => {
      if (w) this.sent(w.id);
      this.take(d, seq);
      if (w && this.wait.length) this.pull(done);
      else done?.(true);
    }, why => {
      if (w && why === 400) { this.sent(w.id); this.pull(done); }
      else done?.(false);
    });
  },
  add(mode, e, done) {
    this.data[mode].push(e); this.set(this.data);
    if (!this.url) return;
    const w = Object.assign({ mode }, e), seq = ++this.issued;
    this.wait.push(w); this.keep();                                          // 보내지 못하면 다음 판이 끝날 때 다시 보낸다
    this.ask(w).then(d => { this.sent(w.id); this.take(d, seq); done?.(true); }, why => {
      if (why === 400) this.sent(w.id);
      done?.(false);
    });
  },
  place(mode, id) { return this.data[mode].findIndex(e => e.id === id); },
  // 순위 아래에 적는 한 줄: 누구의 기록인가
  note() {
    if (!this.url) return '이 기기(브라우저)에 저장된 기록이에요';
    if (!this.at) return '아직 받아 온 순위가 없어요.';
    const min = Math.floor((Date.now() - this.at) / 60000);
    const ago = min < 1 ? '방금' : min < 60 ? `${min}분 전에` : min < 1440 ? `${Math.floor(min / 60)}시간 전에` : `${Math.floor(min / 1440)}일 전에`;
    return `모두가 함께 쓰는 순위예요 · ${ago} 받아 왔어요`;
  }
};
function rankTable(mode, myId, limit) {
  const list = RANK.data[mode].slice(0, limit || RANK.MAX);
  if (!list.length) return '<p class="sub empty">아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!</p>';
  return '<table class="rank">' + list.map((e, i) => `<tr class="${e.id === myId ? 'me' : ''}"><td class="no">${['🥇', '🥈', '🥉'][i] || i + 1}</td>
    <td class="nm">${esc(e.name)}</td><td class="sc">${Number(e.score).toLocaleString()}점</td><td class="ni">${e.win ? '🏆 완주' : (e.night | 0) + '번째 밤'}</td></tr>`).join('') + '</table>';
}
function finish(win) {
  $('#growthBtn').classList.add('hidden');
  S.phase = 'over'; S.win = win; S.saved = null; S.newHard = false;
  checkpoint = null;
  window.CAMPAIGN_SAVE.clear().catch(storageError);
  $('#startBtn').classList.add('hidden'); clearNotes(); toggleShop(false); select(null);
  if (win) {
    if(S.god){
      const flags=new Set(store.get('santa_god_titles')||'');
      if(S.god.main!==null)flags.add(String(S.god.main));
      if(!S.god.stolen)flags.add('3');
      store.set('santa_god_titles',[...flags].join(''));
    }
    addScore(SCORE.win + SCORE.gift * S.gifts);                             // 끝까지 지킨 선물도 점수
    if (S.mode === 'easy' && !hardOpen()) { store.set('santa_hard', '1'); S.newHard = true; }
  }
  SFX.play(win ? 'win' : 'over'); SFX.music('off');
  // 쉬움을 처음 깼을 때만: 결과 창 전에 에필로그(비주얼 노벨)를 한 번 보여 준다 (어려움은 위에서 이미 열었으니 중간에 새로고침해도 괜찮다)
  const epilogue = S.newHard && store.get('santa_epilogue') !== '1' && window.STORY_PLAYER;
  if (epilogue) { store.set('santa_epilogue', '1'); hideOverlay(); window.STORY_PLAYER.playScript('epilogue', showResult); }
  else showResult();
  RANK.pull(() => renderResultRank(true));                                  // 모두의 순위는 여기서 한 번만 받는다
}
function gameOver() { finish(false); }
function showResult() {
  const win = S.win, m = M();
  const trophy = win && A.img.fx_trophy ? `<img class="trophy" src="${A.src('fx_trophy')}" alt="">` : '';
  showOverlay(`<div class="panel result">${hostImg(win ? 'santa_ok' : 'santa_oops')}
    <h1>${win ? `${trophy}${lastNight()}일 밤을 모두 지켜 냈어요!` : '선물을 모두 빼앗겼어요…'}</h1>
    <p>${m.icon} ${m.name}${S.god&&win&&earnedTitles().length?' · 🏆 '+earnedTitles().at(-1):''} · <b>${S.stage}번째 밤</b>${win ? ' 완주' : '까지'} · 쫓아낸 도둑 <b>${S.ousted}명</b> · 퀴즈 정답 <b>${S.quizOk}개</b></p>
    <div class="resultScore"><p class="score">⭐ ${S.score.toLocaleString()}점</p>
    ${S.newHard ? '<p class="unlock">🔥 어려움 모드가 열렸어요!</p>' : ''}</div>
    <div class="nameRow"></div><div id="rankBox"></div>
    <div class="btns"><button class="go" id="againBtn">다시 하기</button>${win && S.mode === 'easy' ? '<button class="go hard" id="hardBtn">🔥 어려움 도전</button>' : ''}<button class="go plain" id="homeBtn">처음으로</button></div></div>`);
  renderResultRank();
  $('#againBtn').onclick = () => newGame(S.mode);
  if ($('#hardBtn')) $('#hardBtn').onclick = () => newGame('hard');
  $('#homeBtn').onclick = showTitle;
}
function renderResultRank(boxOnly) {                                         // boxOnly: 이름 칸은 그대로 두고 순위만 다시 그린다 (적던 이름이 지워지지 않게)
  const row = $('.nameRow'), box = $('#rankBox');
  if (!row || !box || S.phase !== 'over') return;
  if (S.saved) {
    const at = RANK.place(S.mode, S.saved);
    const pending = RANK.wait.some(w => w.id === S.saved);
    if (pending || S.rankError) {
      row.innerHTML = '<p class="sub">' + (S.rankError
        ? (pending ? '전송 대기 중이에요. 랭킹을 열면 다시 시도해요.' : '서버에 등록하지 못했어요.')
        : '랭킹에 등록 중…') + '</p>';
    } else {
      row.innerHTML = `<p class="sub">${at >= 0 ? `🏆 ${M().name} 랭킹 <b>${at + 1}위</b>에 올랐어요!` : `아쉽게도 ${RANK.MAX}위 안에는 들지 못했어요`}</p>`;
    }
  } else if (!boxOnly || !$('#nameIn')) {
    row.innerHTML = '<input id="nameIn" maxlength="8" placeholder="이름 (8자까지)" autocomplete="off"><button id="saveBtn">🏆 랭킹에 올리기</button>';
    const inp = $('#nameIn');
    inp.value = store.get('santa_name') || '';
    const save = () => {
      const typed = inp.value.trim().slice(0, 8);
      store.set('santa_name', typed);
      S.saved = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const id = S.saved;
      S.rankError = false;
      RANK.add(S.mode, { id, name: typed || '이름 없는 산타', score: S.score, night: S.stage, win: !!S.win, at: Date.now() }, ok => {
        if (S.saved !== id) return;
        S.rankError = !ok;
        renderResultRank(true);
      });
      SFX.play('unlock'); renderResultRank();
    };
    $('#saveBtn').onclick = save;
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') save(); };
  }
  box.innerHTML = `<h3>${M().icon} ${M().name} 랭킹${RANK.shared ? ' <small>· 모두의 순위</small>' : ''}</h3>` + rankTable(S.mode, S.saved, 5);
}
function showRank(mode) {
  mode = MODES[mode] ? mode : 'easy';
  S.phase = 'title';
  showOverlay(`<div class="panel rankPanel"><h2>🏆 랭킹</h2>
    <div class="rtabs">${Object.keys(MODES).map(k => `<button data-m="${k}" class="${k === mode ? 'sel' : ''}">${MODES[k].icon} ${MODES[k].name}</button>`).join('')}</div>
    <div class="rank-list">${rankTable(mode)}</div>
    <p class="sub">${RANK.note()}</p>
    <button class="go" id="backBtn">돌아가기</button></div>`);
  const list = $('.rank-list'), note = $('.rankPanel .sub'), tabs = document.querySelectorAll('.rtabs button');
  tabs.forEach(b => { b.onclick = () => {
    SFX.play('tick');
    mode = b.dataset.m;
    tabs.forEach(t => t.classList.toggle('sel', t === b));
    list.innerHTML = rankTable(mode);
    list.scrollTop = 0;
  }; });
  if (RANK.url) {
    note.textContent = '최신 순위를 불러오는 중…';
    RANK.pull(ok => {
      list.innerHTML = rankTable(mode);
      note.textContent = ok ? RANK.note() : '연결하지 못해 기기에 저장된 순위를 표시해요.';
    });
  }
  $('#backBtn').onclick = showTitle;
}

/* ───────── 퀴즈 ─────────
 * 밤을 넘긴 뒤(3의 배수인 밤)와 밤 도중(2, 5, 8 …번째 밤)에 나온다. 떠 있는 동안 게임은 멈춘다(S.quizOn → held).
 * 밤 도중에 뜬 퀴즈는 그 순간 그대로 멈춰 두었다가, 「계속하기」를 누르면 이어 간다.
 */
function showQuiz(done) {
  const mid = S.phase === 'wave';
  if (!mid) S.phase = 'quiz';
  S.quizOn = true; dropPointers(); toggleShop(false); $('#tip').classList.add('hidden');
  const last = lastNight();
  const total = Math.floor((last - 1) / QUIZ_EVERY) + Math.floor((last - QUIZ_MID) / QUIZ_EVERY) + 1;
  let idx = window.drawQuiz(S.mode, S.usedQuiz, total);
  if (idx === undefined) {
    S.usedQuiz = [];
    idx = window.drawQuiz(S.mode, S.usedQuiz, total);
  }
  S.usedQuiz.push(idx);
  const Q = QUIZ[idx], reward = (S.god?5:10)*(5+Math.floor((Math.max(1, S.stage) - 1) / QUIZ_EVERY));
  const pts = Math.round(SCORE.quiz * M().score) + Math.round(reward * SCORE.cookie * M().score);     // 정답 점수 + 쿠키를 번 점수 (실제로 오르는 만큼)
  const prize = `<span>🍪 쿠키 <b>+${reward}</b></span><span>⭐ 점수 <b>+${pts}</b></span>`;
  const opts = Q.c.map((text, i) => ({ text, ok: i === Q.a }));
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  showOverlay(`<div class="panel quiz">${hostImg('santa_quiz')}${mid ? '<span class="paused">⏸ 일시정지</span>' : ''}
    <h2>🎅 산타의 ${mid ? '깜짝' : '크리스마스'} 퀴즈</h2>
    <div class="prize ask"><i>맞히면</i>${prize}</div>
    <p class="qtext"></p><div class="choices"></div><div class="why"></div></div>`);
  $('.qtext').textContent = Q.q;
  const box = $('.choices'), why = $('.why'), openAt = performance.now();
  if (mid) SFX.play('unlock');
  opts.forEach(o => {
    const b = document.createElement('button');
    b.textContent = o.text;
    b.onclick = () => {
      if (performance.now() - openAt < 500) return;                         // 도둑을 누르던 손가락이 뜨자마자 답을 고르지 않게
      box.querySelectorAll('button').forEach((x, i) => { x.disabled = true; if (opts[i].ok) x.classList.add('ok'); });
      if (!o.ok) b.classList.add('no');
      let gift = false;                                                     // 숨은 보상: 연달아 맞히면 분신술 하나
      if (o.ok) { earn(reward); S.quizOk++; addScore(SCORE.quiz); bump('#scorePill'); }
      if (!o.ok) S.streak = 0;
      else if (++S.streak >= CLONE.need) { S.streak = 0; if (S.clones < CLONE.max) { S.clones++; gift = true; refreshCards(); } }
      SFX.play(o.ok ? 'right' : 'wrong');
      const host = $('.panel .host'), react = o.ok ? 'santa_ok' : 'santa_oops';
      if (host && A.img[react]) host.src = A.src(react);
      $('.prize.ask').classList.add('hidden');
      why.innerHTML = `<p class="res ${o.ok ? 'ok' : 'no'}"></p>${o.ok ? `<div class="prize won">${prize}</div>` : ''}${gift ? `<div class="prize won bonus"><span>🎁 숨은 보상 <b>산타 분신술</b></span><i>밤에 👥 버튼을 누르면 ${CLONE.time}초 동안 분신이 함께 던져요</i></div>` : ''}<p class="sub"></p><button class="go">${mid ? '이어서 지키기 ▶' : '계속하기 ▶'}</button>`;
      why.querySelector('.res').textContent = o.ok ? '🎉 정답!' : '아쉬워요!';
      why.querySelector('.sub').textContent = Q.why;
      why.querySelector('.go').onclick = () => {
        hideOverlay(); S.quizOn = false;
        if (mid && o.ok) {                                                  // 다시 움직이기 시작하는 화면에서도 보상을 한 번 더 보여 준다
          float(L.santa.x, L.santa.y - 170, `🍪 +${reward}`, '#ffe27a', 44); puff(L.santa.x, L.santa.y - 60, 16, '#ffe27a');
          S.santaMood = 1.4; S.santaMoodKind = 'cheer';
        }
        if (done) done();
      };
    };
    box.appendChild(b);
  });
}

/* ───────── UI ───────── */
const hostImg = key => A.img[key] ? `<img class="host" src="${A.src(key)}" alt="">` : '';
function showOverlay(html) { const o = $('#overlay'); o.innerHTML = html; o.classList.remove('hidden'); }
function hideOverlay() { $('#overlay').classList.add('hidden'); }
// 금방 지나가도 되는 한 줄 알림 (쿠키가 모자라요 · 선물을 빼앗겼어요 …). kind: 'bad' = 나쁜 소식, 'boss' = 두목 소식
let toastTimer = 0;
function toast(msg, ms, kind) {
  const t = $('#toast'); t.textContent = msg; t.className = 'show' + (kind ? ' ' + kind : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms || 3200);
}

/* ───────── 알림 모달 ─────────
 * 읽어야 하는 알림(밤 안내 · 연구 완료 · 새 눈덩이)은 화면 가운데에 한 장씩 짧게 띄우고,
 * 떠 있는 동안 게임을 멈춘다. 여러 장이 겹치면 차례로 보여 준다.
 *   note({ html, btn: 버튼 글씨, host: 옆에 서는 산타 그림, cls: 패널 클래스, done: 닫은 뒤 할 일 })
 *   html 안의 <canvas data-face="도둑 종류"> · <canvas data-def="도구"> 에는 그림을 그려 넣는다.
 */
const notes = [];
let noteAt = 0;                                                             // 지금 모달이 뜬 시각 (뜨자마자 눌려 넘어가지 않게)
let paused = false;
const held = () => paused || notes.length > 0 || S.quizOn;                            // 모달 · 퀴즈가 떠 있다 = 게임이 멈춰 있다
function pauseGame(restored = false) {
  if (held() || !['build', 'wave'].includes(S.phase)) return;
  paused = true;
  dropPointers();
  keys.left = keys.right = false;
  toggleShop(false);
  closeUpg();
  $('#tip').classList.add('hidden');
  const controls = ['#hud', '#palette', '#startBtn'].map($);
  controls.forEach(el => { el.inert = true; });
  const wave = S.phase === 'wave';
  const boss = wave && S.thieves.some(th => active(th) && th.t.boss === 'final');
  SFX.music('off');
  showOverlay(`<div class="panel" role="dialog" aria-modal="true" aria-labelledby="pauseTitle">
    <span class="kicker">${M().name} · ${S.stage}번째 밤</span>
    <h2 id="pauseTitle">일시정지</h2>
    <p>${restored ? '저장한 순간으로 돌아왔어요. 계속하기를 누르면 시작해요.' : '저장하면 지금 멈춘 순간부터 이어할 수 있어요.'}</p>
    <p class="sub" role="status">이 기기의 같은 브라우저에서 이어할 수 있어요.</p>
    <div class="btns"><button class="go" id="resumeBtn">▶ 계속하기</button>
    <button class="go plain" id="saveExitBtn">💾 저장 후 나가기</button></div></div>`);
  const resume = $('#resumeBtn'), save = $('#saveExitBtn'), status = $('#overlay [role="status"]');
  function leavePause() {
    paused = false;
    controls.forEach(el => { el.inert = false; });
    hideOverlay();
  }
  resume.onclick = () => {
    leavePause();
    const resumePlay = () => {
      SFX.music(boss ? 'boss' : wave ? 'wave' : 'build');
      $('#pauseBtn').focus();
    };
    if (wave) finalPath(resumePlay);
    else resumePlay();
  };
  resume.focus();
  save.onclick = async () => {
    save.disabled = resume.disabled = true;
    status.textContent = '저장 중…';
    try {
      const data = pausedSnapshot();
      if (!validCheckpoint(data)) throw new Error('Invalid checkpoint');
      await window.CAMPAIGN_SAVE.write(data);
      checkpoint = data;
    } catch {
      status.textContent = '저장하지 못했어요. 브라우저 저장 공간을 확인하고 다시 시도해 주세요.';
      save.disabled = resume.disabled = false;
      return;
    }
    leavePause();
    $('#startBtn').classList.add('hidden');
    select(null);
    showTitle();
  };
}
function note(n) { notes.push(n); if (notes.length === 1) openNote(); }
function openNote() {
  const n = notes[0], box = $('#note');
  dropPointers(); $('#tip').classList.add('hidden');
  box.innerHTML = `<div class="panel note ${n.cls || ''}">${n.host ? hostImg(n.host) : ''}${n.html}<button class="go">${n.btn || '확인'}</button></div>`;
  box.querySelectorAll('canvas[data-face]').forEach(c => paintFace(c, c.dataset.face));
  box.querySelectorAll('canvas[data-def]').forEach(c => { const g = c.getContext('2d'); g.scale(c.width / 128, c.height / 128); defIcon(g, c.dataset.def); });
  box.classList.remove('hidden');
  box.querySelector('button.go').onclick = closeNote;
  noteAt = performance.now();
}
function closeNote() {
  if (!notes.length || performance.now() - noteAt < 350) return;
  const n = notes.shift();
  SFX.play('tick');
  if (notes.length) openNote(); else $('#note').classList.add('hidden');
  if (n.done) n.done();
}
function clearNotes() { notes.length = 0; S.quizOn = false; $('#note').classList.add('hidden'); }

// 도둑 초상화: 걷는 그림에서 빈 둘레를 잘라 내고 칸에 꽉 차게 그린다
const FACE_POSE = { digger: 'special' }, faceBox = {}, faceFull = {};
const faceKey = type => A.img[`${type}_${FACE_POSE[type] || 'walk1'}`] ? `${type}_${FACE_POSE[type] || 'walk1'}` : `${type}_walk1`;
// 그림에서 비어 있지 않은 부분 [x, y, w, h] (0~1). 그림을 읽을 수 없으면(file:// 로 열었을 때) 대강의 자리를 쓴다
function trimBox(im) {
  const n = 96, c = document.createElement('canvas');
  c.width = c.height = n;
  try {
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data;
    let x0 = n, y0 = n, x1 = -1, y1 = -1;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[(y * n + x) * 4 + 3] > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 >= x0) { x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); return [x0 / n, y0 / n, (Math.min(n, x1 + 2) - x0) / n, (Math.min(n, y1 + 2) - y0) / n]; }
  } catch (e) { /* 읽을 수 없는 그림 */ }
  return [0.16, 0.3, 0.68, 0.68];
}
// 태블릿용으로 줄인 그림은 초상화 크기로 키우면 흐리다 → 원본을 따로 받아 쓴다 (한 번 받으면 다시 받지 않는다)
function fullFace(type, then) {
  const key = faceKey(type), small = A.img[key];
  if (!small || small.naturalWidth >= 300) return;                          // 이미 원본이다
  let im = faceFull[type];
  if (!im) { im = faceFull[type] = new Image(); im.src = A.FILES[key]; }
  if (im.complete) { if (im.naturalWidth && then) then(im); } else if (then) im.addEventListener('load', () => then(im), { once: true });
}
function paintFace(c, type) {
  if(TH[type].god){
    const draw=()=>G.portrait(c.getContext('2d'),TH[type].art,c.width/2,c.height,c.height);
    if(!draw())G.onArt(draw);return;
  }
  const small = A.img[faceKey(type)];
  if (!small) return;
  const box = faceBox[type] || (faceBox[type] = trimBox(small));
  const draw = im => {
    const g = c.getContext('2d'), sw = box[2] * im.naturalWidth, sh = box[3] * im.naturalHeight;
    const k = Math.min(c.width / sw, c.height / sh), w = sw * k, h = sh * k;
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(im, box[0] * im.naturalWidth, box[1] * im.naturalHeight, sw, sh, (c.width - w) / 2, c.height - h, w, h);
  };
  draw(small);
  if (c.width > 200) fullFace(type, draw);                                  // 작은 얼굴은 줄인 그림으로 충분하다
}
// n번째 밤의 안내에 크게 나올 도둑(새 도둑 · 그날의 두목)의 원본 그림을 미리 받아 둔다
function warmFaces(n) {
  const mid = midBossOf(n);
  Object.keys(TH).filter(k => TH[k].from === n || k === mid).forEach(k => fullFace(k));
}
function bump(sel) { const e = $(sel); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }
// 도구의 상태: ok = 설치 가능 / research = 연구비를 내면 풀림 / locked = 아직 그 밤이 안 됨
const defState = key => DEF[key].need&&!S.unlocked[key]?'hidden': S.unlocked[key] || !DEF[key].research ? 'ok' : Math.max(1, S.stage) >= DEF[key].from ? 'research' : 'locked';
function research(key) {
  const d = DEF[key];
  if (S.cookies < price(d.research,true)) { toast(`연구비가 모자라요 — 🍪${price(d.research,true)} 필요`); SFX.play('deny'); return false; }
  S.cookies -= price(d.research,true); S.unlocked[key] = true;
  SFX.play('unlock'); bump('#cookiePill');
  note({ host: 'santa_ok', cls: 'got', html: `<p class="kicker">${d.of ? '✨ 진화 연구 완료!' : '🔬 연구 완료!'}</p><canvas class="big" data-def="${key}" width="256" height="256"></canvas><h2>${d.name}</h2><p>${d.desc}</p>` });
  refreshCards();
  saveBuild();
  return true;
}
function select(key) {
  if (key && DEF[key] && !S.unlocked[key]) {                                // 잠긴 카드: 연구하거나 안내만 한다
    if (defState(key) === 'research') { if (research(key)) select(key); }
    else { toast(`「${DEF[key].name}」은 ${DEF[key].from}번째 밤부터 연구할 수 있어요`); SFX.play('deny'); }
    return;
  }
  const flip = key && DEF[key] && S.selected !== key && DEF[key].cat !== S.tab;     // 다른 탭의 도구를 고르면 그 탭으로 넘긴다
  if (flip) S.tab = DEF[key].cat;
  S.selected = S.selected === key ? null : key;
  if (S.selected) { toggleShop(false); closeUpg(); SFX.play('tick'); }
  if (flip) refreshCards();
  document.querySelectorAll('#palette .card').forEach(c => c.classList.toggle('sel', c.dataset.key === S.selected));
  updateHint();
}
function setTab(id) {
  if (S.tab === id || !CATS.some(c => c.id === id)) return;
  if (S.selected && DEF[S.selected] && DEF[S.selected].cat !== id) select(S.selected);      // 다른 탭의 도구는 내려놓는다
  S.tab = id;
  $('#tip').classList.add('hidden'); SFX.play('tick');
  refreshCards();
}
// 눈덩이 속성: null(보통) · ice · fire — 가진 것 가운데 하나만 쓴다
const EL_INFO = { null: ['⚪', '보통 눈덩이'], ice: ['❄️', '얼음 눈덩이'], fire: ['🔥', '불꽃 눈덩이'] };
function setElement(el) {
  el = el || null;
  if (el && !(S.up[el] > 0)) return;
  S.element = el;
  SFX.play(el === 'ice' ? 'ice' : el === 'fire' ? 'flame' : 'tick');
  refreshCards();
  saveBuild();
}
function cycleElement() {
  const own = [null, 'ice', 'fire'].filter(e => !e || S.up[e] > 0);
  if (own.length > 1) setElement(own[(own.indexOf(S.element) + 1) % own.length]);
}
// 고른 카드에 맞춰 무엇을 해야 하는지 한 줄로 알려 준다
function updateHint() {
  const h = $('#hint'), key = S.selected;
  if (!key || (S.phase !== 'build' && S.phase !== 'wave')) { h.classList.add('hidden'); return; }
  if (key === 'sell') h.textContent = '🔨 철거할 설치물을 누르세요 — 계속 유지되는 설치물은 절반을 돌려받아요';
  else {
    const d = DEF[key], n = L.slots.filter(s => d.slots.includes(s.type) && !S.placed[s.id]).length;
    h.textContent = n ? `「${d.name}」 — 빛나는 자리 ${n}곳 중 하나를 누르세요 (${d.slots.map(s => SLOT_NAMES[s]).join(' · ')})` : `「${d.name}」을 놓을 빈 자리가 없어요`;
  }
  h.classList.remove('hidden');
}
function showTip(key, el) {
  const d = DEF[key], st = defState(key), tip = $('#tip');
  tip.innerHTML = '<b></b><p></p><p class="where"></p><p class="st"></p>';
  tip.querySelector('b').textContent = d.name;
  tip.querySelector('p').textContent = S.god&&!d.permanent ?
    d.desc.replace(' · 이번 밤만','')+(mainIs(2)?' · 계속 유지':' · 최대 '+(1+lv('recycle'))+'밤') : d.desc;
  tip.querySelector('.where').textContent = `설치 위치: ${d.slots.map(s => SLOT_NAMES[s]).join(' · ')}`;
  const s = tip.querySelector('.st');
  s.textContent = st === 'ok' ? `설치 🍪${price(d.cost)}${d.permanent ? ' · 계속 유지' : ''}` : st === 'research' ? `🔬 누르면 연구해요 — 연구비 🍪${price(d.research,true)}` : `🔒 ${d.from}번째 밤부터 연구할 수 있어요 (연구비 🍪${price(d.research,true)})`;
  s.className = 'st ' + st;
  tip.classList.remove('hidden');
  const r = el.getBoundingClientRect(), sr = stageEl.getBoundingClientRect(), k = W / sr.width, tw = tip.offsetWidth * (parseFloat(getComputedStyle(stageEl).getPropertyValue('--pal')) || 1);
  tip.style.left = Math.max(12, Math.min(W - tw - 12, (r.left + r.width / 2 - sr.left) * k - tw / 2)) + 'px';
  clearTimeout(showTip.timer);
  if (S.touch) showTip.timer = setTimeout(() => tip.classList.add('hidden'), 2800);        // 손가락에는 '내려놓기'가 없다
}
function refreshCards() {
  const next = {}, todo = {}, shown = {};                                    // 탭마다 '다음에 풀릴 도구' 한 장만 미리 보여 준다
  ORDER.forEach(k => { if (defState(k) === 'locked' && !next[DEF[k].cat]) next[DEF[k].cat] = k; });
  ORDER.forEach(k => { if (!['hidden','locked'].includes(defState(k)) || next[DEF[k].cat] === k) shown[DEF[k].cat] = (shown[DEF[k].cat] || 0) + 1; });
  const wide = Math.max(4, ...Object.values(shown));                         // 탭을 바꿔도 폭이 흔들리지 않게, 가장 긴 탭에 맞춘다
  $('#palette .cards').style.width = wide * 156 - 6 + 'px';
  S.keys = [];
  document.querySelectorAll('#palette .card').forEach(c => {
    const key = c.dataset.key, d = DEF[key];
    if (!d) return;
    const st = defState(key), show = st!=='hidden' && d.cat === S.tab && (st !== 'locked' || next[d.cat] === key);
    if (st === 'research') todo[d.cat] = (todo[d.cat] || 0) + 1;
    c.classList.toggle('hidden', !show);
    c.classList.toggle('locked', st === 'locked'); c.classList.toggle('research', st === 'research');
    c.classList.toggle('off', st === 'ok' ? S.cookies < price(d.cost) : st === 'research' && S.cookies < price(d.research,true));
    c.classList.toggle('sel', key === S.selected);
    c.querySelector('.cost').textContent = st === 'ok' ? `🍪${price(d.cost)}` : st === 'research' ? `연구 🍪${price(d.research,true)}` : `🔒 ${d.from}번째 밤`;
    if (show && st !== 'locked') S.keys.push(key);                          // 숫자 키 = 지금 탭에서 보이는 순서
    c.querySelector('.key').textContent = show && st !== 'locked' ? S.keys.length : '';
  });
  document.querySelectorAll('#palette .tab').forEach(b => {
    const n = todo[b.dataset.tab] || 0, bd = b.querySelector('.badge');
    if(b.dataset.tab==='magic')b.classList.toggle('hidden',!S.god||S.god.points[2]<3);
    b.classList.toggle('sel', b.dataset.tab === S.tab);
    bd.textContent = n ? `연구 ${n}` : ''; bd.classList.toggle('hidden', !n);
  });
  const can = Object.keys(UP).some(k => S.up[k] < UP[k].cost.length && S.stage >= UP[k].from && S.cookies >= UP[k].cost[S.up[k]]);
  const sc = $('.card.santa'); if (sc) sc.classList.toggle('can', can);
  const ec = $('.card.elem');
  if (ec) {                                                                 // 속성을 하나라도 가지면 바꿔 끼는 버튼이 생긴다
    ec.classList.toggle('hidden', !(S.up.ice > 0 || S.up.fire > 0));
    ec.querySelector('.ico').textContent = EL_INFO[S.element][0]; ec.querySelector('.nm').textContent = EL_INFO[S.element][1];
    ec.dataset.el = S.element || 'none';
  }
  const cc = $('.card.clone');
  if (cc) {                                                                 // 분신술: 하나라도 있거나 쓰는 중일 때만 보인다
    cc.classList.toggle('hidden', !(S.clones > 0 || S.cloneT > 0));
    cc.classList.toggle('sel', S.cloneT > 0);
    cc.querySelector('.nm').textContent = S.cloneT > 0 ? '분신 중' : `분신술 ×${S.clones}`;
  }
  if (!$('#shop').classList.contains('hidden')) renderShop();
  if(S.god&&S.phase==='build')fitPalette();
}
// 도구 그림 한 장을 128×128 칸에 그린다 (하단 카드 · 알림 모달이 함께 쓴다)
function defIcon(g, key) {
  const d = DEF[key], type = d.slots[0], oy = { ceil: 14, stair: 64, entry: 112, hearth: 104 }[type] || (key === 'oil' || key === 'glue' ? 76 : key === 'cookie' ? 92 : 108);
  const wide = key === 'bigglove';                                              // 상자 옆으로 큰 장갑이 나와 있어 폭이 넓다
  const k = wide ? 1.15 : { wall: 1.2, nut: 1.25, decoy: 1.35, fan: 1.35 }[kind(key)] || 1.5;  // 칸 안에 들어오도록
  g.save(); g.translate(wide ? 50 : 64, type === 'entry' ? (wide ? 134 : 120) : oy); g.scale(k, k);
  drawDef(g, key, 0, 0, { anim: 0, angle: -0.6, hp: d.hp || 0, ang: 0, cd: 0, uses: d.uses || 0, face: 1, slot: { type, x: 0, y: 0, entry: 'back', icon: true } });
  g.restore();
}
function buildPalette() {
  const pal = $('#palette');
  pal.innerHTML = '<div class="tabs"></div><div class="tray"><div class="cards"></div><div class="tools"></div></div>';
  const tabs = pal.querySelector('.tabs'), cards = pal.querySelector('.cards'), tools = pal.querySelector('.tools');
  CATS.forEach(c => {
    const b = document.createElement('button');
    b.className = 'tab'; b.dataset.tab = c.id;
    b.innerHTML = `<span class="ico">${c.icon}</span><span>${c.name}</span><i class="badge hidden"></i>`;
    b.onclick = () => setTab(c.id);
    tabs.appendChild(b);
  });
  ORDER.forEach(key => {
    const d = DEF[key], b = document.createElement('button');
    b.className = 'card'; b.dataset.key = key;
    b.innerHTML = '<span class="key"></span><span class="cost"></span><canvas width="128" height="128"></canvas><span class="nm"></span>';
    b.querySelector('.nm').textContent = d.name;
    defIcon(b.querySelector('canvas').getContext('2d'), key);
    b.onclick = () => select(key);
    b.onmouseenter = () => showTip(key, b);
    b.onmouseleave = () => $('#tip').classList.add('hidden');
    cards.appendChild(b);
  });
  const tool = (key, ico, name, title, fn) => {
    const b = document.createElement('button');
    b.className = 'card tool ' + key; b.dataset.key = key; b.title = title;
    b.innerHTML = `<span class="ico">${ico}</span><span class="nm">${name}</span>`;
    b.onclick = fn;
    tools.appendChild(b);
    return b;
  };
  tool('elem', '⚪', '보통 눈덩이', '눈덩이 바꿔 끼기 (R)', cycleElement).classList.add('hidden');
  tool('santa', '🎅', '산타 강화', '산타 강화', () => toggleShop());
  tool('clone', '👥', '분신술', '산타 분신술 (F)', useClone).classList.add('hidden');
  tool('sell', '🔨', '철거', '설치물 철거', () => select('sell'));
  refreshCards();
}

/* ───────── 산타 강화 ───────── */
const santaDmg = () => (CLICK_DMG + 3 * S.up.power)*(1+.30*lv('power'));
const handSpeed=()=>1+.15*(S.god?.autoBonus||0)+.2*lv('fast')+.35*lv('time')+(S.god&&battle?.fury>S.time ? .4:0);
const santaCdTime = () => CLICK_CD * Math.pow(0.85, S.up.speed)/handSpeed();
function buyUp(k) {
  const u = UP[k], lv = S.up[k];
  if (lv >= u.cost.length || S.stage < u.from) return;
  if (S.cookies < u.cost[lv]) { toast('쿠키가 모자라요!'); SFX.play('deny'); return; }
  S.cookies -= u.cost[lv]; S.up[k]++;
  SFX.play('unlock'); bump('#cookiePill');
  if (u.element && lv === 0) {                                              // 처음 배우면 바로 쓴다
    S.element = u.element;
    const ball = A.img[`fx_${u.element}ball`] ? `<img class="big" src="${A.src(`fx_${u.element}ball`)}" alt="">` : '';
    note({ host: 'santa_ok', cls: 'got', html: `<p class="kicker">🎅 새 눈덩이!</p>${ball}<h2>${u.icon} ${u.name}</h2><p>${u.steps[0]}</p>` });
  }
  S.santaMood = 1.2; S.santaMoodKind = 'cheer';
  puff(L.santa.x, L.santa.y - 60, 16, '#ffe27a');
  refreshCards();
  saveBuild();
}
function renderShop() {
  const box = $('#shop');
  box.innerHTML = '<h3>🎅 산타 강화</h3>' + Object.keys(UP).map(k => {
    const u = UP[k], lv = S.up[k], max = u.cost.length;
    const pips = Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
    const btn = lv >= max ? '<button disabled>최고 단계</button>'
      : S.stage < u.from ? `<button disabled>🔒 ${u.from}번째 밤부터</button>`
        : `<button data-up="${k}" class="${S.cookies < u.cost[lv] ? 'off' : ''}">${lv ? '강화' : u.element ? '배우기' : '강화'} 🍪${u.cost[lv]}</button>`;
    const on = S.element === u.element;
    const use = u.element && lv > 0 ? `<button class="use ${on ? 'on' : ''}" data-el="${u.element}">${on ? '✔ 쓰는 중' : '이걸로 던지기'}</button>` : '';
    return `<div class="row"><div class="txt"><b>${u.icon} ${u.name}</b><span>${u.steps ? u.steps[Math.min(lv, max - 1)] : u.desc}</span><div class="pips">${pips}${use}</div></div>${btn}</div>`;
  }).join('');
  box.querySelectorAll('button[data-up]').forEach(b => { b.onclick = () => buyUp(b.dataset.up); });
  box.querySelectorAll('button[data-el]').forEach(b => { b.onclick = () => setElement(S.element === b.dataset.el ? null : b.dataset.el); });
}
function toggleShop(show) {
  const box = $('#shop');
  if (show === undefined) show = box.classList.contains('hidden');
  if (show && S.phase !== 'build' && S.phase !== 'wave') return;
  if (show) { if (S.selected) select(S.selected); closeUpg(); renderShop(); SFX.play('tick'); }
  box.classList.toggle('hidden', !show);
  const sc = $('.card.santa'); if (sc) sc.classList.toggle('sel', show);
}
const hud = { stage: -1, cookies: -1, gifts: -1, score: -1, wave: '', cards: '' };
function syncHUD() {
  if (hud.stage !== S.stage) { hud.stage = S.stage; $('#stageNo').textContent = Math.max(1, S.stage); }
  if (S.upg) placeUpg();
  if (hud.cookies !== S.cookies) {
    if (S.upg) renderUpg();
    hud.cookies = S.cookies; $('#cookieNo').textContent = S.cookies;
  }
  const ck = `${S.stage}|${S.cookies}|${Object.keys(S.unlocked).length}`;
  if (hud.cards !== ck) { hud.cards = ck; refreshCards(); }
  if (hud.gifts !== S.gifts) { hud.gifts = S.gifts; $('#giftNo').textContent = Math.max(0, S.gifts); }
  if (hud.score !== S.score) { hud.score = S.score; $('#scoreNo').textContent = S.score.toLocaleString(); }
  const left = S.queue.length + S.thieves.filter(active).length;
  const txt = S.phase === 'wave' ? `남은 도둑 ${left}` : S.phase === 'build' ? '준비 시간' : '';
  if (hud.wave !== txt) {
    hud.wave = txt; $('#waveTxt').textContent = txt;
    $('#waveBar i').style.width = S.phase === 'wave' && S.waveTotal ? `${(1 - left / S.waveTotal) * 100}%` : '0%';
  }
  if (S.phase === 'build') {
    const label = S.autoStart > 0 ? `도둑 맞이하기 ▶ (${Math.ceil(S.autoStart)})` : '도둑 맞이하기 ▶';
    const b = $('#startBtn'); if (b.textContent !== label) b.textContent = label;
  }
}

/* ───────── 입력 ───────── */
function toLogical(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
// 그 도구를 놓을 수 있는 자리 가운데 마우스 아래에서 가장 가까운 것 (빈 자리가 먼저)
const nearRect = (p, r, pad) => p.x >= r.x - pad && p.x <= r.x + r.w + pad && p.y >= r.y - pad && p.y <= r.y + r.h + pad;
function slotUnder(p, key) {
  let best = null, bd = 1e9;
  const pad = touchPad(10);
  for (const s of L.slots) {
    const r = slotRect(s);
    if (!DEF[key].slots.includes(s.type) || !nearRect(p, r, pad)) continue;
    const d = Math.hypot(r.x + r.w / 2 - p.x, r.y + r.h / 2 - p.y) + (S.placed[s.id] ? 1000 : 0);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}
// 그 자리에 놓인 설치물 (철거할 때)
function placedUnder(p, includeUpgradeCue = false) {
  let best = null, bd = 1e9;
  const pad = touchPad(10);
  for (const id of Object.keys(S.placed)) {
    const r = slotRect(slotById[id]);
    const cue = includeUpgradeCue && upgradeCue(id, S.placed[id]);
    if (cue && Math.hypot(cue.x - p.x, cue.y - p.y) <= 15 + pad) return id;
    if (!nearRect(p, r, pad)) continue;
    const d = Math.hypot(r.x + r.w / 2 - p.x, r.y + r.h / 2 - p.y);
    if (d < bd) { bd = d; best = id; }
  }
  return best;
}
/* ───────── 누르기 · 끌기 · 두 손가락 (마우스와 손가락이 같은 길로 들어온다) ─────────
 *   도둑을 누르면        → 누르는 순간 눈덩이
 *   그 밖의 곳을 누르면  → 손을 뗄 때 설치 · 철거 · 빈 곳에 눈덩이. 떼기 전에 끌면 화면이 좌우로 움직인다
 *   두 손가락            → 벌리고 오므려 확대 · 축소, 함께 끌면 이동
 */
const ptrs = new Map();                                                     // 누르고 있는 손가락(마우스): id → { x, y, sx, sy, tap, pan } (화면 좌표)
let pinch = null;                                                           // 두 손가락 확대 중: { d: 처음 간격, z: 처음 배율, wx: 두 손가락 사이의 월드 x }
function setTouch(on) {
  if (S.touch === on) return;
  S.touch = on; document.body.classList.toggle('touch', on);
}
setTouch(!!(window.matchMedia && matchMedia('(pointer: coarse)').matches));
addEventListener('pointerdown', e => setTouch(e.pointerType !== 'mouse'), true);
const panStart = () => (S.touch ? 14 : 8) / fitK;                           // 실제 화면에서 이만큼(px) 움직여야 '끌기'로 본다

// 누른 자리에서 할 일: 설치 · 철거 · 빈 곳에 눈덩이 (도둑 맞히기는 누르는 순간에 이미 했다)
function tapAt(p) {
  if (held() || (S.phase !== 'build' && S.phase !== 'wave')) return;
  if (S.selected === 'sell') {
    const id = placedUnder(p);
    if (id) { sell(id); updateHint(); return; }
  } else if (S.selected) {
    const key = S.selected, s = slotUnder(p, key);
    if (s && !S.placed[s.id]) {
      // 싼 소모품은 연달아 깔 수 있게 선택을 유지한다
      if (place(s.id, key)) {
        const more = L.slots.some(s => DEF[key].slots.includes(s.type) && !S.placed[s.id]);
        if (DEF[key].permanent || S.cookies < price(DEF[key].cost) || !more) select(key); else updateHint();
      }
      return;
    }
    if (s) { toast('이미 설치된 자리예요'); SFX.play('deny'); return; }
  } else {                                                                  // 카드를 고르지 않고 설치물을 눌렀다 → 강화 창을 열고 닫는다
    const id = placedUnder(p, true);
    if (id && DEF[S.placed[id].key].permanent) { if (S.upg === id) closeUpg(); else openUpg(id); return; }
  }
  closeUpg();
  santaThrow(p, thiefAt(p));
}
function dropPointers() { ptrs.clear(); pinch = null; S.drag = null; }
addEventListener('blur', dropPointers);
document.addEventListener('visibilitychange', dropPointers);
cv.addEventListener('pointerdown', e => {
  SFX.unlock();
  $('#tip').classList.add('hidden');
  if (e.isPrimary) { ptrs.clear(); pinch = null; }                           // 첫 손가락이다: 떼는 신호를 못 받고 남은 기록이 있으면 버린다
  S.scr = toLogical(e); S.over = true;
  const p = S.mouse = toWorld(S.scr);
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 이미 끝난 포인터 */ }
  const me = { x: S.scr.x, y: S.scr.y, sx: S.scr.x, sy: S.scr.y, tap: false, pan: false };
  ptrs.set(e.pointerId, me);
  if (ptrs.size > 2) return;
  if (S.debug && e.shiftKey) {
    const s = L.slots.find(s => Math.hypot(s.x - p.x, s.y - p.y) < 30);
    if (s) { S.drag = s; return; }
  }
  const play = S.phase === 'build' || S.phase === 'wave';
  if (play && ptrs.size === 1) {
    toggleShop(false);
    for (const k of ['L', 'R']) {                                           // 가장자리 화살표: 그쪽으로 화면을 옮긴다
      const a = S.edge && S.edge[k];
      if (a && Math.hypot(S.scr.x - a.x, S.scr.y - a.y) < 64 * uiK) { cam.tcx += (k === 'L' ? -1 : 1) * 760 / cam.z; SFX.play('tick'); return; }
    }
  }
  // 설치 · 철거할 자리를 눌렀다면 손을 뗄 때 처리한다. 아니면 도둑부터 본다.
  const spot = !play ? null : S.selected === 'sell' ? placedUnder(p) : S.selected ? slotUnder(p, S.selected) : null;
  const th = play ? thiefAt(p) : null;
  if (th && (!spot || th.t.manualOnly)) { closeUpg(); santaThrow(p, th); return; }
  if (ptrs.size === 2) {                                                    // 두 번째 손가락이 빈 곳에 닿았다 → 확대 · 축소 시작
    const [a, b] = [...ptrs.values()];
    a.tap = b.tap = false; a.pan = b.pan = true;
    pinch = { d: Math.max(60, Math.hypot(a.x - b.x, a.y - b.y)), z: cam.z, wx: ((a.x + b.x) / 2 - W / 2) / cam.z + cam.cx };
    return;
  }
  me.tap = true;
});
cv.addEventListener('pointermove', e => {
  S.scr = toLogical(e); S.over = true;
  S.mouse = toWorld(S.scr);
  if (S.drag) { S.drag.x = Math.round(S.mouse.x); S.drag.y = Math.round(S.mouse.y); return; }
  const me = ptrs.get(e.pointerId);
  if (!me) return;                                                          // 누르지 않고 지나가는 마우스
  const dx = S.scr.x - me.x;
  me.x = S.scr.x; me.y = S.scr.y;
  if (pinch && ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    setZoom(pinch.z * Math.max(60, Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d);
    cam.z = cam.tz;                                                         // 손가락을 바로 따라가게 (부드럽게 따라붙는 보간을 건너뛴다)
    cam.cx = cam.tcx = pinch.wx - ((a.x + b.x) / 2 - W / 2) / cam.z;
    return;
  }
  if (ptrs.size !== 1) return;
  if (me.tap && Math.hypot(me.x - me.sx, me.y - me.sy) > panStart()) { me.tap = false; me.pan = true; }
  if (me.pan) cam.cx = cam.tcx = cam.cx - dx / cam.z;
});
cv.addEventListener('pointerleave', () => { S.over = false; });
function lift(e, cancelled) {
  if (S.drag) { console.log('slots =', JSON.stringify(L.slots)); S.drag = null; }
  const me = ptrs.get(e.pointerId);
  if (!me) return;
  ptrs.delete(e.pointerId);
  if (pinch) { pinch = null; for (const o of ptrs.values()) { o.tap = false; o.pan = true; } }      // 남은 한 손가락으로 이어서 끌 수 있다
  if (e.pointerType !== 'mouse') S.over = false;                            // 손가락을 떼면 '가리키는 곳'이 없다
  if (me.tap && !cancelled) tapAt(toWorld({ x: me.sx, y: me.sy }));
}
cv.addEventListener('pointerup', e => lift(e, false));
cv.addEventListener('pointercancel', e => lift(e, true));
// 오른쪽 클릭 = 고른 카드 내려놓기. 손가락으로 길게 누를 때 뜨는 메뉴는 막기만 한다.
cv.addEventListener('contextmenu', e => { e.preventDefault(); if (S.selected && !S.touch) select(S.selected); });
stageEl.addEventListener('contextmenu', e => { if (S.touch && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });
document.addEventListener('gesturestart', e => e.preventDefault());         // 옛 iOS: 페이지 확대 막기
// 휠 = 확대·축소, 가로 휠(또는 Shift+휠) = 좌우 이동
cv.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) cam.tcx += (e.deltaX || e.deltaY) * 1.2 / cam.z;
  else setZoom(cam.tz * Math.exp(-e.deltaY * 0.0012));
}, { passive: false });
addEventListener('keydown', e => {
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;      // 이름을 적는 중
  if (paused) {
    if (!e.repeat && (e.code === 'KeyP' || e.key === 'Escape')) $('#resumeBtn').click();
    return;
  }
  if (held()) {                                                             // 모달이 떠 있는 동안: Enter · Space · Esc = 확인 (퀴즈는 눌러서 고른다)
    if (notes.length && !e.repeat && (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape')) { e.preventDefault(); closeNote(); }
    return;
  }
  const play = S.phase === 'build' || S.phase === 'wave';
  if (e.code === 'KeyP' && !e.repeat && play) { pauseGame(); return; }
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') { keys.left = true; if (!e.repeat) cam.tcx -= 110 / cam.z; }       // 톡 누르면 한 걸음, 누르고 있으면 계속
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') { keys.right = true; if (!e.repeat) cam.tcx += 110 / cam.z; }
  else if (e.key === 'Escape') { if (S.selected) select(S.selected); toggleShop(false); closeUpg(); }
  else if (e.key >= '1' && e.key <= '9') { const k = S.keys[+e.key - 1]; if (k && play && !e.repeat) select(k); }
  else if ((e.code === 'Tab' || e.code === 'KeyQ' || e.code === 'KeyE') && play) {       // 탭 넘기기
    e.preventDefault();
    const tabs=CATS.filter(c=>c.id!=='magic'||S.god?.points[2]>=3);
    const i = tabs.findIndex(c => c.id === S.tab), d = e.code === 'KeyQ' || e.shiftKey ? -1 : 1;
    setTab(tabs[(i + d + tabs.length) % tabs.length].id);
  }
  else if (e.code === 'KeyR' && play) cycleElement();
  else if (e.code === 'KeyF' && play && !e.repeat) useClone();
  else if (e.code === 'Backquote' || e.code === 'F2') S.debug = !S.debug;
  else if (e.code === 'KeyM') $('#soundBtn').click();
  else if (e.key === ' ' && S.phase === 'build') { e.preventDefault(); startWave(); }
});
addEventListener('keyup', e => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});
addEventListener('blur', () => { keys.left = keys.right = false; });
$('#startBtn').onclick = () => { SFX.unlock(); startWave(); };
$('#pauseBtn').onclick = () => pauseGame();
$('#growthBtn').onclick=()=>{if(S.god&&!held()&&['build','wave'].includes(S.phase)){toggleShop(false);recordPage();}};
$('#briefBtn').onclick = () => { if (!held() && (S.phase === 'build' || S.phase === 'wave')) { SFX.play('tick'); toggleShop(false); showBrief(true); } };
$('#speedBtn').onclick = () => {
  S.speed = S.speed === 1 ? 2 : 1;
  syncSpeedButton();
};
function syncSpeedButton() {
  $('#speedBtn').innerHTML = S.speed === 1 ? '▶<span class="lbl"> 1배속</span>' : '▶▶<span class="lbl"> 2배속</span>';
}
$('#zoomBtn').onclick = () => {
  const zs = L.view.zooms, i = zs.findIndex(z => Math.abs(z - cam.tz) < 0.03);
  setZoom(zs[(i + 1) % zs.length]);
};
$('#soundBtn').onclick = () => { SFX.unlock(); $('#soundBtn').textContent = SFX.toggle() ? '🔊' : '🔇'; };

/* ───────── 방어 도구 그리기 (x, y = 슬롯 기준점) ───────── */
// 그림을 원래 비율대로 그린다. (cx, by) = 아래 가운데, h = 높이
// 설치물은 배경의 소품과 헷갈리지 않게 굵은 테두리를 둘러 그린다. 테두리 두른 그림은 그림 · 크기마다 한 번만 만들어 둔다.
// w = 짙은 테두리, w2 = 그 바깥의 밝은 테(0이면 없음). 단위는 무대 px. on = 지금 그리는 것에 두를지 (drawDef 가 켜고 끈다)
const RIM = { on: false, w: 2.4, color: '#1c1230', w2: 1, color2: 'rgba(255,243,214,.8)' };
function rimmed(im, h) {
  const id = Math.round(h * 4), all = im.rims || (im.rims = {});
  if (all[id]) return all[id];
  const k = im.height / h, p = Math.ceil((RIM.w + RIM.w2) * k) + 1;         // k = 그림 px / 무대 px
  const c = document.createElement('canvas'); c.width = im.width + p * 2; c.height = im.height + p * 2;
  const x = c.getContext('2d'), sil = document.createElement('canvas'); sil.width = im.width; sil.height = im.height;
  const sx = sil.getContext('2d');
  const ring = (color, r) => {                                               // 그림의 실루엣을 둘레로 돌려 찍으면 테두리가 된다
    sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, sil.width, sil.height); sx.drawImage(im, 0, 0);
    sx.globalCompositeOperation = 'source-in'; sx.fillStyle = color; sx.fillRect(0, 0, sil.width, sil.height);
    for (let i = 0; i < 20; i++) x.drawImage(sil, p + Math.cos(i * Math.PI / 10) * r, p + Math.sin(i * Math.PI / 10) * r);
  };
  if (RIM.w2 > 0) ring(RIM.color2, (RIM.w + RIM.w2) * k);
  ring(RIM.color, RIM.w * k);
  x.drawImage(im, p, p);
  c.pad = p / k;                                                            // 무대 px 로 본 여백
  return all[id] = c;
}
// 그림을 (x, y, w, h) 자리에 찍는다. RIM.on 이면 테두리 두른 것으로
function pic(g, im, x, y, w, h) {
  if (!RIM.on) { g.drawImage(im, x, y, w, h); return; }
  const c = rimmed(im, h), p = c.pad;
  g.drawImage(c, x - p, y - p, w + p * 2, h + p * 2);
}
function spr(g, im, cx, by, h) { const w = h * im.width / im.height; pic(g, im, cx - w / 2, by - h, w, h); }
// 진화형 표시: 전용 그림이 없는 진화형은 바탕 그림 위에 작은 표식을 붙인다
function emblem(g, x, y, ch) {
  g.save();
  g.fillStyle = 'rgba(16,20,48,.92)'; circ(g, x, y, 13); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#ffe27a'; g.stroke();
  g.font = '15px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(ch, x, y + 1);
  g.restore();
}
const EMB_AT = { wall: [30, -76], nut: [22, -84], jack: [24, -48], train: [24, -50], bucket: [24, 22], fan: [24, -62] };      // 표식 자리 (슬롯 기준점에서)
// 설치물이 떠 보이지 않게 붙여 주는 것들: 바닥 = 닿는 그림자(아래), 천장 = 고정판과 밧줄, 벽 = 선반, 문 = 걸쇠 (drawDefBody 안)
const FOOT = { wall: 78, jack: 48, nut: 36, train: 62, cookie: 52, decoy: 46, bauble: 70 };      // 바닥에 닿는 폭 (없으면 그림자를 그리지 않는다: 웅덩이 · 불)
function contactShadow(g, x, y, w, snow) {
  const c = snow ? '34,58,112' : '24,12,6';                                 // 눈밭에서는 푸른 그림자
  g.fillStyle = `rgba(${c},.2)`; g.beginPath(); g.ellipse(x, y + 2, w * 0.5 + 9, 7, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = `rgba(${c},.34)`; g.beginPath(); g.ellipse(x, y + 1, w * 0.5, 3.5, 0, 0, Math.PI * 2); g.fill();
}
// 설치물 한 개: 닿는 그림자, 진화형이면 금빛 후광, 몸통, ★★ 표시 · 진화 표식
function drawDef(g, key, x, y, d) {
  if(DEF[key].need){
    g.save();g.translate(x,y-8);
    g.fillStyle='#34166f';g.strokeStyle='#e9baff';g.lineWidth=3;
    g.beginPath();g.ellipse(0,0,37,12,0,0,Math.PI*2);g.fill();g.stroke();
    g.font='44px sans-serif';g.textAlign='center';g.fillStyle='#fff';
    if(d.magicAt>S.waveT&&S.phase==='wave')g.globalAlpha=.48;
    g.fillText(DEF[key].icon,0,-4);g.restore();return;
  }
  const D = DEF[key], base = kind(key), own = A.img['def_' + key], s = d.slot, live = !s.icon && !d.ghost;
  const emb = D.of && !own && !A.img['def_' + key + '_box'] && D.emb;      // 전용 그림(def_키 · 상자는 def_키_box)이 있으면 표식을 붙이지 않는다
  if (D.of && live) {
    const r = slotRect(s);
    g.save(); g.globalCompositeOperation = 'lighter';
    glow(g, r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.95, '255,214,110', 0.3 + 0.1 * Math.sin(S.time * 3 + s.x * 0.01));
    g.restore();
  }
  if (!s.icon && s.type === 'floor' && FOOT[base] && !(base === 'train' && d.away))
    contactShadow(g, x, y, FOOT[base] * (D.area ? 1.15 : 1), s.x < L.wallL || s.x > L.wallR);
  RIM.on = live;
  drawDefBody(g, base, x, y, d, own || A.img['def_' + base], (d.lv > 1 && UPSTAT[key]) || D, emb, n => A.img['def_' + key + n] || A.img['def_' + base + n]);
  RIM.on = false;
  if (emb && EMB_AT[base]) emblem(g, x + EMB_AT[base][0], y + EMB_AT[base][1], emb);
  if (live && (D.up || D.of)) {                                             // 키울 수 있는 설치물은 발밑에 단계 별: ★ · ★★ · 진화형 ★★★
    const n = d.lv===4?4:D.of ? 3 : d.lv > 1 ? 2 : 1, t = '★'.repeat(n);
    let sx = x, sy = y + 20;                                                // 바닥: 발밑. 나머지는 그림 · 받침 바로 아래
    if (s.type === 'mount') sy = y + 37;
    else if (s.type === 'ceil') sy = y + 85;
    else if (s.type === 'entry') {
      const E = L.entries[s.entry], hatch = s.entry === 'hatch';
      if (base === 'lock' || base === 'frost') { if (s.entry === 'sky') sy = y + 53; else if (s.entry === 'chim') sy = y + 73; else if (hatch) sy = y + 13; else { sx = x - E.out * 4; sy = y - 37; } }
      else sy = hatch ? y + 13 : E.y < 300 ? y + 3 : y - 75;
    }
    g.save(); g.font = `${n > 1 ? 15 : 13}px Jua, sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
    g.lineWidth = 4; g.strokeStyle = 'rgba(16,20,48,.9)'; g.strokeText(t, sx, sy);
    g.fillStyle = n > 2 ? '#ffb84a' : n > 1 ? '#ffe27a' : '#e8e2d0'; g.fillText(t, sx, sy);
    g.restore();
  }
}
// 천장에 박은 고정판 · 고리, 그리고 고리에서 to 까지 내려오는 밧줄 (양동이 · 구슬 주머니 · 석탄 양말)
function ceilMount(g, to) {
  g.fillStyle = 'rgba(24,12,6,.28)'; rr(g, -18, 4, 36, 5, 2); g.fill();
  g.fillStyle = '#5a3820'; rr(g, -17, -2, 34, 8, 3); g.fill();
  g.fillStyle = '#93623a'; rr(g, -17, -2, 34, 4, 2); g.fill();
  g.fillStyle = '#e3c08e'; for (const bx of [-12, 12]) { circ(g, bx, 2.5, 1.5); g.fill(); }
  g.strokeStyle = '#3a3f4a'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, 9, 3.5, 0, Math.PI * 2); g.stroke();
  if (to > 12) rope(g, 0, 12, 0, to);
}
// 석탄 양말을 거는 자리: 방 안 = 가장 가까운 위쪽 천장 / 바깥벽 옆 = 벽에서 뻗은 버팀목(arm = 벽 쪽 거리) / 그 밖 = 뒤의 나무 · 벽에 박은 걸이(peg)
// y = 고리 높이(자리 기준), len = 밧줄 길이
function swingMount(s) {
  const dl = s.x - L.wallL, dr = L.wallR - s.x;
  if (dl > 0 && dr > 0) {
    const cy = [Y3, Y2, Y1].map(f => f + 24).filter(c => c < s.y - 44).pop();
    if (cy !== undefined) return { y: cy - s.y + 9, len: Math.max(2, s.y - cy - 9 - 50 - 10) };
  }
  if (dl <= 0 && dl > -70) return { y: -78, len: 12, arm: -dl + 4 };
  if (dr <= 0 && dr > -70) return { y: -78, len: 12, arm: dr - 4 };
  return { y: -78, len: 12, peg: true };
}
function rope(g, x1, y1, x2, y2) {
  g.strokeStyle = '#7d5a33'; g.lineWidth = 4; line(g, x1, y1, x2, y2);
  g.strokeStyle = '#d6b27a'; g.lineWidth = 2; line(g, x1, y1, x2, y2);
}
const MARBLES = ['#e8503a', '#3f7fe0', '#ffd24a', '#3fae5a', '#f4f0e6', '#e8503a', '#3f7fe0', '#ffd24a', '#3fae5a', '#b06fd8'];
// key = 바탕 도구(kind), im = 쓸 그림, st = 지금 단계의 능력치, emb = 그림 위에 직접 붙일 표식(자물쇠), part = 딸린 그림(_hit · _box · _head)
function drawDefBody(g, key, x, y, d, im, st, emb, part) {
  const s = d.slot, face = s.icon ? 1 : d.face || 1;
  g.save(); g.translate(x, y); g.lineCap = 'round'; g.lineJoin = 'round';
  if (s.type === 'mount' && !s.icon) {                   // 벽 선반: 방 안 = 받침대 둘, 바깥벽 = 벽에서 뻗은 버팀목
    const w = s.x < L.wallL ? 1 : s.x > L.wallR ? -1 : 0;                   // 바깥벽 선반이면 벽이 있는 쪽
    g.fillStyle = '#4a2c18';
    if (w) {
      rr(g, w * 14 - 5, -8, 10, 38, 3); g.fill();                           // 벽에 박은 세로판
      g.strokeStyle = '#4a2c18'; g.lineWidth = 6; line(g, w * 12, 25, -w * 20, 7);
      g.fillStyle = '#e3c08e'; for (const by of [-3, 25]) { circ(g, w * 14, by, 1.6); g.fill(); }
    } else if (s.y < 200) { poly(g, [[-24, 6], [24, 6], [9, 17], [-9, 17]]); g.fill(); }      // 용마루: 지붕 꼭대기에 걸친 받침
    else {
      g.fillStyle = 'rgba(24,12,6,.2)'; g.beginPath(); g.ellipse(2, 15, 37, 12, 0, 0, Math.PI * 2); g.fill();   // 벽에 진 그림자
      g.fillStyle = '#4a2c18';
      for (const bx of [-18, 18]) { poly(g, [[bx - 5, 6], [bx + 5, 6], [bx + 5, 10], [bx, 22], [bx - 5, 10]]); g.fill(); }
      g.fillStyle = '#e3c08e'; for (const bx of [-18, 18]) { circ(g, bx, 13, 1.5); g.fill(); }
    }
    g.fillStyle = '#6b4226'; rr(g, -32, 3, 64, 7, 3); g.fill();
    g.fillStyle = '#a8703f'; rr(g, -32, 0, 64, 6, 3); g.fill();
    g.fillStyle = 'rgba(24,12,6,.32)'; g.beginPath(); g.ellipse(0, 0.5, 23, 2.5, 0, 0, Math.PI * 2); g.fill();   // 올려 둔 물건이 닿는 그림자
  }
  if (key === 'cookie') {
    if (im) spr(g, im, 0, 5, 36); else { g.fillStyle = '#c98a4a'; g.beginPath(); g.ellipse(0, -4, 22, 8, 0, 0, Math.PI * 2); g.fill(); }
    if (!s.icon && !d.ghost) for (let i = 0; i < d.uses; i++) { g.fillStyle = '#ffd9a0'; circ(g, -10 + i * 10, -44, 3.5); g.fill(); }
  } else if (key === 'nut') {
    const hit = d.anim > 0 && part('_hit'), pic = hit || im;
    g.scale(face, 1);
    if (pic) spr(g, pic, hit ? 9 : 0, 0, st.area ? 90 : 78); else { g.fillStyle = '#d6402c'; rr(g, -13, -70, 26, 70, 6); g.fill(); }
  } else if (key === 'decoy') {
    if (im) spr(g, im, 0, 0, 54); else { g.fillStyle = '#ffd24a'; rr(g, -22, -44, 44, 44, 5); g.fill(); }
  } else if (key === 'train') {
    if (!d.away) {
      g.scale(face, 1);
      if (im) spr(g, im, 0, 0, 46); else { g.fillStyle = '#d6402c'; rr(g, -26, -30, 52, 30, 6); g.fill(); }
    } else { g.fillStyle = 'rgba(60,40,30,.5)'; rr(g, -24, -4, 48, 4, 2); g.fill(); }
  } else if (key === 'fan') {
    g.save(); g.scale(face, 1);
    if (im) spr(g, im, 0, 0, st.sneeze && !emb ? 72 : 66); else { g.fillStyle = '#7f92b8'; circ(g, 0, -34, 26); g.fill(); }
    g.restore();
    const gust = A.img.fx_gust, fea = st.sneeze && A.img.fx_feather;
    if (gust && !s.icon && !d.ghost) {                    // 바람결이 양옆으로 퍼져 나간다
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1, ph = (S.time * 0.55 + i * 0.17) % 1, r = 40 + ph * (st.range - 70);
        g.save(); g.globalAlpha *= Math.sin(ph * Math.PI) * 0.6;
        g.translate(side * r, -30 + Math.sin(i * 2.1) * 46 * ph); g.scale(side, 1);
        g.drawImage(gust, -34, -23, 68, 68 * gust.height / gust.width); g.restore();
      }
      if (fea) for (let i = 0; i < 6; i++) {              // 깃털 선풍기: 깃털이 바람을 타고 날린다
        const side = i % 2 ? 1 : -1, ph = (S.time * 0.4 + i * 0.31) % 1, r = 34 + ph * (st.range - 60);
        g.save(); g.globalAlpha *= Math.sin(ph * Math.PI) * 0.95;
        g.translate(side * r, -34 + Math.sin(i * 1.7 + ph * 5) * 30); g.rotate(S.time * 2.2 * side + i);
        g.drawImage(fea, -9, -9, 18, 18 * fea.height / fea.width); g.restore();
      }
    }
  } else if (key === 'cannon') {
    g.scale(face, 1);
    if (d.anim > 0) g.translate(-6 * d.anim / 0.3, 0);
    if (im) spr(g, im, 4, 0, 52); else { g.fillStyle = '#2f6b4f'; rr(g, -26, -34, 56, 26, 10); g.fill(); }
  } else if (key === 'sling') {
    if (im) { if (d.anim > 0) g.translate(0, 2); spr(g, im, 0, 0, 62); }
    else {
      g.fillStyle = '#6b4226'; rr(g, -19, -7, 38, 7, 3); g.fill();
      g.strokeStyle = '#8a5a34'; g.lineWidth = 6;
      line(g, 0, -7, 0, -21); line(g, 0, -21, -12, -38); line(g, 0, -21, 12, -38);
      const pull = d.anim > 0 ? 3 : 14, px = -Math.cos(d.angle) * pull, py = -Math.sin(d.angle) * pull - 36;
      g.strokeStyle = '#d6402c'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-12, -38); g.lineTo(px, py); g.lineTo(12, -38); g.stroke();
      if (!(d.anim > 0)) { g.fillStyle = '#fff'; circ(g, px, py, 4.5); g.fill(); }
    }
  } else if (key === 'oil' || key === 'glue') {
    const dark = key === 'oil' ? 'rgba(40,30,20,.88)' : 'rgba(120,200,70,.9)', shine = key === 'oil' ? 'rgba(255,230,150,.55)' : 'rgba(230,255,200,.7)';
    if (s.type === 'climb') {
      g.fillStyle = dark; rr(g, -7, -46, 14, 92, 7); g.fill();
      g.fillStyle = shine; rr(g, -3, -38, 3, 40, 2); g.fill();
    } else {
      g.rotate(d.ang || 0);
      if (im) { const h = Math.max(14, 84 * im.height / im.width); g.drawImage(im, -42, 3 - h / 2, 84, h); }
      else {
        g.fillStyle = dark; g.beginPath(); g.ellipse(0, 3, 36, 9, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = shine; g.beginPath(); g.ellipse(-10, 1, 12, 2.5, 0, 0, Math.PI * 2); g.fill();
        if (key === 'glue') { g.fillStyle = dark; circ(g, 18, -4, 5); g.fill(); circ(g, -22, -3, 4); g.fill(); }
      }
    }
  } else if (key === 'wall') {
    const k = d.hp / st.hp;
    if (d.anim > 0) g.translate(rand(-2, 2), 0);
    if (im && st.thorn && !emb) pic(g, im, -44, -84, 88, 88 * im.height / im.width);      // 가시 리본 벽: 덩굴이 칸 밖으로 조금 삐져나온다
    else if (im) pic(g, im, -40, -80, 80, 80);
    else {
      const box = (bx, by, w, h, c) => {
        g.fillStyle = c; rr(g, bx, by, w, h, 4); g.fill();
        g.fillStyle = '#ffe27a'; g.fillRect(bx + w / 2 - 3, by, 6, h); g.fillRect(bx, by + h / 2 - 3, w, 6);
      };
      box(-36, -35, 35, 35, '#d6402c'); box(1, -31, 34, 31, '#2f9a59'); box(-19, -67, 36, 33, '#3f7fd6');
      if (k < 0.5) { g.strokeStyle = '#2a1c14'; g.lineWidth = 2; line(g, -25, -31, -12, -12); line(g, 12, -27, 22, -6); line(g, -6, -62, 4, -43); }
    }
    if (st.thorn && emb) {                                                  // 가시 리본 (전용 그림이 없을 때만 코드로 그린다)
      const zig = yy => { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(-40 + i * 10, yy + (i % 2 ? -7 : 5)); g.stroke(); };
      g.strokeStyle = '#17522c'; g.lineWidth = 7; zig(-56); zig(-24);
      g.strokeStyle = '#4fbf6c'; g.lineWidth = 3; zig(-56); zig(-24);
      g.fillStyle = '#e0452f'; for (const [bx, by] of [[-22, -59], [14, -56], [-6, -27], [28, -24]]) { circ(g, bx, by, 4.5); g.fill(); }
    }
  } else if (key === 'jack') {
    const pop = d.anim > 0 ? Math.sin(d.anim / 0.5 * Math.PI) * 46 : 0;
    const jb = part('_box'), jh = part('_head'), fire = jb && jb !== A.img.def_jack_box;     // fire = 폭죽 상자 전용 그림 (뚜껑에 도화선, 머리 대신 폭죽 다발)
    if (d.volley) {
      const flicker = 5 + Math.sin(S.time * 45) * 2, fx = fire ? 16 : 14, fy = fire ? -53 : -36;
      glow(g, fx, fy, 28, '255,177,60', 0.72);
      g.fillStyle = '#fff3b4'; circ(g, fx, fy, flicker); g.fill();
    }
    if (jb && jh) {
      if (pop > 0) {
        g.strokeStyle = '#b9c2cf'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -34);
        for (let i = 1; i <= 5; i++) g.lineTo(i % 2 ? 8 : -8, -34 - pop * i / 5); g.stroke();
        spr(g, jh, 0, -26 - pop, fire ? 56 : 40);
      }
      spr(g, jb, 5, 0, fire ? 62 : 44);
      g.restore(); return;
    }
    if (pop > 0) {
      g.strokeStyle = '#b9c2cf'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -24);
      for (let i = 1; i <= 5; i++) g.lineTo(i % 2 ? 8 : -8, -24 - pop * i / 5); g.stroke();
      g.fillStyle = '#ffd24a'; circ(g, 0, -30 - pop, 13); g.fill();
      g.fillStyle = '#e8503a'; poly(g, [[-11, -38 - pop], [0, -62 - pop], [11, -38 - pop]]); g.fill();
    }
    g.fillStyle = '#7a3fb5'; rr(g, -20, -28, 40, 28, 4); g.fill();
    g.fillStyle = '#ffd24a'; g.fillRect(-20, -17, 40, 5);
    g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.textAlign = 'center'; g.fillText('★', 0, -4);
    if (!(pop > 0)) { g.fillStyle = '#5a2d8a'; rr(g, -22, -33, 44, 7, 3); g.fill(); }
  } else if (key === 'bucket') {
    const tip = d.anim > 0 ? Math.min(1, (1 - d.anim) * 4) * 2.2 : 0, drop = s.icon ? 16 : 27;
    if (s.icon) { g.strokeStyle = '#8a6a4f'; g.lineWidth = 3; line(g, 0, 0, 0, 16); }
    else ceilMount(g, drop - 8);
    g.save(); g.translate(0, drop); g.rotate(tip);
    if (im) pic(g, im, -21, -10, 42, 42 * im.height / im.width);
    else {
      g.fillStyle = '#9aa7b8'; poly(g, [[-17, 0], [17, 0], [13, 28], [-13, 28]]); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 17, 6, 0, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  } else if (key === 'bauble') {
    if (d.anim > 0) g.translate(Math.sin(d.anim * 50) * 1.5, 0);
    if (im) spr(g, im, 0, 3, 76 * im.height / im.width);
    else {
      g.fillStyle = '#2f6b3c'; rr(g, -36, -8, 72, 9, 4); g.fill();
      ['#e8503a', '#ffd24a', '#3f7fe0', '#e8503a', '#ffd24a', '#3f7fe0'].forEach((c, i) => { g.fillStyle = c; circ(g, -30 + i * 12, -12, 5.5); g.fill(); });
    }
  } else if (key === 'lantern') {
    const lit = !s.icon && !d.ghost, inside = lit && s.x > L.wallL && s.x < L.wallR && s.y > 200;
    if (inside) {                                         // 벽에 커다란 그림자가 천천히 지나간다
      const r = st.range * 0.62, lo = Math.max(-r, L.wallL + 40 - s.x), hi = Math.min(r, L.wallR - 40 - s.x);
      const fl = [Y3, Y2, Y1, YB].find(f => f >= s.y) - s.y;                // 그림자의 발이 닿는 바닥
      for (let i = 0; i < 2; i++) {
        const sh = A.img['fx_shadow' + (i + 1)]; if (!sh) continue;
        const ph = (S.time * 0.07 + i * 0.5) % 1, sx = lo + (hi - lo) * ph, h = 124;
        g.save(); g.globalAlpha *= Math.sin(ph * Math.PI) * (0.26 + 0.14 * Math.min(1, d.anim * 4));
        g.drawImage(sh, sx - h * sh.width / sh.height / 2, fl - h, h * sh.width / sh.height, h); g.restore();
      }
    }
    if (lit) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, 0, -30, 74 + d.anim * 40, '255,214,120', 0.3 + 0.07 * Math.sin(S.time * 5 + s.x) + d.anim * 0.5); g.restore(); }
    if (im) spr(g, im, 0, 0, 58);
    else { g.fillStyle = '#b8862e'; rr(g, -14, -8, 28, 8, 3); g.fill(); g.fillStyle = '#ffe08a'; rr(g, -11, -44, 22, 36, 6); g.fill(); g.fillStyle = '#b8862e'; poly(g, [[-15, -44], [15, -44], [0, -58]]); g.fill(); }
  } else if (key === 'marble') {
    const t = 1.5 - d.anim, tip = d.anim > 0 ? Math.min(1, t * 5, d.anim * 2.5) * 2 : 0, drop = s.icon ? 16 : 27;
    if (s.icon) { g.strokeStyle = '#8a6a4f'; g.lineWidth = 3; line(g, 0, 0, 0, 16); }
    else ceilMount(g, drop - 6);
    g.save(); g.translate(0, drop + 17); g.rotate(tip * 0.95);                 // 제자리에서 기울어 쏟는다
    if (im) pic(g, im, -22, -26, 44, 44 * im.height / im.width);
    else { g.fillStyle = '#2f7a3c'; rr(g, -18, -14, 36, 34, 12); g.fill(); g.fillStyle = '#ffd24a'; rr(g, -18, -14, 36, 6, 3); g.fill(); }
    g.restore();
    if (d.anim > 0 && !s.icon) {                          // 쏟아진 구슬: 바닥에 떨어져 양옆으로 굴러간다
      const fy = (s.ty === undefined ? 176 : s.ty - s.y) - 5, u = Math.max(0, Math.min(1, (t - 0.22) / 0.75)), run = 1 - (1 - u) * (1 - u);
      const [lo, hi] = spillSpan(s, st.splash);
      g.globalAlpha *= Math.min(1, d.anim * 3.5);
      for (let i = 0; i < MARBLES.length; i++) {
        const side = i % 2 ? 1 : -1, far = (0.25 + 0.75 * ((i * 7) % 10) / 9) * st.splash;
        const mx = t < 0.22 ? side * (6 + i) : Math.max(lo - s.x + 6, Math.min(hi - s.x - 6, side * (8 + far * run))), my = t < 0.22 ? drop + 24 + (fy - drop - 24) * (t / 0.22) * (t / 0.22) : fy - Math.abs(Math.sin((t - 0.22) * 9 + i)) * 7 * (1 - u);
        g.fillStyle = '#1c1230'; circ(g, mx, my, 5.6); g.fill();
        g.fillStyle = MARBLES[i]; circ(g, mx, my, 4.3); g.fill();
        g.fillStyle = 'rgba(255,255,255,.85)'; circ(g, mx - 1.4, my - 1.5, 1.4); g.fill();
      }
    }
  } else if (key === 'swing') {
    const m = s.icon ? null : swingMount(s), top = m ? m.y : -32, len = m ? m.len : 8;
    const a = d.anim > 0 ? Math.sin((1.2 - d.anim) * 8.5) * d.anim * 0.58 * (d.swing || 1) : m && !d.ghost ? Math.sin(S.time * 1.7 + s.x) * 0.05 : 0;
    if (!m) { g.strokeStyle = '#3a3f4a'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, top - 3, 3.5, 0, Math.PI * 2); g.stroke(); }
    else if (m.arm) {                                     // 바깥벽: 벽에서 뻗은 버팀목 끝의 고리
      g.fillStyle = '#4a2c18'; rr(g, m.arm - 5, top - 10, 10, 40, 3); g.fill();
      g.strokeStyle = '#4a2c18'; g.lineWidth = 6; line(g, m.arm, top - 2, 0, top - 2); line(g, m.arm, top + 24, m.arm * 0.3, top + 1);
      g.fillStyle = '#e3c08e'; for (const yy of [top - 5, top + 25]) { circ(g, m.arm, yy, 1.6); g.fill(); }
      g.strokeStyle = '#3a3f4a'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, top + 5, 3.5, 0, Math.PI * 2); g.stroke();
    } else if (m.peg) {                                   // 나무 줄기 · 벽에 박은 걸이
      g.fillStyle = 'rgba(24,12,6,.3)'; rr(g, -11, top - 9, 24, 22, 5); g.fill();
      g.fillStyle = '#4f5661'; rr(g, -12, top - 12, 24, 22, 5); g.fill();
      g.fillStyle = '#8e97a5'; rr(g, -12, top - 12, 24, 8, 4); g.fill();
      g.fillStyle = '#23272e'; for (const bx of [-7, 7]) { circ(g, bx, top - 7, 1.7); g.fill(); }
      g.strokeStyle = '#3a3f4a'; g.lineWidth = 2.5; g.beginPath(); g.arc(0, top + 5, 3.5, 0, Math.PI * 2); g.stroke();
    } else { g.save(); g.translate(0, top - 9); ceilMount(g, 0); g.restore(); }
    g.save(); g.translate(0, top + (m && !m.arm && !m.peg ? 0 : 5)); g.rotate(a);
    rope(g, 0, 3, 0, len + 4);
    if (im) pic(g, im, -15, len, 30, 30 * im.height / im.width);
    else { g.fillStyle = '#d6402c'; rr(g, -11, len + 6, 22, 40, 8); g.fill(); g.fillStyle = '#fff'; rr(g, -13, len + 6, 26, 9, 4); g.fill(); }
    g.restore();
  } else if (key === 'glove' || key === 'lock' || key === 'frost') {
    const E = L.entries[s.entry], roofy = !s.icon && E.y < 300, out = s.icon ? 1 : E.out;
    const hatch = !s.icon && s.entry === 'hatch';
    const by = s.icon ? -62 : roofy ? -26 : hatch ? -74 : -118;
    if (hatch && key === 'glove') { g.fillStyle = '#6b4226'; rr(g, -5, by + 10, 10, -by - 10, 3); g.fill(); }
    if (key !== 'glove') {
      let ly = s.icon ? -34 : roofy ? -22 : -66, lx = s.icon ? 0 : roofy ? 30 : -out * 4;
      if (key === 'frost') {                              // 문에 얼어붙은 얼음 봉인: 둘레로 서리가 번져 있다
        if (hatch) { lx = 0; ly = -16; } else if (s.entry === 'sky' && !s.icon) { lx = 0; ly = 24; } else if (s.entry === 'chim' && !s.icon) { lx = 0; ly = 44; }
        const cy = ly - 4, H = s.icon ? 52 : 42, pop = d.anim > 0 ? 1 + Math.sin(d.anim / 0.6 * Math.PI) * 0.22 : 1;
        if (!s.icon) {
          g.fillStyle = 'rgba(24,30,60,.22)'; circ(g, lx + 2, cy + 3, 21); g.fill();
          g.fillStyle = 'rgba(226,244,255,.5)';
          for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, rr2 = 19 + (i % 3) * 3; circ(g, lx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2 * 0.9, 9 - (i % 3) * 2); g.fill(); }
          g.strokeStyle = 'rgba(236,248,255,.75)'; g.lineWidth = 2;
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.5; line(g, lx + Math.cos(a) * 18, cy + Math.sin(a) * 18, lx + Math.cos(a) * 31, cy + Math.sin(a) * 31); }
        }
        g.save(); g.translate(lx, cy); g.scale(pop, pop);
        if (im) pic(g, im, -H * im.width / im.height / 2, -H / 2, H * im.width / im.height, H);
        else { g.fillStyle = '#9fd4f5'; circ(g, 0, 0, H / 2 - 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3; for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; line(g, Math.cos(a) * -13, Math.sin(a) * -13, Math.cos(a) * 13, Math.sin(a) * 13); } }
        g.restore();
        g.restore(); return;
      }
      if (im) {
        if (hatch) { lx = 0; ly = -16; }
        else if (s.entry === 'sky' && !s.icon) { lx = 0; ly = 24; }
        else if (s.entry === 'chim' && !s.icon) { lx = 0; ly = 44; }
        const tall = st.bell && !emb, H = (s.icon ? 44 : 36) * (tall ? 1.28 : 1);         // 경보 자물쇠 그림은 위에 종이 달려 키가 크다
        if (!s.icon) {                                    // 문에 박은 걸쇠에 걸려 있다: 걸쇠 판 + 문에 진 그림자
          const hy = ly + 14 - H * (tall ? 0.5 : 0.74);
          g.fillStyle = 'rgba(24,12,6,.3)'; rr(g, lx - 19, hy - 2, 40, 11, 4); g.fill();
          g.fillStyle = '#4f5661'; rr(g, lx - 20, hy - 5, 40, 10, 4); g.fill();
          g.fillStyle = '#8e97a5'; rr(g, lx - 20, hy - 5, 40, 4, 3); g.fill();
          g.fillStyle = '#23272e'; for (const bx of [-15, 15]) { circ(g, lx + bx, hy + 1, 1.7); g.fill(); }
          g.fillStyle = 'rgba(24,12,6,.26)'; rr(g, lx - 11, ly - 5, 27, 23, 5); g.fill();
        }
        if (d.anim > 0 && st.bell) lx += Math.sin(d.anim * 60) * 3;              // 종이 울린다
        spr(g, im, lx, ly + 14, H);
        if (emb) emblem(g, lx + 17, ly - 18, emb);
        g.restore(); return;
      }
      g.strokeStyle = '#c9cfd8'; g.lineWidth = 5; g.beginPath(); g.arc(lx, ly - 12, 9, Math.PI, 0); g.stroke();
      g.fillStyle = '#ffd24a'; rr(g, lx - 14, ly - 12, 28, 24, 5); g.fill();
      g.fillStyle = '#7a5a10'; circ(g, lx, ly - 2, 4); g.fill(); g.fillRect(lx - 1.5, ly, 3, 8);
    } else {
      const ext = d.anim > 0 ? Math.sin(d.anim / 0.35 * Math.PI) * 70 : 0;
      const gb = part('_box'), big = st.all && !emb ? 1.3 : 1;                 // 왕주먹 장갑은 그림이 크다
      if (im && gb) {
        const px = out * (25 * big + ext), py = by + 3 + ext * 0.5;
        if (!s.icon) {                                    // 벽에 박은 받침 위에 얹혀 있다
          g.fillStyle = 'rgba(24,12,6,.24)'; rr(g, -21, by - 11, 46, 31, 5); g.fill();
          if (!roofy && !hatch) {                         // 벽(안쪽)에서 뻗어 나온 버팀목 위에 얹는다
            g.fillStyle = '#4a2c18'; rr(g, -out * 15 - 5, by - 12, 10, 44, 3); g.fill();
            g.strokeStyle = '#4a2c18'; g.lineWidth = 6; line(g, -out * 13, by + 29, out * 16, by + 17);
            g.fillStyle = '#e3c08e'; for (const yy of [by - 7, by + 28]) { circ(g, -out * 15, yy, 1.6); g.fill(); }
            g.fillStyle = '#6b4226'; rr(g, -26, by + 13, 52, 6, 2); g.fill();
            g.fillStyle = '#a8703f'; rr(g, -26, by + 12, 52, 4, 2); g.fill();
          }
        }
        const bh = 44 * gb.height / gb.width;
        g.save(); g.translate(0, by); g.scale(out, 1); pic(g, gb, -22 * big, -15 + bh - bh * big, 44 * big, bh * big); g.restore();
        if (ext > 0) {
          g.strokeStyle = '#b9c2cf'; g.lineWidth = 4; g.beginPath(); g.moveTo(out * 14, by + 2);
          for (let i = 1; i <= 5; i++) g.lineTo(out * 14 + (px - out * 14) * i / 5 + (i % 2 ? 4 : -4), by + 2 + (py - by - 2) * i / 5); g.stroke();
        }
        g.save(); g.translate(px, py); g.scale(out, 1); pic(g, im, -17 * big, -13 * big, 34 * big, 34 * big * im.height / im.width); g.restore();
        if (emb) emblem(g, out * 12, by - 24, emb);
        g.restore(); return;
      }
      g.fillStyle = '#6b4226'; rr(g, -20, by - 14, 40, 26, 5); g.fill();
      g.fillStyle = '#ffe27a'; g.fillRect(-20, by - 3, 40, 5);
      const gx = out * (16 + ext), gy = by + 16 + ext * 0.5;
      g.strokeStyle = '#b9c2cf'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, by + 8);
      for (let i = 1; i <= 5; i++) g.lineTo(gx * i / 5 + (i % 2 ? 5 : -5), by + 8 + (gy - by - 8) * i / 5); g.stroke();
      g.fillStyle = '#e8503a'; circ(g, gx, gy, 13); g.fill();
      g.fillStyle = '#fff'; rr(g, gx - 8, gy - 16, 16, 6, 3); g.fill();
    }
  } else if (key === 'fire' && A.img.fx_fire1) {
    const fr = A.img['fx_fire' + (Math.floor(S.time * 9) % 3 + 1)] || A.img.fx_fire1;
    const k = (s.icon ? 62 : 58) / A.img.fx_fire1.lh;                       // 세 프레임을 같은 배율로
    g.drawImage(fr, -fr.lw * k / 2, -fr.lh * k + 2, fr.lw * k, fr.lh * k);
  } else if (key === 'fire') {
    const f = Math.sin(S.time * 14) * 3;
    const flame = (fx, h, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(fx - 12, 0); g.quadraticCurveTo(fx - 16, -h * 0.5, fx + f * 0.4, -h); g.quadraticCurveTo(fx + 16, -h * 0.5, fx + 12, 0); g.fill(); };
    g.fillStyle = '#5f3a20'; rr(g, -26, -8, 52, 8, 4); g.fill();
    flame(-12, 34 + f, '#ff7a2a'); flame(12, 30 - f, '#ff7a2a'); flame(0, 48 + f, '#ff9d3a'); flame(0, 28 - f, '#ffe27a');
  }
  g.restore();
}

/* ───────── 도둑 그리기 ───────── */
// 상태 → 포즈 이름. 그 포즈의 그림이 없으면 FALLBACK을 따라 비슷한 그림으로 대신한다.
const FALLBACK = { special: 'climb1', walk3: 'walk1', walk4: 'walk2', hit1: 'hit', hit2: 'hit1', fall: 'flee', flee: 'hit1', slip: 'hit1', stuck: 'hit1', scorched: 'hit1', frozen: 'hit1', steal: 'pry1' };
function poseOf(th) {
  const f2 = Math.floor(th.anim) % 2 + 1;
  if (th.state === 'flee') return 'fall';
  if (th.state === 'leave') return 'steal';
  if (th.scorched && (th.state === 'stun' || airborne(th))) return 'scorched';
  if (airborne(th) || th.mode === 'drop') return 'fall';
  if (th.mode === 'fly') return 'special';
  if (th.eating) return 'pry' + (Math.floor(S.time * 3.2) % 2 + 1);
  if (th.state === 'stun') return th.frozen ? 'frozen' : th.slipping ? 'slip' : th.stuck ? 'stuck' : 'hit' + (Math.floor(S.time * 2.5 + th.depth) % 2 + 1);
  if (th.state === 'steal') return 'steal';
  if (th.state === 'attack') return 'pry' + f2;
  if (th.state === 'breach') return (th.mode === 'climb' ? 'climb' : 'pry') + f2;
  if (th.mode === 'climb' || th.mode === 'ladder' || th.mode === 'fence') return 'climb' + f2;
  return 'walk' + (Math.floor(th.anim) % 4 + 1);
}
function thiefImg(th, pose) {
  for (let p = pose, i = 0; p && i < 5; p = FALLBACK[p], i++) { const im = A.img[`${th.type}_${p}`]; if (im) return im; }
  return null;
}
function vectorThief(th, pose) {
  const t = th.t, base = pose.replace(/\d/, ''), sw = Math.sin(th.anim * Math.PI), back = base === 'climb';
  const g = ctx;
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = '#1d2238'; g.lineWidth = 13;
  if (base === 'climb') { line(g, -9, -44, -12, -6 + sw * 9); line(g, 9, -44, 12, -6 - sw * 9); }
  else if (base === 'hit') { line(g, -9, -44, -22, -4); line(g, 9, -44, 22, -4); }
  else { const k = base === 'pry' ? 4 : 17; line(g, -7, -44, -7 + sw * k, 0); line(g, 7, -44, 7 - sw * k, 0); }
  g.save(); g.translate(0, -44);
  g.rotate(base === 'pry' ? 0.2 : base === 'hit' ? -0.3 : 0);
  g.fillStyle = t.body; rr(g, -24, -66, 48, 72, 16); g.fill();
  if (!back) {
    g.save(); rr(g, -24, -66, 48, 72, 16); g.clip();
    g.fillStyle = 'rgba(255,255,255,.8)';
    for (let y = -56; y < 0; y += 18) g.fillRect(-24, y, 48, 7);
    g.restore();
  }
  g.strokeStyle = t.body; g.lineWidth = 12;
  if (base === 'climb') { line(g, -20, -56, -27, -98 + sw * 10); line(g, 20, -56, 27, -98 - sw * 10); }
  else if (base === 'hit') { line(g, -18, -56, -46, -74); line(g, 18, -56, 46, -74); }
  else if (base === 'pry') {
    line(g, 14, -50, 44, -40 + sw * 6);
    g.strokeStyle = '#9aa3b0'; g.lineWidth = 6; line(g, 42, -38 + sw * 6, 68, -70 + sw * 6);
  } else line(g, 0, -54, sw * 15, -20);
  g.fillStyle = '#f2c9a0'; circ(g, 0, -90, 26); g.fill();
  if (!back) {
    g.fillStyle = '#1a1a1a'; rr(g, -26, -101, 52, 17, 8); g.fill();
    g.fillStyle = '#fff';
    if (base === 'hit') { g.strokeStyle = '#fff'; g.lineWidth = 3; line(g, 0, -97, 8, -88); line(g, 8, -97, 0, -88); line(g, 13, -97, 21, -88); line(g, 21, -97, 13, -88); }
    else { circ(g, 5, -92.5, 4.5); g.fill(); circ(g, 17, -92.5, 4.5); g.fill(); }
    g.strokeStyle = '#7a3b2a'; g.lineWidth = 3;
    g.beginPath();
    if (base === 'hit') g.arc(10, -70, 5, 0, Math.PI * 2); else g.arc(9, -76, 7, 0.2, Math.PI - 0.6);
    g.stroke();
  }
  g.fillStyle = t.cap;
  g.beginPath(); g.arc(0, -100, 27, Math.PI, 0); g.lineTo(27, back ? -84 : -98); g.lineTo(-27, back ? -84 : -98); g.fill();
  circ(g, 0, -129, 8); g.fill();
  g.restore();
}
const SPR_U = 190 / 256, SPR_FOOT = 0.9375;      // 스프라이트 1px = 0.742 단위, 발끝은 칸 높이의 93.75% 지점
// 맞은 번쩍임 · 마우스 테두리. ctx.filter 는 (특히 Safari 에서) 그릴 때마다 CPU 로 돌아 프레임이 튄다 → 그림마다 한 번 만든 사본을 찍는다
function solidOf(im, color) {                                               // 그림 모양 그대로 한 색으로 칠한 사본
  const all = im.solids || (im.solids = {});
  if (all[color]) return all[color];
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d');
  x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return all[color] = c;
}
function brightOf(im) {                                                     // brightness(2) 를 입힌 사본
  if (im.bright) return im.bright;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d');
  if ('filter' in x) { x.filter = 'brightness(2)'; x.drawImage(im, 0, 0); }
  else { x.drawImage(im, 0, 0); x.globalCompositeOperation = 'lighter'; x.drawImage(im, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0); }
  return im.bright = c;
}
const HOVER_RING = [['#ffe27a', 3.2, 0.5], ['#fff', 1.7, 0.85]];         // 색, 굵기(캔버스 px), 진하기
function litPic(g, im, x, y, w, h, flash, hover) {
  if (hover) {                                                              // 실루엣을 둘레로 돌려 찍어 테를 두른다
    const m = g.getTransform(), ux = 1 / Math.hypot(m.a, m.b), uy = 1 / Math.hypot(m.c, m.d), a0 = g.globalAlpha;
    for (const [color, r, a] of HOVER_RING) {
      const sil = solidOf(im, color);
      g.globalAlpha = a0 * a;
      for (let i = 0; i < 8; i++) g.drawImage(sil, x + Math.cos(i * Math.PI / 4) * r * ux, y + Math.sin(i * Math.PI / 4) * r * uy, w, h);
    }
    g.globalAlpha = a0;
  }
  g.drawImage(flash ? brightOf(im) : im, x, y, w, h);
}
// 두더지 도둑: 눈 밑을 지날 때는 눈 더미만, 벽을 뚫을 때는 벌어지는 구멍만 보인다
function drawBurrow(th) {
  if (th.mode === 'dig') {
    const im = A.img.fx_mound, w = 92 + Math.sin(S.time * 16) * 5, wob = Math.sin(S.time * 21) * 2;
    ctx.save(); ctx.translate(th.x + wob, th.y + 6);
    if (im) litPic(ctx, im, -w / 2, -w * im.height / im.width, w, w * im.height / im.width, false, S.hover === th);
    else { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, -8, 40, 16, 0, Math.PI, 0); ctx.fill(); }
    ctx.restore();
    return;
  }
  if (th.state !== 'breach') return;
  const k = th.breachT / th.breachNeed, x = th.x + 8, y = th.y - 36, r = 9 + 24 * k;
  ctx.save(); ctx.translate(x + rand(-1.5, 1.5), y + rand(-1.5, 1.5));
  ctx.strokeStyle = '#2a1c14'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; line(ctx, Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, Math.cos(a) * (r + 12 + (i % 2) * 8), Math.sin(a) * (r + 12 + (i % 2) * 8)); }
  ctx.fillStyle = '#160c08'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.8, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (Math.random() < 0.3) S.fx.push({ k: 'p', x: x + 10, y: y + rand(-r, r), vx: rand(30, 130), vy: -rand(0, 90), r: rand(2, 4), life: 0.35, max: 0.4, color: '#8a5a34' });
  ctx.fillStyle = 'rgba(10,20,46,.8)'; rr(ctx, x - 28, y - r - 30, 56, 12, 6); ctx.fill();
  ctx.fillStyle = '#ff9d3a'; rr(ctx, x - 26, y - r - 28, 52 * Math.min(1, k), 8, 4); ctx.fill();
}
const BALLOONS = [['r', -30, -262], ['y', 10, -290], ['g', 46, -258]];     // 풍선 위치 (도둑 그림 단위)
function drawThief(th) {
  // 회전하는 몸과 풍선, 머리 위 상태 표시까지 포함해 화면 밖인지 확인한다.
  if (!onScreenX(th.x, 360 * th.t.size)) return;
  if (hiddenTh(th) && (th.state === 'move' || th.state === 'breach')) { drawBurrow(th); return; }
  const s = th.t.size * TS * (th.state === 'flee' ? th.scale : 1), pose = poseOf(th);
  const im = thiefImg(th, pose), exact = im && im === A.img[`${th.type}_${pose}`];
  const walking = th.mode === 'walk' && !airborne(th) && th.state !== 'flee';
  const oy = walking ? th.depth - (th.limpT > S.time && th.state === 'move' ? Math.abs(Math.sin(S.time * 9 + th.depth)) * 7 : 0) : 0;   // 장식 방울을 밟으면 깡충깡충 절뚝거린다
  ctx.save();
  ctx.translate(th.x, th.y + oy);
  if (walking) { ctx.fillStyle = 'rgba(20,30,70,.22)'; ctx.beginPath(); ctx.ellipse(0, 2, 36 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill(); }
  if (airborne(th) || th.state === 'flee') { ctx.translate(0, -70 * s); ctx.rotate(th.rot); ctx.translate(0, 70 * s); }
  else if (th.state === 'stun' && th.slipping && !(exact && pose === 'slip')) { ctx.translate(0, -20 * s); ctx.rotate(-th.dir * 1.25); }
  else if (th.state === 'stun' && th.stuck) ctx.translate(Math.sin(S.time * 30) * 2, 0);
  else if (th.state === 'stun' && th.frozen) ctx.translate(Math.sin(S.time * 40) * 1.2, 0);
  else if (th.state === 'breach' && th.mode !== 'walk') ctx.translate(Math.sin(th.anim * 3) * 2, 0);
  if (th.mode === 'fly' && !airborne(th)) { ctx.translate(0, Math.sin(S.time * 2.3 + th.depth) * 6); ctx.rotate(Math.sin(S.time * 1.7 + th.depth) * 0.06); }
  if (th.state === 'leave') ctx.globalAlpha = th.alpha;
  if (th.cloaked) ctx.globalAlpha = th.t.manualOnly ? 0.48 : 0.2;             // 연막 속 실루엣
  if (th.slowT > 0 && !airborne(th)) { ctx.fillStyle = 'rgba(150,215,255,.3)'; ctx.beginPath(); ctx.ellipse(0, 2, 58 * s, 13 * s, 0, 0, Math.PI * 2); ctx.fill(); }
  if (th.balloons && th.mode === 'fly') {                                   // 풍선과 줄
    ctx.save(); ctx.scale(th.dir * s, s);
    for (let i = 0; i < th.balloons; i++) {
      const [c, bx, by] = BALLOONS[i], sway = Math.sin(S.time * 2 + i * 1.9) * 5, im = A.img['fx_balloon_' + c];
      ctx.strokeStyle = 'rgba(240,240,255,.85)'; ctx.lineWidth = 2; line(ctx, 16, -150, bx + sway, by + 76);
      if (im) ctx.drawImage(im, bx + sway - 30, by, 60, 60 * im.height / im.width);
      else { ctx.fillStyle = ['#e8503a', '#ffd24a', '#3fa06b'][i]; ctx.beginPath(); ctx.ellipse(bx + sway, by + 38, 28, 36, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.restore();
  }
  const sq = th.squash > 0 ? th.squash / 0.2 : 0;                                                 // 착지할 때 납작해졌다가 돌아온다
  ctx.scale(th.dir * s * (1 + 0.2 * sq), s * (1 - 0.25 * sq));
  if(th.t.god&&G.portrait(ctx,th.t.art,0,walking?-Math.abs(Math.sin(th.anim*2))*7:0,143)){
    if(th.flash>0){ctx.fillStyle='#fff7';circ(ctx,0,-70,39);ctx.fill();}
  }else if (im) litPic(ctx, im, -im.lw * SPR_U / 2, -im.lh * SPR_FOOT * SPR_U, im.lw * SPR_U, im.lh * SPR_U, th.flash > 0, S.hover === th);   // 맞으면 번쩍, 마우스가 올라가면 테두리
  else {                                                                    // 그림이 없을 때만 쓰는 임시 그림이라 필터를 그대로 쓴다
    if (th.flash > 0) ctx.filter = 'brightness(2)';
    vectorThief(th, /^(walk|climb|pry)/.test(pose) ? pose.replace(/[34]/, n => n - 2) : 'hit');
    ctx.filter = 'none';
  }
  if (th.frozen && !(exact && pose === 'frozen')) {                       // 눈 양동이: 눈사람이 됨 (전용 그림이 없을 때)
    ctx.fillStyle = 'rgba(255,255,255,.93)';
    circ(ctx, 0, -34, 40); ctx.fill(); circ(ctx, 0, -92, 30); ctx.fill();
    ctx.fillStyle = '#ff9d3a'; poly(ctx, [[0, -96], [0, -86], [22, -90]]); ctx.fill();
    ctx.fillStyle = '#1a1a1a'; circ(ctx, -9, -100, 3.5); ctx.fill(); circ(ctx, 9, -100, 3.5); ctx.fill();
  }
  ctx.restore();
  if (th.state === 'flee' || th.cloaked) return;

  // 머리 위 표시: 체력 / 따는 중 / 기절 별
  const top = th.y + oy - 150 * s, sz = th.t.size;
  if (th.burnT > 0) {                                                       // 불이 붙었다
    const f = A.img[Math.floor(S.time * 10 + th.depth) % 2 ? 'fx_flame1' : 'fx_flame2'];
    if (f) { ctx.globalAlpha = 0.92; spr(ctx, f, th.x - 12 * sz, th.y + oy - 26 * s, 40 * sz); spr(ctx, f, th.x + 12 * sz, th.y + oy - 62 * s, 52 * sz); ctx.globalAlpha = 1; }
  }
  if (th.slowT > 0) {                                                       // 얼음에 맞아 느려졌다
    const f = A.img.fx_snowflake, r = 14;
    if (f) { ctx.save(); ctx.translate(th.x + 24 * sz, top + 14); ctx.rotate(S.time * 2); ctx.drawImage(f, -r, -r, r * 2, r * 2); ctx.restore(); }
  }
  if (th.shield > 0) {                                                      // 방패: 남은 횟수와 앞쪽의 빛나는 막
    const n = th.shieldMax, w = 9, x0 = th.x - n * w / 2;
    for (let i = 0; i < n; i++) { ctx.fillStyle = i < th.shield ? '#cfe3ff' : 'rgba(10,20,46,.65)'; rr(ctx, x0 + i * w + 1, top - 38, w - 2, 10, 3); ctx.fill(); }
    ctx.strokeStyle = `rgba(190,225,255,${0.5 + 0.25 * Math.sin(S.time * 6)})`; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(th.x + th.dir * 4 * sz, th.y + oy - 62 * s, 70 * s, th.dir > 0 ? -1.05 : Math.PI - 1.05, th.dir > 0 ? 1.05 : Math.PI + 1.05); ctx.stroke();
  }
  if (th.hp < th.maxHp) {
    const bw = th.t.boss ? 72 : 40;
    ctx.fillStyle = 'rgba(10,20,46,.7)'; rr(ctx, th.x - bw / 2 - 2, top - 6, bw + 4, 8, 4); ctx.fill();
    ctx.fillStyle = th.t.boss ? '#ff8a5c' : '#7be08f'; rr(ctx, th.x - bw / 2, top - 4, bw * Math.max(0, th.hp / th.maxHp), 4, 2); ctx.fill();
  }
  if (th.state === 'breach' || th.state === 'steal') {
    const k = th.state === 'steal' ? th.breachT / 1.2 : th.breachT / th.breachNeed;
    ctx.fillStyle = 'rgba(10,20,46,.8)'; rr(ctx, th.x - 28, top - 22, 56, 12, 6); ctx.fill();
    ctx.fillStyle = th.state === 'steal' ? '#ff5b4d' : '#ff9d3a'; rr(ctx, th.x - 26, top - 20, 52 * Math.min(1, k), 8, 4); ctx.fill();
  }
  if (th.chill > 0 && th.state === 'move') { ctx.fillStyle = '#bfe6ff'; ctx.font = '20px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('❄', th.x + 18 * th.t.size, top + 18); }
  if (th.state === 'stun' && !th.frozen && !th.eating) {
    ctx.fillStyle = '#ffe27a'; ctx.font = '18px sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) { const a = S.time * 6 + i * 2.09; ctx.fillText('★', th.x + Math.cos(a) * 20, top + 12 + Math.sin(a) * 6); }
  }
}

/* ───────── 산타 (다락 작업실) ───────── */
function santaPose() {
  if (S.santaThrow > 0) return 'throw';
  if (S.santaMood > 0) return S.santaMoodKind;
  if (S.phase === 'clear') return 'cheer';
  if (S.hover) return 'windup';
  return 'idle';
}
// 그림에 색을 입힌 사본 (분신용). 그림마다 한 번만 만든다
function tinted(im, color) {
  if (im.tint) return im.tint;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d');
  x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  c.lw = im.lw; c.lh = im.lh;
  return im.tint = c;
}
// 산타 분신: 산타 옆에 푸르스름하게 서서 함께 던진다. 머리 위 띠는 남은 시간
function drawClone() {
  if (!(S.cloneT > 0)) return;
  const src = A.img[S.cloneThrow > 0 ? 'santa_throw' : 'santa_idle'] || A.img.santa_idle, x = L.santa.x + CLONE_X, y = L.santa.y;
  const fade = Math.min(1, S.cloneT / 0.5, (CLONE.time - S.cloneT) / 0.3);
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(30,15,5,.2)'; ctx.beginPath(); ctx.ellipse(0, 1, 30, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -52, 78, '150,215,255', 0.32 * fade); ctx.restore();
  ctx.globalAlpha = 0.82 * fade; ctx.translate(0, Math.sin(S.time * 3) * 2);
  if (src) { const im = tinted(src, 'rgba(120,200,255,.42)'), u = 112 / 256; ctx.scale(S.cloneAim, 1); ctx.drawImage(im, -src.lw * u / 2, -src.lh * 0.95 * u, src.lw * u, src.lh * u); }
  else { ctx.fillStyle = '#8fd0ff'; rr(ctx, -24, -62, 48, 62, 16); ctx.fill(); }
  ctx.restore();
  const k = Math.max(0, S.cloneT / CLONE.time);
  ctx.fillStyle = 'rgba(16,20,48,.7)'; rr(ctx, x - 27, y - 132, 54, 9, 4); ctx.fill();
  ctx.fillStyle = '#8fd8ff'; rr(ctx, x - 25, y - 130, 50 * k, 5, 2.5); ctx.fill();
}
function drawSanta() {
  const pose = santaPose(), throwing = pose === 'throw', im = A.img['santa_' + pose] || A.img.santa_idle;
  if (pose === 'windup') S.santaAim = S.hover.x < L.santa.x ? -1 : 1;
  const breathe = pose === 'idle' ? Math.sin(S.time * 2.4) * 0.014 : 0;
  const hop = pose === 'cheer' ? Math.abs(Math.sin(S.time * 8)) * 9 : pose === 'shock' ? Math.sin(S.time * 45) * 1.5 : 0;
  ctx.save();
  ctx.translate(L.santa.x, L.santa.y);
  ctx.fillStyle = 'rgba(30,15,5,.25)'; ctx.beginPath(); ctx.ellipse(0, 1, 34, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, -hop);
  ctx.scale(S.santaAim * (1 - breathe), 1 + breathe);
  ctx.save();
  if (throwing || pose==='windup') ctx.rotate(throwing ? .18 : -.13);
  const transformed=(S.god||/[?&]ascend/.test(location.search))&&window.Ascension?.drawHero(ctx,118);
  ctx.restore();
  if (transformed) { ctx.restore(); return; }
  if (im) { const u = 120 / 256; ctx.drawImage(im, -im.lw * u / 2, -im.lh * 0.95 * u, im.lw * u, im.lh * u); }

  else {
    const bob = Math.sin(S.time * 2.4) * 1.5;
    ctx.fillStyle = '#1d2238'; rr(ctx, -20, -10, 16, 10, 4); ctx.fill(); rr(ctx, 4, -10, 16, 10, 4); ctx.fill();
    ctx.fillStyle = '#d6402c'; rr(ctx, -26, -62, 52, 56, 16); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillRect(-26, -22, 52, 8);
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(-26, -34, 52, 7);
    ctx.fillStyle = '#f2c9a0'; circ(ctx, 0, -76 + bob, 19); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -68 + bob, 20, 0.1, Math.PI - 0.1); ctx.fill();
    ctx.fillStyle = '#d6402c'; ctx.beginPath(); ctx.moveTo(-20, -86 + bob); ctx.quadraticCurveTo(0, -124 + bob, 24, -104 + bob); ctx.lineTo(20, -86 + bob); ctx.fill();
    ctx.fillStyle = '#fff'; rr(ctx, -22, -92 + bob, 44, 9, 4); ctx.fill(); circ(ctx, 25, -104 + bob, 6); ctx.fill();
    ctx.fillStyle = '#1a1a1a'; circ(ctx, -6, -79 + bob, 2.4); ctx.fill(); circ(ctx, 7, -79 + bob, 2.4); ctx.fill();
    ctx.strokeStyle = '#d6402c'; ctx.lineWidth = 10; ctx.lineCap = 'round';
    if (throwing) line(ctx, 18, -52, 42, -84); else line(ctx, 18, -52, 30, -30);
  }
  ctx.restore();
}

/* ───────── 침입 경보 ───────── */
// 도둑이 따고 있는 문·창·굴뚝 위에 느낌표를 띄워, 어디가 위험한지 한눈에 보이게 한다
function drawAlerts() {
  const worst = {};
  for (const th of S.thieves) {
    if (th.state !== 'breach') continue;
    const e = th.route[th.next] && th.route[th.next].breach;
    if (e) worst[e] = Math.max(worst[e] || 0, th.breachT / th.breachNeed);
  }
  for (const e in worst) {
    const E = L.entries[e], roofy = E.y < 300, k = worst[e];
    const x = E.x - (roofy ? 0 : E.out * 34), y = E.y - (roofy ? 96 : e === 'hatch' ? 130 : e === 'dig' ? 124 : 178) + Math.sin(S.time * 9) * 4;
    const r = 17 + Math.sin(S.time * 12) * 1.5 + k * 4;
    ctx.fillStyle = 'rgba(10,20,46,.45)'; circ(ctx, x, y + 3, r); ctx.fill();
    ctx.fillStyle = k > 0.66 ? '#ff4d3d' : '#ff9d3a'; circ(ctx, x, y, r); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = `${Math.round(r * 1.5)}px Jua, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', x, y + 1); ctx.textBaseline = 'alphabetic';
  }
}

/* ───────── 설치 자리 표시 ───────── */
const ghostDef = (key, s) => ({ key, slot: s, anim: 0, angle: -0.6, hp: DEF[key].hp || 0, ang: slotAngle(s), cd: 0, uses: DEF[key].uses || 0, face: s.x < W / 2 ? -1 : 1, ghost: true });
const rangeOf = (key, d) => ((d ? stat(d) : DEF[key]).range || 0) * (S.night === 'storm' && kind(key) !== 'fan' ? 0.7 : 1);       // d = 설치된 것(강화 단계를 따른다)
function drawSlots() {
  const key = S.selected, t = S.time;
  S.hot = null;
  if (S.phase !== 'build' && S.phase !== 'wave') return;
  if (key && key !== 'sell') {
    const d = DEF[key];
    const hot = S.over ? slotUnder(S.mouse, key) : null;
    S.hot = hot && !S.placed[hot.id] ? hot : null;
    // 장면을 어둡게 눌러서 설치 자리만 떠 보이게 한다
    ctx.fillStyle = `rgba(6,10,32,${S.phase === 'wave' ? 0.3 : 0.55})`;
    ctx.fillRect(X0 - 600, -1200, WW + 1200, HB + 1500);
    for (const s of L.slots) {
      if (!d.slots.includes(s.type) || S.placed[s.id]) continue;
      const r = slotRect(s), on = S.hot === s, pulse = 0.5 + 0.5 * Math.sin(t * 5 + s.x * 0.013), cx = r.x + r.w / 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';                              // 빛 받침
      glow(ctx, cx, r.y + r.h / 2, Math.max(r.w, r.h) * (on ? 1.3 : 1), '255,214,110', on ? 0.8 : 0.34 + 0.22 * pulse);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.fillStyle = on ? 'rgba(255,238,160,.5)' : `rgba(255,226,122,${0.17 + 0.13 * pulse})`;
      rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
      ctx.lineWidth = on ? 8 : 6; ctx.strokeStyle = 'rgba(16,20,48,.9)'; ctx.stroke();         // 어두운 테두리 위에 밝은 점선
      ctx.lineWidth = on ? 4.5 : 3; ctx.strokeStyle = on ? '#fff' : '#ffe27a';
      if (!on) { ctx.setLineDash([13, 8]); ctx.lineDashOffset = -t * 28; }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = on ? 0.96 : 0.5 + 0.18 * pulse;                      // 놓였을 때의 모습을 미리 보여 준다
      drawDef(ctx, key, s.x, s.y, ghostDef(key, s));
      ctx.globalAlpha = 1;
      const ay = r.y - 14 - Math.abs(Math.sin(t * 4.5 + s.x * 0.02)) * (on ? 4 : 13);            // 콩콩 뛰는 화살표
      ctx.fillStyle = on ? '#fff' : '#ffe27a'; ctx.strokeStyle = 'rgba(16,20,48,.9)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      poly(ctx, [[cx - 13, ay - 16], [cx + 13, ay - 16], [cx, ay + 2]]); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    if (S.hot) {
      const s = S.hot, r = slotRect(s), cx = r.x + r.w / 2, R = rangeOf(key);
      if (R) { ctx.strokeStyle = 'rgba(255,226,122,.85)'; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); circ(ctx, s.x, s.y - 26, R); ctx.stroke(); ctx.setLineDash([]); }
      const txt = `${d.name} 설치 · 🍪${price(d.cost)}`;
      const u = uiK;
      ctx.font = `${24 * u}px Jua, sans-serif`; ctx.textAlign = 'center';
      const tw = ctx.measureText(txt).width + 28 * u, ty = r.y - 50 * u;
      ctx.fillStyle = 'rgba(16,20,48,.92)'; rr(ctx, cx - tw / 2, ty - 26 * u, tw, 36 * u, 12 * u); ctx.fill();
      ctx.fillStyle = S.cookies >= price(d.cost) ? '#ffe27a' : '#ff8a70'; ctx.fillText(txt, cx, ty);
    }
  } else if (key === 'sell') {
    const pulse = 0.55 + Math.sin(t * 6) * 0.3;
    for (const id in S.placed) {
      const r = slotRect(S.placed[id].slot), on = S.over && inRect(S.mouse, r);
      ctx.save(); ctx.strokeStyle = on ? '#fff' : `rgba(255,120,100,${pulse})`; ctx.fillStyle = `rgba(255,90,70,${on ? 0.35 : 0.14})`;
      ctx.lineWidth = 4; ctx.setLineDash([10, 7]);
      rr(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  } else if (S.phase === 'build') {
    // 카드를 고르지 않았을 때도 빈 자리가 어디인지 은은하게 보여 준다
    const usable = {};
    for (const k of ORDER) if (S.unlocked[k]) DEF[k].slots.forEach(tp => { usable[tp] = true; });
    ctx.save(); ctx.lineWidth = 2.5; ctx.setLineDash([7, 7]); ctx.lineDashOffset = -t * 12;
    for (const s of L.slots) {
      if (S.placed[s.id] || !usable[s.type]) continue;
      const r = slotRect(s), a = 0.3 + 0.16 * Math.sin(t * 2.2 + s.x * 0.01), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      ctx.strokeStyle = `rgba(255,240,190,${a + 0.12})`; ctx.fillStyle = `rgba(255,236,170,${a * 0.22})`;
      rr(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = `rgba(255,246,210,${a + 0.2})`; ctx.fillRect(cx - 9, cy - 1.5, 18, 3); ctx.fillRect(cx - 1.5, cy - 9, 3, 18);
    }
    ctx.restore();
    // 지금 쿠키로 강화 · 진화할 수 있는 설치물 위에 콩콩 뛰는 화살표 (누르면 강화 창이 뜬다)
    for (const id in S.placed) {
      const cue = upgradeCue(id, S.placed[id]);
      if (!cue) continue;
      const { x: cx, y, evolution } = cue;
      ctx.fillStyle = evolution ? '#ffe27a' : '#8fe0a0'; ctx.strokeStyle = 'rgba(16,20,48,.9)'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
      circ(ctx, cx, y, 15); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1b2440'; poly(ctx, [[cx, y - 9], [cx + 8, y + 1], [cx + 3, y + 1], [cx + 3, y + 8], [cx - 3, y + 8], [cx - 3, y + 1], [cx - 8, y + 1]]); ctx.fill();
    }
  }
}
function drawDefenses() {
  if (S.tunnel) { const E = L.entries.dig; ctx.fillStyle = '#160c08'; ctx.beginPath(); ctx.ellipse(E.x + 8, E.y - 36, 26, 33, 0, 0, Math.PI * 2); ctx.fill(); }
  for (const id in S.placed) {
    const d = S.placed[id], s = d.slot;
    drawDef(ctx, d.key, s.x, s.y, d);
    if (kind(d.key) === 'wall' && d.hp < stat(d).hp) {
      ctx.fillStyle = 'rgba(10,20,46,.7)'; rr(ctx, s.x - 26, s.y - 82, 52, 8, 4); ctx.fill();
      ctx.fillStyle = '#6fc3ff'; rr(ctx, s.x - 24, s.y - 80, 48 * Math.max(0, d.hp / stat(d).hp), 4, 2); ctx.fill();
    }
    const R = (S.selected === d.key || S.selected === DEF[d.key].of || S.upg === id) && rangeOf(d.key, d);      // 고른 카드와 같은 종류 · 강화 창을 연 것의 사거리
    if (R) { ctx.strokeStyle = `rgba(255,226,122,${S.upg === id ? 0.7 : 0.3})`; ctx.lineWidth = 2; circ(ctx, s.x, s.y - 26, R); ctx.stroke(); }
  }
}

/* ───────── 좌표 오버레이 (` 키) ───────── */
function drawDebug() {
  ctx.save();
  ctx.font = '13px monospace'; ctx.textAlign = 'left'; ctx.lineWidth = 1.5;
  for (const rm of L.rooms) { ctx.strokeStyle = '#0ff'; ctx.strokeRect(rm.x, rm.top, rm.w, rm.floor - rm.top); ctx.fillStyle = '#0ff'; ctx.fillText(rm.name, rm.x + 4, rm.top + 14); }
  const col = { front: '#7f7', back: '#7f7', winL: '#f7f', winR: '#f7f', sky: '#ff7', chim: '#fa5', hatch: '#7cf' };
  col.dig = '#c96';
  for (const tg in col) for (const side of ['L', 'R']) {
    if (!window.approach(side, tg)) continue;
    const pts = window.buildRoute(side, tg);
    ctx.strokeStyle = col[tg]; ctx.setLineDash([5, 5]);
    ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y - 3) : ctx.moveTo(p.x, p.y - 3)); ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const k in L.entries) { const E = L.entries[k]; ctx.strokeStyle = '#f00'; ctx.lineWidth = 3; circ(ctx, E.x, E.y, 10); ctx.stroke(); ctx.fillStyle = '#f66'; ctx.fillText(k, E.x + 12, E.y - 12); ctx.lineWidth = 1.5; }
  for (const s of L.slots) {
    const r = slotRect(s);
    ctx.strokeStyle = '#fff'; ctx.strokeRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = '#f00'; circ(ctx, s.x, s.y, 3); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(s.id, r.x + 2, r.y + 12);
  }
  ctx.font = '16px monospace';
  ctx.fillStyle = '#000a'; ctx.fillRect(S.mouse.x + 14, S.mouse.y + 10, 110, 24);
  ctx.fillStyle = '#fff'; ctx.fillText(`${Math.round(S.mouse.x)}, ${Math.round(S.mouse.y)}`, S.mouse.x + 20, S.mouse.y + 27);
  ctx.fillText(`DEBUG — 슬롯 ${L.slots.length}개 · \`: 끄기 · Shift+드래그: 슬롯 이동(콘솔에 JSON 출력)`, cam.cx - 400, 60);
  ctx.restore();
}

/* ───────── 메인 루프 ───────── */
function update(dt) {
  if (held()) return;                                                       // 모달 · 퀴즈가 떠 있는 동안은 아무것도 움직이지 않는다
  S.time += dt;
  S.santaCd = Math.max(0, S.santaCd - dt);
  S.santaThrow = Math.max(0, S.santaThrow - dt);
  updSantaHelpers(dt);
  S.santaMood = Math.max(0, S.santaMood - dt);
  S.hover = S.phase === 'wave' && S.over ? thiefAt(S.mouse) : null;
  S.shake = Math.max(0, S.shake - dt * 30);
  S.flashRed = Math.max(0, S.flashRed - dt);
  updFx(dt);
  if (S.phase !== 'build' && S.phase !== 'wave' && S.phase !== 'clear') return;
  if (S.phase === 'build' && S.autoStart > 0) { S.autoStart -= dt; if (S.autoStart <= 0) startWave(); }
  if (S.phase === 'wave') {
    S.waveT += dt;
    if(S.god)godTick(dt);
    while (S.queue.length && S.queue[0].at <= S.waveT) spawn(S.queue.shift());
    if (S.quizAt && S.waveT >= S.quizAt && !held()) { S.quizAt = 0; showQuiz(); }      // 밤 도중의 산타 퀴즈 (게임을 멈추고 띄운다)
  }
  for (const th of S.thieves) {
    updThief(th, dt);
    if (S.phase === 'over') return;                                         // 마지막 선물을 잃은 뒤 같은 프레임에 점수나 결과를 또 바꾸지 않는다
  }
  updTrains(dt);
  updPrints(dt);
  S.thieves = S.thieves.filter(t => t.state !== 'gone');
  updDefenses(dt);
  updShots(dt);
  if (S.phase === 'wave' && !S.queue.length && !S.thieves.some(active)) clearStage();
  if (S.phase === 'clear') { S.clearT -= dt; if (S.clearT <= 0) afterClear(); }
}

// 화면 밖 좌우에 도둑이 있으면 가장자리에 화살표와 수를 띄운다
function drawEdgeArrows() {
  S.edge = { L: null, R: null };
  if (S.phase !== 'wave') return;
  const n = { L: 0, R: 0 }, ys = { L: 0, R: 0 };
  for (const th of S.thieves) {
    if (!clickable(th)) continue;
    const p = toScr(th.x, th.y - 50);
    if (p.x < -12) { n.L++; ys.L += p.y; } else if (p.x > W + 12) { n.R++; ys.R += p.y; }
  }
  for (const k of ['L', 'R']) {
    if (!n[k]) continue;
    const d = k === 'L' ? -1 : 1, x = (k === 'L' ? 52 * uiK : W - 52 * uiK) + d * Math.sin(S.time * 8) * 5;
    const y = Math.max(Math.max(150, hudBottom() + 40 * uiK), Math.min(Math.min(880, palTop() - 40 * uiK), ys[k] / n[k]));
    S.edge[k] = { x, y };
    ctx.save(); ctx.translate(x, y); ctx.scale(uiK, uiK);
    ctx.fillStyle = 'rgba(224,69,47,.94)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    poly(ctx, [[d * 40, 0], [d * 12, -22], [d * 12, 22]]); ctx.fill(); ctx.stroke();
    circ(ctx, -d * 6, 0, 22); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '26px Jua, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(n[k], -d * 6, 2); ctx.textBaseline = 'alphabetic';
    ctx.restore();
  }
}
// 두목 · 대왕의 체력 (대왕이 있으면 대왕 것을 보여 준다)
function drawBossBar() {
  let b = null;
  for (const th of S.thieves) if (th.t.boss && active(th) && (!b || th.t.boss === 'final')) b = th;
  if (!b) return;
  const fin = b.t.boss === 'final', w = fin ? 720 : 520, x = W / 2 - w / 2, k = Math.max(0, b.hp / b.maxHp);
  const hint = $('#hint'), y = (hudBottom() + 14 + (uiK > 1.05 && !hint.classList.contains('hidden') ? hint.offsetHeight * uiK + 8 : 0)) / uiK;
  ctx.save(); ctx.translate(W / 2, 0); ctx.scale(uiK, uiK); ctx.translate(-W / 2, 0);
  ctx.fillStyle = 'rgba(10,20,46,.86)'; rr(ctx, x - 8, y - 8, w + 16, 46, 16); ctx.fill();
  ctx.fillStyle = '#3a1512'; rr(ctx, x, y + 14, w, 16, 8); ctx.fill();
  ctx.fillStyle = fin ? '#ffb02e' : '#ff5b4d'; rr(ctx, x, y + 14, Math.max(10, w * k), 16, 8); ctx.fill();
  if (fin) { ctx.fillStyle = 'rgba(255,255,255,.8)'; for (const c of (S.god?[.7,.3]:[.75,.5,.25])) ctx.fillRect(x + w * c - 1.5, y + 12, 3, 20); }   // 부하를 부르는 눈금
  ctx.fillStyle = '#ffe27a'; ctx.font = '22px Jua, sans-serif'; ctx.textAlign = 'center';
  const status = b.type==='evil'?' · '+(b.phase||1)+'단계':b.t.manualOnly ? (b.cloaked ? ' · 실루엣을 누르세요' : ' · 직접 맞히거나 진화 함정으로 잡으세요') : b.shield > 0 ? ` · 방패 ${b.shield}` : '';
  ctx.fillText(`${fin ? '👑' : '⚠️'} ${b.t.name}${status}`, W / 2, y + 9);
  ctx.restore();
}
// 정전의 밤: 집 안이 캄캄하고 마우스 둘레만 보인다
const darkCv = document.createElement('canvas');
darkCv.width = W / 2; darkCv.height = H / 2;
let darkK = 0;
function drawDarkness(dt) {
  darkK = Math.max(0, Math.min(1, darkK + (powerOn() ? -1 : 1) * dt * 1.5));
  if (!darkK) return;
  const g = darkCv.getContext('2d'), R = L.roof;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W / 2, H / 2);
  g.save(); g.scale(0.5, 0.5); applyCam(g);
  g.fillStyle = `rgba(3,6,24,${0.84 * darkK})`;
  poly(g, [[R.eaveL.x - 8, R.eaveL.y], [R.ridge.x, R.ridge.y - 6], [R.eaveR.x + 8, R.eaveR.y], [L.wallR + 28, R.eaveR.y], [L.wallR + 28, HB], [L.wallL - 28, HB], [L.wallL - 28, R.eaveL.y]]);
  g.fill();
  g.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.6, `rgba(0,0,0,${a * 0.75})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  if (S.over || S.touch) hole(S.mouse.x, S.mouse.y, S.touch ? 380 : 290, 1);   // 손전등. 손가락은 '올려 두고 훑기'가 안 되니 마지막에 누른 곳을 더 넓게 비춘다
  hole(L.santa.x, L.santa.y - 50, 150, 0.85);
  if (S.placed.HEARTH && S.placed.HEARTH.key === 'fire') hole(L.hearth.x, L.hearth.y - 30, 250, 0.9);
  g.restore();
  ctx.drawImage(darkCv, 0, 0, W, H);
}

function render(dt) {
  sizeCanvasForDraw();
  ctx.save();
  ctx.scale(cv.width / W, cv.height / H);
  if (S.shake > 0 && !held()) ctx.translate(rand(-S.shake, S.shake), rand(-S.shake, S.shake));
  drawBackdrop();
  ctx.save(); applyCam(ctx);                                                // ── 월드
  drawWorldBG();
  drawAmbient();
  drawPrints();
  drawClone();
  drawSanta();
  const hidden = S.thieves.filter(inChimney);
  if (hidden.length) { hidden.forEach(drawThief); drawChimneyFront(); }
  drawDefenses();
  drawGrowth();
  drawTrains();
  S.thieves.filter(th => !inChimney(th)).sort((a, b) => (a.y + a.depth) - (b.y + b.depth)).forEach(drawThief);
  for (const s of S.shots) {
    const el = s.kind === 'santa' && s.el;
    const r = s.kind === 'santa' ? (el ? 17 : 11) + S.up.power : s.kind === 'cannon' ? 15 : 6;
    if (!onScreenX(s.x, r * Math.SQRT2)) continue;
    const ball = (el === 'ice' ? A.img.fx_iceball : el === 'fire' ? A.img.fx_fireball : null) || A.img.fx_snowball;
    if (ball) {                                                             // 불꽃은 날아가는 쪽으로 머리를 둔다
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(el === 'fire' ? Math.atan2(s.ty - s.y, s.tx - s.x) - Math.PI * 0.75 : S.time * 14);
      ctx.drawImage(ball, -r, -r, r * 2, r * 2); ctx.restore();
    }
    else { ctx.fillStyle = s.kind === 'santa' ? '#fff' : '#d9c8a0'; circ(ctx, s.x, s.y, r); ctx.fill(); }
  }
  drawFG();
  drawSmoke(dt);
  ctx.restore();
  drawFore();                                                               // ── 화면
  drawSnow(dt);
  drawDarkness(dt);
  ctx.drawImage(vignette, 0, 0, W, H);
  ctx.save(); applyCam(ctx);                                                // ── 월드 위에 얹는 표시
  drawAlerts();
  drawSlots();
  drawFx();
  if (S.debug) drawDebug();
  ctx.restore();
  drawEdgeArrows();
  drawBossBar();
  if (S.phase === 'clear') {
    ctx.textAlign = 'center'; ctx.font = '96px Jua, sans-serif';
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(10,20,46,.85)'; ctx.fillStyle = '#ffe27a';
    ctx.strokeText(`${S.stage}번째 밤 방어 성공!`, W / 2, 470); ctx.fillText(`${S.stage}번째 밤 방어 성공!`, W / 2, 470);
    ctx.font = '52px Jua, sans-serif'; ctx.fillStyle = '#fff';
    ctx.strokeText(`🍪 보너스 +${S.bonus}`, W / 2, 550); ctx.fillText(`🍪 보너스 +${S.bonus}`, W / 2, 550);
  }
  if (S.flashRed > 0 && !held()) { ctx.fillStyle = `rgba(255,60,40,${S.flashRed * 0.5})`; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
  syncHUD();
}

// 계측 HUD (?perf): 최근 300프레임의 간격과 update · render 시간. render 는 명령을 넣는 시간만이고 GPU 몫은 '프레임 간격'에 드러난다.
const PERF = /[?&]perf/.test(location.search) ? (() => {
  const N = 300, LONG = 34, gaps = new Float32Array(N), ups = new Float32Array(N), rds = new Float32Array(N);
  let i = 0, n = 0, longAll = 0, shownAt = 0;
  const el = document.createElement('pre');
  el.style.cssText = 'position:fixed;left:6px;top:6px;z-index:99999;margin:0;padding:6px 8px;font:12px/1.4 ui-monospace,Menlo,monospace;color:#d8f0ff;background:rgba(0,0,0,.72);border-radius:6px;pointer-events:none';
  document.body.appendChild(el);
  const f1 = v => v.toFixed(1);
  function stats() {
    const g = Array.from(gaps.subarray(0, n)).sort((a, b) => a - b), at = p => g[Math.min(n - 1, Math.floor(n * p))] || 0;
    const sum = a => { let s = 0; for (let k = 0; k < n; k++) s += a[k]; return s; }, max = a => { let m = 0; for (let k = 0; k < n; k++) m = Math.max(m, a[k]); return m; };
    const avg = n ? sum(gaps) / n : 0;
    return { frames: n, fps: avg ? 1000 / avg : 0, avg, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: g[n - 1] || 0,
      long: g.filter(v => v > LONG).length, longAll, updAvg: n ? sum(ups) / n : 0, updMax: max(ups), rdAvg: n ? sum(rds) / n : 0, rdMax: max(rds) };
  }
  function rec(gap, up, rd, now) {
    if (gap > 1000) return;                                                 // 탭을 가렸다 돌아온 간격은 빼고 센다
    gaps[i] = gap; ups[i] = up; rds[i] = rd; i = (i + 1) % N; n = Math.min(N, n + 1);
    if (gap > LONG) longAll++;
    if (now - shownAt < 250) return;
    shownAt = now;
    const s = stats();
    el.textContent = `FPS ${f1(s.fps)}  frame avg ${f1(s.avg)} p95 ${f1(s.p95)} p99 ${f1(s.p99)} max ${f1(s.max)} ms\n`
      + `long >${LONG}ms  recent ${s.long}/${n}  total ${s.longAll}\n`
      + `update avg ${f1(s.updAvg)} max ${f1(s.updMax)} ms  (x${S.speed})\n`
      + `render avg ${f1(s.rdAvg)} max ${f1(s.rdMax)} ms\n`
      + `thieves ${S.thieves.length}  fx ${S.fx.length}  shots ${S.shots.length}  canvas ${cv.width}x${cv.height}`;
  }
  return { rec, stats, reset() { n = i = longAll = 0; } };
})() : null;

let last = performance.now(), nextPausedDraw = 0;
const turned = window.matchMedia ? matchMedia('(orientation: portrait) and (pointer: coarse)') : { matches: false };
function frame(now) {
  const gap = now - last, raw = Math.min(0.05, gap / 1000);
  last = now;
  requestAnimationFrame(frame);
  if (turned.matches || window.STORY_PLAYER?.state.active || window.HERO?.active) return;
  // 안내·퀴즈 뒤의 정지 화면은 가끔만 갱신한다. 닫으면 바로 정상 속도로 돌아간다.
  if (held() && now < nextPausedDraw) return;
  nextPausedDraw = held() ? now + 250 : 0;
  const t0 = performance.now();
  if (!paused) updCam(raw);
  for (let i = 0; i < S.speed; i++) update(raw);
  const t1 = performance.now();
  render(held() ? 0 : raw);                                                 // 멈춰 있는 동안에는 눈 · 연기도 멈춘다
  if (PERF && !held()) PERF.rec(gap, t1 - t0, performance.now() - t1, now);
}

function showTitle() {
  S.phase = 'title'; clearNotes();$('#hud').classList.remove('divine');
  $('#growthBtn').classList.add('hidden');
  const open = hardOpen(), SP = window.STORY_PLAYER;
  const resumeText = checkpoint?.pause
    ? (checkpoint.pause.state.phase === 'wave' ? '전투 중 멈춘 순간부터' : '준비 중 멈춘 순간부터')
    : (checkpoint?.postQuiz ? '밤을 마친 뒤 보상부터' : '저장된 준비 상태부터');
  showOverlay(`<div class="panel title">${hostImg('santa_ok')}<h1>🎅 산타의 집 지키기</h1>
    <p class="sub">쉬움 · 어려움 30밤　👑 신 50밤</p>
    <div class="tips"><span>👆 도둑을 눌러 눈덩이 던지기</span><span>🍪 쿠키로 함정 설치하기</span><span>🎁 선물을 지키면 승리</span></div>
    ${checkpoint ? `<div class="btns"><button class="go" id="continueBtn">▶ ${checkpoint.stage}번째 밤 이어하기</button></div>
    <p class="sub">${MODES[checkpoint.mode].name} · ${resumeText}</p>` : ''}
    <div class="btns"><button class="go${checkpoint ? ' plain' : ''}" id="easyBtn">🌙 쉬움 시작</button><button class="go hard" id="hardBtn"${open ? '' : ' disabled'}>🔥 어려움 ${open ? '도전' : '🔒'}</button><button class="go" id="godBtn">👑 신 도전</button></div>
    ${open ? '' : '<p class="lock">쉬움을 끝까지 깨면 어려움에 도전할 수 있어요</p>'}
    <div class="links">${Object.keys(collection()).length||earnedTitles().length?'<button class="link" id="bookBtn">📖 비밀 기록</button>':''}<button class="link" id="rankBtn">🏆 랭킹 보기</button>${SP && SP.hasVideo ? '<button class="link" id="videoBtn">🎬 영상 다시 보기</button>' : ''}${SP && SP.seen ? '<button class="link" id="storyBtn">📖 이야기 다시 보기</button>' : ''}</div></div>`);
  // 오프닝 이야기는 첫 방문 히어로 화면 → 영상 → 대화 다음에 이 화면이 뜨기 전에 끝난다 (js/hero.js)
  const begin = mode => {
    if (checkpoint && !confirm('새로 시작하면 이 브라우저의 저장된 진행 상태를 덮어씁니다. 시작할까요?')) return;
    SFX.unlock();
    newGame(mode);
  };
  $('#godBtn').onclick=()=>begin('god');
  if($('#bookBtn'))$('#bookBtn').onclick=()=>recordPage(true);
  $('#easyBtn').onclick = () => begin('easy');
  if ($('#continueBtn')) $('#continueBtn').onclick = () => { SFX.unlock(); newGame(checkpoint.mode, checkpoint); };
  $('#hardBtn').onclick = () => { if (hardOpen()) begin('hard'); };
  $('#rankBtn').onclick = () => { SFX.unlock(); showRank('easy'); };
  if ($('#videoBtn')) $('#videoBtn').onclick = () => { SFX.unlock(); hideOverlay(); SP.playVideoOnly(showTitle); };
  if ($('#storyBtn')) $('#storyBtn').onclick = () => { SFX.unlock(); hideOverlay(); SP.play(showTitle); };
}

// 첫 방문(이야기를 본 적도 어려움이 열린 적도 없음)이면 큰 불러오기를 기다리지 않고 바로 히어로 화면을 띄운다.
// 누르면 영상 → 산타 대화 → 난이도 선택. 개발용: ?hero 는 늘 띄우고, ?story · ?epilogue 는 띄우지 않는다.
const heroForce = /[?&]hero/.test(location.search);
const heroFirst = !!(window.HERO && window.STORY_PLAYER && (heroForce || (!window.STORY_PLAYER.seen && !hardOpen() && !/[?&](story|epilogue|blockout|ascend)/.test(location.search))));
if (heroFirst) window.HERO.show(() => window.STORY_PLAYER.play(showTitle));

A.load(async () => {
  renderBG();
  if (/[?&]blockout/.test(location.search)) {     // 배경만 출력 (아트 참고용 도면)
    $('#loading').classList.add('hidden');
    document.body.classList.add('blockout');
    ctx.drawImage(bg, X0, 0);
    return;
  }
  RANK.load();
  $('#lastNo').textContent = LAST;
  buildPalette();
  setZoom(L.view.zoom);
  warmFaces(1);
  try {
    const saved = await window.CAMPAIGN_SAVE.read();
    if (validCheckpoint(saved)) checkpoint = saved;
  } catch { storageError(); }
  gameReady = true;
  $('#loading').classList.add('hidden');
  if (heroFirst && window.HERO.active && (!checkpoint || heroForce)) window.HERO.ready();     // 히어로가 떠 있으면 버튼만 켠다 (제목 화면은 이야기 뒤에)
  else { if (window.HERO) window.HERO.hide(); showTitle(); }                                    // 저장된 진행이 있으면 히어로를 걷고 바로 제목 화면
  if (/[?&]story/.test(location.search) && window.STORY_PLAYER) { hideOverlay(); window.STORY_PLAYER.play(() => newGame('easy')); }      // 개발용: 이야기부터 바로
  else if (/[?&]ascend/.test(location.search)) window.Ascension.play(Object.keys(window.Ascension.modes).find(key => key === new URLSearchParams(location.search).get("ascend")) || "crown", $("#stage"));
  else if (/[?&]epilogue/.test(location.search) && window.STORY_PLAYER) { hideOverlay(); window.STORY_PLAYER.playScript('epilogue', showTitle); }   // 개발용: 에필로그부터 바로
  requestAnimationFrame(frame);
}, (n, total) => { $('#loading b').textContent = Math.round(n / total * 100) + '%'; if (window.HERO) window.HERO.progress(n, total); }, () => {
  backgroundReady = true;
  renderBG();
  drawLoadingScene();
});

// 테스트·디버그용 창구
window.GAME = {
  S, L, bg, cam, newGame, startWave, place, showQuiz, toBuild, renderBG, spawn, select, research, buyUp, setZoom, toggleShop,
  clickHit: santaHit, setTab, setElement, finish, showTitle, showRank, midBossOf, makeWave, RANK, note, closeNote, clearNotes, held, showBrief,
  unlockAll() { Object.keys(DEF).forEach(k => { S.unlocked[k] = true; }); refreshCards(); },
  stepUp, nextStep, openUpg, closeUpg, stat, RIM, useClone, autoTarget, M, perf: PERF,
  step(sec) { for (let t = 0; t < sec; t += 1 / 60) update(1 / 60); updCam(1); render(1 / 60); }
};
})();
