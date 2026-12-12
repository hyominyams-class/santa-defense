/*
 * 이미지 에셋 목록. 여기에 등록된 키만 불러오고, 없거나 불러오지 못한 키는 코드로 그린 임시 그림을 쓴다.
 * 규격과 만드는 방법은 docs/ASSET_SPEC.md 참고.
 */
(() => {
  const FILES = {};
  // 배경 레이어: 하늘 → 먼 산 → 중간 숲 → 눈밭 → 집 (만드는 법: tools/make_layers.py)
  for (const name of ['sky', 'far', 'mid', 'ground', 'house'])
    FILES['bg_' + name] = `assets/bg/${name}.png`;
  // 마당 소품 / 전경 소품
  for (const name of ['snowman', 'sled', 'mailbox', 'lamp', 'fence', 'woodpile', 'fir', 'doghouse', 'bush', 'berry', 'drift', 'rock', 'log', 'grass'])
    FILES['yard_' + name] = `assets/yard/${name}.png`;
  for (const name of ['branch_l', 'branch_r', 'bush', 'berry', 'rock', 'log'])
    FILES['fore_' + name] = `assets/fore/${name}.png`;
  // 산타: assets/santa/santa_{포즈}.png
  for (const pose of ['idle', 'windup', 'throw', 'cheer', 'shock', 'quiz', 'ok', 'oops'])
    FILES['santa_' + pose] = `assets/santa/santa_${pose}.png`;
  // 도둑: assets/thief/{종류}_{포즈}.png
  for (const type of ['sneak', 'runner', 'climber', 'bruiser', 'chimney', 'balloon', 'digger', 'boss', 'ninja', 'shield', 'king'])
    for (const pose of ['walk1', 'walk2', 'walk3', 'walk4', 'climb1', 'climb2', 'pry1', 'pry2',
      'hit1', 'hit2', 'fall', 'slip', 'stuck', 'scorched', 'steal', 'frozen'])
      FILES[`${type}_${pose}`] = `assets/thief/${type}_${pose}.png`;
  // 전용 동작: 풍선 도둑 = 매달리기, 두더지 도둑 = 땅 파기
  for (const type of ['balloon', 'digger']) FILES[`${type}_special`] = `assets/thief/${type}_special.png`;
  // 방어 도구: assets/def/{이름}.png
  for (const name of ['sling', 'wall', 'oil', 'glue', 'jack_box', 'jack_head', 'bucket', 'glove', 'glove_box', 'lock',
    'cookie', 'nut', 'nut_hit', 'fan', 'train', 'decoy', 'cannon',
    'thorn', 'icebucket', 'popbox_box', 'popbox_head', 'bell', 'captain', 'captain_hit', 'express', 'bigglove', 'bigglove_box', 'feather',      // 진화형 (cannon 도)
    'swing', 'marble', 'bauble', 'frost', 'lantern'])
    FILES['def_' + name] = `assets/def/${name}.png`;
  // 이펙트: assets/fx/{이름}.png
  for (const name of ['fire1', 'fire2', 'fire3', 'splat', 'dust1', 'dust2', 'impact', 'snowball',
    'mound', 'balloon_r', 'balloon_y', 'balloon_g', 'gust',
    'iceball', 'iceburst', 'fireball', 'fireburst', 'flame1', 'flame2', 'snowflake', 'trophy', 'feather', 'soot', 'shadow1', 'shadow2', 'shard'])
    FILES['fx_' + name] = `assets/fx/${name}.png`;

  // 태블릿용으로 줄인 그림(assets/web/*.webp)의 목록. tools/optimize_assets.py 가 assets/web/manifest.js 에 만든다.
  // 목록이 없으면 원본 PNG를 쓴다. 주소에 ?full 을 붙여도 원본을 쓴다(화질 비교용).
  const full = typeof location !== 'undefined' && /[?&]full\b/.test(location.search);
  const WEB = (!full && window.ASSET_WEB) || { files: {} };

  window.ASSETS = {
    FILES,
    img: {},
    // 불러온 그림의 주소 (HTML <img>에 넣을 때)
    src(k) { return this.img[k] ? this.img[k].src : this.FILES[k]; },
    // tick(끝난 개수, 전체 개수) = 하나 끝날 때마다 불린다
    load(done, tick, backgroundReady) {
      const keys = Object.keys(this.FILES), total = keys.length;
      let left = total;
      let backgrounds = keys.filter(k => k.startsWith('bg_')).length;
      if (!left) return done();
      const end = k => {
        if (k.startsWith('bg_') && --backgrounds === 0 && backgroundReady) backgroundReady();
        left--;
        if (tick) tick(total - left, total);
        if (!left) done();
      };
      keys.forEach(k => {
        const file = this.FILES[k], id = file.replace(/^assets\/|\.\w+$/g, ''), size = WEB.files[id];
        const im = new Image();
        if (k.startsWith('bg_')) im.fetchPriority = 'high';
        let web = !!size;
        im.onload = () => {
          // lw × lh = 원본(줄이기 전) 크기. 그림의 px 크기에 맞춰 그리는 코드는 width/height 대신 이 값을 쓴다.
          im.lw = size ? size[0] : im.naturalWidth; im.lh = size ? size[1] : im.naturalHeight;
          this.img[k] = im; end(k);
        };
        im.onerror = () => {
          if (web) { web = false; im.src = file; return; }           // WebP를 못 읽는 브라우저거나 줄인 그림이 빠졌다 → 원본으로
          console.warn('에셋 로드 실패:', k, file); end(k);
        };
        im.src = web ? `assets/web/${id}.webp?v=${WEB.v}` : file;
      });
    }
  };
})();
