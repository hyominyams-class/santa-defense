/* 신 모드 전용 데이터와 성장 규칙. 저장에는 카드 ID와 등급, 남은 보상만 담는다. */
window.GodMode = (() => {
  'use strict';
  window.MODES.god = {
    name: '신',
    icon: '👑',
    cookies: 100,
    gifts: 5,
    hp: 1.6,
    count: 1.8,
    speed: 1.15,
    gap: 0.76,
    ramp: 1,
    boss: 1.1,
    minions: 7,
    shield: 10,
    score: 2,
    reward: 0.3,
    last: 50
  };
  const bosses = ['wolf', 'iron', 'spider', 'witch', 'ghost', 'king', 'dragon', 'fallen', 'deer', 'evil'];
  const fields = ['golden', 'healer', 'snowman', 'clock', 'breaker', 'goblin'];
  const atlas = new Image();
  const url = new URL('../assets/web/thief/god.png', document.currentScript.src);
  function initArt() {
    if (!atlas.src) atlas.src = url;
  }
  const monsters = [
    ['늑대왕', 100, 100, '달려들며 새끼 늑대를 불러요.'],
    ['철갑 도둑 장군', 155, 49, '눈덩이로 방패를 부수세요.'],
    ['거대 거미', 165, 74, '창문을 타고 올라와 거미줄로 장치를 묶어요.'],
    ['겨울의 마녀', 200, 62, '주기적으로 방어 도구를 얼려요.'],
    ['유령 도둑단장', 180, 91, '연막 속에 숨고 그림자 두목을 소환해요.'],
    ['얼음 드래곤', 310, 67, '창문으로 날아와 장치를 얼려요.'],
    ['타락한 산타', 380, 67, '산타의 주력에 따라 공격 방법이 달라져요.'],
    ['저주받은 루돌프', 320, 105, '간헐적으로 돌진하며 반대편에 분신을 불러요.'],
    ['크리스마스의 악신', 720, 39, '부하 소환, 두목 부활, 무한 공세까지 세 번의 위기를 버티세요.'],
    ['황금 도둑', 48, 150, '빠르게 달아나요. 잡으면 쿠키 100개를 더 받아요.'],
    ['치유사 도둑', 75, 76, '가까운 도둑의 체력을 회복해요.'],
    ['폭주한 눈사람', 85, 71, '쓰러지면 좀도둑 셋으로 갈라져요.'],
    ['시간술사', 95, 68, '주위 도둑의 이동 속도를 올려요.'],
    ['장난감 파괴자', 110, 60, '방어 장치를 한동안 멈춰요.'],
    ['보물 고블린', 62, 125, '잡으면 성장 카드를 한 번 더 뽑아요.']
  ];
  const ids = bosses.filter((k) => k !== 'king').concat(fields);
  ids.forEach((key, i) => {
    const [name, hp, speed, intro] = monsters[i];
    window.THIEVES[key] = {
      name,
      hp,
      speed,
      intro,
      art: i,
      god: true,
      climb: 80,
      fly: 80,
      weight: 0,
      from: i < 9 ? (bosses.indexOf(key) + 1) * 5 : 99,
      boss: key === 'evil' ? 'final' : 'mid',
      size: key === 'evil' ? 2.45 : i < 9 ? 1.82 : 1.34,
      steals: key === 'evil' ? 99 : i < 9 ? 3 : 1,
      reward: i < 9 ? 100 : 45,
      wallDps: i < 9 ? 52 : 23,
      tough: true,
      shield: key === 'iron',
      cloak: key === 'ghost' ? [3, 1.1] : null,
      targets: ['spider', 'dragon'].includes(key)
        ? [
            ['winL', 1],
            ['winR', 1]
          ]
        : [
            ['front', 1],
            ['back', 1]
          ]
    };
  });
  function portrait(c, i, x, y, h) {
    if (!atlas.naturalWidth) return false;
    const row = Math.floor(i / 5),
      col = i % 5,
      xs = [
        [0, 307, 620, 935, 1240, 1536],
        [0, 297, 614, 912, 1238, 1536],
        [0, 304, 606, 905, 1230, 1536]
      ][row];
    const sy = [0, 334, 682][row],
      sw = xs[col + 1] - xs[col],
      sh = [324, 340, 342][row],
      w = (h * sw) / sh;
    c.drawImage(atlas, xs[col], sy, sw, sh, x - w / 2, y - h, w, h);
    return true;
  }
  Object.assign(window.NIGHTS, {
    doom: { icon: '👿', name: '악신의 밤', desc: '악신을 쓰러뜨려야 크리스마스를 지킬 수 있어요.' },
    red: { icon: '🌕', name: '붉은 달', desc: '모든 도둑의 이동 속도가 15% 증가해요.' },
    gold: { icon: '🍪', name: '황금빛 밤', desc: '처치 쿠키가 두 배예요.' },
    rush: { icon: '👹', name: '보스 러시', desc: '일반 도둑 대신 두목들이 연이어 등장해요.' },
    horde: { icon: '🐀', name: '대침공', desc: '체력이 절반인 도둑들이 세 배로 몰려와요.' },
    haunt: { icon: '👻', name: '귀신의 밤', desc: '일반 도둑들이 연막으로 숨어요.' },
    fog: { icon: '🌫️', name: '안개의 밤', desc: '시야가 좁아져요. 도둑을 직접 찾아보세요.' }
  });
  function night(n) {
    if (n === 50) return 'doom';
    if (n % 5 === 0) return null;
    if (n % 5 === 3) return ['gold', 'red', 'fog', 'horde', 'haunt', 'rush', 'gold', 'horde', 'rush', 'red'][Math.floor(n / 5)];
    return n % 5 === 4 ? 'storm' : n % 5 === 2 && n >= 7 ? 'dark' : null;
  }
  const specials = [
    ['vortex', '블랙홀', '🌀', 3, 65, '같은 층의 적을 한곳에 모아요.'],
    ['lava', '용암 카펫', '🌋', 3, 60, '지속 피해를 입히는 불꽃 지대를 만들어요.'],
    ['magnet', '자석 선물', '🧲', 5, 55, '주변 도둑들을 붙잡고 기름과 함께 쓰면 추가 피해를 줘요.'],
    ['stasis', '정지 시계', '⏳', 5, 85, '근처 도둑을 2초 동안 멈춰요.'],
    ['warp', '차원문', '🌀', 7, 100, '일반 도둑 한 명을 입구로 한 번 돌려보내요.'],
    ['bear', '저주 인형', '🧸', 7, 120, '도둑 한 명이 3초 동안 주변 동료를 공격해요.']
  ];
  window.DEF_CATS.push({ id: 'magic', icon: '🔮', name: '특수' });
  for (const [key, name, icon, need, cost, desc] of specials) {
    window.DEFENSES[key] = { name, icon, need, cost, desc, cat: 'magic', slots: ['floor'], permanent: true, from: 99, research: 0 };
    window.DEFENSE_ORDER.push(key);
  }
  const labels = ['🎅 산타', '⚙️ 설치물', '🪤 함정', '🍪 공용'];
  const ranks = ['일반', '고급', '희귀', '영웅', '전설', '신화'];
  const colors = ['#e5ecff', '#7ef0a9', '#83d7ff', '#d999ff', '#ffcd55', '#ff91c1'];
  const skills = ['shadow', 'drive', 'traps'];
  const combos = [
    [null, 'wings', 'mage'],
    ['factory', null, 'loop'],
    ['storm', 'maze', null]
  ];
  const effects = {
    shadow: '영구 분신 셋이 함께 던져요. 매일 20초간 다섯 명이 더 합류해요.',
    drive: '매일 15초간 공격 장치 속도 3배, 피해 2배, 사거리 1.5배, 방어벽 무적. 진화 도구에 4성 강화가 열려요.',
    traps: '소모성 도구가 계속 남아요. 매일 15초간 모든 함정을 작동시키고 재장전 속도가 5배가 돼요.',
    wings: '공격 장치에 미니 산타가 합류해 눈덩이를 던져요.',
    mage: '눈덩이가 적중한 자리에 불꽃과 얼음 마법진을 남겨요.',
    factory: '공격 장치가 산타 공격력을 물려받고 속성 눈덩이를 발사해요.',
    loop: '함정이 공격 장치를 재장전하고 처치하면 함정 대기시간이 줄어요.',
    storm: '함정이 작동하면 집 전체에 심판의 눈보라가 내려요.',
    maze: '함정이 다른 함정을 연쇄 발동시키고 주변에 추가 폭발을 일으켜요.',
    crown: '신격화로 모든 피해가 35% 증가해요.'
  };
  // id, 계열, 이름, 설명, 최대 장수, 최소 등급
  const cards = [
    ['power', 0, '괴력의 팔', '눈덩이 피해 +30%', 6],
    ['fast', 0, '빠른 손놀림', '투척 속도 +20%', 5],
    ['crit', 0, '정밀 조준', '12% 확률로 3배 피해', 4],
    ['multi', 0, '다중 투척', '추가 표적 1명에게 동시 투척', 3, 2],
    ['pierce', 0, '관통 눈덩이', '주변 적 2명에게 50% 피해', 2, 1],
    ['giant', 0, '거대한 눈덩이', '5번째 적중마다 광역 폭발', 2, 2],
    ['auto', 0, '자동 투척', '자동 던지기 한 단계 강화 · 최대 단계면 투척 속도 +15%', 3, 1],
    ['dual', 0, '불과 얼음', '불꽃과 얼음 속성을 함께 적용', 1, 3],
    ['eye', 0, '신의 눈', '은신 자동 감지 · 방패 3칸 타격', 1, 3],
    ['fury', 0, '사냥 본능', '처치 후 2초간 공격 속도 +40%', 1, 2],
    ['force', 1, '강화 설계', '공격 장치 피해 +35%', 6],
    ['reload', 1, '고속 장전', '공격 장치 속도 +25%', 5],
    ['scope', 1, '망원 조준경', '공격 장치 사거리 +20%', 4],
    ['sale', 1, '대량 생산', '설치 비용 10% 할인', 4],
    ['study', 1, '천재 공학자', '연구비와 강화비 15% 할인', 4],
    ['repair', 1, '자동 수리', '밤마다 방어벽 내구도 35% 회복', 3],
    ['double', 1, '보조 배터리', '20% 확률로 장치 즉시 재장전', 3, 2],
    ['tune', 1, '자동 강화', '밤마다 1성 도구 한 개 무료 강화', 1, 2],
    ['copy', 1, '복제 설계도', '매일 첫 설치를 빈 칸에 한 번 복제', 1, 3],
    ['link', 1, '연동 회로', '가까운 공격 장치끼리 피해 +45%', 1, 2],
    ['trap', 2, '파괴 공작', '함정 추가 피해 +50%', 6],
    ['reset', 2, '재장전', '함정 작동 속도 +30%', 5],
    ['recycle', 2, '재활용', '소모성 도구 유지 기간 +1밤', 3],
    ['chain', 2, '연쇄 반응', '추가 함정 1개에서 폭발', 3, 1],
    ['venom', 2, '맹독', '함정에 걸린 적에게 3초간 독 피해', 3],
    ['wide', 2, '넓은 그물', '마법 함정 범위 +30%', 3],
    ['mine', 2, '폭죽 지뢰', '함정 주변에 불꽃 지대 생성', 2, 1],
    ['shock', 2, '전기 발판', '함정이 주변 3명에게 감전 전파', 2, 2],
    ['freeze', 2, '시간 정지', '함정 작동 시 주변 적 일시 정지', 2, 2],
    ['portal', 2, '차원문', '일반 적을 15% 확률로 입구로 돌려보내요', 2, 3],
    ['income', 3, '황금 쿠키', '처치 쿠키 +20%', 3],
    ['gift', 3, '선물 보충', '선물 1개와 쿠키 80개 획득', 4],
    ['hunter', 3, '두목 사냥', '두목에게 주는 피해 +25%', 4],
    ['clone', 0, '또 다른 나', '영구 분신 1명 추가', 1, 5],
    ['time', 1, '시간의 지배자', '모든 장치와 투척 속도 +35%', 1, 5],
    ['lightning', 2, '번개의 축복', '5초마다 광역 번개', 1, 5],
    ['lucky', 3, '운명의 장난', '다음부터 카드 4장 중 선택', 1, 5],
    ['mirror', 3, '거울의 축복', '다음 카드 효과 한 번 더 적용 · 최대 단계까지', 1, 5],
    ['goldRush', 3, '황금 쿠키의 축복', '처치 시 10% 확률로 쿠키 5배', 1, 5],
    ['supply', 1, '무한 선물상자', '매일 빈자리에 방어 도구 1개 무료 설치', 1, 5],
    ['life', 3, '크리스마스의 기적', '선물을 모두 잃으면 한 번 부활', 1, 5]
  ].map(([id, group, name, text, max, min = 0]) => ({ id, group, name, text, max, min }));
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
  function fresh() {
    return {
      history: [],
      levels: {},
      points: [0, 0, 0],
      rerolls: 3,
      dry: 0,
      main: null,
      sub: null,
      divine: false,
      tasks: [],
      synergies: [],
      extra: 0,
      loot: 0,
      greed: 0,
      pack: 0,
      curse: 0,
      revived: false
    };
  }
  // 각성 전에는 가장 많이 모은 계열, 각성 후에는 나머지 두 계열 중 가까운 쪽을 안내한다.
  function goals(g) {
    if (g.sub !== null) return [];
    const groups = [0, 1, 2].filter(i => i !== g.main);
    const best = Math.max(...groups.map(i => g.points[i]));
    return groups.filter(i => g.points[i] === best);
  }
  function recommend(g, hand) {
    const groups = goals(g);
    return hand.reduce((best, h, i) => {
      if (!groups.includes(byId[h.id].group)) return best;
      return best < 0 || h.rank > hand[best].rank ? i : best;
    }, -1);
  }
  function deal(g, min = 0) {
    const hand = [],
      preferred = g.history.slice(-3).map((h) => byId[h.id].group);
    const count = g.levels.lucky ? 4 : 3;
    for (let i = 0; i < count; i++) {
      const r = Math.random(),
        floor = i === 0 ? Math.max(g.dry >= 5 ? 3 : 0, min) : min === 2 ? 2 : 0;
      const rank = Math.max(floor, r < 0.45 ? 0 : r < 0.75 ? 1 : r < 0.91 ? 2 : r < 0.98 ? 3 : r < 0.998 ? 4 : 5);
      const pool = cards.filter((c) => (g.levels[c.id] || 0) < c.max && !hand.some((h) => h.id === c.id));
      const eligible = pool.filter((c) => c.min <= rank);
      const myth = eligible.filter((c) => c.min === 5);
      const bias = eligible.filter((c) => preferred.includes(c.group) && c.group < 3);
      const options = rank === 5 && myth.length ? myth : bias.length && Math.random() < 0.28 ? bias : eligible;
      const card = options[Math.floor(Math.random() * options.length)];
      hand.push({ id: card.id, rank });
    }
    // 마지막 한 자리를 조정해 주력/보조 선택지를 보장한다. 등급과 이미 뽑힌 신화 카드는 보존한다.
    const groups = goals(g);
    if (groups.length && recommend(g, hand) < 0) {
      for (let i = hand.length - 1; i >= 0; i--) {
        const h = hand[i];
        if (h.rank === 5) continue;
        const options = cards.filter(c => groups.includes(c.group) && c.min <= h.rank && (g.levels[c.id] || 0) < c.max);
        if (!options.length) continue;
        h.id = options[Math.floor(Math.random() * options.length)].id;
        break;
      }
    }
    return hand;
  }
  function collect(g, h) {
    const card = byId[h.id],
      group = card.group;
    const copies = g.mirror ? 2 : 1;
    g.mirror = h.id === 'mirror';
    g.history.push(h);
    g.levels[h.id] = Math.min(card.max, (g.levels[h.id] || 0) + copies);
    if (group < 3) g.points[group]++;
    if (group === 3) return [];
    // 이미 보조 계열을 모아 뒀더라도 각성한 카드 한 장으로 두 변신을 함께 발동하지 않는다.
    if (g.main === null && g.points[group] >= 10) {
      g.main = group;
      return [skills[group]];
    }
    if (g.main !== null && g.sub === null && group !== g.main && g.points[group] >= 5) {
      g.sub = group;
      return [combos[g.main][group]];
    }
    if (g.sub !== null && !g.divine && g.points[g.main] >= 14 && g.points[g.sub] >= 7) {
      g.divine = true;
      return ['crown'];
    }
    return [];
  }
  function valid(g) {
    const index = (n) => n === null || [0, 1, 2].includes(n);
    const card = (h) => h && Object.hasOwn(byId, h.id) && Number.isInteger(h.rank) && h.rank >= 0 && h.rank <= 5;
    return (
      g &&
      Array.isArray(g.history) &&
      g.history.every(card) &&
      Array.isArray(g.points) &&
      g.points.length === 3 &&
      g.points.every(Number.isInteger) &&
      index(g.main) &&
      index(g.sub) &&
      g.levels &&
      Array.isArray(g.synergies) &&
      Array.isArray(g.tasks) &&
      g.tasks.every(
        (task) =>
          task &&
          ['card', 'message', 'quiz', 'machine', 'deal', 'reveal'].includes(task.type) &&
          (task.type !== 'reveal' || Object.hasOwn(effects, task.key)) &&
          (!task.hand || (Array.isArray(task.hand) && task.hand.every(card)))
      )
    );
  }
  return {
    valid,
    specials,
    onArt: (fn) => atlas.addEventListener('load', fn, { once: true }),
    night,
    initArt,
    portrait,
    bosses,
    fields,
    labels,
    ranks,
    colors,
    cards,
    byId,
    skills,
    combos,
    effects,
    fresh,
    recommend,
    deal,
    collect
  };
})();
