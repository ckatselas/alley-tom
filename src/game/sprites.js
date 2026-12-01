// CGA palette 1, high intensity: black / cyan / magenta / white
export const PAL1 = { k: '#000000', c: '#55ffff', m: '#ff55ff', w: '#ffffff' };
// CGA palette 0, high intensity: black / green / red / yellow
export const PAL0 = { k: '#000000', c: '#55ff55', m: '#ff5555', w: '#ffff55' };
// Live palette used by the renderer; swapped per scene
export const PAL = { ...PAL1 };

// ---- Tom: an original white tomcat with a magenta collar (faces right) ----
const CAT_TOP = [
  '...........w..w.',
  'w..........wwww.',
  'w..........wcwc.',
  'w..........wwmww',
  '.w..wwwwwwwmmmw.',
  '..wwwwwwwwwwwww.',
  '..wwwwwwwwwwwww.',
  '..wswswswswsww..',
];
const CAT = [
  [...CAT_TOP, '..ww.s....ww.s..', '..ww.s....ww.s..'],
  [...CAT_TOP, '..w...s....w..s.', '.w.....s..w....s'],
  [...CAT_TOP, '...ws......ws...', '...ws......ws...'],
  [...CAT_TOP, '.ws..........ws.', 'w..............s'],
];
// Tail swish variants for the walk cycle
const TAIL_DOWN = [
  '...........w..w.',
  '...........wwww.',
  '...........wcwc.',
  '...........wwmww',
  '....wwwwwwwmmmw.',
  '.wwwwwwwwwwwwww.',
  'w.wwwwwwwwwwwww.',
  'w.wswswswswsww..',
];
// Four-step walk: contact, stride, passing, opposite stride
const WALK = [
  [...CAT_TOP, '..ww.s....ww.s..', '.w...s...w....s.'],
  [...CAT_TOP, '..w...s....w..s.', '.w.....s..w....s'],
  [...TAIL_DOWN, '...ws......ws...', '...ws......ws...'],
  [...TAIL_DOWN, '...s.w.....s.w..', '..s...w...s...w.'],
];
// Leap: front legs reaching forward, back legs pushing back
const LEAP = [
  '............w..w',
  '............wwww',
  'ww..........wcwc',
  '.w..........wwwmw',
  '..w..wwwwwwwmmmw',
  '...wwwwwwwwwwwww',
  '..wwwwwwwwwwwwwww',
  '.wswswswswswsw..w',
  'ws...........ws..',
];
// Swim stroke: paddling legs
const STROKE = [
  '............w..w',
  '............wwww',
  'ww..........wcwc',
  '.w..........wwwmw',
  '..w..wwwwwwwmmmw',
  '...wwwwwwwwwwwww',
  '..wwwwwwwwwwwww.',
  '..w.s.wswswsww.s.',
  '.w...s.....w.s...',
];
// Straight-up jump: legs tucked in
const TUCK = [...CAT_TOP.slice(0, 7), '..wswswswswsww..', '...ws.....ws....'];
// Straight drop: legs splayed for landing
const SPREAD = [...CAT_TOP, '..ww.ss...ww.ss.', '.w.....s.w.....s', 'w...............'];
// Landing squash
const SQUASH = ['...........w..w.', 'w..........wwww.', 'w..........wcwc.', 'w...wwwwwwwwwmww', '.wwwwwwwwwwmmmw.', 'wswswswswswswsw.', '.ww.ss....ww.ss.'];

const DOG_TOP = [
  '................wwwww...',
  '...............wwwwwww..',
  '...............wwkwwwww.',
  'w..............wwwwwwkk.',
  'ww............wwwwwwwww.',
  '.wwwwwwwwwwwwwmmmmwwww..',
  '.wwwwwwwwwwwwwwwwwww....',
  '.wwwwwwwwwwwwwwwwwww....',
  '..wswswswswswswswsww....',
];
const DOG = [
  [...DOG_TOP, '..ww..ss......ww..ss....', '..ww..ss......ww..ss....', '.www.sss.....www.sss....'],
  [...DOG_TOP, '...ww..ss....ww..ss.....', '..ww....ss..ww....ss....', '.ww......ss.w......ss...'],
];
const DOG_SLEEP = [
  '...............wwwww..',
  '..............wwwwwww.',
  'w.............wkkwwwwk',
  'wwwwwwwwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwmmmwwwww.',
  '.wswswswswswswswsww..',
  'wwwww........wwwwwww..',
];
const MOUSE = [
  ['....ww..', '.wwwwwkw', 'mwwwwwww', '..w..w..'],
  ['....ww..', '.wwwwwkw', 'mwwwwwww', '.w....w.'],
];
const FISH = ['...www..', 'm.mmmmw.', 'mmmmmmkm', 'm.msmsm.', '...sss..'];
const EEL = [
  ['...ww....ww..ww.', 'ww...wwww..wwwkw'],
  ['ww...wwww..wwww.', '..www....www..kw'],
];
const BIRD = [
  ['cc..ww..', '.cc.wkm.', '..wwww..', '..www...', '...w....'],
  ['....ww..', '...wwkm.', 'wwwwww..', '.ccc....', '..c.....'],
];
const SPIDER = ['m.m.m.m', '.mmmmm.', 'mmwmwmm', '.mmmmm.', 'm.m.m.m'];
const VASE = [
  '..cccc..', '...cc...', '..cccc..', '.cccccc.', 'wccmmcck', 'wcmmmmck',
  'wccmmcck', 'wccccckk', '.wccckk.', '.wccckk.', '..cckk..', '..wwww..',
];
const HEART = ['.mm.mm.', 'mmmmmmm', 'mmmmmmm', '.mmmmm.', '..mmm..', '...m...'];
const SHEART = ['mm.mm', 'mmmmm', '.mmm.', '..m..'];
const SHEART_E = ['cc.cc', 'c.c.c', '.c.c.', '..c..'];
const CUPID = [
  '..cc..ww....',
  '.ccc.wwww...',
  'ccc..wkww..m',
  '.cc...ww..m.',
  '...wwwwwwmw.',
  '....wwww.m..',
  '....w..w..m.',
  '...ww..ww...',
];
const SHOE = ['ww.....', 'ww.....', 'wwwwww.', 'wwwwwww'];
const BOTTLE = ['.c.', '.c.', 'ccc', 'ccc', 'ccc', 'ccc', 'ccc', 'ccc'];
const FISHBONE = ['w.w.w.w..', 'wwwwwwwww', 'w.w.w.w..'];

// Nearest-neighbour rotation keeps pixels crisp
function rotate(src, ang) {
  const sw = src.width;
  const sh = src.height;
  const size = Math.ceil(Math.sqrt(sw * sw + sh * sh)) + 1;
  const sd = src.getContext('2d').getImageData(0, 0, sw, sh).data;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const g = cv.getContext('2d');
  const img = g.createImageData(size, size);
  const cos = Math.cos(-ang);
  const sin = Math.sin(-ang);
  const cx = size / 2;
  const cy = size / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const sx = Math.floor(dx * cos - dy * sin + sw / 2);
      const sy = Math.floor(dx * sin + dy * cos + sh / 2);
      if (sx < 0 || sy < 0 || sx >= sw || sy >= sh) continue;
      const i = (sy * sw + sx) * 4;
      const o = (y * size + x) * 4;
      img.data[o] = sd[i];
      img.data[o + 1] = sd[i + 1];
      img.data[o + 2] = sd[i + 2];
      img.data[o + 3] = sd[i + 3];
    }
  g.putImageData(img, 0, 0);
  return withFlip(cv, true);
}
function withFlip(cv, center = false) {
  const fl = document.createElement('canvas');
  fl.width = cv.width;
  fl.height = cv.height;
  const fg = fl.getContext('2d');
  fg.scale(-1, 1);
  fg.drawImage(cv, -cv.width, 0);
  return { r: cv, l: fl, w: cv.width, h: cv.height, center };
}
const TILTS = [-0.5, -0.25, 0, 0.25, 0.5];

function buildOne(rows, swap = {}, outline = true, pal = PAL1) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const at = (x, y) => (y < 0 || y >= h || x < 0 || x >= w ? '.' : rows[y][x] || '.');
  const cv = document.createElement('canvas');
  cv.width = w + 2;
  cv.height = h + 2;
  const g = cv.getContext('2d');
  if (outline) {
    g.fillStyle = '#000';
    for (let y = -1; y <= h; y++)
      for (let x = -1; x <= w; x++)
        if (at(x, y) === '.' && (at(x - 1, y) !== '.' || at(x + 1, y) !== '.' || at(x, y - 1) !== '.' || at(x, y + 1) !== '.'))
          g.fillRect(x + 1, y + 1, 1, 1);
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ch = at(x, y);
      if (ch === '.') continue;
      g.fillStyle = pal[swap[ch] || (ch === 's' ? 'c' : ch)];
      g.fillRect(x + 1, y + 1, 1, 1);
    }
  return withFlip(cv);
}

export function buildSprites(pal = PAL1) {
  const build = (rows, swap = {}, outline = true) => buildOne(rows, swap, outline, pal);
  const animSet = (swap) => {
    const leap = build(LEAP, swap);
    const stroke = build(STROKE, swap);
    return {
      stand: build(CAT[0], swap),
      walk: WALK.map((f) => build(f, swap)),
      leap: TILTS.map((a) => (a ? rotate(leap.r, a) : leap)),
      stroke: TILTS.map((a) => (a ? rotate(stroke.r, a) : stroke)),
      tuck: build(TUCK, swap),
      spread: build(SPREAD, swap),
      squash: build(SQUASH, swap),
    };
  };
  return {
    tom: animSet({}),
    rivalAnim: animSet({ w: 'c', c: 'k', m: 'm', s: 'w' }),
    cat: CAT.map((f) => build(f)),
    mimi: CAT.map((f) => build(f, { w: 'm', m: 'w' })),
    rival: CAT.map((f) => build(f, { w: 'c', c: 'k', m: 'm', s: 'w' })),
    dog: DOG.map((f) => build(f)),
    dogSleep: build(DOG_SLEEP),
    mouse: MOUSE.map((f) => build(f)),
    fish: build(FISH),
    eel: EEL.map((f) => build(f)),
    bird: BIRD.map((f) => build(f)),
    spider: build(SPIDER),
    vase: build(VASE),
    heart: build(HEART),
    sheart: build(SHEART, {}, false),
    sheartE: build(SHEART_E, {}, false),
    cupid: build(CUPID),
    shoe: build(SHOE),
    bottle: build(BOTTLE),
    fishbone: build(FISHBONE),
  };
}
