/*
 * 화면 규격 · 침입 경로 · 설치 슬롯
 * 모든 좌표는 월드 좌표다(단위 px). 집 그림(assets/bg/house.png, 1920x1080)의 왼쪽 위가 원점이고,
 * 월드는 그보다 좌우로 넓다(world.x0 ~ world.x1). 카메라가 좌우로 움직이고 확대·축소한다.
 * 집은 내부가 보이는 단면(인형의 집)이고, 도둑은 좌·우 마당, 지붕, 하늘, 땅속에서 들어온다.
 * 배경 아트가 바뀌면 이 파일의 숫자만 고치면 된다. (게임에서 D 키 = 좌표 오버레이)
 */
(() => {
const Y1 = 780;   // 마당 지면 = 1층 바닥
const Y2 = 580;   // 2층 바닥
const Y3 = 380;   // 다락 바닥
const YB = 950;   // 지하실 바닥
const RIDGE = { x: 960, y: 124 }, EAVE_L = { x: 380, y: 374 }, EAVE_R = { x: 1540, y: 374 };   // 지붕 눈 윗면
const SLOPE = (EAVE_L.y - RIDGE.y) / (RIDGE.x - EAVE_L.x);
const roofY = x => Math.round(RIDGE.y + Math.abs(x - RIDGE.x) * SLOPE);

window.LAYOUT = {
  W: 1920, H: 1080,                     // 화면(= 집 그림) 크기
  world: { x0: -480, x1: 2400, bottom: 1140 },
  // zoom = 처음 배율 / zooms = 🔍 버튼이 도는 배율 / anchorY = 확대·축소해도 화면 높이가 변하지 않는 y(지하실 바닥)
  view: { zoom: 0.85, zooms: [0.72, 0.85, 1], anchorY: 950 },
  groundTop: 688,                       // 눈밭 윗선(지평선)
  earth: '#3f1c14',                     // 집 그림 아래로 이어지는 땅속 색
  Y1, Y2, Y3, YB,
  wallL: 400, wallR: 1520,              // 외벽
  roof: { ridge: RIDGE, eaveL: EAVE_L, eaveR: EAVE_R },
  roofY,

  // 방 (x, w = 가로 범위 / floor = 바닥 y / top = 천장 y)
  rooms: [
    { id: 'attic',   name: '다락',   x: 520,  w: 880,  floor: Y3, top: 190, color: '#6b5240' },
    { id: 'bed',     name: '침실',   x: 400,  w: 360,  floor: Y2, top: 400, color: '#cddff3' },
    { id: 'landing', name: '2층 복도', x: 760, w: 400,  floor: Y2, top: 400, color: '#f4e6c8' },
    { id: 'play',    name: '놀이방', x: 1160, w: 360,  floor: Y2, top: 400, color: '#f7d9d3' },
    { id: 'hall',    name: '현관',   x: 400,  w: 240,  floor: Y1, top: 600, color: '#ead9bb' },
    { id: 'living',  name: '거실',   x: 640,  w: 680,  floor: Y1, top: 600, color: '#f5e4c3' },
    { id: 'kitchen', name: '부엌',   x: 1320, w: 200,  floor: Y1, top: 600, color: '#d8ead6' },
    { id: 'cellar',  name: '지하실', x: 400,  w: 1120, floor: YB, top: 800, color: '#8d8884' }
  ],

  giftTree: { x: 960, y: Y1 },          // 선물 트리 (도둑의 목표)
  santa: { x: 1140, y: Y3 },            // 산타 (다락 작업실에서 눈덩이를 던진다)
  chimney: { x: 1220, w: 70, top: 195 },
  hearth: { x: 1255, y: Y1 },
  // 굴뚝 속을 지나는 도둑을 가리는 앞판: top~roof는 지붕 위 굴뚝(불투명), roof~bottom은 집 안 기둥(반투명)
  chimneyFront: { x: 1212, w: 84, top: 172, roof: 262, bottom: 690 },
  hatchEdge: 1560,
  // 배경 그림 위에 덧그리는 빛의 위치. 배경을 새로 그리면 여기를 맞춘다. lamps = [x, y, 반지름]
  ambient: {
    moon: { x: 234, y: 185, r: 144 },     // 화면 좌표 (하늘 레이어 위)
    tree: { x: 958, top: 612, bottom: 765, half: 66 },
    eaveOffset: 32,
    lamps: [
      [957, 220, 110], [1017, 277, 60],                     // 다락 전등, 작업대 스탠드
      [487, 464, 85], [816, 470, 85], [1107, 470, 85],      // 2층 벽등
      [430, 626, 70], [862, 650, 85], [1102, 628, 80], [1495, 627, 70],   // 1층
      [1200, 657, 34], [1293, 657, 34],                     // 벽난로 선반 촛불
      [806, 843, 80], [1186, 843, 80]                       // 지하 랜턴
    ]
  },
  // 담장 (그림은 yard_fence 한 칸). 도둑은 x-18에서 올라 x+w+18로 내려온다
  fences: { L: { x: -110, w: 100, top: 690 }, R: { x: 1930, w: 100, top: 690 } },
  // 마당 소품: x = 가운데, y = 밑단, h = 높이. 걷는 길(y = Y1)보다 살짝 뒤(작은 y)나 앞(큰 y)에 둔다
  yard: [
    { key: 'fir', x: -440, y: 750, h: 270 }, { key: 'fir', x: -318, y: 742, h: 190, flip: true },
    { key: 'mailbox', x: -196, y: 774, h: 86 },
    { key: 'woodpile', x: 12, y: 768, h: 62 }, { key: 'snowman', x: 112, y: 770, h: 112 }, { key: 'sled', x: 218, y: 772, h: 42 },
    { key: 'lamp', x: 1878, y: 774, h: 198, glow: 0.84 },
    { key: 'doghouse', x: 2128, y: 770, h: 98 },
    { key: 'fir', x: 2262, y: 744, h: 200 }, { key: 'fir', x: 2372, y: 752, h: 280, flip: true },
    { key: 'drift', x: -384, y: 836, h: 40 }, { key: 'grass', x: -150, y: 838, h: 50 }, { key: 'rock', x: 196, y: 852, h: 44 },
    { key: 'log', x: 1930, y: 846, h: 42 }, { key: 'bush', x: 2300, y: 862, h: 66 }, { key: 'drift', x: 2100, y: 838, h: 34, flip: true }
  ],
  // 전경(카메라 바로 앞): 화면 좌표. 카메라가 움직이면 월드보다 빨리 밀린다. top이 있으면 y = 윗변
  fore: [
    { key: 'branch_l', x: 40, y: -80, h: 320, top: true }, { key: 'branch_r', x: 1870, y: -70, h: 340, top: true },
    { key: 'bush', x: 20, y: 1130, h: 250 }, { key: 'berry', x: 1905, y: 1118, h: 205 },
    { key: 'rock', x: -420, y: 1110, h: 240 }, { key: 'log', x: 2360, y: 1100, h: 180 }
  ],

  // 계단 · 사다리 (그리기용. 경로는 아래 approach()가 같은 좌표를 쓴다)
  stairs: {
    main:   [{ x: 875, y: Y2 }, { x: 660, y: Y1 }],     // 2층 복도 → 거실
    cellar: [{ x: 700, y: YB }, { x: 480, y: Y1 }],     // 지하실 → 현관
    hatch:  [{ x: 1760, y: Y1 }, { x: 1500, y: YB }]    // 마당 덧문 → 지하실
  },
  ladders: {
    outside: [{ x: 330, y: Y1 }, { x: 392, y: 585 }],   // 왼쪽 벽 사다리
    pipe:    [{ x: 392, y: 585 }, { x: 384, y: EAVE_L.y + 4 }],  // 사다리 위 홈통 → 처마
    attic:   [{ x: 1040, y: Y3 }, { x: 1040, y: Y2 }]   // 다락 → 2층
  },
  yardTree: { x: 1640, branchWin: { x: 1534, y: 578 }, branchRoof: { x: 1546, y: EAVE_R.y + 3 }, top: 430 },

  // 침입 지점. breach = 따는 데 걸리는 시간(초) / out = 집 바깥 방향
  entries: {
    front: { x: 400,  y: Y1,  breach: 4.0, label: '현관문',       out: -1 },
    back:  { x: 1520, y: Y1,  breach: 4.0, label: '뒷문',         out: 1 },
    winL:  { x: 400,  y: Y2,  breach: 3.2, label: '2층 왼쪽 창',   out: -1 },
    winR:  { x: 1520, y: Y2,  breach: 3.2, label: '2층 오른쪽 창', out: 1 },
    sky:   { x: 760,  y: roofY(760), breach: 3.0, label: '지붕 천창', out: -1 },
    chim:  { x: 1255, y: 198, breach: 2.5, label: '굴뚝',         out: 1 },
    hatch: { x: 1760, y: Y1,  breach: 3.5, label: '지하실 덧문',   out: 1 },
    dig:   { x: 398,  y: YB,  breach: 4.5, label: '지하실 벽(땅굴)', out: -1 }    // 두더지 도둑 전용. 설치 슬롯 없음
  },

  /*
   * 설치 슬롯. (x, y) = 설치물 기준점. tx, ty = 발동 지점(없으면 x, y).
   *   floor  바닥       : 설치물 바닥 중앙
   *   stair  계단       : 설치물 중앙
   *   climb  사다리·나무 : 설치물 중앙
   *   roof   지붕       : 지붕면 위
   *   mount  선반·벽걸이 : 설치물 바닥 중앙
   *   ceil   천장       : 설치물 윗면 중앙 (발동 지점은 그 아래 바닥)
   *   entry  문·창·굴뚝  : 침입 지점
   *   hearth 벽난로     : 벽난로 바닥
   */
  slots: [
    // ── 마당
    { id: 'O_L',  type: 'floor', x: -262, y: Y1 },      // 담 바깥 길목
    { id: 'Y_L3', type: 'floor', x: 62,   y: Y1 },
    { id: 'Y_L2', type: 'floor', x: 165,  y: Y1 },
    { id: 'Y_L1', type: 'floor', x: 268,  y: Y1 },
    { id: 'Y_R1', type: 'floor', x: 1590, y: Y1 },
    { id: 'Y_R2', type: 'floor', x: 1690, y: Y1 },
    { id: 'Y_R3', type: 'floor', x: 1838, y: Y1 },
    { id: 'O_R',  type: 'floor', x: 2210, y: Y1 },
    { id: 'C_L',  type: 'climb', x: 361,  y: 682 },
    { id: 'C_R',  type: 'climb', x: 1640, y: 680 },
    // ── 지붕
    { id: 'R_L',  type: 'roof',  x: 560,  y: roofY(560) },
    { id: 'R_R',  type: 'roof',  x: 1420, y: roofY(1420) },
    // ── 침입 지점
    { id: 'E_front', type: 'entry', entry: 'front', x: 400,  y: Y1 },
    { id: 'E_back',  type: 'entry', entry: 'back',  x: 1520, y: Y1 },
    { id: 'E_winL',  type: 'entry', entry: 'winL',  x: 400,  y: Y2 },
    { id: 'E_winR',  type: 'entry', entry: 'winR',  x: 1520, y: Y2 },
    { id: 'E_sky',   type: 'entry', entry: 'sky',   x: 760,  y: roofY(760) },
    { id: 'E_chim',  type: 'entry', entry: 'chim',  x: 1255, y: 198 },
    { id: 'E_hatch', type: 'entry', entry: 'hatch', x: 1760, y: Y1 },
    { id: 'HEARTH',  type: 'hearth', x: 1255, y: Y1 },
    // ── 새총 선반
    { id: 'M_wallL',  type: 'mount', x: 386,  y: 520 },
    { id: 'M_wallR',  type: 'mount', x: 1534, y: 520 },
    { id: 'M_ridge',  type: 'mount', x: RIDGE.x, y: RIDGE.y },
    { id: 'M_attic',  type: 'mount', x: 900,  y: 300 },
    { id: 'M_land',   type: 'mount', x: 1000, y: 470 },
    { id: 'M_living', type: 'mount', x: 800,  y: 660 },
    { id: 'M_kit',    type: 'mount', x: 1420, y: 670 },
    { id: 'M_cellar', type: 'mount', x: 1000, y: 860 },
    // ── 다락
    { id: 'F_A1', type: 'floor', x: 860,  y: Y3 },
    { id: 'F_A2', type: 'floor', x: 960,  y: Y3 },
    { id: 'A_LAD', type: 'climb', x: 1040, y: 480 },
    // ── 2층
    { id: 'F_B1', type: 'floor', x: 510,  y: Y2 },
    { id: 'F_B2', type: 'floor', x: 650,  y: Y2 },
    { id: 'F_U1', type: 'floor', x: 820,  y: Y2 },
    { id: 'F_U2', type: 'floor', x: 975,  y: Y2 },
    { id: 'F_P1', type: 'floor', x: 1290, y: Y2 },
    { id: 'F_P2', type: 'floor', x: 1420, y: Y2 },
    { id: 'T_bed',  type: 'ceil', x: 760,  y: 404, tx: 760,  ty: Y2 },
    { id: 'T_play', type: 'ceil', x: 1160, y: 404, tx: 1160, ty: Y2 },
    { id: 'S_main', type: 'stair', x: 768, y: 680 },
    // ── 1층
    { id: 'F_H1', type: 'floor', x: 565,  y: Y1 },
    { id: 'F_L1', type: 'floor', x: 745,  y: Y1 },
    { id: 'F_L2', type: 'floor', x: 840,  y: Y1 },
    { id: 'F_L3', type: 'floor', x: 1080, y: Y1 },
    { id: 'F_L4', type: 'floor', x: 1170, y: Y1 },
    { id: 'F_K1', type: 'floor', x: 1430, y: Y1 },
    { id: 'T_front', type: 'ceil', x: 445,  y: 604, tx: 445,  ty: Y1 },
    { id: 'T_hall',  type: 'ceil', x: 640,  y: 604, tx: 640,  ty: Y1 },
    { id: 'T_kit',   type: 'ceil', x: 1320, y: 604, tx: 1320, ty: Y1 },
    { id: 'T_back',  type: 'ceil', x: 1480, y: 604, tx: 1480, ty: Y1 },
    // ── 지하실
    { id: 'S_hatch',  type: 'stair', x: 1630, y: 865 },
    { id: 'F_C1', type: 'floor', x: 1400, y: YB },
    { id: 'F_C2', type: 'floor', x: 1270, y: YB },
    { id: 'F_C3', type: 'floor', x: 1130, y: YB },
    { id: 'F_C4', type: 'floor', x: 940,  y: YB },
    { id: 'F_C5', type: 'floor', x: 810,  y: YB },
    { id: 'T_cellar', type: 'ceil', x: 1040, y: 804, tx: 1040, ty: YB },
    { id: 'S_cellar', type: 'stair', x: 590, y: 865 }
  ]
};

/*
 * 경로. 각 점의 mode = 그 점까지 이동하는 방식.
 *   walk 걷기 | stairs 실내 계단 | ladder 실내 사다리 | climb 바깥 오르기 | roof 지붕·나뭇가지 | fence 담 넘기 | drop 떨어져 들어감
 *   fly 풍선으로 날기 | dig 눈 밑으로 파고들기(눈 더미만 보임) | burrow 땅속(보이지 않음)
 * breach = 도착하면 그 침입 지점을 따야 한다 / steal = 선물을 집는다 / hearth = 벽난로 바닥
 */
const P = (x, y, mode, extra) => Object.assign({ x, y, mode }, extra);

// 마당에 내려선 뒤부터 트리까지
window.approach = function (side, target) {
  const toTreeL = [P(915, Y1, 'walk', { steal: true })];
  const toTreeR = [P(1005, Y1, 'walk', { steal: true })];
  const downMain = [P(875, Y2, 'walk'), P(660, Y1, 'stairs'), ...toTreeL];
  const ladder = [P(330, Y1, 'walk'), P(392, 585, 'climb')];
  const eaveL = [...ladder, P(384, EAVE_L.y + 4, 'climb')];
  const trunk = y => [P(1640, Y1, 'walk'), P(1640, y, 'climb')];
  const eaveR = [...trunk(430), P(1546, EAVE_R.y + 3, 'roof')];
  const skyIn = [P(760, Y3, 'drop'), P(1040, Y3, 'walk'), P(1040, Y2, 'ladder'), ...downMain];
  const chimIn = [P(1255, 198, 'drop'), P(1255, Y1, 'drop', { hearth: true }), ...toTreeR];
  switch (target) {
    case 'front': return side === 'L' ? [P(378, Y1, 'walk', { breach: 'front' }), ...toTreeL] : null;
    case 'back':  return side === 'R' ? [P(1542, Y1, 'walk', { breach: 'back' }), ...toTreeR] : null;
    case 'hatch': return side === 'R' ? [P(1760, Y1, 'walk', { breach: 'hatch' }), P(1500, YB, 'stairs'), P(700, YB, 'walk'), P(480, Y1, 'stairs'), ...toTreeL] : null;
    case 'winL':  return side === 'L' ? [P(330, Y1, 'walk'), P(392, 585, 'climb', { breach: 'winL' }), P(440, Y2, 'walk'), ...downMain] : null;
    case 'winR':  return side === 'R' ? [...trunk(572), P(1534, 578, 'roof', { breach: 'winR' }), P(1480, Y2, 'walk'), ...downMain] : null;
    case 'sky':
      return side === 'L'
        ? [...eaveL, P(735, roofY(735), 'roof', { breach: 'sky' }), ...skyIn]
        : [...eaveR, P(RIDGE.x, RIDGE.y, 'roof'), P(790, roofY(790), 'roof', { breach: 'sky' }), ...skyIn];
    case 'chim':
      return side === 'R'
        ? [...eaveR, P(1310, roofY(1310), 'roof', { breach: 'chim' }), ...chimIn]
        : [...eaveL, P(RIDGE.x, RIDGE.y, 'roof'), P(1200, roofY(1200), 'roof', { breach: 'chim' }), ...chimIn];
    case 'dig':   // 지하실 왼쪽 벽을 뚫고 들어와 지하 계단으로 올라간다
      return side === 'L' ? [P(350, Y1, 'dig'), P(398, YB, 'burrow', { breach: 'dig' }), P(446, YB, 'walk'), P(700, YB, 'walk'), P(480, Y1, 'stairs'), ...toTreeL] : null;
  }
  return null;
};

const fenceLegs = side => {
  const F = window.LAYOUT.fences[side], left = side === 'L';
  return [P(left ? F.x - 18 : F.x + F.w + 18, Y1, 'walk'), P(F.x + F.w / 2, F.top, 'fence'), P(left ? F.x + F.w + 18 : F.x - 18, Y1, 'fence')];
};
// 마당의 x 지점에 떨어진 도둑이 다시 접근하는 길 (담 바깥이면 담부터 넘는다)
window.routeFrom = function (x, side, target) {
  const F = window.LAYOUT.fences[side], rest = window.approach(side, target);
  if (!rest) return null;
  const outside = side === 'L' ? x < F.x + F.w / 2 : x > F.x + F.w / 2;
  return [P(x, Y1, 'walk'), ...(outside ? fenceLegs(side) : []), ...rest];
};

// 월드 밖 → 담 넘기 → approach().  풍선 도둑은 하늘로, 두더지 도둑은 눈 밑으로 온다
window.buildRoute = function (side, target, type) {
  const L = window.LAYOUT, F = L.fences[side], left = side === 'L';
  const edge = left ? L.world.x0 - 70 : L.world.x1 + 70;
  const rest = window.approach(side, target);
  if (type === 'balloon') {
    const i = rest.findIndex(p => p.breach), b = rest[i];
    return [P(edge, b.y < 300 ? 185 : 300, 'fly'), P(b.x, b.y, 'fly', { breach: b.breach }), ...rest.slice(i + 1)];
  }
  if (target === 'dig') return [P(edge, Y1, 'walk'), P(left ? F.x - 70 : F.x + F.w + 70, Y1, 'walk'), ...rest];
  return [P(edge, Y1, 'walk'), ...fenceLegs(side), ...rest];
};

// 목표별 출발 방향 (null = 양쪽 모두 가능)
window.TARGET_SIDE = { front: 'L', winL: 'L', back: 'R', winR: 'R', hatch: 'R', sky: null, chim: null, dig: 'L' };
})();
