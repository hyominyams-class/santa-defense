/*
 * 오프닝 이야기: 시네마틱 영상 → 비주얼 노벨(배경 일러스트 + 서 있는 그림 + 대화창) → 제목 화면.
 *   STORY_PLAYER.play(끝나면 부를 함수)
 * 대본과 그림 목록은 js/story_data.js. 그림이 없으면 게임 스프라이트나 색 판으로 대신 그린다.
 *
 * 서 있는 그림은 Live2D처럼 살아 있게 코드로 움직인다.
 *   숨쉬기(위로 갈수록 살짝 늘었다 줄었다) · 몸 흔들림(발은 붙이고 위쪽이 휜다) · 눈 깜빡임 · 말할 때 입 움직임
 *   그림을 가로 띠 여러 장으로 잘라 띠마다 조금씩 다르게 옮겨 그려서 휘게 만든다.
 * 조작: 클릭 · 스페이스 · 엔터 = 다음 / Ctrl 누르고 있기 = 빨리 넘기기 / Esc = 건너뛰기
 */
(() => {
  const D = window.STORY, $ = s => document.querySelector(s);
  const W = 1920, H = 1080, CH_H = 1010;          // 서 있는 그림을 이 높이로 맞춘다
  const CPS = 30;                                  // 1초에 찍히는 글자 수
  const POS = { left: 0.27, center: 0.5, right: 0.73 };

  const root = $('#vn'), cv = $('#vnCv'), ctx = cv.getContext('2d'), video = $('#vnVideo');
  const box = $('#vnBox'), nameEl = $('#vnName'), textEl = $('#vnText'), nextEl = $('#vnNext');
  const letterEl = $('#vnLetter'), titleEl = $('#vnTitle'), curtain = $('#curtain');
  const skipBtn = $('#vnSkip'), autoBtn = $('#vnAuto'), capEl = $('#vnCap');

  const img = {};
  let loaded = false, loading = null;
  const st = {};

  /* ───────── 그림 불러오기 ───────── */
  function load(done) {
    if (loaded) return done();
    if (loading) return loading.push(done);
    loading = [done];
    const list = [];
    for (const k in D.bg) list.push(['bg_' + k, D.bg[k].src]);
    for (const c in D.chars) for (const p in D.chars[c].poses || {}) {
      const base = D.chars[c].poses[p];
      list.push([`${c}_${p}`, base + '.png'], [`${c}_${p}_blink`, base + '_blink.png'], [`${c}_${p}_mouth`, base + '_mouth.png']);
    }
    let left = list.length;
    const fin = () => { if (--left > 0) return; loaded = true; loading.forEach(f => f()); loading = null; };
    // 같은 이름의 .webp(작게 줄인 사본)를 먼저 읽고, 없거나 못 읽으면 원래 파일을 읽는다
    list.forEach(([k, src]) => {
      const im = new Image(), webp = src.replace(/\.(png|jpe?g)$/i, '.webp');
      let tried = webp === src;
      im.onload = () => { img[k] = im; fin(); };
      im.onerror = () => { if (tried) return fin(); tried = true; im.src = src; };
      im.src = webp;
    });
  }
  // 인물 그림 한 벌 (원본 · 눈 감은 부분 · 입 벌린 부분). 없으면 게임 스프라이트
  function poseSet(id, pose) {
    const k = `${id}_${pose}`;
    if (img[k]) return { base: img[k], blink: img[k + '_blink'], mouth: img[k + '_mouth'] };
    const fb = D.chars[id].fallback && D.chars[id].fallback[pose], A = window.ASSETS && window.ASSETS.img;
    if (fb && A && A[fb]) return { base: A[fb], fallback: true };
    return null;
  }

  /* ───────── 재생 ───────── */
  function reset() {
    Object.assign(st, {
      active: true, i: 0, t: 0, bg: null, bgPrev: null, chars: {}, line: null, letter: null, title: null,
      wait: 0, auto: false, fast: false, zTop: 0, shake: 0, flash: 0, flashColor: '255,255,255', snow: makeSnow(), sparks: [], zzz: [],
      phase: 'video', onDone: null, custom: null, ending: false, videoShown: false, videoOnly: false
    });
    box.classList.add('off'); letterEl.classList.add('hidden'); titleEl.classList.add('hidden');
    autoBtn.classList.remove('on');
  }
  function play(onDone) {
    reset();
    st.onDone = onDone;
    root.classList.remove('hidden');
    startLoop();
    load(() => {});
    playVideo();
  }
  // 영상 없이 대본 하나만 재생 (D[name], 예: 'epilogue'). 끝나거나 건너뛰면 onDone. 「본 이야기」 표시는 남기지 않는다
  function playScript(name, onDone) {
    if (!D[name]) { if (onDone) onDone(); return; }
    reset();
    st.onDone = onDone; st.custom = D[name];
    root.classList.remove('hidden');
    startLoop();
    stopVideo();
    st.phase = 'vn';
    skipBtn.textContent = '이야기 건너뛰기 ⏭';
    load(run);
  }
  // 영상만 다시 보기: 영상이 끝나거나 넘기면 이야기 없이 바로 onDone
  function playVideoOnly(onDone) {
    reset();
    st.onDone = onDone; st.videoOnly = true;
    root.classList.remove('hidden');
    startLoop();
    playVideo();
  }

  // STORY.video: 주소 하나, 또는 [{ src, type }, …] — 이 기기가 틀 수 있는 첫 번째 것(작은 AV1 → H.264 순)을 고른다
  function videoSources() {
    const list = Array.isArray(D.video) ? D.video : D.video ? [{ src: D.video }] : [];
    return list.filter(v => !v.type || video.canPlayType(v.type) !== '');
  }
  let vidTry = 0;                                   // 앞선 시도의 늦은 실패 알림을 무시하려고 세는 번호
  function playVideo(from = 0) {
    const srcs = videoSources(), my = ++vidTry;
    if (from >= srcs.length) { if (st.videoOnly) return finish(); st.phase = 'vn-wait'; return startVN(); }
    st.phase = 'video';
    skipBtn.textContent = '영상 넘기기 ⏭';
    video.classList.remove('hidden');
    let started = false;
    const end = () => { if (st.phase === 'video') { video.pause(); if (st.videoOnly) finish(); else fadeThen(startVN); } };
    const fail = () => {                                               // 못 틀면 다음 것
      if (my !== vidTry) return;
      if (started) end(); else if (st.phase === 'video') playVideo(from + 1);
    };
    video.onended = end;
    video.onerror = fail;
    video.onplaying = () => { started = true; st.videoShown = true; };
    video.src = srcs[from].src;
    video.currentTime = 0;
    const p = video.play();
    if (p) p.catch(e => {
      if (e && e.name === 'NotAllowedError') { video.muted = true; video.play().catch(fail); }   // 소리 자동 재생이 막혔으면 소리 없이
      else fail();
    });
  }
  // 검은 막을 내렸다가 fn을 하고 다시 걷는다
  function fadeThen(fn, hold = 0.15) {
    curtain.classList.add('on');
    setTimeout(() => { fn(); setTimeout(() => curtain.classList.remove('on'), hold * 1000); }, 650);
  }
  function stopVideo() {
    vidTry++;
    video.onended = video.onerror = video.onplaying = null;
    video.pause(); video.classList.add('hidden'); video.removeAttribute('src'); video.load();
    capEl.classList.remove('on'); capEl.dataset.txt = '';
  }
  // 영상 위 자막: STORY.captions = [[시작초, 끝초, 글], …]
  function updateCap() {
    const t = video.currentTime, c = (D.captions || []).find(c => t >= c[0] && t < c[1]);
    const txt = c ? c[2] : '';
    if (txt === (capEl.dataset.txt || '')) return;
    capEl.dataset.txt = txt;
    if (txt) { capEl.textContent = txt; capEl.classList.add('on'); } else capEl.classList.remove('on');
  }
  function startVN() {
    stopVideo();
    st.phase = 'vn';
    skipBtn.textContent = '이야기 건너뛰기 ⏭';
    load(run);
  }

  // 오프닝 영상을 실제로 봤으면 영상 뒤 이야기(afterVideo), 아니면 처음부터 다 들려주는 대본(script)
  function script() { return st.custom || (st.videoShown && D.afterVideo ? D.afterVideo : D.script); }

  // 대본을 멈춰야 하는 명령(대사·기다림·편지·제목)이 나올 때까지 차례로 실행한다
  function run() {
    const S = script();
    while (st.active && st.i < S.length) {
      if (exec(S[st.i++])) return;
    }
    if (st.active) finish();
  }
  function exec(c) {
    // ifVideo / ifNoVideo: 오프닝 영상을 실제로 봤는지에 따라 넣거나 빼는 명령 (영상과 겹치는 장면 건너뛰기)
    if ((c.ifVideo && !st.videoShown) || (c.ifNoVideo && st.videoShown)) return false;
    if (c.music) window.SFX && SFX.music(c.music);
    if (c.sfx) window.SFX && SFX.play(c.sfx);
    if (c.shake) st.shake = c.shake;
    if (c.flash) { st.flash = 1; st.flashColor = c.flash === true ? '255,255,255' : c.flash; }
    if (c.bg) return setBg(c);
    if (c.show) showChar(c);
    if (c.hide) hideChar(c.hide);
    if (c.wait) { st.wait = st.fast ? 0.05 : c.wait; return true; }
    if (c.say || c.think || c.narr !== undefined) return startLine(c), true;
    if (c.letter) return showLetter(c.letter), true;
    if (c.title) return showTitle(c.title), true;
    return false;
  }

  function setBg(c) {
    const def = D.bg[c.bg] || {};
    const cam = c.cam || [[0, 0, 1.05], [0, 0, 1.1], 20];
    st.bgPrev = st.bg && { ...st.bg };
    st.bg = { key: c.bg, def, t: 0, cam, tint: c.tint || null, fade: c.fade || 0, ft: 0 };
    st.sparks = []; st.zzz = [];
    box.classList.add('off');
    st.wait = st.fast ? 0.1 : Math.max(0.25, (c.fade || 0) * 0.85);
    return true;
  }

  function showChar(c) {
    const id = c.show, at = typeof c.at === 'number' ? c.at : POS[c.at] ?? 0.5;
    let ch = st.chars[id];
    if (!ch || ch.leaving) {
      ch = st.chars[id] = { id, x: at, a: 0, ta: 1, ox: at < 0.5 ? -90 : at > 0.5 ? 90 : 0, oy: 30, dim: 0,
        phase: Math.random() * 10, blink: 0, nextBlink: 1 + Math.random() * 2, jump: 0, shakeT: 0, z: 0 };
    }
    ch.leaving = false; ch.ta = 1; ch.tx = at;
    ch.pose = c.pose || ch.pose || Object.keys(D.chars[id].poses || {})[0];
    if (c.flip !== undefined) ch.flip = c.flip; else if (ch.flip === undefined) ch.flip = at > 0.5;
    if (c.emote) emote(ch, c.emote);
  }
  function hideChar(id) {
    for (const k in st.chars) if (id === '*' || k === id) {
      const ch = st.chars[k];
      ch.ta = 0; ch.leaving = true;
    }
  }
  function emote(ch, e) {
    if (e === 'jump') ch.jump = 1;
    if (e === 'shake') ch.shakeT = 0.5;
  }

  /* ───────── 대사 ───────── */
  function startLine(c) {
    const who = c.say || c.think || null, def = who && D.chars[who], ch = who && st.chars[who];
    if (ch && c.pose) ch.pose = c.pose;
    if (ch && c.emote) emote(ch, c.emote);
    const text = c.text !== undefined ? c.text : c.narr;
    nameEl.textContent = def ? def.name : '';
    nameEl.style.background = def ? def.color : '';
    nameEl.classList.toggle('hidden', !def);
    box.classList.toggle('narr', !def);
    box.classList.toggle('think', !!c.think);
    box.classList.remove('off');
    textEl.textContent = '';
    nextEl.classList.add('hidden');
    st.line = { text, who: c.say || null, shown: 0, hold: 0, done: false, autoT: 0 };
    for (const k in st.chars) {
      st.chars[k].speak = k === who;
      if (k === who) st.chars[k].z = ++st.zTop;
    }
  }
  const PAUSE = { '…': 0.28, '.': 0.22, '!': 0.2, '?': 0.2, ',': 0.12, '\n': 0.3, '—': 0.2 };
  function typeLine(dt) {
    const L = st.line;
    if (!L || L.done) return;
    if (L.hold > 0) { L.hold -= dt; return; }
    const before = Math.floor(L.shown);
    L.shown += dt * CPS * (st.fast ? 8 : 1);
    let now = Math.min(L.text.length, Math.floor(L.shown));
    for (let i = before; i < now; i++) {
      const p = PAUSE[L.text[i]];
      if (p && !st.fast && L.text[i + 1] !== L.text[i]) { now = i + 1; L.shown = now; L.hold = p; break; }
    }
    textEl.textContent = L.text.slice(0, now);
    if (now >= L.text.length) completeLine();
  }
  function completeLine() {
    const L = st.line;
    L.done = true; L.shown = L.text.length;
    textEl.textContent = L.text;
    nextEl.classList.remove('hidden');
  }
  const mouthOpen = id => {
    const L = st.line;
    if (!L || L.done || L.who !== id || L.hold > 0) return false;
    const c = L.text[Math.floor(L.shown)] || ' ';
    return !/[\s.,!?…~()―—]/.test(c) && Math.floor(st.t * 9) % 2 === 0;
  };

  /* ───────── 편지 ───────── */
  function showLetter(lines) {
    box.classList.add('off');
    letterEl.classList.remove('hidden');
    const body = letterEl.querySelector('.lines');
    body.innerHTML = '';
    const els = lines.map(s => { const p = document.createElement('p'); p.textContent = s || ' '; p.className = 'ln'; body.appendChild(p); return p; });
    st.letter = { els, i: 0, t: 0.5, done: false };
    letterEl.querySelector('.hint').textContent = document.body.classList.contains('touch') ? '눌러서 계속' : '클릭해서 계속';
  }
  function tickLetter(dt) {
    const Lt = st.letter;
    if (!Lt || Lt.done) return;
    Lt.t -= dt * (st.fast ? 10 : 1);
    while (Lt.t <= 0 && Lt.i < Lt.els.length) { Lt.els[Lt.i++].classList.add('on'); Lt.t += 0.42; }
    if (Lt.i >= Lt.els.length) Lt.done = true;
  }
  function closeLetter() {
    letterEl.classList.add('hidden');
    st.letter = null;
    run();
  }

  /* ───────── 제목 화면 → 게임으로 ───────── */
  function showTitle([big, small]) {
    box.classList.add('off');
    hideChar('*');
    titleEl.querySelector('h1').textContent = big;
    titleEl.querySelector('h2').textContent = small;
    titleEl.classList.remove('hidden');
    st.title = { t: 0 };
    window.SFX && SFX.play('clear');
  }
  function finish() {
    if (st.ending) return;
    st.ending = true;
    video.pause();
    curtain.classList.add('on');
    setTimeout(() => {
      st.active = false;
      root.classList.add('hidden');
      for (const id in off) { off[id].width = off[id].height = 0; delete off[id]; }
      titleEl.classList.add('hidden'); letterEl.classList.add('hidden'); box.classList.add('off');
      stopVideo();
      if (!st.videoOnly && !st.custom) try { localStorage.setItem('santa.storySeen', '1'); } catch (e) { /* 저장 못 해도 괜찮다 */ }
      if (st.onDone) st.onDone();
      setTimeout(() => curtain.classList.remove('on'), 200);
    }, 700);
  }

  /* ───────── 입력 ───────── */
  function advance() {
    if (!st.active || st.ending) return;
    if (st.phase !== 'vn') return;
    if (st.title) { if (st.title.t > 0.8) finish(); return; }
    if (st.letter) { if (!st.letter.done) { st.letter.els.forEach(e => e.classList.add('on')); st.letter.done = true; } else closeLetter(); return; }
    if (st.wait > 0) return;
    const L = st.line;
    if (!L) return;
    if (!L.done) return completeLine();
    st.line = null;
    run();
  }
  function skip() {
    if (!st.active || st.ending) return;
    if (st.phase === 'video' && !st.videoOnly) { video.pause(); fadeThen(startVN); st.phase = 'vn-wait'; return; }
    finish();
  }
  root.addEventListener('pointerdown', e => { if (e.target.closest('#vnCtl')) return; advance(); });
  skipBtn.addEventListener('click', e => { e.stopPropagation(); skip(); });
  autoBtn.addEventListener('click', e => { e.stopPropagation(); st.auto = !st.auto; autoBtn.classList.toggle('on', st.auto); });
  addEventListener('keydown', e => {
    if (!st.active) return;
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) advance(); }
    else if (e.key === 'Escape') { e.stopImmediatePropagation(); skip(); }
    else if (e.key === 'Control') st.fast = true;
  }, true);
  addEventListener('keyup', e => { if (e.key === 'Control') st.fast = false; });
  addEventListener('blur', () => { st.fast = false; });

  /* ───────── 매 프레임 ───────── */
  let last = 0, looping = false;
  function startLoop() { if (!looping) { looping = true; last = 0; requestAnimationFrame(tick); } }
  function tick(now) {
    if (!st.active) { looping = false; return; }
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    update(dt);
    if (st.phase === 'vn') draw(dt);
    requestAnimationFrame(tick);
  }
  function update(dt) {
    st.t += dt;
    if (st.phase === 'video') updateCap();
    if (st.bg) { st.bg.t += dt; st.bg.ft += dt; }
    if (st.wait > 0) { st.wait -= dt; if (st.wait <= 0) { st.wait = 0; run(); } }
    typeLine(dt);
    tickLetter(dt);
    if (st.title) { st.title.t += dt; if (st.title.t > 4.2) finish(); }
    const L = st.line;
    if (L && L.done && (st.auto || st.fast)) {
      L.autoT += dt;
      if (L.autoT > (st.fast ? 0.06 : 1.1 + L.text.length * 0.045)) advance();
    }
    if (st.letter && st.letter.done && st.fast) closeLetter();
    st.shake = Math.max(0, st.shake - dt * 30);
    st.flash = Math.max(0, st.flash - dt * 2.5);
    for (const k in st.chars) {
      const ch = st.chars[k], f = 1 - Math.exp(-dt * 7);
      ch.a += (ch.ta - ch.a) * f;
      ch.x += (ch.tx - ch.x) * f;
      ch.ox += (0 - ch.ox) * f; ch.oy += (0 - ch.oy) * f;
      const anySpeaking = st.line && st.line.who && st.chars[st.line.who];
      ch.dim += ((anySpeaking && !ch.speak ? 1 : 0) - ch.dim) * f;
      ch.jump = Math.max(0, ch.jump - dt * 2.6);
      ch.shakeT = Math.max(0, ch.shakeT - dt);
      ch.nextBlink -= dt;
      if (ch.nextBlink <= 0) { ch.blink = 0.14; ch.nextBlink = Math.random() < 0.2 ? 0.28 : 2.2 + Math.random() * 3.6; }
      ch.blink = Math.max(0, ch.blink - dt);
      if (ch.leaving && ch.a < 0.02) delete st.chars[k];
    }
  }

  /* ───────── 그리기 ───────── */
  const ease = x => 0.5 - Math.cos(Math.PI * Math.min(1, Math.max(0, x))) / 2;
  function camAt(b) {
    const [a, z, dur] = b.cam, k = ease(b.t / dur);
    return { x: a[0] + (z[0] - a[0]) * k, y: a[1] + (z[1] - a[1]) * k, z: a[2] + (z[2] - a[2]) * k };
  }
  // 배경을 화면에 꽉 차게(cover) 카메라 위치대로 그린다. 그림 안의 비율 좌표 → 화면 좌표 변환도 돌려준다
  function drawBg(b, alpha) {
    const im = img['bg_' + b.key], cam = camAt(b);
    const iw = im ? im.width : W, ih = im ? im.height : H;
    const s = Math.max(W / iw, H / ih) * cam.z, dw = iw * s, dh = ih * s;
    const x = (W - dw) / 2 * (1 + cam.x), y = (H - dh) / 2 * (1 + cam.y);
    ctx.globalAlpha = alpha;
    if (im) ctx.drawImage(im, x, y, dw, dh);
    else {
      const ph = b.def.ph || ['#111', '#333'], g = ctx.createLinearGradient(0, y, 0, y + dh);
      g.addColorStop(0, ph[0]); g.addColorStop(1, ph[1]);
      ctx.fillStyle = g; ctx.fillRect(x, y, dw, dh);
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.font = '44px Jua, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`[그림 자리: ${b.def.label || b.key}]`, W / 2, 200);
    }
    if (b.tint) { ctx.fillStyle = b.tint; ctx.fillRect(0, 0, W, H); }
    drawBgFx(b, (u, v) => [x + u * dw, y + v * dh], dw, alpha);
    ctx.globalAlpha = 1;
  }
  function drawBgFx(b, map, dw, alpha) {
    for (const f of b.def.fx || []) {
      const [px, py] = map(f.x, f.y);
      if (f.type === 'glow') {                     // 벽난로·등불처럼 일렁이는 빛
        const r = f.r * dw * (1 + 0.05 * Math.sin(st.t * 7.3) + 0.04 * Math.sin(st.t * 12.1));
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, `rgba(${f.color},${0.22 * alpha})`); g.addColorStop(1, `rgba(${f.color},0)`);
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2);
        ctx.globalCompositeOperation = 'source-over';
      } else if (f.type === 'zzz') {               // 잠든 아이 위로 떠오르는 Z
        if (Math.random() < 0.012 && st.zzz.length < 4) st.zzz.push({ t: 0, s: 0.7 + Math.random() * 0.5 });
        ctx.font = '64px Jua, sans-serif'; ctx.textAlign = 'center';
        for (const z of st.zzz) {
          z.t += 1 / 60;
          const k = z.t / 3.2;
          ctx.globalAlpha = alpha * Math.sin(Math.PI * Math.min(1, k)) * 0.9;
          ctx.fillStyle = '#e6eeff';
          ctx.save(); ctx.translate(px + 40 * k + 14 * Math.sin(z.t * 2), py - 170 * k); ctx.scale(z.s * (0.6 + k), z.s * (0.6 + k));
          ctx.fillText('Z', 0, 0); ctx.restore();
        }
        st.zzz = st.zzz.filter(z => z.t < 3.2);
        ctx.globalAlpha = alpha;
      } else if (f.type === 'sparkle') {           // 반짝이
        if (Math.random() < 0.35) st.sparks.push({ u: f.x + (Math.random() - 0.5) * f.r * 2, v: f.y + (Math.random() - 0.5) * f.r, t: 0 });
        for (const s of st.sparks) {
          s.t += 1 / 60;
          const [sx, sy] = map(s.u, s.v), k = s.t / 1.2, r = 14 * Math.sin(Math.PI * Math.min(1, k));
          ctx.globalAlpha = alpha * (1 - k);
          ctx.fillStyle = '#fff6c8';
          ctx.beginPath(); ctx.moveTo(sx, sy - r); ctx.lineTo(sx + r * 0.25, sy); ctx.lineTo(sx, sy + r); ctx.lineTo(sx - r * 0.25, sy); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(sx - r, sy); ctx.lineTo(sx, sy + r * 0.25); ctx.lineTo(sx + r, sy); ctx.lineTo(sx, sy - r * 0.25); ctx.closePath(); ctx.fill();
        }
        st.sparks = st.sparks.filter(s => s.t < 1.2);
        ctx.globalAlpha = alpha;
      }
    }
  }

  const off = {};
  // 인물 한 명: 띠로 잘라 숨쉬기·흔들림을 주고, 눈·입 그림을 얹고, 말하지 않는 사람은 어둡게
  function drawChar(ch) {
    const set = poseSet(ch.id, ch.pose);
    if (!set) return;
    const im = set.base, h = set.fallback ? 900 : CH_H, w = Math.round(im.width * h / im.height), PAD = 60;
    const c = off[ch.id] || (off[ch.id] = document.createElement('canvas'));
    if (c.width !== w + PAD * 2 || c.height !== h + PAD) { c.width = w + PAD * 2; c.height = h + PAD; }
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);

    const t = st.t + ch.phase, talking = mouthOpen(ch.id) || (st.line && !st.line.done && st.line.who === ch.id);
    const breath = (Math.sin(t * 2 * Math.PI / 3.6) + 1) / 2;                 // 0~1
    const sway = Math.sin(t * 2 * Math.PI / 6.3) * 0.009 + (talking ? Math.sin(t * 7.5) * 0.004 : 0);
    const k = 1 + breath * 0.011;                                             // 위쪽이 늘어나는 정도
    const Y = y => PAD + h - (h - y) * k;
    const layers = [im];
    if (!set.fallback) {
      if (ch.blink > 0 && set.blink) layers.push(set.blink);
      if (mouthOpen(ch.id) && set.mouth) layers.push(set.mouth);
    }
    const N = 40, sh = h / N;
    for (let i = 0; i < N; i++) {
      const sy = i * sh, u = 1 - (i + 0.5) / N;                              // u: 발 0 → 머리 1
      const dx = PAD + sway * h * u * u;
      const y0 = Y(sy) - PAD, y1 = Y(sy + sh) - PAD;
      for (const layer of layers) {
        const sourceScale = layer.height / h;
        g.drawImage(layer, 0, sy * sourceScale, layer.width, (sh + 0.5) * sourceScale, dx, y0, w, y1 - y0 + 0.8);
      }
    }
    if (ch.dim > 0.01) {
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = `rgba(10,16,40,${ch.dim * 0.45})`;
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'source-over';
    }

    const jumpY = ch.jump > 0 ? -Math.sin(Math.PI * (1 - ch.jump)) * 46 : 0;
    const shakeX = ch.shakeT > 0 ? Math.sin(st.t * 60) * 9 * ch.shakeT : 0;
    const cx = ch.x * W + ch.ox + shakeX, bottom = H + 40 + ch.oy + jumpY - breath * 3;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, ch.a));
    ctx.translate(cx, bottom);
    if (ch.flip) ctx.scale(-1, 1);
    ctx.drawImage(c, -c.width / 2, -c.height + PAD);
    ctx.restore();
  }

  function makeSnow() {
    return Array.from({ length: 170 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: 0.3 + Math.random() * 1.2, p: Math.random() * 6 }));
  }
  function drawSnow(dt, alpha) {
    ctx.fillStyle = '#fff';
    for (const f of st.snow) {
      f.y += dt * 60 * f.z; f.x += dt * (14 * f.z + 18 * Math.sin(st.t * 0.8 + f.p));
      if (f.y > H + 10) { f.y = -10; f.x = Math.random() * W; }
      if (f.x > W + 10) f.x = -10;
      ctx.globalAlpha = alpha * (0.35 + 0.4 * f.z / 1.5);
      ctx.beginPath(); ctx.arc(f.x, f.y, 1.4 + f.z * 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let vignette = null;
  function getVignette() {
    if (vignette) return vignette;
    vignette = document.createElement('canvas'); vignette.width = W; vignette.height = H;
    const g = vignette.getContext('2d'), r = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.0);
    r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(1, 'rgba(0,0,10,.55)');
    g.fillStyle = r; g.fillRect(0, 0, W, H);
    return vignette;
  }

  function draw(dt) {
    ctx.save();
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    if (st.shake > 0) ctx.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);
    const b = st.bg, p = st.bgPrev;
    const fadeK = b && b.fade > 0 ? Math.min(1, b.ft / b.fade) : 1;
    if (p && fadeK < 1) { p.t += dt; drawBg(p, 1); }
    if (b) drawBg(b, fadeK);
    if (b && b.def.snow) drawSnow(dt, fadeK);
    Object.values(st.chars).sort((a, c) => a.z - c.z).forEach(drawChar);
    ctx.drawImage(getVignette(), 0, 0);
    if (st.flash > 0) { ctx.fillStyle = `rgba(${st.flashColor},${st.flash})`; ctx.fillRect(-20, -20, W + 40, H + 40); }
    ctx.restore();
  }

  window.STORY_PLAYER = {
    play, playVideoOnly, playScript, skip, load,
    get hasVideo() { return videoSources().length > 0; },
    get seen() { try { return localStorage.getItem('santa.storySeen') === '1'; } catch (e) { return false; } },
    get state() { return st; },
    // 개발용: n번째 대본 줄로 바로 가기 (영상 건너뜀)
    jump(n, afterVideo = false) { const done = st.onDone; reset(); st.videoShown = afterVideo; st.onDone = done || (() => {}); root.classList.remove('hidden'); startLoop(); stopVideo(); st.phase = 'vn'; load(() => { st.i = 0; st.fast = true; const S = script(); while (st.i < n) { const c = S[st.i++]; if (c.bg) { setBg(c); st.bg.ft = 99; } else if (!(c.say || c.think || c.narr !== undefined || c.letter || c.title || c.wait)) exec(c); } st.fast = false; st.wait = 0; for (const k in st.chars) { st.chars[k].a = st.chars[k].ta; st.chars[k].ox = 0; st.chars[k].oy = 0; } run(); }); }
  };
})();
