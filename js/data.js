/* 방어 도구 · 도둑 · 퀴즈 데이터 */

// slots: 설치 가능한 슬롯 종류 / permanent: false면 그 밤이 끝날 때 사라진다
// from: 연구할 수 있게 되는 밤 / research: 연구비(0이면 처음부터 쓸 수 있다) / cat: 하단 카드의 탭
// 설치한 뒤에는 눌러서 키운다: ★ → ★★ 강화(up: 비용 · 바뀌는 능력치 · tip 한 줄) → 진화(evo: 아래 「진화형」의 키)
window.DEFENSES = {
  wall:   { name: '선물 방어벽', cost: 40, slots: ['floor'], permanent: true, desc: '길을 막아요. 도둑이 부수는 동안 시간을 벌 수 있어요', hp: 140, from: 1, research: 0, cat: 'block',
    up: { cost: 30, hp: 220, tip: '더 튼튼해져요' }, evo: 'thorn' },
  oil:    { name: '기름', cost: 15, slots: ['floor', 'stair', 'climb', 'roof'], permanent: false, desc: '밟으면 미끄러져요. 계단·사다리·지붕에서는 굴러떨어져요 · 이번 밤만', dmg: 9, stun: 1.5, from: 1, research: 0, cat: 'trap' },
  lock:   { name: '자물쇠', cost: 25, slots: ['entry'], permanent: true, desc: '문·창·굴뚝을 따는 시간이 2배로 늘어요', mult: 2, from: 1, research: 0, cat: 'block',
    up: { cost: 20, mult: 2.6, tip: '따는 시간이 더 길어져요' }, evo: 'bell' },
  sling:  { name: '자동 새총', cost: 60, slots: ['mount'], permanent: true, desc: '사거리 안의 도둑에게 눈덩이를 계속 쏴요', range: 340, rate: 1.0, dmg: 6, from: 2, research: 50, cat: 'attack',
    up: { cost: 45, rate: 0.75, dmg: 8, tip: '더 빨리, 더 세게 쏴요' }, evo: 'cannon' },
  glue:   { name: '끈끈이', cost: 20, slots: ['floor'], permanent: false, desc: '발이 붙어 한동안 꼼짝 못 해요 · 이번 밤만', hold: 2.8, from: 2, research: 30, cat: 'block' },
  bucket: { name: '눈 양동이', cost: 40, slots: ['ceil'], permanent: true, desc: '아래로 지나가면 눈을 쏟아 눈사람으로 만들어요', cd: 6, dmg: 12, stun: 2.2, from: 3, research: 45, cat: 'trap',
    up: { cost: 30, cd: 4.4, dmg: 15, tip: '더 빨리 다시 채워져요' }, evo: 'icebucket' },
  cookie: { name: '쿠키 접시', cost: 25, slots: ['floor'], permanent: false, desc: '도둑이 멈춰 서서 쿠키를 먹어요 · 3명까지 · 이번 밤만', eat: 3.4, uses: 3, from: 4, research: 40, cat: 'block' },
  jack:   { name: '깜짝 상자', cost: 45, slots: ['floor'], permanent: true, desc: '밟으면 튀어나와 도둑을 뒤로 날려요', cd: 5, dmg: 12, back: 240, from: 5, research: 60, cat: 'trap',
    up: { cost: 35, cd: 3.6, dmg: 15, back: 280, tip: '더 자주, 더 멀리 날려요' }, evo: 'popbox' },
  glove:  { name: '스프링 장갑', cost: 50, slots: ['entry'], permanent: true, desc: '문·창을 따는 도둑을 한 방에 날려요', cd: 4.5, dmg: 16, back: 230, from: 6, research: 70, cat: 'attack',
    up: { cost: 40, cd: 3.2, dmg: 20, tip: '더 빨리 다시 튀어나와요' }, evo: 'bigglove' },
  fire:   { name: '벽난로 불', cost: 35, slots: ['hearth'], permanent: false, desc: '굴뚝으로 내려온 도둑이 도로 솟구쳐요 · 이번 밤만', dmg: 22, from: 7, research: 50, cat: 'attack' },
  nut:    { name: '호두까기 병정', cost: 70, slots: ['floor'], permanent: true, desc: '가까이 온 도둑을 망치로 쾅! 쉬지 않고 지켜요', rate: 1.7, dmg: 9, reach: 66, stun: 0.5, from: 8, research: 80, cat: 'attack',
    up: { cost: 50, rate: 1.4, dmg: 12, tip: '더 빨리, 더 세게 쳐요' }, evo: 'captain' },
  fan:    { name: '눈보라 선풍기', cost: 55, slots: ['mount'], permanent: true, desc: '찬 바람 속의 도둑은 절반 속도로 느려져요', range: 250, slow: 0.5, from: 10, research: 90, cat: 'block',
    up: { cost: 40, range: 310, slow: 0.6, tip: '바람이 더 멀리, 더 세게 불어요' }, evo: 'feather' },
  decoy:  { name: '가짜 선물', cost: 45, slots: ['floor'], permanent: false, desc: '도둑 하나가 속아서 들고 돌아가요 · 이번 밤만', from: 12, research: 80, cat: 'trap' },
  train:  { name: '장난감 기차', cost: 80, slots: ['floor'], permanent: true, desc: '밟으면 기차가 달려 나가 그 층의 도둑을 밀어내요', cd: 7, dmg: 8, push: 230, reach: 320, from: 14, research: 110, cat: 'trap',
    up: { cost: 55, cd: 5.2, dmg: 11, tip: '더 빨리 다시 출발해요' }, evo: 'express' },
  swing:  { name: '석탄 양말', cost: 50, slots: ['stair', 'climb'], permanent: true, desc: '계단·사다리를 오르는 도둑을 쳐서 떨어뜨려요', cd: 6, dmg: 12, from: 15, research: 90, cat: 'attack',
    up: { cost: 35, cd: 4.4, dmg: 15, tip: '더 빨리 되돌아와요' } },
  marble: { name: '구슬 주머니', cost: 45, slots: ['ceil'], permanent: true, desc: '아래로 지나가면 구슬을 쏟아 주변 도둑이 모두 미끄러져요', cd: 8, dmg: 8, stun: 1.7, splash: 110, from: 19, research: 100, cat: 'trap',
    up: { cost: 35, cd: 6, splash: 140, tip: '더 넓게, 더 자주 쏟아요' } },
  bauble: { name: '장식 방울', cost: 50, slots: ['floor'], permanent: true, desc: '밟으면 아야! 한동안 절뚝거리며 느려져요', dmg: 7, limp: 4, limpK: 0.5, again: 6, from: 17, research: 100, cat: 'trap',
    up: { cost: 35, dmg: 10, limp: 5.5, tip: '더 아프고, 더 오래 절뚝거려요' } },
  frost:  { name: '눈꽃 봉인', cost: 45, slots: ['entry'], permanent: true, desc: '문·창을 따던 도둑이 꽁꽁 얼어요. 언 동안은 더 아파해요', cd: 5, hold: 2.8, dmg: 6, weak: 1.5, again: 9, from: 21, research: 110, cat: 'block',
    up: { cost: 35, cd: 4, hold: 3.6, tip: '더 오래 얼려요' } },
  lantern: { name: '그림자 등불', cost: 60, slots: ['mount'], permanent: true, desc: '커다란 그림자에 놀란 도둑이 뒷걸음질 쳐요', range: 230, scare: 1.5, back: 260, again: 9, from: 25, research: 120, cat: 'block',
    up: { cost: 40, range: 290, again: 7, tip: '더 멀리, 더 자주 놀라게 해요' } },
  // 진화형: 카드로 설치하지 않고, ★★인 바탕 도구(of)를 눌러 진화시킨다. from = 진화 연구가 열리는 밤 / research = 연구비(종류마다 한 번) / cost = 하나를 진화시키는 값
  // like = 동작을 그대로 따르는 바탕 도구 / emb = 전용 그림(def_키)이 없을 때 바탕 그림 위에 붙이는 표시
  cannon:    { name: '눈덩이 대포', of: 'sling', cost: 60, slots: ['mount'], permanent: true, desc: '큰 눈덩이로 여럿을 한꺼번에 맞혀요', range: 430, rate: 2.0, dmg: 18, splash: 95, from: 16, research: 150, cat: 'attack' },
  thorn:     { name: '가시 리본 벽', of: 'wall', like: 'wall', emb: '🌿', cost: 50, slots: ['floor'], permanent: true, desc: '부수려는 도둑이 가시에 찔려요', hp: 300, thorn: 7, from: 18, research: 120, cat: 'block' },
  icebucket: { name: '얼음물 양동이', of: 'bucket', like: 'bucket', emb: '🧊', cost: 45, slots: ['ceil'], permanent: true, desc: '아래의 도둑들이 한꺼번에 꽁꽁 얼어요', cd: 4.4, dmg: 20, stun: 3.6, splash: 80, from: 20, research: 130, cat: 'trap' },
  popbox:    { name: '폭죽 상자', of: 'jack', like: 'jack', emb: '🎆', cost: 50, slots: ['floor'], permanent: true, desc: '폭죽이 세 번 터지며 범위가 넓어져요. 연막 속 도둑도 드러내고 날려요', cd: 3.6, dmg: 20, back: 300, splash: 175, from: 14, research: 140, cat: 'trap' },
  bell:      { name: '경보 자물쇠', of: 'lock', like: 'lock', emb: '🔔', cost: 40, slots: ['entry'], permanent: true, desc: '따는 동안 종이 울려 도둑이 깜짝 놀라요', mult: 3, bell: 2.2, from: 24, research: 120, cat: 'block' },
  captain:   { name: '병정 대장', of: 'nut', like: 'nut', emb: '👑', cost: 70, slots: ['floor'], permanent: true, desc: '큰 망치로 가까운 도둑을 모두 쳐요', rate: 1.4, dmg: 15, reach: 84, stun: 0.6, area: true, from: 26, research: 170, cat: 'attack' },
  bigglove:  { name: '왕주먹 장갑', of: 'glove', like: 'glove', emb: '💥', cost: 55, slots: ['entry'], permanent: true, desc: '문·창 앞에 몰린 도둑을 모두 멀리 날려요', cd: 3.2, dmg: 30, back: 330, all: 80, from: 22, research: 140, cat: 'attack' },
  feather:   { name: '깃털 선풍기', of: 'fan', like: 'fan', emb: '🪶', cost: 55, slots: ['mount'], permanent: true, desc: '바람 속 도둑이 재채기하느라 자꾸 멈춰요', range: 330, slow: 0.6, sneeze: 3.4, stun: 0.8, from: 28, research: 150, cat: 'block' },
  express:   { name: '급행 기차', of: 'train', like: 'train', emb: '💨', cost: 70, slots: ['floor'], permanent: true, desc: '두 열차가 양쪽으로 출발해 같은 층을 훑어요. 전조등으로 은신을 밝히고 도둑을 밀어내요', cd: 5.2, dmg: 18, push: 320, reach: 3000, speed: 760, from: 20, research: 180, cat: 'trap' }
};
window.DEFENSE_ORDER = ['wall', 'oil', 'lock', 'sling', 'glue', 'bucket', 'cookie', 'jack', 'glove', 'fire', 'nut', 'fan', 'decoy', 'train', 'swing', 'bauble', 'marble', 'frost', 'lantern'];      // 하단 카드에 놓이는 순서 (진화형은 카드가 없다)
// 하단 카드 탭
window.DEF_CATS = [
  { id: 'block',  icon: '🧱', name: '막기' },      // 길을 막거나 늦춘다
  { id: 'trap',   icon: '🪤', name: '함정' },      // 밟거나 건드리면 발동
  { id: 'attack', icon: '🎯', name: '공격' }       // 도둑을 쏘거나 때린다
  // 탭 하나에 카드는 7장까지 (그보다 많으면 태블릿에서 도구 모음이 화면 폭을 넘어 줄어든다)
];
window.SLOT_NAMES = { floor: '바닥', stair: '계단', climb: '사다리·나무', roof: '지붕', mount: '벽 선반', ceil: '천장', entry: '문·창·굴뚝', hearth: '벽난로' };

// 산타 강화: 단계마다 cost[단계]를 내고 올린다. from = 살 수 있게 되는 밤
// element가 있으면 눈덩이의 속성이다. 한 번에 하나만 쓸 수 있고 언제든 바꿀 수 있다.
window.SANTA_UP = {
  power: { icon: '💪', name: '묵직한 눈덩이', desc: '눈덩이 공격력 +3', cost: [40, 70, 110, 160, 220, 300], from: 1 },
  speed: { icon: '⚡', name: '빠른 손놀림', desc: '던지는 간격 15% 단축', cost: [50, 90, 140, 200, 270], from: 2 },
  ice:   { icon: '❄️', name: '얼음 눈덩이', desc: '맞은 도둑이 느려져요', cost: [90, 150, 230], from: 4, element: 'ice',
    slow: 0.5, time: [2.5, 3.5, 4.5], radius: [0, 70, 105], freeze: [0, 0, 0.7],
    steps: ['맞은 도둑이 2.5초 동안 절반 속도로 느려져요', '주변 도둑까지 3.5초 동안 느려져요', '더 넓게 4.5초 동안 느려지고, 맞은 도둑은 잠깐 꽁꽁 얼어요'] },
  fire:  { icon: '🔥', name: '불꽃 눈덩이', desc: '불이 붙어 계속 피해를 입어요', cost: [110, 180, 260], from: 8, element: 'fire',
    burn: [4, 7, 10], time: 3, radius: [55, 80, 105],
    steps: ['맞은 자리 주변에 불이 붙어 3초 동안 피해를 입어요. 풍선은 한 번에 터져요', '불이 더 넓게 번지고 더 뜨거워져요', '불이 아주 넓게 번지고 가장 뜨거워져요'] },
  // 자동 던지기: 손으로 던지는 것과 따로, every[단계]초마다 산타가 알아서 던진다 (빠른 손놀림 1단계마다 7%씩 빨라진다)
  auto:  { icon: '🤖', name: '자동 던지기', desc: '산타가 알아서 눈덩이를 던져요', cost: [220, 300, 400], from: 20, every: [1.2, 0.9, 0.7],
    steps: ['산타가 가장 위험한 도둑에게 알아서 눈덩이를 던져요', '알아서 던지는 간격이 짧아져요', '알아서 던지는 간격이 더 짧아져요'] }
};
// 산타 분신술: 퀴즈를 연달아 need 번 맞히면 하나 생기는 숨은 보상. 밤에 쓰면 time 초 동안 분신이 every 초마다 함께 던진다
window.CLONE = { need: 2, max: 2, time: 20, every: 0.45 };

// 난이도. hp·count·speed = 도둑의 체력·수·속도 배율 / gap = 등장 간격 배율 / ramp = 밤마다 어려워지는 빠르기
// boss = 두목·대왕의 체력 배율 / minions = 도둑 대왕이 한 번에 부르는 부하 수 / shield = 방패 두목의 방패가 버티는 횟수 / score = 점수 배율
window.LAST_NIGHT = 30;
window.MODES = {
  easy: { name: '쉬움',   icon: '🌙', cookies: 170, gifts: 10, hp: 1,    count: 1,    speed: 1,    gap: 1,    ramp: 0.5,  boss: 0.8, minions: 3, shield: 6, score: 1,   reward: 1 },
  hard: { name: '어려움', icon: '🔥', cookies: 140, gifts: 8,  hp: 1.3,  count: 1.25, speed: 1.08, gap: 0.85, ramp: 0.85, boss: 1,   minions: 5, shield: 9, score: 1.5, reward: 0.6 }
};
// 쿠키 수입: 밤을 넘기면 base + step × 밤. 도둑이 떨어뜨리는 쿠키는 TAPER 구간(밤 a → b) 동안 1배에서 모드의 reward 배로 서서히 줄어든다
// (어려움은 도둑이 많아 쿠키가 남아돌았다: 23번째 밤쯤 살 것이 없어지고 6천 개가 남던 것을, 마지막 밤에 다 사게 맞췄다)
window.NIGHT_BONUS = { base: 20, step: 5 };
window.REWARD_TAPER = [10, 20];
window.MID_FROM = 6;                                   // 이 밤부터 밤마다 중간보스가 한 명씩 나온다
// 점수: 쫓아낸 도둑(보상 × oust) + 벌어들인 쿠키(× cookie) + 퀴즈 정답 + 밤 넘기기 + 끝까지 지킨 선물
// 모두가 함께 쓰는 랭킹 서버(rank-server/). 배포본이 한 판 끝날 때마다 한 번 묻는다. 비우면 기기에만 저장한다.
window.RANK_API = 'https://santa-rank.pages.dev/api/rank';
window.SCORE = { oust: 10, cookie: 1, quiz: 300, night: 100, nightStep: 20, win: 2000, gift: 300 };

// speed: 걷는 속도(px/s) / climb: 오르는 속도 / wallDps: 방어벽 부수는 힘 / from: 등장하는 밤 / weight: 등장 비율(0이면 특별한 밤에만)
// targets: [침입 지점, 그 지점을 노리기 시작하는 밤] / intro: 밤 안내 모달에서 그림과 함께 보여 주는 설명
// boss: 'mid' = 중간보스, 'final' = 최종 보스. tough = 금방 털고 일어나고 가짜 선물에 속지 않는다
window.THIEVES = {
  sneak:   { name: '좀도둑',   hp: 30, speed: 90,  climb: 65,  reward: 8,  size: 1.0,  from: 1, weight: 5,   body: '#3f4a63', cap: '#2b3350', targets: [['front', 1], ['back', 1], ['hatch', 4]], intro: '현관문과 뒷문으로 살금살금 들어와요' },
  runner:  { name: '날쌘돌이', hp: 18, speed: 160, climb: 65,  reward: 8,  size: 1.02, from: 2, weight: 2.5, body: '#a8442f', cap: '#d9603f', targets: [['front', 1], ['back', 1], ['hatch', 6]], intro: '아주 빨라요. 끈끈이와 방어벽으로 발을 묶으세요' },
  climber: { name: '담쟁이',   hp: 28, speed: 95,  climb: 115, reward: 10, size: 0.95, from: 3, weight: 3.5, body: '#2f6b4f', cap: '#3f8f69', targets: [['winL', 1], ['winR', 1], ['sky', 8]], intro: '사다리와 나무로 2층 창을 노려요. 오르는 중에 맞히면 떨어져요' },
  bruiser: { name: '덩치',     hp: 95, speed: 55,  climb: 40,  reward: 18, size: 1.28, from: 5, weight: 1.6, body: '#5a3d6b', cap: '#7a559a', wallDps: 30, targets: [['front', 1], ['back', 1]], intro: '느리지만 튼튼하고 방어벽을 잘 부숴요' },
  chimney: { name: '굴뚝털이', hp: 34, speed: 100, climb: 125, reward: 14, size: 0.95, from: 7, weight: 2,   body: '#2b2b2b', cap: '#c9a227', targets: [['chim', 1], ['sky', 9]], intro: '지붕을 타고 굴뚝으로 들어와요. 벽난로 불이 특효약!' },
  balloon: { name: '풍선 도둑', hp: 26, speed: 95,  climb: 100, fly: 72, reward: 14, size: 0.95, from: 10, weight: 1.8, body: '#2f6b78', cap: '#7a4a2a', targets: [['winL', 1], ['winR', 1], ['sky', 12]], intro: '풍선을 타고 창문으로 날아와요. 눈덩이로 풍선을 터뜨리세요' },
  digger:  { name: '두더지 도둑', hp: 40, speed: 80, climb: 60,  dig: 62, reward: 16, size: 1.0,  from: 13, weight: 1.5, body: '#c9a227', cap: '#e2b21f', targets: [['dig', 1]], intro: '눈 밑으로 파고들어 지하실 벽을 뚫어요. 움직이는 눈 더미를 맞히세요' },
  // 중간보스 (6번째 밤부터 밤마다 한 명)
  boss:    { name: '대장 도둑', hp: 150, speed: 50, climb: 40,  reward: 60, size: 1.5,  from: 6, weight: 0, boss: 'mid', body: '#1f3a3d', cap: '#1a1a1a', wallDps: 45, steals: 3, tough: true,
    targets: [['front', 1], ['back', 1]], intro: '아주 튼튼하고 방어벽을 금방 부숴요. 선물 3개를 한 번에 훔쳐요' },
  ninja:   { name: '그림자 두목', hp: 100, speed: 105, climb: 125, reward: 70, size: 1.12, from: 9, weight: 0, boss: 'mid', body: '#1c2748', cap: '#f3f3f3', steals: 2, tough: true, cloak: [4.5, 1.7], manualOnly: true,
    targets: [['winL', 1], ['winR', 1], ['front', 1], ['back', 1]], intro: '실루엣을 직접 눌러 맞히세요. 폭죽 상자와 급행 기차도 연막 속 두목을 잡을 수 있어요' },
  shield:  { name: '방패 두목', hp: 125, speed: 62, climb: 45,  reward: 80, size: 1.36, from: 12, weight: 0, boss: 'mid', body: '#59683a', cap: '#9aa3ad', wallDps: 36, steals: 2, tough: true, shield: true,
    targets: [['front', 1], ['back', 1], ['hatch', 1]], intro: '방패가 새총·대포·병정의 공격을 모두 튕겨 내요. 산타의 눈덩이만 통해요' },
  // 최종 보스 (마지막 밤)
  king:    { name: '도둑 대왕', hp: 520, speed: 40, climb: 30,  reward: 300, size: 2.2, from: 30, weight: 0, boss: 'final', body: '#5b1420', cap: '#e2b21f', wallDps: 90, steals: 5, tough: true,
    targets: [['front', 1], ['back', 1]], intro: '체력이 깎일 때마다 부하를 불러요. 쫓아내면 승리!' }
};
window.MID_BOSSES = ['boss', 'ninja', 'shield'];
// 밤마다 바뀌는 조건
window.NIGHTS = {
  storm: { icon: '🌨️', name: '눈보라의 밤', desc: '새총과 대포의 사거리가 줄어요' },
  dark:  { icon: '🔦', name: '정전의 밤', desc: '집이 캄캄해요. 마우스가 손전등이에요', touch: '집이 캄캄해요. 누른 곳이 손전등처럼 밝아져요' },
  final: { icon: '👑', name: '최후의 밤', desc: '도둑 대왕이 직접 나타나요. 끝까지 지키면 승리!' }
};
window.nightKind = n => n >= window.LAST_NIGHT ? 'final' : n % 5 === 4 ? 'storm' : (n % 5 === 2 && n >= 7) ? 'dark' : null;

// a = 정답 (c 배열의 인덱스). 보기는 출제할 때 섞는다.
window.QUIZ = [
  {
    q: "'X-mas'의 X는 어디에서 왔을까요?",
    c: ["그리스어 '그리스도(Χριστός)'의 첫 글자", '로마 숫자 10', '십자가 모양', "'eXtra holiday'의 줄임말"],
    a: 0,
    why: "그리스어로 그리스도를 뜻하는 Χριστός의 첫 글자 Χ(키)예요. 수백 년 전부터 써 온 약자랍니다."
  },
  {
    q: '산타클로스의 모델이 된 실존 인물은 누구일까요?',
    c: ['성 니콜라스', '성 발렌티누스', '성 패트릭', '성 프란치스코'],
    a: 0,
    why: '4세기 미라(오늘날 튀르키예)의 주교 성 니콜라스예요. 남몰래 가난한 이들을 도운 것으로 유명해요.'
  },
  {
    q: "'산타클로스'라는 이름은 어느 나라 말 '신터클라스'에서 왔을까요?",
    c: ['네덜란드', '핀란드', '러시아', '이탈리아'],
    a: 0,
    why: "네덜란드어 Sinterklaas(성 니콜라스)가 미국으로 건너가 Santa Claus가 되었어요."
  },
  {
    q: '루돌프까지 합치면 산타의 썰매를 끄는 순록은 모두 몇 마리일까요?',
    c: ['9마리', '7마리', '8마리', '12마리'],
    a: 0,
    why: '대셔, 댄서, 프랜서, 빅슨, 코멧, 큐피드, 도너, 블리첸 8마리에 루돌프를 더해 9마리예요.'
  },
  {
    q: '빨간 코 순록 루돌프는 어디에서 처음 등장했을까요?',
    c: ['1939년 미국 백화점의 홍보용 동화책', '그림 형제의 동화집', '1823년에 발표된 시', '디즈니 단편 애니메이션'],
    a: 0,
    why: '1939년 몽고메리 워드 백화점 직원 로버트 메이가 손님에게 나눠 줄 동화책으로 만들었어요.'
  },
  {
    q: '집 안에 크리스마스 트리를 장식하는 풍습이 시작된 곳으로 알려진 나라는?',
    c: ['독일', '미국', '프랑스', '노르웨이'],
    a: 0,
    why: '16세기 독일 지역에서 시작해 19세기에 영국과 미국으로 널리 퍼졌어요.'
  },
  {
    q: '일본에서 크리스마스에 즐겨 먹는 것으로 유명한 음식은?',
    c: ['프라이드치킨', '초밥', '라멘', '오코노미야키'],
    a: 0,
    why: '1970년대 KFC의 크리스마스 광고가 크게 성공하면서 생긴 풍습이에요.'
  },
  {
    q: '호주의 크리스마스는 어느 계절일까요?',
    c: ['여름', '겨울', '봄', '가을'],
    a: 0,
    why: '남반구라서 12월이 한여름이에요. 해변에서 크리스마스를 보내기도 해요.'
  },
  {
    q: "12월 26일 '박싱 데이'의 '박스'는 무엇을 뜻한다고 알려져 있을까요?",
    c: ['이웃과 일꾼에게 주던 선물 상자', '권투 경기', '선물 포장을 버리는 상자', '상자 모양 케이크'],
    a: 0,
    why: '일꾼이나 어려운 이웃에게 상자에 선물과 돈을 담아 주던 영국의 풍습에서 왔다고 해요.'
  },
  {
    q: '크리스마스 장식에 쓰는 포인세티아의 원산지는 어느 나라일까요?',
    c: ['멕시코', '네덜란드', '캐나다', '이집트'],
    a: 0,
    why: '포인세티아의 빨간 부분은 꽃을 둘러싼 잎인 포엽이에요. 진짜 꽃은 가운데에 작게 피어요.'
  },
  {
    q: "캐럴 '고요한 밤 거룩한 밤'이 처음 불린 나라는?",
    c: ['오스트리아', '영국', '미국', '이탈리아'],
    a: 0,
    why: '1818년 오스트리아 오베른도르프의 작은 성당에서 처음 불렸어요.'
  },
  {
    q: '해마다 크리스마스이브에 산타의 위치를 추적해 알려 주는 곳은?',
    c: ['북미항공우주방위사령부(NORAD)', '미국 항공우주국(NASA)', '국제연합(UN)', '세계기상기구(WMO)'],
    a: 0,
    why: '1955년 잘못 걸려 온 어린이의 전화 한 통에서 시작된 전통이에요.'
  },
  {
    q: "핀란드의 '산타클로스 마을'이 있는 도시는?",
    c: ['로바니에미', '헬싱키', '오슬로', '레이캬비크'],
    a: 0,
    why: '북극권에 걸쳐 있는 라플란드의 도시 로바니에미예요.'
  },
  {
    q: '지팡이 사탕(캔디케인)의 모양은 무엇을 본떴다고 전해질까요?',
    c: ['양치기의 지팡이', '산타의 썰매 날', '순록의 뿔', '알파벳 J'],
    a: 0,
    why: '아기 예수를 찾아온 양치기의 지팡이를 본떴다는 이야기가 전해져요.'
  },
  {
    q: '벽난로에 양말을 거는 풍습은 어떤 이야기에서 왔다고 전해질까요?',
    c: ['성 니콜라스가 던진 금화가 양말에 들어갔다', '요정이 양말에 사탕을 숨겼다', '순록이 양말을 물고 왔다', '눈사람이 양말을 선물했다'],
    a: 0,
    why: '가난한 세 자매를 도우려고 던진 금화가 말리던 양말 속에 들어갔다는 전설이에요.'
  },
  {
    q: '크리스마스 씰을 세계에서 처음 만든 나라는?',
    c: ['덴마크', '미국', '영국', '스위스'],
    a: 0,
    why: '1904년 덴마크의 우체국 직원 아이나르 홀뵐이 결핵 어린이를 돕기 위해 만들었어요.'
  },
  {
    q: "캐럴 '징글벨'의 원래 제목은 무엇일까요?",
    c: ['한 마리 말이 끄는 썰매', '눈 오는 밤의 종소리', '산타의 방울', '크리스마스 썰매 경주'],
    a: 0,
    why: "1857년에 'One Horse Open Sleigh'라는 제목으로 발표됐어요. 가사에 크리스마스는 나오지 않아요."
  },
  {
    q: '순록 여덟 마리의 이름과 굴뚝으로 오는 산타의 모습을 널리 알린 1823년 작품은?',
    c: ["시 '성 니콜라스의 방문'", "소설 '크리스마스 캐럴'", "발레 '호두까기 인형'", "동화 '성냥팔이 소녀'"],
    a: 0,
    why: "'크리스마스 전날 밤'이라는 제목으로도 알려진 시예요."
  },
  {
    q: "스페인어로 '메리 크리스마스'는?",
    c: ['펠리스 나비다드', '부온 나탈레', '조이외 노엘', '프로에 바이나흐텐'],
    a: 0,
    why: 'Feliz Navidad! 나머지는 차례로 이탈리아어, 프랑스어, 독일어 인사예요.'
  },
  {
    q: '영국 크리스마스 식탁에서 둘이 양쪽을 잡아당겨 터뜨리는 것은?',
    c: ['크리스마스 크래커', '크리스마스 푸딩', '민스파이', '율 로그'],
    a: 0,
    why: "'펑' 소리와 함께 종이 왕관, 작은 선물, 농담 쪽지가 나와요."
  }
];
