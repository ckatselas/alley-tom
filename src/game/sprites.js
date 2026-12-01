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
  '..wwwwwwwwwwww..',
];
const CAT = [
  [...CAT_TOP, '..ww.w....ww.w..', '..ww.w....ww.w..'],
  [...CAT_TOP, '..w...w....w..w.', '.w.....w..w....w'],
  [...CAT_TOP, '...ww......ww...', '...ww......ww...'],
  [...CAT_TOP, '.ww..........ww.', 'w..............w'],
];

const DOG_TOP = [
  '................wwwww...',
  '...............wwwwwww..',
  '...............wwkwwwww.',
  'w..............wwwwwwkk.',
  'ww............wwwwwwwww.',
  '.wwwwwwwwwwwwwmmmmwwww..',
  '.wwwwwwwwwwwwwwwwwww....',
  '.wwwwwwwwwwwwwwwwwww....',
  '..wwwwwwwwwwwwwwwwww....',
];
const DOG = [
  [...DOG_TOP, '..ww..ww......ww..ww....', '..ww..ww......ww..ww....', '.www.www.....www.www....'],
  [...DOG_TOP, '...ww..ww....ww..ww.....', '..ww....ww..ww....ww....', '.ww......ww.w......ww...'],
];
const DOG_SLEEP = [
  '...............wwwww..',
  '..............wwwwwww.',
  'w.............wkkwwwwk',
  'wwwwwwwwwwwwwwwwwwwwww',
  'wwwwwwwwwwwwwmmmwwwww.',
  '.wwwwwwwwwwwwwwwwwww..',
  'wwwww........wwwwwww..',
];
const MOUSE = [
  ['....ww..', '.wwwwwkw', 'mwwwwwww', '..w..w..'],
  ['....ww..', '.wwwwwkw', 'mwwwwwww', '.w....w.'],
];
const FISH = ['...mmm..', 'm.mmmmm.', 'mmmmmmkm', 'm.mmmmm.', '...mmm..'];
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
  '..cccc..', '...cc...', '..cccc..', '.cccccc.', 'cccmmccc', 'ccmmmmcc',
  'cccmmccc', 'cccccccc', '.cccccc.', '.cccccc.', '..cccc..', '..wwww..',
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
      g.fillStyle = pal[swap[ch] || ch];
      g.fillRect(x + 1, y + 1, 1, 1);
    }
  const fl = document.createElement('canvas');
  fl.width = cv.width;
  fl.height = cv.height;
  const fg = fl.getContext('2d');
  fg.scale(-1, 1);
  fg.drawImage(cv, -cv.width, 0);
  return { r: cv, l: fl, w: cv.width, h: cv.height };
}

export function buildSprites(pal = PAL1) {
  const build = (rows, swap = {}, outline = true) => buildOne(rows, swap, outline, pal);
  return {
    cat: CAT.map((f) => build(f)),
    mimi: CAT.map((f) => build(f, { w: 'm', m: 'w' })),
    rival: CAT.map((f) => build(f, { w: 'c', c: 'k', m: 'm' })),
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
