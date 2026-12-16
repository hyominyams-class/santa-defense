/*
 * 효과음과 배경음악. 소리 파일 없이 Web Audio로 그때그때 만든다.
 *   SFX.play('이름')            효과음
 *   SFX.music('build'|'wave'|'boss'|'story'|'tense'|'off')   배경음악 (준비 / 방어 / 대장 / 이야기 / 긴장 / 끔)
 *   SFX.toggle()                 소리 켜기·끄기 (켜졌으면 true)
 *   SFX.unlock()                 첫 클릭 때 호출 — 브라우저는 사용자 입력 뒤에만 소리를 낼 수 있다
 * 배경음악은 이 게임을 위해 새로 지은 캐럴풍 곡이다(오르골 가락 + 썰매 방울).
 */
(() => {
  let ac = null, master, sfx, mus, noiseBuf, on = true, mode = 'off', timer = 0, nextT = 0, step = 0;
  const lastAt = {};

  function init() {
    if (ac) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ac = new AC();
    const comp = ac.createDynamicsCompressor();
    master = ac.createGain(); master.gain.value = on ? 0.9 : 0;
    sfx = ac.createGain(); sfx.gain.value = 0.8;
    mus = ac.createGain(); mus.gain.value = 0.34;
    sfx.connect(master); mus.connect(master); master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  // 음 하나: f → to 로 미끄러지며 d초 동안 사그라든다
  function tone(t, f, d, o = {}) {
    const osc = ac.createOscillator(), g = ac.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.v || 0.25, t + (o.a || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g); g.connect(o.dst || sfx);
    osc.start(t); osc.stop(t + d + 0.04);
  }
  // 걸러 낸 잡음: 바람·눈·부딪는 소리
  function noise(t, d, o = {}) {
    const src = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf;
    fl.type = o.type || 'bandpass'; fl.Q.value = o.q || 0.8;
    fl.frequency.setValueAtTime(o.f || 1200, t);
    if (o.to) fl.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(o.v || 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(fl); fl.connect(g); g.connect(o.dst || sfx);
    src.start(t, Math.random() * 0.5, d + 0.05);
  }
  const N = { C4: 261.6, D4: 293.7, E4: 329.6, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568, C7: 2093 };
  const arp = (t, notes, gap, d, o) => notes.forEach((n, i) => tone(t + i * gap, n, d, o));

  const P = {
    throw: t => noise(t, 0.13, { f: 700, to: 2600, v: 0.34, q: 1.4 }),
    miss:  t => noise(t, 0.09, { f: 1800, to: 600, v: 0.2, type: 'lowpass' }),
    hit:   t => { noise(t, 0.09, { f: 1000, to: 300, v: 0.36, type: 'lowpass' }); tone(t, 190, 0.11, { to: 85, type: 'triangle', v: 0.3 }); },
    twang: t => tone(t, 520, 0.07, { to: 240, type: 'triangle', v: 0.08 }),
    pop:   t => { tone(t, 950, 0.07, { to: 180, type: 'square', v: 0.2 }); noise(t, 0.05, { f: 3000, v: 0.25, type: 'highpass' }); },
    boing: t => { tone(t, 240, 0.12, { to: 720, v: 0.28 }); tone(t + 0.1, 720, 0.2, { to: 360, v: 0.22 }); },
    slip:  t => tone(t, 980, 0.36, { to: 210, type: 'sawtooth', v: 0.1 }),
    thud:  t => { tone(t, 130, 0.2, { to: 48, v: 0.5 }); noise(t, 0.1, { f: 320, v: 0.3, type: 'lowpass' }); },
    splash: t => noise(t, 0.32, { f: 1700, to: 420, v: 0.3, q: 0.6 }),
    bonk:  t => { tone(t, 330, 0.1, { to: 150, type: 'square', v: 0.16 }); noise(t, 0.05, { f: 900, v: 0.25, type: 'lowpass' }); },
    munch: t => [0, 0.11, 0.22].forEach(d => noise(t + d, 0.06, { f: 1300, v: 0.5, q: 2 })),
    oust:  t => { tone(t, 988, 0.08, { type: 'triangle', v: 0.2 }); tone(t + 0.07, 1318.5, 0.22, { type: 'triangle', v: 0.2 }); },
    fooled: t => arp(t, [N.G5, N.E5, N.G5, N.C6], 0.09, 0.14, { type: 'triangle', v: 0.16 }),
    steal: t => arp(t, [440, 415.3, 392, 329.6], 0.16, 0.2, { type: 'triangle', v: 0.26 }),
    alarm: t => { tone(t, 1180, 0.09, { type: 'square', v: 0.1 }); tone(t + 0.12, 890, 0.12, { type: 'square', v: 0.1 }); },
    crash: t => { noise(t, 0.34, { f: 2600, to: 500, v: 0.4, q: 0.5 }); tone(t, 150, 0.2, { to: 60, type: 'triangle', v: 0.3 }); },
    sizzle: t => { noise(t, 0.45, { f: 5200, v: 0.22, type: 'highpass' }); tone(t, 300, 0.4, { to: 1400, type: 'sawtooth', v: 0.07 }); },
    cannon: t => { tone(t, 150, 0.22, { to: 55, v: 0.45 }); noise(t, 0.16, { f: 700, to: 200, v: 0.3, type: 'lowpass' }); },
    boom:  t => { noise(t, 0.4, { f: 600, to: 120, v: 0.5, type: 'lowpass' }); tone(t, 95, 0.32, { to: 40, v: 0.45 }); },
    train: t => [0, 0.3].forEach(d => { tone(t + d, 880, 0.24, { v: 0.12 }); tone(t + d, 1108.7, 0.24, { v: 0.1 }); }),
    place: t => { tone(t, 520, 0.08, { to: 760, type: 'triangle', v: 0.18 }); noise(t, 0.04, { f: 2200, v: 0.12 }); },
    deny:  t => [0, 0.12].forEach(d => tone(t + d, 165, 0.09, { type: 'square', v: 0.12 })),
    tick:  t => tone(t, 920, 0.04, { v: 0.1 }),
    unlock: t => arp(t, [N.C6, N.E6, N.G6, N.C7], 0.07, 0.3, { v: 0.16 }),
    start: t => arp(t, [N.G4, N.C5, N.E5, N.G5], 0.09, 0.2, { type: 'sawtooth', v: 0.09 }),
    clear: t => { arp(t, [N.C5, N.E5, N.G5, N.C6, N.E6], 0.1, 0.5, { type: 'triangle', v: 0.2 }); arp(t, [N.C6, N.E6, N.G6], 0.1, 0.6, { v: 0.08 }); },
    over:  t => arp(t, [N.G4, N.E4, N.C4, 220], 0.28, 0.5, { type: 'triangle', v: 0.26 }),
    right: t => arp(t, [N.E5, N.G5, N.C6], 0.1, 0.3, { type: 'triangle', v: 0.2 }),
    wrong: t => { tone(t, 220, 0.2, { type: 'sawtooth', v: 0.1 }); tone(t + 0.18, 185, 0.32, { type: 'sawtooth', v: 0.1 }); },
    ice:   t => { tone(t, 2093, 0.16, { type: 'triangle', v: 0.16 }); tone(t + 0.03, 3136, 0.2, { v: 0.1 }); noise(t, 0.07, { f: 5200, v: 0.16, type: 'highpass' }); },
    flame: t => { noise(t, 0.3, { f: 500, to: 2400, v: 0.3, q: 0.7 }); tone(t, 130, 0.22, { to: 70, type: 'sawtooth', v: 0.12 }); },
    ting:  t => { tone(t, 1480, 0.14, { type: 'square', v: 0.09 }); tone(t, 2217, 0.2, { type: 'triangle', v: 0.12 }); },
    cloak: t => noise(t, 0.3, { f: 2400, to: 300, v: 0.24, q: 0.8 }),
    win:   t => { arp(t, [N.C5, N.E5, N.G5, N.C6, N.G5, N.C6, N.E6], 0.13, 0.5, { type: 'triangle', v: 0.22 }); arp(t + 0.9, [N.C6, N.E6, N.G6, N.C7], 0.1, 0.9, { v: 0.12 }); },
    // 오프닝 이야기용
    bell:  t => { for (let i = 0; i < 9; i++) { const d = i * 0.09 + Math.random() * 0.03; noise(t + d, 0.12, { f: 6800, v: 0.12, type: 'highpass' }); tone(t + d, 2400 + Math.random() * 900, 0.25, { v: 0.05 }); } },
    step:  t => { noise(t, 0.13, { f: 900, to: 400, v: 0.45, q: 0.7 }); noise(t + 0.05, 0.1, { f: 1800, v: 0.18, q: 1.2 }); },
    paper: t => { noise(t, 0.22, { f: 3400, to: 5200, v: 0.16, type: 'highpass' }); noise(t + 0.18, 0.16, { f: 2600, v: 0.12, type: 'highpass' }); },
    whoosh: t => noise(t, 0.6, { f: 260, to: 2400, v: 0.3, q: 0.7 }),
    boss:  t => { tone(t, 98, 0.8, { type: 'sawtooth', v: 0.16, a: 0.05 }); tone(t, 146.8, 0.8, { type: 'sawtooth', v: 0.1, a: 0.05 }); tone(t + 0.35, 92.5, 0.7, { type: 'sawtooth', v: 0.16, a: 0.05 }); }
  };

  /* ── 배경음악: 한 마디 = 8분음표 8칸, 16마디 반복. 가락은 '음이름+옥타브', '-' = 앞 음을 끌기, '.' = 쉼 ── */
  const TUNE = [
    ['C',  'E5 G5 G5 E5 C5 E5 G5 -'], ['Am', 'A5 G5 E5 C5 E5 - - .'], ['F',  'F5 A5 A5 F5 C5 F5 A5 -'], ['G',  'G5 F5 D5 B4 D5 - - .'],
    ['C',  'E5 G5 G5 E5 C5 E5 G5 -'], ['Am', 'A5 C6 A5 G5 E5 - G5 -'], ['Dm', 'F5 E5 D5 F5 E5 D5 B4 D5'], ['C',  'C5 - - - . . G4 G4'],
    ['F',  'A4 C5 F5 C5 A5 - F5 -'], ['C',  'G5 E5 C5 E5 G5 - - .'], ['Dm', 'F5 D5 A4 D5 F5 - E5 D5'], ['G',  'D5 - B4 - G4 A4 B4 D5'],
    ['C',  'E5 G5 G5 E5 C5 E5 G5 -'], ['Am', 'A5 G5 E5 C5 E5 - C5 -'], ['F',  'F5 A5 G5 F5 E5 D5 C5 B4'], ['C',  'C5 - - - - - . .']
  ].map(([ch, mel]) => ({ ch, mel: mel.split(' ') }));
  const CHORD = { C: [0, 4, 7], Am: [9, 0, 4], F: [5, 9, 0], G: [7, 11, 2], Dm: [2, 5, 9] };   // 반음(도 = 0)
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const TEMPO = { build: 104, wave: 132, boss: 140, story: 78, tense: 92 };
  // 대장의 밤에는 미·라·시를 반음 내려 단조로 바꾼다
  const hz = (semi, oct, minor) => 440 * Math.pow(2, (semi - (minor && (semi === 4 || semi === 9 || semi === 11) ? 1 : 0) - 9) / 12 + oct - 4);

  function schedule() {
    if (!ac || mode === 'off') return;
    const minor = mode === 'boss' || mode === 'tense', busy = mode === 'wave' || mode === 'boss', spb = 60 / TEMPO[mode] / 2;      // 8분음표 길이
    while (nextT < ac.currentTime + 0.3) {
      const bar = TUNE[Math.floor(step / 8) % TUNE.length], i = step % 8, t = nextT, tok = bar.mel[i];
      if (tok !== '-' && tok !== '.') {                                    // 가락(오르골)
        let len = 1;
        while (i + len < 8 && bar.mel[i + len] === '-') len++;
        const f = hz(SEMI[tok[0]], +tok[1], minor), d = Math.max(0.5, spb * len * 1.6);
        tone(t, f, d, { v: 0.2, dst: mus });
        tone(t, f * 2, d * 0.5, { v: 0.07, dst: mus });
        tone(t, f * 3, d * 0.25, { v: 0.03, dst: mus });
      }
      const ch = CHORD[bar.ch];
      if (i % 2 === 0) tone(t, hz(ch[i % 4 === 0 ? 0 : 2], i % 4 === 0 ? 2 : 2, minor) * (i % 4 === 0 ? 1 : 1), spb * 1.7, { type: 'triangle', v: 0.2, dst: mus });      // 베이스: 근음-5음
      if (busy && i % 2 === 1) tone(t, hz(ch[1], 3, minor), spb * 0.8, { type: 'triangle', v: 0.07, dst: mus });
      if (i === 0) ch.forEach(s => tone(t, hz(s, 3, minor), spb * 7.5, { v: 0.035, a: 0.2, dst: mus }));           // 은은한 화음
      noise(t, 0.06, { f: 7600, v: i % 2 === 0 ? (busy ? 0.1 : 0.06) : (busy ? 0.05 : 0.02), type: 'highpass', dst: mus });   // 썰매 방울
      if (i % 4 === 0) tone(t, 3200, 0.09, { v: busy ? 0.03 : 0.018, dst: mus });
      nextT += spb; step++;
    }
  }

  window.SFX = {
    unlock() {
      if (!init()) return;
      if (ac.state === 'suspended') ac.resume();
      if (mode !== 'off' && !timer) { nextT = ac.currentTime + 0.08; timer = setInterval(schedule, 60); }
    },
    play(name) {
      if (!on || !ac || ac.state !== 'running' || !P[name]) return;
      const now = ac.currentTime;
      if (now - (lastAt[name] || -1) < 0.045) return;                      // 같은 소리가 한꺼번에 겹치지 않게
      lastAt[name] = now;
      P[name](now);
    },
    music(m) {
      if (m === mode) return;
      mode = m;
      if (m === 'off') { clearInterval(timer); timer = 0; return; }
      if (ac && !timer) { nextT = ac.currentTime + 0.08; timer = setInterval(schedule, 60); }
    },
    toggle() {
      on = !on;
      if (ac) master.gain.setTargetAtTime(on ? 0.9 : 0, ac.currentTime, 0.05);
      return on;
    },
    get on() { return on; }
  };
})();
