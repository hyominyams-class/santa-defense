/*
 * 오프닝 이야기의 대본과 그림 목록. 엔진은 js/story.js, 그림 규격과 만드는 법은 docs/STORY.md.
 *
 * 배경(bg): 16:9 일러스트. cam = [[x, y, 확대], [x, y, 확대], 초] — 처음 구도에서 끝 구도로 천천히 움직인다.
 *   x·y는 -1(왼쪽·위 끝) ~ 1(오른쪽·아래 끝), 확대는 1 이상. fx의 좌표는 그림 안의 비율(0~1).
 * 인물(chars): poses의 경로 뒤에 .png(원본) · _blink.png(눈 감은 부분) · _mouth.png(입 벌린 부분)을 붙여 불러온다.
 *   _blink · _mouth는 원본과 같은 크기이고 바뀌는 부분 말고는 투명하다(tools/make_vn_art.py).
 *   그림이 아직 없으면 fallback의 게임 스프라이트로 대신 그린다.
 *
 * 대본은 두 가지다.
 *   afterVideo  오프닝 영상을 끝까지(또는 중간까지) 본 뒤 이어지는 이야기 — 영상에 나온 장면은 다시 하지 않는다
 *   script      영상을 못 읽었을 때 처음부터 다 들려주는 이야기
 *
 * 대본 명령 (위에서부터 차례로):
 *   { bg, fade, cam, tint }        배경 바꾸기 (fade초 동안 겹쳐 바뀜, tint = 덧씌울 색)
 *   { show, pose, at, flip }       인물 등장·자세 바꾸기 (at: left | center | right | 0~1)
 *   { hide }                       인물 퇴장 ('*' = 모두)
 *   { say, text, pose, emote }     대사 (emote: jump | shake)
 *   { think, text }                속마음 (이름은 보이고 글자색이 다르다)
 *   { narr }                       해설
 *   { letter: [줄, …] }            손글씨 편지
 *   { music } { sfx } { shake } { flash } { wait }
 *   { title: [큰 제목, 작은 제목] }  마지막 제목 화면
 */
(() => {
  const LETTER = ['산타 할아버지께', '', '엄마 아빠가 눈이 많이 와서', '내일 아침에 오신대요.', '그래서 오늘은 저 혼자 자요.', '',
    '하나도 안 무서워요. 진짜로요.', '그래도… 혹시 오시면', '우리 집 좀 지켜 주세요!', '', '― 하루 올림 (7살)'];

  // 마당의 도둑단 (두 대본 모두)
  const YARD = (seen) => [
    { music: 'tense' },
    { bg: 'yard', fade: 0.9, cam: [[-0.6, 0, 1.16], [0.4, 0.1, 1.08], 20] },
    { show: 'boss', pose: 'grin', at: 'right' },
    { say: 'boss', text: '흐흐흐… 이 마을에서 선물이 제일 많이 쌓인 집이 바로 여기렷다.' },
    { show: 'sneak', pose: 'scared', at: 'left' },
    { say: 'sneak', text: seen ? '대, 대장님… 그런데 방금 창문에 빨간 옷 입은 할아버지가…'
                               : '대, 대장님… 그런데 방금 지붕에 빨간 옷 입은 할아버지가…', emote: 'shake' },
    { say: 'boss', pose: 'angry', text: '겁먹긴! 빨간 옷이든 파란 옷이든 상관없다!', emote: 'jump' },
    { say: 'boss', text: '앞문, 뒷문, 창문, 굴뚝까지! 선물을 몽땅 털어 오는 거다!' },
    { say: 'sneak', text: '네, 넵!! 얘들아~ 출동이다!' },
    { hide: '*' },
    { sfx: 'boss' }, { shake: 14 }
  ];

  // 선물 자루 속 장난감 = 함정, 쿠키 = 힘 → 게임 설명 → 제목 (두 대본 모두)
  const BAG_END = [
    { say: 'santa', pose: 'smile', text: '새총, 깜짝 상자, 장난감 기차… 함정으로 쓰기에 딱 좋겠구나.' },
    { say: 'santa', text: '그리고 하루가 남겨 둔 쿠키는… 힘이 불끈 나는 비상식량이지! 호호호!', emote: 'jump' },
    { hide: 'santa' },
    { narr: '도둑을 쫓아낼 때마다 쿠키가 모인다.\n쿠키로 장난감 함정을 놓아, 트리 밑 선물을 끝까지 지켜 내자!' },
    { title: ['산타의 집 지키기', '도둑단을 막아 낼 준비, 되셨나요?'] }
  ];

  window.STORY = {
    // MAGI-2로 만든 8컷: 썰매 → 굴뚝 → 잠든 하루 → 숲속 도둑단 → 다가오는 발자국
    //                    → 창밖을 보고 깜짝 → 발 동동 → 선물 자루를 열고 다짐
    video: [                                     // tools/make_opening.py가 두 벌을 만든다. 틀 수 있는 첫 번째 것을 쓴다 (영상을 바꾸면 ?v= 숫자를 올린다)
      { src: 'assets/story/opening_av1.mp4?v=2', type: 'video/mp4; codecs="av01.0.08M.08, mp4a.40.2"' },   // AV1 (작고 선명)
      { src: 'assets/story/opening.mp4?v=2' }                                                              // H.264 (어디서나)
    ],
    captions: [                                  // 영상 위 자막 [시작초, 끝초, 글]
      [1.4, 4.7, '12월 24일, 크리스마스이브'],
      [5.2, 8.3, '올해 마지막 선물을 실은 썰매가\n숲속 마을로 내려왔다'],
      [10.0, 14.8, '마지막 배달지는 숲 끝의 작은 통나무집'],
      [17.0, 22.8, '그 집 2층에는 일곱 살 하루가\n혼자 잠들어 있었다'],
      [24.6, 27.9, '그런데 그날 밤—'],
      [28.4, 31.5, '선물을 노리는 눈들이\n숲속에서 반짝이고 있었다'],
      [48.2, 52.8, '루돌프를 부르면 방울 소리에\n하루가 깰 텐데…'],
      [55.6, 58.8, '그때, 산타의 눈에 들어온 것은—'],
      [59.6, 63.2, '산타의 가장 긴 밤이 시작된다']
    ],

    bg: {
      roof:   { src: 'assets/story/bg_roof.jpg', snow: true, ph: ['#0b1838', '#2b4778'], label: '눈 내리는 지붕 위' },
      living: { src: 'assets/story/bg_living.jpg', ph: ['#3a1e14', '#a8582c'], label: '트리가 있는 거실',
                fx: [{ type: 'glow', x: 0.78, y: 0.66, r: 0.2, color: '255,150,60' }] },
      child:  { src: 'assets/story/cg_child.jpg', ph: ['#101c3c', '#3c5a9a'], label: '2층 침실에서 잠든 하루',
                fx: [{ type: 'zzz', x: 0.45, y: 0.42 }] },
      yard:   { src: 'assets/story/bg_yard.jpg', snow: true, ph: ['#07102a', '#1f2f55'], label: '마당에 나타난 도둑단' },
      bag:    { src: 'assets/story/cg_bag.jpg', ph: ['#3a1e14', '#c0392b'], label: '장난감이 가득한 선물 자루',
                fx: [{ type: 'sparkle', x: 0.53, y: 0.62, r: 0.26 }] },
      // 첫 클리어 뒤 에필로그용
      morning: { src: 'assets/story/bg_morning.jpg', ph: ['#5a3a2a', '#f0c890'], label: '아침 햇살이 드는 거실' },
      gang:   { src: 'assets/story/cg_gang.jpg', snow: true, ph: ['#1a1440', '#4a3a7a'], label: '더 많아져서 돌아오는 도둑단' }
    },

    chars: {
      santa: { name: '산타', color: '#d23a26',
               poses: { smile: 'assets/story/santa_smile', soft: 'assets/story/santa_soft',
                        surprise: 'assets/story/santa_surprise', serious: 'assets/story/santa_serious', relief: 'assets/story/santa_relief' },
               fallback: { smile: 'santa_idle', soft: 'santa_ok', surprise: 'santa_shock', serious: 'santa_windup', relief: 'santa_ok' } },
      boss:  { name: '대장 도둑', color: '#1f5a4c',
               poses: { grin: 'assets/story/boss_grin', angry: 'assets/story/boss_angry' },
               fallback: { grin: 'boss_walk1', angry: 'boss_steal' } },
      sneak: { name: '좀도둑', color: '#34407a',
               poses: { scared: 'assets/story/sneak_scared' },
               fallback: { scared: 'sneak_hit1' } },
      haru:  { name: '하루', color: '#e58a3a' }               // 잠꼬대만 한다 (서 있는 그림 없음)
    },

    // 영상은 산타가 선물 자루를 열고 주먹을 쥐는 데서 끝난다 → 도둑단의 속셈, 산타가 직접 지키기로 한 까닭(편지), 함정 설명
    afterVideo: [
      ...YARD(true).slice(0, 2),
      { narr: '한편, 집 앞 마당.' },
      ...YARD(true).slice(2),

      { music: 'story' },
      { bg: 'living', fade: 0.9, cam: [[0.3, 0, 1.12], [-0.2, 0.05, 1.05], 18] },
      { show: 'santa', pose: 'serious', at: 'center' },
      { say: 'santa', text: '선물 도둑단이라니… 하필 하루가 혼자 자는 오늘 밤에!' },
      { say: 'santa', text: '하루가 깨기 전에, 조용히 쫓아내야 한다.' },
      { hide: 'santa' },
      { narr: '산타는 쿠키 접시 옆에 놓여 있던 편지를 다시 펼쳐 보았다.' },
      { sfx: 'paper' },
      { letter: LETTER },
      { show: 'santa', pose: 'soft', at: 'center' },
      { say: 'santa', text: '……"우리 집 좀 지켜 주세요", 라.' },
      { hide: 'santa' },

      { bg: 'child', fade: 1.3, cam: [[0, 0.4, 1.18], [0, 0, 1.06], 16] },
      { narr: '2층 작은 방. 하루는 아무것도 모른 채 새근새근 자고 있었다.' },
      { say: 'haru', text: '음냐… 산타 할아버지… 진짜… 왔어요…?' },
      { think: 'santa', text: '(그래, 왔단다. 오늘 밤은 할아버지가 꼭 지켜 주마.)' },

      { bg: 'bag', fade: 0.9, cam: [[0, 0.3, 1.14], [0, -0.1, 1.04], 14] },
      { show: 'santa', pose: 'serious', at: 'right' },
      { say: 'santa', text: '좋다. 날이 밝을 때까지, 이 할아버지가 직접 이 집을 지키마!', emote: 'jump' },
      ...BAG_END
    ],

    // 영상 없이 처음부터
    script: [
      { music: 'story' },
      { bg: 'roof', fade: 1.6, cam: [[0, 0.7, 1.16], [0, -0.1, 1.04], 16] },
      { narr: '12월 24일, 크리스마스이브.\n밤 11시 50분.' },
      { narr: '눈 덮인 숲속 마을의 끝, 오늘 밤 산타의 마지막 배달지.' },
      { sfx: 'bell' },
      { show: 'santa', pose: 'smile', at: 'center' },
      { say: 'santa', text: '호호호! 드디어 올해 마지막 집이로구나.' },
      { say: 'santa', text: '루돌프, 여기서 잠깐만 기다리렴. 금방 다녀오마!', emote: 'jump' },
      { hide: 'santa' },
      { sfx: 'whoosh' },

      { bg: 'living', fade: 1.1, cam: [[0.5, 0, 1.14], [-0.3, 0.1, 1.05], 18] },
      { narr: '굴뚝을 타고 쑤욱— 내려오자, 따뜻한 거실이 산타를 반겼다.' },
      { show: 'santa', pose: 'smile', at: 'left' },
      { say: 'santa', text: '오호, 쿠키랑 우유까지 준비해 뒀구나. 고맙기도 하지.' },
      { narr: '접시 옆에는 삐뚤빼뚤한 글씨의 편지가 한 장 놓여 있었다.' },
      { sfx: 'paper' },
      { letter: LETTER },
      { say: 'santa', pose: 'soft', text: '……혼자서 씩씩하게 잠들었구나.' },
      { hide: 'santa' },

      { bg: 'child', fade: 1.3, cam: [[0, 0.4, 1.18], [0, 0, 1.06], 16] },
      { narr: '2층 작은 방. 하루는 이불을 턱 끝까지 끌어당긴 채 새근새근 자고 있었다.' },
      { say: 'haru', text: '음냐… 산타 할아버지… 진짜… 왔어요…?' },
      { think: 'santa', text: '(쉿… 깨우면 안 되지.)' },
      { say: 'santa', text: '메리 크리스마스, 하루야. 선물은 트리 밑에 두고 가마.' },

      { music: 'off' },
      { sfx: 'step' }, { wait: 0.45 }, { sfx: 'step' }, { wait: 0.35 },
      { narr: '그때였다.\n창밖에서 뽀드득, 뽀드득… 눈 밟는 소리가 들려왔다.' },
      { bg: 'living', fade: 0.6, tint: 'rgba(8,14,48,.45)', cam: [[-0.2, 0, 1.1], [0.2, 0, 1.12], 10] },
      { show: 'santa', pose: 'surprise', at: 'left' },
      { sfx: 'alarm' },
      { say: 'santa', text: '응? 이렇게 늦은 밤에… 누구지?', emote: 'shake' },
      { hide: 'santa' },

      ...YARD(false),

      { bg: 'living', fade: 0.8, cam: [[0, 0, 1.06], [0, 0, 1.12], 14] },
      { show: 'santa', pose: 'serious', at: 'center' },
      { say: 'santa', text: '선물 도둑단이라니… 하필 오늘 같은 밤에!' },
      { say: 'santa', text: '루돌프를 부르면 방울 소리에 하루가 깰 테고…' },
      { say: 'santa', text: '좋다. 날이 밝을 때까지, 이 할아버지가 직접 이 집을 지키마!', emote: 'jump' },
      { hide: 'santa' },

      { music: 'story' },
      { bg: 'bag', fade: 0.9, cam: [[0, 0.3, 1.14], [0, -0.1, 1.04], 14] },
      { narr: '산타는 커다란 선물 자루를 활짝 열었다. 그 안에는 장난감이 가득했다.' },
      { show: 'santa', pose: 'smile', at: 'right' },
      ...BAG_END
    ],

    // 쉬움을 처음 깼을 때 한 번만 (STORY_PLAYER.playScript('epilogue'))
    epilogue: [
      { music: 'story' },
      { bg: 'morning', fade: 1.2, cam: [[0.3, 0, 1.12], [-0.1, 0.05, 1.05], 18] },
      { narr: '길고 긴 밤들이 지나고, 드디어 고요한 아침.' },
      { show: 'santa', pose: 'relief', at: 'center' },
      { say: 'santa', text: '휴우… 선물도, 하루도 무사하구나.' },
      { say: 'santa', pose: 'smile', text: '이제 슬슬 돌아가 볼까. 호호호!', emote: 'jump' },
      { hide: 'santa' },
      { music: 'off' }, { sfx: 'paper' },
      { narr: '그때, 문틈으로 쪽지 한 장이 툭 떨어졌다.' },
      { letter: ['산타에게', '', '지금까지는 연습이었다!', '동료를 잔뜩 데리고', '다시 간다.', '', '선물 꽉 붙들고 있어라!', '', '― 선물 도둑단 대장'] },
      { show: 'santa', pose: 'surprise', at: 'center' },
      { sfx: 'alarm' }, { shake: 10 },
      { say: 'santa', text: '뭐?! 또 온다고??', emote: 'shake' },
      { hide: 'santa' },
      { music: 'tense' },
      { bg: 'gang', fade: 0.9, cam: [[-0.5, 0.1, 1.16], [0.4, 0, 1.06], 20] },
      { narr: '같은 시각, 숲속.' },
      { show: 'boss', pose: 'angry', at: 'right' },
      { say: 'boss', text: '저번엔 방심했을 뿐이다! 이번엔 수도 두 배, 속도도 두 배다!', emote: 'jump' },
      { show: 'sneak', pose: 'scared', at: 'left' },
      { say: 'sneak', text: '이, 이번엔 진짜 자신 있습니다, 대장님!', emote: 'jump' },
      { say: 'boss', pose: 'grin', text: '흐흐흐… 기다려라, 빨간 옷 할아버지!' },
      { hide: '*' },
      { sfx: 'boss' }, { shake: 14 },
      { bg: 'morning', fade: 0.8, cam: [[0, 0, 1.06], [0, 0, 1.12], 14] },
      { show: 'santa', pose: 'serious', at: 'center' },
      { say: 'santa', text: '좋다. 몇 번이든 와 보거라!', emote: 'jump' },
      { hide: 'santa' },
      { title: ['어려움 모드 열림', '더 많아진 도둑단이 몰려옵니다'] }
    ],
  };
})();
