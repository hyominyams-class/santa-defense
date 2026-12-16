/*
 * 첫 방문 히어로 화면 (#hero): 키 아트 위에 제목과 「게임 시작」 버튼.
 *   HERO.show(onStart)   히어로를 띄운다. 버튼(또는 Enter · Space)을 누르면 검은 막을 거쳐 닫히고 onStart를 부른다
 *   HERO.progress(n, total)  불러오기 진행률을 버튼 글씨로 보여 준다
 *   HERO.ready()         게임이 준비됐다 → 버튼을 켠다
 *   HERO.hide()          바로 닫는다 (눈 애니메이션도 멈춘다)
 *   HERO.active          떠 있는 동안 true (game.js 의 frame()이 이 동안 게임을 그리지 않는다)
 * 키 아트가 없으면 밤하늘 색 판만 보인다.
 */
(() => {
  const $ = s => document.querySelector(s);
  const root = $('#hero'), btn = $('#heroStart'), art = root && root.querySelector('.art'), cv = root && root.querySelector('canvas.snow');
  if (!root || !btn) { window.HERO = { active: false, show() {}, progress() {}, ready() {}, hide() {} }; return; }

  const W = 1920, H = 1080, ART = ['assets/story/hero_key.webp', 'assets/story/hero_key.jpg'];
  let onStart = null, isReady = false, pct = 0, going = false, raf = 0, last = 0, flakes = [];

  function label() {
    btn.disabled = !isReady;
    btn.classList.toggle('loading', !isReady);
    btn.textContent = isReady ? '게임 시작 ▶' : `불러오는 중… ${pct}%`;
  }

  // 키 아트: webp → jpg 순서로 읽고, 둘 다 없으면 숨겨서 밤하늘 색 판만 남긴다
  function loadArt(i = 0) {
    if (!art || i >= ART.length) return;
    art.onload = () => art.classList.add('on');
    art.onerror = () => loadArt(i + 1);
    art.src = ART[i];
  }

  /* ───────── 눈 ───────── */
  function tick(now) {
    if (!HERO.active) { raf = 0; return; }
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#fff';
    for (const f of flakes) {
      f.y += dt * 46 * f.z; f.x += dt * (12 * f.z + 16 * Math.sin(now / 1000 * 0.8 + f.p));
      if (f.y > H + 10) { f.y = -10; f.x = Math.random() * W; }
      if (f.x > W + 10) f.x = -10;
      g.globalAlpha = 0.35 + 0.4 * f.z / 1.5;
      g.beginPath(); g.arc(f.x, f.y, 1.4 + f.z * 2.2, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  /* ───────── 시작 ───────── */
  function press() {
    if (!isReady || going || !HERO.active) return;
    going = true;
    window.SFX && SFX.unlock();                          // 소리는 눌렀을 때 풀어야 영상 소리가 난다
    const curtain = $('#curtain');
    curtain.classList.add('on');
    setTimeout(() => {
      HERO.hide();
      if (onStart) onStart();
      setTimeout(() => curtain.classList.remove('on'), 150);
    }, 650);
  }
  btn.addEventListener('click', press);
  // 떠 있는 동안 키 입력은 여기서 끝낸다 (게임의 단축키가 뒤에서 움직이지 않게)
  addEventListener('keydown', e => {
    if (!HERO.active) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) btn.click(); }
    if (e.key !== 'F5' && e.key !== 'F12' && !e.metaKey && !e.ctrlKey) e.stopImmediatePropagation();
  }, true);

  const HERO = window.HERO = {
    active: false,
    show(cb) {
      onStart = cb; isReady = false; pct = 0; going = false;
      $('#loading').classList.add('hidden');             // 불러오는 글은 버튼 안에서 보여 준다
      root.classList.remove('hidden');
      HERO.active = true;
      label();
      loadArt();
      flakes = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 1.2, p: Math.random() * 6 }));
      if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
    },
    progress(n, total) { if (!HERO.active || isReady) return; pct = Math.round(n / total * 100); label(); },
    ready() { if (!HERO.active) return; isReady = true; label(); },
    hide() { HERO.active = false; root.classList.add('hidden'); }
  };
})();
