import { FONT } from './font.js';
import { PAL, PAL0, PAL1, buildSprites } from './sprites.js';
import { Sound } from './sound.js';

export const W = 320;
export const H = 200;
const GRAV = 640;
const JUMPV = 244;
const WALK = 74;
const LINES = [112, 76, 40];
const CANS = [
  { x: 22, w: 22, top: 168 },
  { x: 112, w: 22, top: 158 },
  { x: 196, w: 22, top: 166 },
  { x: 272, w: 22, top: 156 },
];
const ROOM_NAMES = {
  pantry: 'THE PANTRY',
  aviary: 'THE AVIARY',
  library: 'THE LIBRARY',
  kennel: 'THE KENNEL',
  aquarium: 'THE AQUARIUM',
};
// Like the original, some rooms switch the CGA card to the red/green/yellow palette
const ROOM_PALETTE = { pantry: 0, aviary: 0, kennel: 0, library: 1, aquarium: 1 };
const ROOM_HINT = {
  pantry: 'CATCH THE MICE!',
  aviary: 'KNOCK THE CAGE DOWN!',
  library: 'PUSH THE VASES OFF!',
  kennel: "DRINK THE MILK - DON'T WAKE THE DOGS!",
  aquarium: 'EAT THE FISH - WATCH YOUR AIR!',
};

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export class Game {
  constructor(canvas, hooks = {}) {
    this.cv = canvas;
    canvas.width = W;
    canvas.height = H;
    this.g = canvas.getContext('2d');
    this.g.imageSmoothingEnabled = false;
    this.sprSets = [buildSprites(PAL0), buildSprites(PAL1)];
    this.setPalette(1);
    this.snd = new Sound();
    this.hooks = hooks;
    this.input = { left: false, right: false, up: false, down: false, jump: false };
    this.jumpQ = false;
    this.upQ = false;
    this.fx = [];
    this.parts = [];
    this.t = 0;
    this.hi = 0;
    try {
      this.hi = Number(localStorage.getItem('alleytom-hi')) || 0;
    } catch (e) {
      /* storage unavailable */
    }
    this.score = 0;
    this.lives = 5;
    this.level = 1;
    this.hearts = 0;
    this.paused = false;
    this.toTitle();
    this.last = performance.now();
    this.running = true;
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  setPalette(n) {
    Object.assign(PAL, n === 0 ? PAL0 : PAL1);
    this.spr = this.sprSets[n === 0 ? 0 : 1];
    this.palette = n;
  }

  destroy() {
    this.running = false;
    this.snd.stopSong();
  }

  // ---------- input ----------
  press(k, down) {
    this.snd.init();
    if (down && !this.input[k]) {
      if (k === 'jump') this.jumpQ = true;
      if (k === 'up') this.upQ = true;
      if (this.scene === 'title' || (this.scene === 'gameover' && this.msgT <= 0)) {
        this.newGame();
        this.jumpQ = this.upQ = false;
      }
    }
    this.input[k] = down;
  }
  tap() {
    this.snd.init();
    if (this.scene === 'title' || (this.scene === 'gameover' && this.msgT <= 0)) this.newGame();
  }
  setPaused(p) {
    if (!this.inPlay()) p = false;
    this.paused = p;
    if (this.snd.ctx) p ? this.snd.ctx.suspend() : this.snd.ctx.resume();
    this.hooks.onPause && this.hooks.onPause(p);
  }
  togglePause() {
    this.setPaused(!this.paused);
  }
  setMuted(m) {
    this.snd.setMuted(m);
  }
  inPlay() {
    return ['alley', 'room', 'love', 'dying'].includes(this.scene);
  }

  // ---------- game flow ----------
  toTitle() {
    this.scene = 'title';
    this.setPalette(1);
    this.titleT = 0;
    this.demo = { x: 20, dir: 1 };
    this.snd.playSong('title');
  }
  newGame() {
    this.score = 0;
    this.lives = 5;
    this.level = 1;
    this.hearts = 0;
    this.enterAlley();
    this.say(160, 100, 'LEVEL 1 - GET TO MIMI!', 'c', 2.5, true);
  }
  heartsNeeded() {
    return Math.min(4, 2 + Math.floor((this.level - 1) / 2));
  }
  roomPool() {
    const p = ['pantry', 'aviary', 'library', 'aquarium'];
    if (this.level >= 2) p.push('kennel');
    return p;
  }
  addScore(n) {
    this.score += n;
    if (this.score > this.hi) this.hi = this.score;
  }
  say(x, y, txt, col = 'w', t = 1, big = false) {
    this.fx.push({ x, y, txt, col, t, big });
  }
  newCat(x, y) {
    return { x, y, w: 14, h: 10, vx: 0, vy: 0, onGround: false, face: 1, anim: 0, drop: 0, inv: 0, stun: 0, plat: null };
  }
  catBox(c) {
    return { x: c.x + 2, y: c.y + 2, w: c.w - 4, h: c.h - 3 };
  }

  loseLife(reason) {
    if (this.scene === 'dying') return;
    this.prevScene = this.scene;
    this.scene = 'dying';
    this.dieT = 1.8;
    this.cat.dead = true;
    this.snd.stopSong();
    if (reason === 'zap') this.snd.sfx('zap');
    else this.snd.playSong('death');
    this.dieReason = reason;
  }
  updateDying(dt) {
    this.dieT -= dt;
    if (this.dieT <= 0) {
      this.lives--;
      if (this.lives <= 0) {
        this.scene = 'gameover';
        this.setPalette(1);
        this.msgT = 1.5;
        try {
          localStorage.setItem('alleytom-hi', String(this.hi));
        } catch (e) {
          /* ignore */
        }
        this.snd.playSong('gameover');
      } else {
        this.enterAlley();
      }
    }
  }

  // ---------- physics ----------
  moveCat(c, dt, plats, minX, maxX) {
    const inp = this.input;
    const ctl = c.stun <= 0;
    const dir = ctl ? (inp.right ? 1 : 0) - (inp.left ? 1 : 0) : 0;
    c.vx = dir * WALK;
    if (dir) c.face = dir;
    c.stun = Math.max(0, c.stun - dt);
    c.inv = Math.max(0, c.inv - dt);
    c.landT = Math.max(0, (c.landT || 0) - dt);
    if (ctl && (this.jumpQ || this.upQ) && c.onGround) {
      c.vy = -JUMPV;
      c.onGround = false;
      this.snd.sfx('jump');
    }
    if (ctl && inp.down && c.onGround && c.plat && c.plat.oneway) {
      c.drop = 0.25;
      c.onGround = false;
      c.y += 2;
    }
    c.drop = Math.max(0, c.drop - dt);
    c.vy = Math.min(c.vy + GRAV * dt, 330);
    c.x += c.vx * dt;
    c.x = Math.max(minX, Math.min(maxX - c.w, c.x));
    const pb = c.y + c.h;
    const pt = c.y;
    c.y += c.vy * dt;
    const was = c.onGround;
    const fallV = c.vy;
    c.onGround = false;
    c.plat = null;
    c.landed = false;
    for (const p of plats) {
      if (c.x + c.w <= p.x1 + 2 || c.x >= p.x2 - 2) continue;
      if (c.vy >= 0 && pb <= p.y + 1 && c.y + c.h >= p.y && !(p.oneway && c.drop > 0)) {
        c.y = p.y - c.h;
        if (!was && fallV > 140) c.landed = true;
        if (!was && fallV > 90) c.landT = 0.12;
        c.vy = 0;
        c.onGround = true;
        c.plat = p;
      } else if (p.solid && c.vy < 0 && pt >= p.y + p.th - 1 && c.y < p.y + p.th) {
        c.y = p.y + p.th;
        c.vy = 0;
      }
    }
    if (dir && c.onGround) c.anim += dt * 12;
  }

  // Pushable object sitting on platform `obj.plat`
  pushObj(c, o) {
    if (o.state !== 'rest') return;
    if (Math.abs(c.y + c.h - (o.y + o.h)) > 3) return;
    if (!(c.x < o.x + o.w && c.x + c.w > o.x)) return;
    const cc = c.x + c.w / 2;
    const oc = o.x + o.w / 2;
    if (c.vx > 0 && cc < oc) {
      o.x = c.x + c.w;
      this.pushSnd();
    } else if (c.vx < 0 && cc > oc) {
      o.x = c.x - o.w;
      this.pushSnd();
    } else if (cc < oc) c.x = o.x - c.w;
    else c.x = o.x + o.w;
    const mid = o.x + o.w / 2;
    if (mid < o.plat.x1 || mid > o.plat.x2) {
      o.state = 'fall';
      o.vy = 0;
    }
  }
  pushSnd() {
    if (this.t - (this.lastPush || 0) > 0.12) {
      this.lastPush = this.t;
      this.snd.sfx('push');
    }
  }

  // ---------- loop ----------
  loop(now) {
    if (!this.running) return;
    const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
    this.last = now;
    if (!this.paused) {
      this.t += dt;
      this.update(dt);
    }
    this.draw();
    this.jumpQ = this.upQ = false;
    requestAnimationFrame(this.loop);
  }

  update(dt) {
    for (const f of this.fx) {
      f.t -= dt;
      if (!f.big) f.y -= 14 * dt;
    }
    this.fx = this.fx.filter((f) => f.t > 0);
    for (const p of this.parts) {
      p.t -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.g || 0) * dt;
    }
    this.parts = this.parts.filter((p) => p.t > 0);
    switch (this.scene) {
      case 'title':
        this.titleT += dt;
        this.demo.x += this.demo.dir * 40 * dt;
        if (this.demo.x > 290 || this.demo.x < 16) this.demo.dir *= -1;
        break;
      case 'alley': this.updateAlley(dt); break;
      case 'room': this.updateRoom(dt); break;
      case 'love': this.updateLove(dt); break;
      case 'dying': this.updateDying(dt); break;
      case 'bonus':
      case 'levelup':
        this.msgT -= dt;
        if (this.msgT <= 0) this.enterAlley();
        break;
      case 'gameover':
        this.msgT -= dt;
        break;
      default:
    }
  }

  // ======================================================================
  // ALLEY
  // ======================================================================
  enterAlley(msg) {
    this.scene = 'alley';
    this.setPalette(1);
    const A = (this.alley = {});
    A.plats = [
      { x1: 0, x2: W, y: 188 },
      ...CANS.map((c) => ({ x1: c.x, x2: c.x + c.w, y: c.top })),
      { x1: 0, x2: W, y: 140, oneway: true },
      ...LINES.map((y) => ({ x1: 6, x2: W - 6, y, oneway: true })),
    ];
    A.windows = [];
    for (let r = 0; r < 3; r++)
      for (let col = 0; col < 5; col++)
        A.windows.push({ x: 20 + col * 60, y: LINES[r] - 26, w: 34, h: 22, open: 0, room: null, love: false, r, col });
    A.loveReady = this.hearts >= this.heartsNeeded();
    if (A.loveReady) A.windows.find((w) => w.r === 2 && w.col === 2).love = true;
    A.dog = null;
    A.dogT = rnd(4, 8);
    A.junk = [];
    A.junkT = rnd(2, 4);
    A.mice = [];
    A.mouseT = rnd(1.5, 4);
    A.winT = 0.3;
    this.cat = this.newCat(6, 178);
    this.cat.inv = 1.5;
    this.fx = [];
    if (msg) this.say(160, 100, msg, 'm', 1.6, true);
    if (A.loveReady) this.say(160, 100, 'MIMI IS WAITING UP TOP!', 'm', 2.5, true);
    this.snd.playSong('alley');
  }

  updateAlley(dt) {
    const A = this.alley;
    const c = this.cat;
    const L = this.level;
    this.moveCat(c, dt, A.plats, 0, W);

    // windows open and close at random
    A.winT -= dt;
    if (A.winT <= 0) {
      A.winT = rnd(0.7, 1.6);
      const closed = A.windows.filter((w) => w.open <= 0 && !w.love);
      const openN = A.windows.filter((w) => w.open > 0 && !w.love).length;
      if (openN < (L > 2 ? 3 : 2) && closed.length) {
        const w = pick(closed);
        w.open = rnd(3.5, 6.5) - Math.min(L, 4) * 0.25;
        w.room = pick(this.roomPool());
      }
    }
    for (const w of A.windows) if (!w.love && w.open > 0) w.open -= dt;

    const cx = c.x + c.w / 2;
    const cy = c.y + c.h / 2;
    for (const w of A.windows) {
      if ((w.open > 0 || w.love) && cx > w.x + 4 && cx < w.x + w.w - 4 && cy > w.y + 2 && cy < w.y + w.h - 3) {
        if (w.love) return this.enterLove();
        return this.enterRoom(w.room);
      }
    }

    // bulldog patrol
    A.dogT -= dt;
    if (!A.dog && A.dogT <= 0) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      A.dog = { x: dir > 0 ? -26 : W + 2, y: 175, w: 24, h: 13, dir, spd: 80 + L * 12, anim: 0 };
      this.snd.sfx('bark');
    }
    if (A.dog) {
      const d = A.dog;
      d.x += d.dir * d.spd * dt;
      d.anim += dt * 10;
      if (d.x < -40 || d.x > W + 40) {
        A.dog = null;
        A.dogT = rnd(5, 10) - Math.min(L, 4);
      } else if (c.inv <= 0 && hit(this.catBox(c), { x: d.x + 4, y: d.y + 3, w: d.w - 8, h: d.h - 3 })) {
        return this.loseLife('dog');
      }
    }

    // junk thrown from open windows
    A.junkT -= dt;
    if (A.junkT <= 0) {
      A.junkT = rnd(2.2, 4.5) / (1 + L * 0.15);
      const ow = A.windows.filter((w) => w.open > 0.5 && !w.love);
      if (ow.length) {
        const w = pick(ow);
        A.junk.push({ x: w.x + w.w / 2 - 3, y: w.y + 8, vx: rnd(-45, 45), vy: -80, type: pick(['shoe', 'bottle', 'fishbone']) });
        this.snd.sfx('throw');
      }
    }
    for (const j of A.junk) {
      j.vy += GRAV * 0.45 * dt;
      j.x += j.vx * dt;
      j.y += j.vy * dt;
      const s = this.spr[j.type];
      if (c.inv <= 0 && hit(this.catBox(c), { x: j.x + 1, y: j.y + 1, w: s.w - 2, h: s.h - 2 })) return this.loseLife('junk');
    }
    A.junk = A.junk.filter((j) => j.y < H + 10);

    // mice scurrying along the clotheslines
    A.mouseT -= dt;
    if (A.mouseT <= 0 && A.mice.length < 2) {
      A.mouseT = rnd(2.5, 5.5);
      const dir = Math.random() < 0.5 ? 1 : -1;
      A.mice.push({ x: dir > 0 ? -8 : W, y: pick(LINES) - 5, w: 8, h: 5, dir, spd: rnd(30, 50) + L * 4, anim: 0 });
    }
    for (const m of A.mice) {
      m.x += m.dir * m.spd * dt;
      m.anim += dt * 8;
      if (hit(this.catBox(c), m)) {
        m.dead = true;
        this.addScore(100);
        this.snd.sfx('catch');
        this.say(m.x, m.y - 4, '100', 'c');
      }
    }
    A.mice = A.mice.filter((m) => !m.dead && m.x > -20 && m.x < W + 20);
  }

  // ---------- 3D helpers (4 colours only: depth from dithering) ----------
  col(c) {
    return c === 'k' ? '#000' : PAL[c];
  }
  rect(x, y, w, h, c) {
    this.g.fillStyle = this.col(c);
    this.g.fillRect(x, y, w, h);
  }
  dith(x, y, w, h, c, ph = 0) {
    const g = this.g;
    g.fillStyle = this.col(c);
    for (let j = 0; j < h; j++) for (let i = (j + ph + x + y) & 1; i < w; i += 2) g.fillRect(x + i, y + j, 1, 1);
  }
  // sparse 25% dither for soft shadows
  dith4(x, y, w, h, c) {
    const g = this.g;
    g.fillStyle = this.col(c);
    for (let j = 0; j < h; j++) for (let i = (j % 2) * 2; i < w; i += 4) g.fillRect(x + i, y + j, 1, 1);
  }
  cached(key, fn) {
    this.bg = this.bg || {};
    const k = key + ':' + this.palette;
    let cv = this.bg[k];
    if (!cv) {
      cv = document.createElement('canvas');
      cv.width = W;
      cv.height = H;
      const keep = this.g;
      this.g = cv.getContext('2d');
      this.g.imageSmoothingEnabled = false;
      fn();
      this.g = keep;
      this.bg[k] = cv;
    }
    this.g.drawImage(cv, 0, 0);
  }
  // A surface seen slightly from above: top face (perspective strip), front edge, shadow under
  slab(x1, x2, y, top, front, depth = 3, thick = 2) {
    for (let j = 0; j < depth; j++) this.rect(x1 + (depth - 1 - j), y + j, x2 - x1 - (depth - 1 - j), 1, top);
    this.dith(x1, y, depth, depth, 'k'); // shaded back corner
    this.rect(x1, y + depth, x2 - x1, thick, front);
    this.rect(x1, y + depth + thick, x2 - x1, 1, 'k');
    this.dith(x1 + 2, y + depth + thick + 1, x2 - x1 - 2, 2, 'k');
  }
  // round leg: lit edge, mid tone, shaded edge
  leg(x, y1, y2, c = 'c') {
    this.rect(x, y1, 1, y2 - y1, 'w');
    this.rect(x + 1, y1, 1, y2 - y1, c);
    this.dith(x + 2, y1, 1, y2 - y1, c);
  }
  backLeg(x, y1, y2, c = 'c') {
    this.dith(x, y1, 2, y2 - y1, c);
  }
  floorShadow(x1, x2, y = 181) {
    this.dith(x1 - 2, y, x2 - x1 + 4, 2, 'k');
    this.dith4(x1 - 5, y + 2, x2 - x1 + 10, 2, 'k');
  }
  // soft drop shadow under a sprite, cast on the platform below it
  dropShadow(cx, bottom, plats, maxW = 12) {
    let best = null;
    for (const p of plats) {
      if (cx < p.x1 || cx > p.x2 || p.y < bottom - 1) continue;
      if (!best || p.y < best.y) best = p;
    }
    if (!best) return;
    const d = best.y - bottom;
    const w = Math.max(3, Math.round(maxW - d / 6));
    if (d > 70) return;
    const x = Math.round(cx - w / 2);
    this.dith(x, best.y + 1, w, 1, 'k');
    this.dith(x + 1, best.y + 2, Math.max(1, w - 2), 1, 'k', 1);
  }

  drawAlleyStatic() {
    // building cornice
    this.rect(0, 8, W, 1, 'w');
    this.rect(0, 9, W, 2, 'c');
    this.dith(0, 11, W, 2, 'k');
    // bricks: lit top/left edges, dithered faces, black mortar
    for (let y = 13, r = 0; y < 140; y += 6, r++) {
      const off = r % 2 ? 0 : -8;
      for (let x = off; x < W; x += 16) {
        this.dith4(x + 2, y + 2, 13, 3, 'm');
        this.rect(x + 1, y, 15, 1, 'm');
        this.rect(x, y, 1, 5, 'm');
        this.dith(x + 2, y + 4, 14, 1, 'm');
      }
    }
    // shadow the fence throws back onto the wall
    this.dith(0, 134, W, 6, 'k');
    // poles (round)
    for (const px of [1, W - 4]) this.leg(px, 36, 188);
    // fence: planks with lit faces and a shaded side
    for (let x = 0; x < W; x += 10) {
      this.rect(x, 142, 6, 46, 'w');
      this.rect(x + 6, 142, 1, 46, 'c');
      this.dith(x + 7, 142, 1, 46, 'c');
      this.rect(x + 1, 141, 5, 1, 'w');
      this.rect(x + 3, 140, 2, 1, 'w');
      this.rect(x + 6, 141, 1, 1, 'c');
      // knots and grain
      this.rect(x + 2, 160 + ((x * 7) % 12), 1, 3, 'c');
    }
    for (const ry of [150, 176]) {
      this.rect(0, ry, W, 1, 'w');
      this.rect(0, ry + 1, W, 2, 'c');
      this.dith(0, ry + 3, W, 2, 'k');
    }
    // trash cans
    for (const c of CANS) this.drawCan(c.x, c.top, c.w);
    // cobbled ground in perspective
    this.rect(0, 188, W, 1, 'c');
    this.dith(0, 189, W, 2, 'k');
    const vx = 160;
    const vy = 150;
    for (const yy of [191, 194, 198]) this.rect(0, yy, W, 1, 'm');
    for (let x0 = -400; x0 < 720; x0 += 26) {
      for (let y = 189; y < H; y++) {
        const t = (y - vy) / (H - vy);
        const x = Math.round(vx + (x0 - vx) * t);
        if (x >= 0 && x < W) this.rect(x, y, 1, 1, 'm');
      }
    }
    this.dith4(0, 192, W, 2, 'm');
    this.dith4(0, 195, W, 3, 'm');
  }

  drawAlley() {
    const g = this.g;
    const A = this.alley;
    this.cached('alley', () => this.drawAlleyStatic());
    for (const w of A.windows) this.drawWindow(w);
    // clotheslines with laundry
    for (let i = 0; i < LINES.length; i++) {
      const y = LINES[i];
      this.rect(4, y, W - 8, 1, 'w');
      this.dith(4, y + 1, W - 8, 1, 'k');
      const sp = (i % 2 ? -1 : 1) * 12;
      for (let k = 0; k < 4; k++) {
        let x = (k * 83 + i * 37 + this.t * sp) % (W - 30);
        if (x < 0) x += W - 30;
        x = Math.floor(x + 10);
        const type = (k + i) % 3;
        if (type === 0) {
          this.rect(x, y + 1, 10, 3, 'c');
          this.rect(x + 2, y + 4, 6, 5, 'c');
          this.rect(x, y + 1, 10, 1, 'w');
          this.dith(x + 6, y + 4, 2, 5, 'k');
          this.dith(x + 2, y + 9, 7, 1, 'k');
        } else if (type === 1) {
          this.rect(x, y + 1, 3, 6, 'm');
          this.rect(x, y + 6, 5, 2, 'm');
          this.rect(x, y + 1, 1, 6, 'w');
          this.dith(x + 2, y + 2, 1, 4, 'k');
        } else {
          this.rect(x, y + 1, 8, 8, 'w');
          this.rect(x, y + 3, 8, 1, 'm');
          this.dith(x + 6, y + 1, 2, 8, 'c');
          this.dith(x + 1, y + 9, 8, 1, 'k');
        }
      }
    }
    // creatures and junk, each with a shadow on whatever is below
    for (const m of A.mice) {
      this.dropShadow(m.x + 4, m.y + m.h, A.plats, 7);
      this.drawSpr(this.spr.mouse[Math.floor(m.anim) % 2], m.x, m.y, m.dir);
    }
    for (const j of A.junk) {
      this.dropShadow(j.x + 3, j.y + 6, A.plats, 6);
      this.drawSpr(this.spr[j.type], j.x, j.y, j.vx >= 0 ? 1 : -1);
    }
    if (A.dog) {
      this.dropShadow(A.dog.x + 12, 188, A.plats, 22);
      this.drawSpr(this.spr.dog[Math.floor(A.dog.anim) % 2], A.dog.x, A.dog.y, A.dog.dir);
    }
    if (!this.cat.dead) this.dropShadow(this.cat.x + 7, this.cat.y + this.cat.h, A.plats);
    this.drawCat(this.cat);
  }

  drawWindow(w) {
    // frame with a lit top/left and shaded bottom/right
    this.rect(w.x - 2, w.y - 2, w.w + 4, w.h + 4, 'w');
    this.rect(w.x + w.w, w.y - 1, 2, w.h + 3, 'c');
    this.rect(w.x - 1, w.y + w.h, w.w + 3, 2, 'c');
    // sill sticking out from the wall, with its shadow
    this.rect(w.x - 4, w.y + w.h + 1, w.w + 8, 1, 'w');
    this.rect(w.x - 4, w.y + w.h + 2, w.w + 8, 1, 'c');
    this.dith(w.x - 3, w.y + w.h + 3, w.w + 8, 2, 'k');
    if (w.open > 0 || w.love) {
      this.rect(w.x, w.y, w.w, w.h, 'k');
      // the room beyond: floor seen in perspective
      this.dith(w.x + 4, w.y + w.h - 5, w.w - 8, 5, 'c');
      this.rect(w.x + 4, w.y + w.h - 6, w.w - 8, 1, 'c');
      // folded curtains
      for (const cx of [w.x, w.x + w.w - 5]) {
        this.rect(cx, w.y, 5, w.h, 'm');
        this.dith(cx + 1, w.y + 2, 1, w.h - 2, 'k');
        this.dith(cx + 3, w.y + 2, 1, w.h - 2, 'k');
      }
      this.rect(w.x, w.y, w.w, 2, 'm');
      this.dith(w.x + 5, w.y + 2, w.w - 10, 2, 'k');
      if (w.love) {
        this.drawSpr(this.spr.mimi[0], w.x + 10, w.y + w.h - 12, -1);
        if (Math.floor(this.t * 3) % 2) this.drawSpr(this.spr.heart, w.x + 13, w.y + 1, 1);
      } else if (w.open < 1 && Math.floor(this.t * 8) % 2) {
        this.rect(w.x + 5, w.y, w.w - 10, 2, 'c');
      }
    } else {
      // glass sitting back in the recess
      this.rect(w.x, w.y, w.w, w.h, 'c');
      this.dith(w.x, w.y, w.w, 3, 'k');
      this.dith(w.x, w.y, 3, w.h, 'k');
      this.rect(w.x + w.w / 2 - 1, w.y, 2, w.h, 'w');
      this.rect(w.x, w.y + w.h / 2 - 1, w.w, 2, 'w');
      this.rect(w.x + w.w / 2 + 1, w.y, 1, w.h, 'k');
      this.rect(w.x, w.y + w.h / 2 + 1, w.w, 1, 'k');
      // glint
      this.rect(w.x + w.w - 6, w.y + 3, 1, 1, 'w');
      this.rect(w.x + w.w - 7, w.y + 4, 1, 1, 'w');
      this.rect(w.x + w.w / 2 + 4, w.y + w.h / 2 + 3, 1, 1, 'w');
      this.rect(w.x + 4, w.y + 3, 2, 6, 'm');
    }
  }

  drawCan(x, top, w) {
    // shadow thrown onto the fence and ground
    this.dith(x + w + 2, top + 5, 5, 188 - top - 5, 'k');
    this.dith(x + w, 189, 9, 2, 'k');
    // cylinder shading, left to right: highlight, body, shade
    for (let i = 0; i < w; i++) {
      const t = i / w;
      const h = 188 - top - 3;
      if (t < 0.12) this.rect(x + i, top + 3, 1, h, 'c');
      else if (t < 0.32) this.rect(x + i, top + 3, 1, h, 'w');
      else if (t < 0.62) this.rect(x + i, top + 3, 1, h, 'c');
      else if (t < 0.85) {
        this.rect(x + i, top + 3, 1, h, 'k');
        this.dith(x + i, top + 3, 1, h, 'c');
      } else this.dith4(x + i, top + 3, 1, h, 'c');
    }
    // ribs
    for (const ry of [top + 8, 188 - 8]) {
      this.dith(x, ry, w, 1, 'k');
      this.rect(x + 3, ry + 1, Math.round(w * 0.3), 1, 'w');
    }
    // lid: elliptical top and rim
    this.rect(x, top - 1, w, 1, 'w');
    this.rect(x - 2, top, w + 4, 2, 'w');
    this.dith(x + w - 2, top, 4, 2, 'c');
    this.rect(x - 2, top + 2, w + 4, 1, 'c');
    this.rect(x - 1, top + 3, w + 2, 1, 'k');
    this.rect(x + w / 2 - 3, top - 3, 6, 2, 'w');
    this.rect(x + w / 2 + 1, top - 3, 2, 2, 'c');
  }

  // ======================================================================
  // ROOMS
  // ======================================================================
  enterRoom(type) {
    this.scene = 'room';
    this.setPalette(ROOM_PALETTE[type]);
    const L = this.level;
    const R = (this.room = { type, t: 0, done: false, doneT: 0, swept: 0, broom: null, broomT: Math.max(1, 2.6 - L * 0.25), prints: [], lastPrint: null });
    R.plats = [{ x1: 0, x2: W, y: 180 }];
    this.fx = [];
    this.parts = [];
    this.cat = this.newCat(22, 30);
    const c = this.cat;
    c.inv = 0.8;
    c.swim = false;
    switch (type) {
      case 'pantry': {
        R.steps = [
          { x1: 70, x2: 270, y: 150, oneway: true },
          { x1: 120, x2: 270, y: 120, oneway: true },
          { x1: 170, x2: 270, y: 90, oneway: true },
        ];
        R.plats.push(...R.steps);
        R.holes = [[86, 160], [136, 160], [196, 160], [246, 160], [140, 130], [190, 130], [242, 130], [192, 100], [244, 100]].map(
          ([x, y]) => ({ x, y, w: 12, h: 9, mouse: 0, dir: 1 }),
        );
        R.need = 3 + Math.min(L - 1, 3);
        R.got = 0;
        R.mouseT = 1;
        break;
      }
      case 'aviary': {
        R.stool = { x1: 46, x2: 86, y: 152, oneway: true };
        R.table = { x1: 110, x2: 230, y: 126, oneway: true };
        R.plats.push(R.stool, R.table);
        R.cage = { x: 162, y: 126 - 22, w: 18, h: 22, vy: 0, state: 'rest', plat: R.table };
        R.bird = null;
        break;
      }
      case 'library': {
        R.shelves = [
          { x1: 40, x2: 150, y: 150, oneway: true },
          { x1: 170, x2: 280, y: 120, oneway: true },
          { x1: 40, x2: 150, y: 90, oneway: true },
          { x1: 170, x2: 280, y: 60, oneway: true },
        ];
        R.plats.push(...R.shelves);
        const spots = [[3, 196], [2, 70], [1, 236], [3, 252], [0, 100]];
        const n = 3 + Math.min(L - 1, 2);
        R.vases = spots.slice(0, n).map(([s, x]) => ({ x, y: R.shelves[s].y - 12, w: 8, h: 12, plat: R.shelves[s], state: 'rest', vy: 0 }));
        R.broken = 0;
        const sx = [160, 100, 225];
        R.spiders = sx.slice(0, Math.min(3, 1 + Math.floor(L / 2))).map((x, i) => ({ x, ph: i * 2.1, spd: 0.9 + L * 0.15, y: 40 }));
        break;
      }
      case 'kennel': {
        R.shelves = [
          { x1: 16, x2: 96, y: 140, oneway: true },
          { x1: 122, x2: 198, y: 108, oneway: true },
          { x1: 224, x2: 304, y: 140, oneway: true },
        ];
        R.plats.push(...R.shelves);
        R.dogs = [36, 132, 226].map((x) => ({ x, home: x, y: 173, w: 22, h: 7, noise: 0, awake: false, chase: 0, dir: 1, anim: 0 }));
        R.bowls = R.dogs.map((d) => ({ x: d.x + 28, y: 175, w: 12, h: 5, milk: 1 }));
        R.slurpT = 0;
        break;
      }
      case 'aquarium': {
        R.shelfL = { x1: 16, x2: 86, y: 112, oneway: true };
        R.shelfR = { x1: 234, x2: 304, y: 112, oneway: true };
        R.chair = { x1: 22, x2: 56, y: 156, oneway: true };
        R.tbl = { x1: 76, x2: 244, y: 150, oneway: true };
        R.plats.push(R.shelfL, R.shelfR, R.chair, R.tbl);
        R.bowl = { x1: 104, x2: 216, rim: 96, water: 104, bottom: 148 };
        const nf = 3 + Math.min(L, 4);
        R.fish = [];
        for (let i = 0; i < nf; i++)
          R.fish.push({ x: rnd(112, 200), y: rnd(110, 138), vx: (Math.random() < 0.5 ? 1 : -1) * rnd(16, 32), w: 8, h: 5, ph: rnd(0, 6) });
        R.eels = [this.newEel()];
        R.air = 1;
        R.bubbles = [];
        break;
      }
      default:
    }
    this.say(160, 60, ROOM_NAMES[type], 'c', 1.8, true);
    this.say(160, 70, ROOM_HINT[type], 'w', 1.8, true);
    this.snd.sfx('enter');
    this.snd.playSong('room');
  }

  newEel() {
    const R = this.room;
    return { x: rnd(R.bowl.x1 + 4, R.bowl.x2 - 20), y: rnd(112, 140), vx: (Math.random() < 0.5 ? 1 : -1) * (20 + this.level * 5), w: 16, h: 3, t: rnd(0, 5), base: rnd(112, 140) };
  }

  roomDone() {
    const R = this.room;
    R.done = true;
    R.doneT = 1.3;
    this.snd.sfx('kiss');
    this.say(160, 90, 'WELL DONE!', 'm', 1.3, true);
  }

  updateRoom(dt) {
    const R = this.room;
    const c = this.cat;
    const L = this.level;
    R.t += dt;
    if (R.done) {
      R.doneT -= dt;
      if (R.doneT <= 0) {
        this.hearts++;
        this.bonus = 300 + L * 200;
        this.addScore(this.bonus);
        this.scene = 'bonus';
        this.msgT = 2.6;
        this.snd.playSong('bonus');
      }
      return;
    }
    if (R.swept > 0) {
      R.swept -= dt;
      c.x -= 170 * dt;
      c.y -= 140 * dt;
      c.face = Math.floor(R.swept * 16) % 2 ? 1 : -1;
      if (R.swept <= 0) this.enterAlley('SWEPT OUT!');
      return;
    }

    if (R.type === 'aquarium' && c.swim) this.swim(dt);
    else this.moveCat(c, dt, R.plats, 8, W - 8);
    if (this.scene !== 'room') return;

    const cb = this.catBox(c);
    const cx = c.x + c.w / 2;

    switch (R.type) {
      case 'pantry': {
        R.mouseT -= dt;
        if (R.mouseT <= 0) {
          R.mouseT = rnd(0.45, 1.1);
          const free = R.holes.filter((h) => h.mouse <= 0);
          if (free.length) {
            const h = pick(free);
            h.mouse = Math.max(0.75, 1.7 - L * 0.12);
            h.dir = Math.random() < 0.5 ? 1 : -1;
          }
        }
        for (const h of R.holes) {
          if (h.mouse > 0) {
            h.mouse -= dt;
            if (hit(cb, h)) {
              h.mouse = 0;
              R.got++;
              this.addScore(150);
              this.snd.sfx('catch');
              this.say(h.x, h.y - 4, '150', 'c');
              if (R.got >= R.need) this.roomDone();
            }
          }
        }
        break;
      }
      case 'aviary': {
        const cg = R.cage;
        if (cg.state === 'rest') this.pushObj(c, cg);
        else if (cg.state === 'fall') {
          cg.vy += GRAV * dt;
          cg.y += cg.vy * dt;
          if (cg.y + cg.h >= 180) {
            cg.y = 180 - cg.h;
            cg.state = 'broken';
            this.snd.sfx('crash');
            R.bird = { x: cg.x + 5, y: cg.y + 6, w: 8, h: 5, vx: (Math.random() < 0.5 ? 1 : -1) * (60 + L * 10), t: 0, ph: rnd(0, 6) };
            this.say(cg.x, cg.y - 8, 'TWEET!', 'c');
          }
        }
        if (R.bird) {
          const b = R.bird;
          b.t += dt;
          b.x += b.vx * dt;
          if (b.x < 12 || b.x > W - 20) b.vx *= -1;
          if (Math.random() < dt * 0.6) b.vx *= -1;
          b.y = 30 + 130 * (0.5 + 0.5 * Math.sin(b.t * 1.1 + b.ph)) + Math.sin(b.t * 8) * 3;
          if (hit(cb, b)) {
            R.bird = null;
            this.addScore(250);
            this.say(cx, c.y - 6, '250', 'c');
            this.roomDone();
          }
        }
        break;
      }
      case 'library': {
        for (const v of R.vases) {
          if (v.state === 'rest') this.pushObj(c, v);
          else if (v.state === 'fall') {
            v.vy += GRAV * dt;
            v.y += v.vy * dt;
            if (v.y + v.h >= 180) {
              v.state = 'broken';
              v.y = 180 - 4;
              R.broken++;
              this.addScore(100);
              this.snd.sfx('crash');
              this.say(v.x, 168, 'CRASH!', 'c');
              for (let i = 0; i < 8; i++) this.parts.push({ x: v.x + 4, y: 176, vx: rnd(-50, 50), vy: rnd(-90, -30), g: 300, t: 0.7, col: 'c' });
              if (R.broken >= R.vases.length) this.roomDone();
            }
          }
        }
        for (const s of R.spiders) {
          s.y = 22 + 140 * (0.5 + 0.5 * Math.sin(R.t * s.spd + s.ph));
          if (c.inv <= 0 && hit(cb, { x: s.x - 3, y: s.y - 2, w: 7, h: 5 })) return this.loseLife('spider');
        }
        break;
      }
      case 'kennel': {
        const onFloor = c.onGround && c.y + c.h >= 179;
        const moving = onFloor && c.vx !== 0;
        let drinking = false;
        for (const b of R.bowls) {
          if (b.milk > 0 && onFloor && c.vx === 0 && hit(cb, b)) {
            drinking = true;
            b.milk -= dt * 0.45;
            if (b.milk <= 0) {
              b.milk = 0;
              this.addScore(150);
              this.snd.sfx('gulp');
              this.say(b.x, b.y - 10, '150', 'c');
            }
          }
        }
        if (drinking) {
          R.slurpT -= dt;
          if (R.slurpT <= 0) {
            R.slurpT = 0.3;
            this.snd.sfx('slurp');
          }
        }
        for (const d of R.dogs) {
          const dist = Math.abs(cx - (d.x + d.w / 2));
          if (!d.awake) {
            if (dist < 72) {
              if (moving) d.noise += dt * (0.3 + L * 0.05);
              if (drinking) d.noise += dt * (0.1 + L * 0.02);
              if (c.landed) d.noise += 0.35;
            }
            d.noise = Math.max(0, d.noise - dt * 0.07);
            if (d.noise >= 1) {
              d.awake = true;
              d.chase = 3.5;
              this.snd.sfx('growl');
              this.say(d.x, d.y - 14, 'GRRR!', 'm');
            }
          } else {
            d.chase -= dt;
            d.anim += dt * 10;
            d.y = 167;
            if (c.y + c.h >= 170) {
              d.dir = Math.sign(cx - (d.x + 12)) || 1;
              d.x += d.dir * (105 + L * 8) * dt;
            }
            if (Math.random() < dt * 2) this.snd.sfx('bark');
            if (c.inv <= 0 && hit(cb, { x: d.x + 4, y: d.y + 2, w: 16, h: 11 })) return this.loseLife('dog');
            if (d.chase <= 0) {
              d.awake = false;
              d.noise = 0.5;
              d.y = 173;
            }
          }
        }
        if (R.bowls.every((b) => b.milk <= 0)) this.roomDone();
        break;
      }
      case 'aquarium': {
        const B = R.bowl;
        if (!c.swim) {
          // glass walls block the cat unless it drops in from above
          if (c.x + c.w > B.x1 && c.x < B.x2 && c.y + c.h > B.rim + 2) {
            const inMouth = cx > B.x1 + 6 && cx < B.x2 - 6;
            if (!inMouth || c.y + c.h > B.water + 6) {
              if (c.vx === 0 && c.y + c.h > B.water && cx > B.x1 && cx < B.x2) {
                /* already inside */
              } else if (cx < (B.x1 + B.x2) / 2) c.x = B.x1 - c.w;
              else c.x = B.x2;
            }
          }
          if (cx > B.x1 + 3 && cx < B.x2 - 3 && c.y + c.h / 2 > B.water) {
            c.swim = true;
            c.vy = 0;
            this.snd.sfx('splash');
          }
          R.air = Math.min(1, R.air + dt * 0.7);
        }
        for (const f of R.fish) {
          f.x += f.vx * dt;
          f.ph += dt * 3;
          if (f.x < B.x1 + 3 || f.x > B.x2 - 12) f.vx *= -1;
          f.dy = Math.sin(f.ph) * 2;
        }
        for (const e of R.eels) {
          e.t += dt;
          e.x += e.vx * dt;
          if (e.x < B.x1 + 3 || e.x > B.x2 - 20) e.vx *= -1;
          e.y = e.base + Math.sin(e.t * 1.3) * 10;
          if (c.swim && c.inv <= 0 && hit(cb, { x: e.x + 1, y: e.y, w: 14, h: 3 })) return this.loseLife('zap');
        }
        for (const b of R.bubbles) b.y -= 20 * dt;
        R.bubbles = R.bubbles.filter((b) => b.y > B.water);
        break;
      }
      default:
    }

    // Tom leaves footprints on the floor; the broom comes to clean them
    const onFloor = c.onGround && c.y + c.h >= 179 && !c.swim;
    if (onFloor && c.vx !== 0) {
      const px = Math.round(cx);
      if (R.lastPrint === null || Math.abs(px - R.lastPrint) >= 7) {
        R.lastPrint = px;
        R.prints.push({ x: px, face: c.face, alt: R.prints.length % 2 });
        if (R.prints.length > 70) R.prints.shift();
      }
    } else if (!onFloor) R.lastPrint = null;

    if (!R.broom && R.prints.length) {
      R.broomT -= dt;
      if (R.broomT <= 0) {
        const first = R.prints[0].x;
        R.broom = { x: first > W / 2 ? W - 22 : 12, dir: 1, w: 10, anim: 0 };
        this.snd.sfx('broom');
      }
    }
    if (R.broom) {
      const b = R.broom;
      const bc = b.x + b.w / 2;
      let target = cx;
      let spd = 42 + L * 8;
      if (R.prints.length) {
        // sweep the nearest footprint first
        let best = R.prints[0];
        for (const p of R.prints) if (Math.abs(p.x - bc) < Math.abs(best.x - bc)) best = p;
        target = best.x;
        spd = 60 + L * 8;
        if (Math.abs(best.x - bc) < 3) {
          R.prints.splice(R.prints.indexOf(best), 1);
          if (Math.random() < 0.5) this.snd.sfx('tick');
        }
      }
      if (Math.abs(target - bc) > 1) {
        b.dir = Math.sign(target - bc);
        b.x += b.dir * Math.min(spd * dt, Math.abs(target - bc));
      }
      b.x = Math.max(10, Math.min(W - 20, b.x));
      b.anim += dt * 8;
      if (onFloor && c.inv <= 0 && Math.abs(cx - (b.x + b.w / 2)) < 10) {
        R.swept = 0.9;
        this.snd.sfx('swept');
      }
    }
  }

  swim(dt) {
    const R = this.room;
    const B = R.bowl;
    const c = this.cat;
    const inp = this.input;
    c.inv = Math.max(0, c.inv - dt);
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    c.vx = dir * 55;
    if (dir) c.face = dir;
    let vy = (inp.up ? -55 : 0) + (inp.down ? 55 : 0);
    if (!vy) vy = 10;
    c.x = Math.max(B.x1 + 2, Math.min(B.x2 - 2 - c.w, c.x + c.vx * dt));
    c.y = Math.max(B.water - 6, Math.min(B.bottom - c.h, c.y + vy * dt));
    c.anim += dt * 8;
    c.onGround = false;
    if (this.jumpQ && c.y <= B.water - 3) {
      c.swim = false;
      c.vy = -JUMPV;
      this.snd.sfx('jump');
      return;
    }
    const under = c.y > B.water - 2;
    if (under) {
      R.air -= dt * (0.11 + this.level * 0.015);
      if (Math.random() < dt * 3) R.bubbles.push({ x: c.x + (c.face > 0 ? 13 : 1), y: c.y });
      if (R.air < 0.3 && Math.floor(this.t * 4) !== Math.floor((this.t - dt) * 4)) this.snd.sfx('air');
    } else R.air = Math.min(1, R.air + dt * 0.8);
    if (R.air <= 0) return this.loseLife('drown');
    const cb = this.catBox(c);
    for (const f of R.fish) {
      if (!f.dead && hit(cb, { x: f.x, y: f.y + (f.dy || 0), w: f.w, h: f.h })) {
        f.dead = true;
        this.addScore(100);
        this.snd.sfx('gulp');
        this.say(f.x, f.y - 6, '100', 'm');
        R.eels.push(this.newEel());
      }
    }
    R.fish = R.fish.filter((f) => !f.dead);
    if (!R.fish.length) {
      this.roomDone();
    }
  }

  drawRoomStatic(R) {
    this.drawRoomBase(R.type);
    switch (R.type) {
      case 'pantry': {
        // a big wedge of cheese in steps: top faces, rind, front faces, shaded side
        for (const st of R.steps) {
          const x1 = st.x1;
          const x2 = st.x2;
          const y = st.y;
          // shaded right-hand side face receding back
          for (let j = 0; j < 30; j++) {
            const wdt = Math.min(6, j + 2);
            this.rect(x2, y + j, wdt, 1, 'w');
            this.dith(x2, y + j, wdt, 1, 'm');
          }
          // top face
          for (let j = 0; j < 4; j++) this.rect(x1 + (3 - j), y + j, x2 - x1 - (3 - j), 1, 'w');
          this.rect(x1, y + 4, x2 - x1, 1, 'm');
          // front face with a darker base
          this.rect(x1, y + 5, x2 - x1, 25, 'w');
          this.dith4(x1, y + 20, x2 - x1, 6, 'm');
          this.dith(x1, y + 26, x2 - x1, 4, 'm');
          this.rect(x2 - 1, y + 5, 1, 25, 'm');
          // little pits on the surface
          for (let k = 0; k < 10; k++) {
            const px = x1 + 4 + ((k * 37 + y) % (x2 - x1 - 14));
            const py = y + 7 + ((k * 13) % 16);
            this.rect(px, py, 2, 1, 'm');
            this.rect(px + 1, py + 1, 1, 1, 'w');
          }
        }
        for (const h of R.holes) {
          this.rect(h.x + 1, h.y, h.w - 2, h.h, 'k');
          this.rect(h.x, h.y + 1, h.w, h.h - 2, 'k');
          // lit inner floor of the tunnel, raised lip below
          this.dith(h.x + 3, h.y + h.h - 3, h.w - 5, 2, 'm');
          this.rect(h.x + 1, h.y + h.h, h.w - 2, 1, 'm');
        }
        this.floorShadow(R.steps[0].x1, R.steps[0].x2 + 6);
        break;
      }
      case 'aviary': {
        // hanging lamp with a cone of light
        this.rect(170, 8, 1, 30, 'w');
        this.rect(162, 38, 17, 4, 'm');
        this.rect(160, 42, 21, 3, 'm');
        this.rect(163, 38, 2, 7, 'w');
        this.dith(174, 38, 6, 7, 'k');
        this.rect(166, 45, 9, 1, 'w');
        for (let y = 46; y < 100; y += 2) {
          const half = Math.round((y - 46) * 0.35) + 4;
          this.dith4(170 - half, y, half * 2, 1, 'w');
        }
        this.drawStool(R.stool);
        this.drawTable(R.table);
        break;
      }
      case 'library': {
        for (const sh of R.shelves) {
          // books standing in a recess under each shelf
          this.dith(sh.x1, sh.y + 6, sh.x2 - sh.x1, 22, 'k');
          let k = 0;
          for (let x = sh.x1 + 2; x < sh.x2 - 3; x += 4) {
            const hgt = 8 + ((x * 7 + sh.y) % 5);
            const c = ['c', 'm', 'w'][(k++ + sh.y) % 3];
            const by = sh.y - hgt + 26;
            this.rect(x, by, 3, hgt, c);
            this.rect(x, by, 1, hgt, c === 'w' ? 'w' : 'w');
            this.dith(x + 2, by, 1, hgt, 'k');
            this.rect(x + 1, by + 2, 1, 1, c === 'w' ? 'm' : 'k');
          }
          this.rect(sh.x1, sh.y + 26, sh.x2 - sh.x1, 2, 'c');
          this.slab(sh.x1, sh.x2, sh.y, 'w', 'c');
          // brackets
          for (const bx of [sh.x1 + 5, sh.x2 - 8]) {
            this.rect(bx, sh.y + 6, 2, 4, 'c');
            this.rect(bx + 1, sh.y + 10, 1, 2, 'c');
          }
        }
        this.floorShadow(30, 290);
        break;
      }
      case 'kennel': {
        for (const sh of R.shelves) {
          this.slab(sh.x1, sh.x2, sh.y, 'w', 'c');
          for (const bx of [sh.x1 + 6, sh.x2 - 9]) {
            this.rect(bx, sh.y + 6, 2, 5, 'c');
            this.rect(bx + 1, sh.y + 11, 1, 2, 'c');
          }
        }
        // milk carton: front, shaded side, gabled top
        this.rect(152, 92, 9, 16, 'w');
        this.rect(152, 98, 9, 4, 'c');
        this.rect(161, 93, 3, 15, 'c');
        this.dith(161, 93, 3, 15, 'k');
        this.rect(153, 88, 7, 4, 'w');
        this.rect(160, 89, 3, 4, 'c');
        this.rect(155, 86, 3, 2, 'w');
        break;
      }
      case 'aquarium': {
        const B = R.bowl;
        this.drawShelf(R.shelfL);
        this.drawShelf(R.shelfR);
        // potted plant on the right shelf
        this.rect(270, 104, 10, 8, 'm');
        this.rect(270, 104, 2, 8, 'w');
        this.dith(277, 104, 3, 8, 'k');
        this.rect(269, 103, 12, 1, 'w');
        this.rect(274, 90, 2, 13, 'c');
        this.rect(268, 93, 6, 2, 'c');
        this.rect(276, 96, 6, 2, 'c');
        this.rect(270, 88, 3, 2, 'c');
        this.rect(268, 93, 6, 1, 'w');
        this.rect(276, 96, 6, 1, 'w');
        // chair with a padded seat and back
        const ch = R.chair;
        this.backLeg(ch.x1 + 8, ch.y + 4, 178, 'c');
        this.backLeg(ch.x2 - 6, ch.y + 4, 178, 'c');
        this.rect(ch.x1, ch.y - 24, 4, 24, 'm');
        this.rect(ch.x1, ch.y - 24, 1, 24, 'w');
        this.dith(ch.x1 + 3, ch.y - 22, 1, 22, 'k');
        this.slab(ch.x1, ch.x2, ch.y, 'm', 'c');
        this.leg(ch.x1 + 1, ch.y + 6, 180);
        this.leg(ch.x2 - 4, ch.y + 6, 180);
        this.floorShadow(ch.x1, ch.x2);
        this.drawTable(R.tbl);
        // the bowl: water dithered, deeper water darker
        for (let y = B.water + 2; y < B.bottom; y++) {
          if (y < B.water + 20) this.dith(B.x1, y, B.x2 - B.x1, 1, 'c');
          else this.dith4(B.x1, y, B.x2 - B.x1, 1, 'c');
        }
        // surface seen from slightly above
        this.rect(B.x1, B.water, B.x2 - B.x1, 1, 'c');
        this.rect(B.x1 + 2, B.water + 1, B.x2 - B.x1 - 4, 1, 'w');
        this.dith(B.x1 + 2, B.water + 1, B.x2 - B.x1 - 4, 1, 'c');
        // gravel
        for (let x = B.x1 + 2; x < B.x2 - 2; x += 3) {
          this.rect(x, B.bottom - 2 + (x % 2), 2, 1, 'm');
          this.rect(x, B.bottom - 3 + (x % 2), 1, 1, 'w');
        }
        break;
      }
      default:
    }
  }

  drawRoom() {
    const g = this.g;
    const R = this.room;
    this.cached('room-' + R.type, () => this.drawRoomStatic(R));
    switch (R.type) {
      case 'pantry':
        for (const h of R.holes) if (h.mouse > 0) this.drawSpr(this.spr.mouse[0], h.x + 1, h.y + 3, h.dir);
        this.text(`MICE ${R.got}/${R.need}`, 160, 14, 'c', 1, true);
        break;
      case 'aviary': {
        const cg = R.cage;
        if (cg.state !== 'broken') {
          this.dith(cg.x, cg.y + cg.h, cg.w + 3, 1, 'k');
          this.rect(cg.x + cg.w / 2 - 1, cg.y - 3, 2, 3, 'w');
          // back bars (in shade) then front bars
          for (let x = cg.x + 1; x < cg.x + cg.w; x += 3) this.dith(x + 1, cg.y + 3, 1, cg.h - 6, 'c');
          this.drawSpr(this.spr.bird[0], cg.x + 4, cg.y + 9, 1);
          this.rect(cg.x + 2, cg.y, cg.w - 4, 1, 'w');
          this.rect(cg.x + 1, cg.y + 1, cg.w - 2, 1, 'w');
          this.rect(cg.x, cg.y + 2, cg.w, 1, 'c');
          for (let x = cg.x; x < cg.x + cg.w; x += 3) this.rect(x, cg.y + 2, 1, cg.h - 5, x < cg.x + cg.w / 2 ? 'w' : 'c');
          this.rect(cg.x + cg.w - 1, cg.y + 2, 1, cg.h - 5, 'c');
          // base box
          this.rect(cg.x - 1, cg.y + cg.h - 4, cg.w + 2, 1, 'w');
          this.rect(cg.x - 1, cg.y + cg.h - 3, cg.w + 2, 3, 'm');
          this.dith(cg.x + cg.w - 4, cg.y + cg.h - 3, 5, 3, 'k');
        } else {
          this.floorShadow(cg.x, cg.x + cg.w);
          for (let i = 0; i < 6; i++) this.rect(cg.x - 6 + i * 6, 177 - (i % 2) * 2, 4, 1, i % 2 ? 'c' : 'w');
          this.rect(cg.x - 1, 176, cg.w + 2, 1, 'w');
          this.rect(cg.x - 1, 177, cg.w + 2, 3, 'm');
        }
        if (R.bird) {
          this.dropShadow(R.bird.x + 4, R.bird.y + 5, R.plats, 6);
          this.drawSpr(this.spr.bird[Math.floor(R.bird.t * 8) % 2], R.bird.x, R.bird.y, R.bird.vx >= 0 ? 1 : -1);
        }
        break;
      }
      case 'library':
        for (const v of R.vases) {
          if (v.state === 'broken') {
            this.dith(v.x - 3, 180, 14, 2, 'k');
            this.rect(v.x - 2, 178, 3, 2, 'c');
            this.rect(v.x - 2, 178, 1, 1, 'w');
            this.rect(v.x + 3, 177, 2, 3, 'c');
            this.rect(v.x + 3, 177, 1, 1, 'w');
            this.rect(v.x + 8, 178, 3, 2, 'c');
          } else {
            this.dropShadow(v.x + 4, v.y + v.h, R.plats, 9);
            this.drawSpr(this.spr.vase, v.x, v.y, 1);
          }
        }
        for (const sp of R.spiders) {
          g.fillStyle = PAL.w;
          for (let y = 9; y < sp.y; y += 2) g.fillRect(sp.x, y, 1, 1);
          this.dropShadow(sp.x, sp.y + 3, R.plats, 6);
          this.drawSpr(this.spr.spider, sp.x - 3, sp.y - 2, 1);
        }
        this.text(`VASES ${R.broken}/${R.vases.length}`, 160, 14, 'c', 1, true);
        break;
      case 'kennel':
        for (const b of R.bowls) {
          this.dith(b.x - 2, 180, b.w + 5, 2, 'k');
          this.rect(b.x, b.y + 1, b.w, 3, 'm');
          this.rect(b.x, b.y + 1, 2, 3, 'w');
          this.dith(b.x + b.w - 3, b.y + 1, 3, 4, 'k');
          this.rect(b.x + 1, b.y + 4, b.w - 2, 1, 'm');
          this.rect(b.x, b.y, b.w, 1, 'w');
          if (b.milk > 0) this.rect(b.x + 1, b.y + 1, Math.max(1, Math.round((b.w - 2) * b.milk)), 1, 'w');
          else this.rect(b.x + 1, b.y + 1, b.w - 2, 1, 'k');
        }
        for (const d of R.dogs) {
          this.floorShadow(d.x + 1, d.x + d.w - 1);
          if (d.awake) this.drawSpr(this.spr.dog[Math.floor(d.anim) % 2], d.x, d.y, d.dir);
          else {
            this.drawSpr(this.spr.dogSleep, d.x, d.y, 1);
            const zy = d.y - 6 - ((this.t * 8 + d.x) % 10);
            this.text('Z', d.x + 18, zy, 'c');
            this.rect(d.x + 1, d.y - 4, 12, 1, 'w');
            this.rect(d.x + 1, d.y - 4, Math.round(12 * Math.min(1, d.noise)), 1, d.noise > 0.65 ? 'm' : 'c');
          }
        }
        break;
      case 'aquarium': {
        const B = R.bowl;
        for (const f of R.fish) this.drawSpr(this.spr.fish, f.x, f.y + (f.dy || 0), f.vx >= 0 ? 1 : -1);
        for (const e of R.eels) this.drawSpr(this.spr.eel[Math.floor(e.t * 6) % 2], e.x, e.y, e.vx >= 0 ? 1 : -1);
        g.fillStyle = PAL.w;
        for (const b of R.bubbles) g.fillRect(Math.round(b.x), Math.round(b.y), 1, 1);
        break;
      }
      default:
    }
    // footprints
    g.fillStyle = PAL.w;
    for (const p of R.prints) {
      const y = 182 + (p.alt ? 2 : 0);
      g.fillRect(p.x - 1, y, 2, 1);
      g.fillRect(p.x - 1 + p.face * 2, y - 1, 1, 1);
      g.fillRect(p.x - 1 + p.face * 2, y + 1, 1, 1);
    }
    if (R.broom) {
      this.floorShadow(R.broom.x, R.broom.x + 10);
      this.drawBroom(R.broom);
    }
    for (const p of this.parts) {
      g.fillStyle = PAL[p.col];
      g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
    }
    const c = this.cat;
    if (!c.dead && !c.swim) this.dropShadow(c.x + 7, c.y + c.h, R.plats);
    this.drawCat(c);
    if (R.type === 'aquarium') this.drawGlass(R);
  }

  // the fishbowl glass is drawn last so Tom is seen inside it
  drawGlass(R) {
    const B = R.bowl;
    const h = B.bottom - B.rim + 2;
    this.rect(B.x1 - 1, B.rim, 1, h, 'w');
    this.rect(B.x2, B.rim, 1, h, 'w');
    this.dith(B.x2 - 2, B.rim + 2, 2, h - 4, 'c');
    this.rect(B.x1 - 1, B.bottom + 1, B.x2 - B.x1 + 2, 1, 'w');
    this.rect(B.x1 - 5, B.rim, 5, 1, 'w');
    this.rect(B.x2 + 1, B.rim, 5, 1, 'w');
    this.rect(B.x1 - 5, B.rim + 1, 5, 1, 'c');
    this.rect(B.x2 + 1, B.rim + 1, 5, 1, 'c');
    // curved reflections
    this.rect(B.x1 + 3, B.rim + 8, 1, 26, 'w');
    this.dith(B.x1 + 4, B.rim + 6, 1, 32, 'w');
    this.rect(B.x1 + 3, B.rim + 38, 1, 3, 'w');
    this.dith(B.x2 - 8, B.rim + 6, 1, 6, 'w');
    this.text(`FISH ${R.fish.length}`, 160, 14, 'c', 1, true);
    this.text('AIR', 250, 14, 'w');
    this.rect(264, 14, 42, 5, 'w');
    this.rect(265, 15, 40, 3, 'k');
    this.rect(265, 15, Math.max(0, Math.round(40 * R.air)), 3, R.air < 0.3 && Math.floor(this.t * 6) % 2 ? 'm' : 'c');
  }

  drawRoomBase(type) {
    const g = this.g;
    this.rect(0, 8, W, 172, 'k');
    switch (type) {
      case 'pantry':
        g.fillStyle = PAL.c;
        for (let x = 4; x < W; x += 12) g.fillRect(x, 8, 1, 172);
        g.fillStyle = PAL.m;
        for (let y = 14; y < 180; y += 12) for (let x = 10; x < W; x += 12) g.fillRect(x, y, 1, 1);
        break;
      case 'aviary':
        g.fillStyle = PAL.m;
        for (let y = 14; y < 180; y += 10)
          for (let x = (y / 10) % 2 ? 5 : 0; x < W; x += 10) {
            g.fillRect(x, y, 1, 1);
            g.fillRect(x - 1, y + 1, 3, 1);
            g.fillRect(x, y + 2, 1, 1);
          }
        break;
      case 'library':
        // wood panelling with raised panels
        for (let x = 0; x < W; x += 32) {
          this.rect(x, 8, 1, 172, 'm');
          this.rect(x + 4, 20, 1, 140, 'm');
          this.rect(x + 4, 20, 24, 1, 'm');
          this.dith(x + 28, 20, 1, 140, 'm');
          this.dith(x + 4, 160, 25, 1, 'm');
        }
        break;
      case 'kennel':
        g.fillStyle = PAL.c;
        for (let y = 12; y < 180; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < W; x += 8) g.fillRect(x, y, 1, 1);
        break;
      case 'aquarium':
        g.fillStyle = PAL.m;
        for (let y = 16; y < 180; y += 14) for (let x = 0; x < W; x += 2) g.fillRect(x, y + Math.round(Math.sin(x / 6) * 2), 1, 1);
        break;
      default:
    }
    // shading into the corners of the room and under the ceiling
    this.dith(0, 8, 6, 172, 'k');
    this.dith4(6, 8, 6, 172, 'k');
    this.dith(W - 6, 8, 6, 172, 'k');
    this.dith4(W - 12, 8, 6, 172, 'k');
    this.rect(0, 8, W, 1, 'w');
    this.rect(0, 9, W, 2, 'c');
    this.rect(0, 11, W, 1, 'k');
    this.dith(0, 12, W, 2, 'k');
    // the window Tom came in through, set into the wall
    this.rect(10, 11, 38, 28, 'w');
    this.rect(46, 12, 2, 27, 'c');
    this.rect(11, 37, 37, 2, 'c');
    this.rect(13, 13, 32, 23, 'k');
    this.dith(13, 13, 32, 2, 'c');
    this.dith(13, 13, 2, 23, 'c');
    this.rect(20, 19, 1, 1, 'w');
    this.rect(34, 23, 1, 1, 'w');
    this.rect(27, 30, 1, 1, 'w');
    this.rect(37, 17, 4, 4, 'c');
    this.rect(36, 18, 1, 2, 'c');
    this.rect(8, 39, 42, 1, 'w');
    this.rect(8, 40, 42, 2, 'c');
    this.dith(9, 42, 42, 2, 'k');
    // skirting board
    this.rect(0, 173, W, 1, 'w');
    this.rect(0, 174, W, 5, 'c');
    this.dith(0, 177, W, 2, 'k');
    this.rect(0, 179, W, 1, 'k');
    // floorboards in perspective
    this.rect(0, 180, W, 1, 'w');
    this.rect(0, 181, W, 19, 'm');
    this.dith(0, 181, W, 1, 'k');
    for (const yy of [183, 186, 190, 195]) this.rect(0, yy, W, 1, 'k');
    const vx = 160;
    const vy = 120;
    for (let x0 = -480; x0 < 800; x0 += 36) {
      for (let y = 181; y < H; y++) {
        const t = (y - vy) / (H - vy);
        const x = Math.round(vx + (x0 - vx) * t);
        if (x >= 0 && x < W) this.rect(x, y, 1, 1, 'k');
      }
    }
    this.dith4(0, 196, W, 4, 'w');
  }

  drawTable(t) {
    this.backLeg(t.x1 + 10, t.y + 5, 178);
    this.backLeg(t.x2 - 12, t.y + 5, 178);
    this.slab(t.x1, t.x2, t.y, 'w', 'c', 3, 3);
    this.leg(t.x1 + 3, t.y + 6, 180);
    this.leg(t.x2 - 6, t.y + 6, 180);
    this.floorShadow(t.x1, t.x2);
  }
  drawStool(s) {
    this.backLeg(s.x1 + 8, s.y + 5, 178);
    this.backLeg(s.x2 - 9, s.y + 5, 178);
    this.slab(s.x1, s.x2, s.y, 'm', 'c', 3, 2);
    this.leg(s.x1 + 2, s.y + 5, 180);
    this.leg(s.x2 - 5, s.y + 5, 180);
    this.floorShadow(s.x1, s.x2);
  }
  drawShelf(s) {
    this.slab(s.x1, s.x2, s.y, 'w', 'c');
    for (const bx of [s.x1 + 6, s.x2 - 9]) {
      this.rect(bx, s.y + 6, 2, 5, 'c');
      this.rect(bx + 1, s.y + 11, 1, 2, 'c');
    }
  }
  drawBroom(b) {
    const g = this.g;
    const lean = -b.dir * 5;
    g.fillStyle = PAL.m;
    for (let i = 0; i < 30; i++) g.fillRect(Math.round(b.x + 5 + (lean * (30 - i)) / 30), 140 + i, 1, 1);
    g.fillStyle = PAL.c;
    g.fillRect(b.x + 1, 169, 9, 2);
    g.fillStyle = PAL.w;
    g.fillRect(b.x + 1, 169, 9, 1);
    const wig = Math.floor(b.anim) % 2;
    for (let x = 0; x < 11; x += 2) g.fillRect(b.x + x - 1 + wig, 171, 1, 9);
    this.dith(b.x + 5, 171, 6, 9, 'k');
  }

  // ======================================================================
  // LOVE TOWER
  // ======================================================================
  enterLove() {
    this.scene = 'love';
    this.setPalette(1);
    const L = this.level;
    const Lv = (this.love = { t: 0, won: false, wonT: 0 });
    Lv.ys = [180, 148, 116, 84, 52];
    if (this.bg) for (const k of Object.keys(this.bg)) if (k.startsWith('love-')) delete this.bg[k];
    Lv.plats = [{ x1: 0, x2: W, y: 180 }];
    Lv.gaps = [0];
    let prev = -100;
    for (let i = 1; i < Lv.ys.length; i++) {
      let gx;
      do gx = Math.round(i === 4 ? rnd(30, 200) : rnd(24, 268));
      while (Math.abs(gx - prev) < 60);
      prev = gx;
      Lv.gaps.push(gx);
      Lv.plats.push({ x1: 8, x2: gx, y: Lv.ys[i], solid: true, th: 3 });
      Lv.plats.push({ x1: gx + 28, x2: W - 8, y: Lv.ys[i], solid: true, th: 3 });
    }
    Lv.rivals = [];
    const nr = Math.min(5, 2 + L);
    for (let i = 0; i < nr; i++) {
      const fi = 1 + (i % 3);
      Lv.rivals.push({ fi, x: rnd(20, 280), y: Lv.ys[fi] - 10, w: 14, h: 10, dir: Math.random() < 0.5 ? 1 : -1, spd: 28 + L * 6 + i * 4, anim: 0 });
    }
    Lv.cupid = { x: 40, y: 14, dir: 1, shootT: 1.5 };
    Lv.hearts = [];
    Lv.mimi = { x: 282, y: 52 - 10, w: 14, h: 10 };
    this.cat = this.newCat(14, 170);
    this.cat.inv = 1.5;
    this.fx = [];
    this.parts = [];
    this.say(160, 100, 'CLIMB UP TO MIMI!', 'm', 2, true);
    this.snd.sfx('enter');
    this.snd.playSong('love');
  }

  knockDown() {
    const Lv = this.love;
    const c = this.cat;
    this.snd.sfx('hit');
    c.inv = 1.6;
    c.stun = 0.4;
    const bottom = c.y + c.h;
    let cur = 0;
    for (let i = 0; i < Lv.ys.length; i++) if (Lv.ys[i] >= bottom - 1) cur = i;
    const tgt = Math.max(0, cur - 1);
    c.y = Lv.ys[tgt] - c.h;
    c.vy = 0;
    this.say(c.x, c.y - 8, 'OUCH!', 'c');
  }

  updateLove(dt) {
    const Lv = this.love;
    const c = this.cat;
    const L = this.level;
    Lv.t += dt;
    if (Lv.won) {
      Lv.wonT -= dt;
      if (Math.random() < dt * 12)
        this.parts.push({ x: Lv.mimi.x + rnd(-10, 10), y: Lv.mimi.y, vx: rnd(-30, 30), vy: rnd(-60, -20), g: 0, t: 1.5, col: 'm', heart: true });
      if (Lv.wonT <= 0) {
        this.bonus = 1000 * L;
        this.addScore(this.bonus);
        this.level++;
        this.hearts = 0;
        if (this.lives < 9) this.lives++;
        this.scene = 'levelup';
        this.msgT = 3;
        this.snd.playSong('bonus');
      }
      return;
    }
    this.moveCat(c, dt, Lv.plats, 8, W - 8);
    const cb = this.catBox(c);
    for (const r of Lv.rivals) {
      r.x += r.dir * r.spd * dt;
      r.anim += dt * 10;
      const gx = Lv.gaps[r.fi];
      if (r.dir > 0 && r.x + r.w > gx && r.x < gx + 28) {
        r.x = gx - r.w;
        r.dir = -1;
      } else if (r.dir < 0 && r.x < gx + 28 && r.x + r.w > gx) {
        r.x = gx + 28;
        r.dir = 1;
      }
      if (r.x < 10) {
        r.x = 10;
        r.dir = 1;
      }
      if (r.x > W - 24) {
        r.x = W - 24;
        r.dir = -1;
      }
      if (c.inv <= 0 && hit(cb, { x: r.x + 2, y: r.y + 2, w: 10, h: 8 })) this.knockDown();
    }
    const cu = Lv.cupid;
    cu.x += cu.dir * 45 * dt;
    if (cu.x < 10 || cu.x > W - 30) cu.dir *= -1;
    cu.shootT -= dt;
    if (cu.shootT <= 0) {
      cu.shootT = Math.max(0.9, 2.2 - L * 0.2);
      Lv.hearts.push({ x: cu.x + 4, y: 24, vy: 32 + L * 5 });
      this.snd.sfx('tick');
    }
    for (const h of Lv.hearts) {
      h.y += h.vy * dt;
      if (c.inv <= 0 && hit(cb, { x: h.x + 1, y: h.y + 1, w: 6, h: 5 })) {
        h.y = 999;
        this.knockDown();
      }
    }
    Lv.hearts = Lv.hearts.filter((h) => h.y < 185);
    if (hit(cb, Lv.mimi)) {
      Lv.won = true;
      Lv.wonT = 3.5;
      c.x = Lv.mimi.x - c.w + 1;
      c.y = Lv.mimi.y;
      c.face = 1;
      c.vx = 0;
      this.snd.sfx('kiss');
      this.snd.playSong('win');
      this.say(160, 100, 'TRUE LOVE!', 'm', 3.5, true);
    }
  }

  drawLove() {
    const g = this.g;
    const Lv = this.love;
    // starry night with faint hearts
    g.fillStyle = PAL.c;
    for (let i = 0; i < 40; i++) g.fillRect((i * 97) % W, 10 + ((i * 53) % 170), 1, 1);
    for (let i = 0; i < 8; i++) {
      const s = this.spr.sheartE;
      g.drawImage(s.r, (i * 71 + 20) % 300, 20 + ((i * 41) % 150));
    }
    this.cached('love-' + Lv.gaps.join('-'), () => {
      for (const p of Lv.plats) {
        if (p.y === 180) continue;
        // girders: lit top, brick front, shadow beneath
        this.rect(p.x1, p.y, p.x2 - p.x1, 1, 'w');
        this.rect(p.x1, p.y + 1, p.x2 - p.x1, 3, 'm');
        for (let x = p.x1; x < p.x2; x += 6) this.rect(x, p.y + 2, 1, 2, 'k');
        this.dith(p.x1, p.y + 4, p.x2 - p.x1, 2, 'k');
        this.dith4(p.x1 + 2, p.y + 6, p.x2 - p.x1 - 2, 2, 'k');
        // end caps show the thickness
        this.rect(p.x2 - 1, p.y, 1, 4, 'c');
        this.rect(p.x1, p.y, 1, 4, 'w');
      }
      this.rect(0, 180, W, 1, 'w');
      this.dith(0, 181, W, 2, 'k');
      const g2 = this.g;
      g2.fillStyle = PAL.m;
      for (let y = 183; y < H; y += 2) for (let x = (y / 2) % 2 ? 0 : 2; x < W; x += 4) g2.fillRect(x, y, 1, 1);
    });
    for (const r of Lv.rivals) this.dropShadow(r.x + 7, r.y + r.h, Lv.plats);
    if (!this.cat.dead) this.dropShadow(this.cat.x + 7, this.cat.y + this.cat.h, Lv.plats);
    this.dropShadow(Lv.mimi.x + 7, Lv.mimi.y + 10, Lv.plats);
    for (const r of Lv.rivals) {
      const f = this.spr.rivalAnim.walk[Math.floor(r.anim) % 4];
      g.drawImage(r.dir > 0 ? f.r : f.l, Math.round(r.x - 2), Math.round(r.y - 1));
    }
    const m = Lv.mimi;
    const mf = this.spr.mimi[0];
    g.drawImage(mf.l, m.x - 2, m.y - 1);
    if (Math.floor(this.t * 3) % 2 || Lv.won) this.drawSpr(this.spr.heart, m.x + 3, m.y - 10, 1);
    const cu = Lv.cupid;
    this.drawSpr(this.spr.cupid, cu.x, cu.y + Math.round(Math.sin(this.t * 6) * 2), cu.dir);
    for (const h of Lv.hearts) this.drawSpr(this.spr.heart, h.x, h.y, 1);
    for (const p of this.parts) g.drawImage(this.spr.sheart.r, Math.round(p.x), Math.round(p.y));
    this.drawCat(this.cat);
  }

  // ======================================================================
  // DRAW
  // ======================================================================
  drawSpr(s, x, y, dir = 1) {
    this.g.drawImage(dir >= 0 ? s.r : s.l, Math.round(x - 1), Math.round(y - 1));
  }
  catSprite(c, S = this.spr.tom) {
    if (c.dead) return S.stand;
    const tiltIdx = (v) => 2 + Math.max(-2, Math.min(2, Math.round(v * 2)));
    if (c.swim) {
      const inp = this.input;
      const t = inp.up ? -0.5 : inp.down ? 0.5 : 0;
      const moving = c.vx !== 0 || inp.up || inp.down;
      const set = moving && Math.floor(c.anim) % 2 ? S.stroke : S.leap;
      return set[tiltIdx(t)];
    }
    if (!c.onGround) {
      if (c.vx !== 0) return S.leap[tiltIdx(c.vy / JUMPV)]; // nose up rising, nose down falling
      return c.vy < 0 ? S.tuck : S.spread;
    }
    if (c.landT > 0) return S.squash;
    if (c.vx !== 0) return S.walk[Math.floor(c.anim) % 4];
    return S.stand;
  }
  drawCat(c) {
    const g = this.g;
    const s = this.catSprite(c);
    const x = Math.round(c.x + c.w / 2 - s.w / 2);
    const y = s.center ? Math.round(c.y + c.h / 2 - s.h / 2) : Math.round(c.y + c.h + 1 - s.h);
    if (c.dead) {
      if (Math.floor(this.t * 10) % 2) return;
      g.save();
      g.translate(x, Math.round(c.y + c.h + 1));
      g.scale(1, -1);
      g.drawImage(c.face > 0 ? s.r : s.l, 0, 0);
      g.restore();
      return;
    }
    if (c.inv > 0 && Math.floor(this.t * 16) % 2) return;
    g.drawImage(c.face > 0 ? s.r : s.l, x, y);
  }

  text(str, x, y, col = 'w', scale = 1, center = false) {
    const g = this.g;
    str = String(str).toUpperCase();
    const cw = 4 * scale;
    if (center) x = Math.round(x - (str.length * cw - scale) / 2);
    g.fillStyle = PAL[col];
    for (const ch of str) {
      const gl = FONT[ch] || FONT[' '];
      for (let i = 0; i < 15; i++) if (gl[i] === '1') g.fillRect(x + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale);
      x += cw;
    }
  }
  textBox(str, y, col, scale = 1) {
    const g = this.g;
    const w = str.length * 4 * scale + 6;
    g.fillStyle = '#000';
    g.fillRect(Math.round(160 - w / 2), y - 3, w, 5 * scale + 6);
    this.text(str, 160, y, col, scale, true);
  }

  drawHud() {
    const g = this.g;
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, 8);
    this.text('SC ' + String(this.score).padStart(6, '0'), 2, 2, 'w');
    this.text('HI ' + String(this.hi).padStart(6, '0'), 44, 2, 'c');
    this.text('LV ' + this.level, 88, 2, 'm');
    // lives as little cat heads
    for (let i = 0; i < Math.min(this.lives, 9); i++) {
      const x = 112 + i * 7;
      g.fillStyle = PAL.w;
      g.fillRect(x, 3, 5, 3);
      g.fillRect(x, 2, 1, 1);
      g.fillRect(x + 4, 2, 1, 1);
      g.fillStyle = PAL.c;
      g.fillRect(x + 1, 4, 1, 1);
      g.fillRect(x + 3, 4, 1, 1);
    }
    const need = this.heartsNeeded();
    for (let i = 0; i < need; i++) g.drawImage((i < this.hearts ? this.spr.sheart : this.spr.sheartE).r, 178 + i * 7, 2);
    if (this.scene === 'room' || this.prevScene === 'room') this.text(ROOM_NAMES[this.room.type], W - 2 - ROOM_NAMES[this.room.type].length * 4, 2, 'c');
    else if (this.scene === 'love' || this.prevScene === 'love') this.text('LOVE TOWER', W - 42, 2, 'm');
    else this.text('THE ALLEY', W - 38, 2, 'c');
  }

  drawTitle() {
    const g = this.g;
    // building backdrop
    g.fillStyle = PAL.m;
    for (let y = 110; y < 150; y += 6) {
      g.fillRect(0, y, W, 1);
      const off = (y / 6) % 2 ? 0 : 8;
      for (let x = off; x < W; x += 16) g.fillRect(x, y, 1, 6);
    }
    this.drawWindow({ x: 40, y: 116, w: 34, h: 22, open: 0 });
    this.drawWindow({ x: 143, y: 116, w: 34, h: 22, love: true });
    this.drawWindow({ x: 246, y: 116, w: 34, h: 22, open: 0 });
    this.dith(0, 154, W, 6, 'k');
    for (let x = 0; x < W; x += 10) {
      this.rect(x, 162, 6, 26, 'w');
      this.rect(x + 6, 162, 1, 26, 'c');
      this.dith(x + 7, 162, 1, 26, 'c');
      this.rect(x + 1, 161, 5, 1, 'w');
      this.rect(x + 3, 160, 2, 1, 'w');
    }
    this.rect(0, 170, W, 1, 'w');
    this.rect(0, 171, W, 2, 'c');
    this.dith(0, 173, W, 2, 'k');
    this.rect(0, 188, W, 1, 'c');
    this.dith(0, 189, W, 2, 'k');
    this.dith(Math.round(this.demo.x) + 2, 161, 12, 1, 'k');
    const d = this.demo;
    const f = this.spr.tom.walk[Math.floor(this.titleT * 10) % 4];
    g.drawImage(d.dir > 0 ? f.r : f.l, Math.round(d.x), 150);

    this.text('ALLEY', 160, 18, 'm', 6, true);
    this.text('TOM', 160, 54, 'c', 6, true);
    this.text('A TRIBUTE TO THE 1984 PC CLASSIC', 160, 92, 'w', 1, true);
    if (Math.floor(this.titleT * 2) % 2) this.text('TAP OR PRESS SPACE TO START', 160, 101, 'c', 1, true);
    this.text('ARROWS MOVE  SPACE JUMP  DOWN DROP  P PAUSE', 160, 192, 'w', 1, true);
    this.text('HI ' + String(this.hi).padStart(6, '0'), 160, 8, 'w', 1, true);
  }

  draw() {
    const g = this.g;
    g.fillStyle = '#000';
    g.fillRect(0, 0, W, H);
    const sc = this.scene === 'dying' ? this.prevScene : this.scene;
    switch (sc) {
      case 'title': this.drawTitle(); break;
      case 'alley': this.drawAlley(); break;
      case 'room': this.drawRoom(); break;
      case 'love': this.drawLove(); break;
      case 'bonus': {
        this.text('ROOM CLEARED!', 160, 50, 'c', 3, true);
        this.text('BONUS ' + this.bonus, 160, 90, 'w', 2, true);
        const need = this.heartsNeeded();
        for (let i = 0; i < need; i++) {
          const s = i < this.hearts ? this.spr.heart : null;
          if (s) g.drawImage(s.r, 160 - need * 6 + i * 12, 120);
          else this.text('*', 160 - need * 6 + i * 12 + 1, 121, 'c');
        }
        if (this.hearts >= need) this.text('MIMI IS WAITING!', 160, 145, 'm', 2, true);
        else this.text(`${need - this.hearts} MORE TO WIN HER HEART`, 160, 145, 'w', 1, true);
        break;
      }
      case 'levelup':
        this.text('LEVEL ' + (this.level - 1) + ' COMPLETE', 160, 50, 'm', 2, true);
        this.text('BONUS ' + this.bonus, 160, 80, 'w', 2, true);
        this.text('+1 CAT', 160, 104, 'c', 2, true);
        this.drawSpr(this.spr.cat[0], 138, 140, 1);
        this.drawSpr(this.spr.mimi[0], 160, 140, -1);
        this.drawSpr(this.spr.heart, 153, 126, 1);
        break;
      case 'gameover':
        this.text('GAME OVER', 160, 60, 'm', 4, true);
        this.text('SCORE ' + this.score, 160, 100, 'w', 2, true);
        this.text('HI ' + this.hi, 160, 118, 'c', 2, true);
        if (this.msgT <= 0 && Math.floor(this.t * 2) % 2) this.text('TAP OR PRESS SPACE', 160, 150, 'w', 1, true);
        break;
      default:
    }
    if (['alley', 'room', 'love', 'bonus', 'levelup', 'dying'].includes(this.scene)) this.drawHud();
    for (const f of this.fx) {
      if (f.big) this.textBox(f.txt, f.y, f.col);
      else this.text(f.txt, f.x, Math.round(f.y), f.col);
    }
    if (this.paused) {
      this.textBox('PAUSED', 96, 'w', 2);
    }
  }
}
