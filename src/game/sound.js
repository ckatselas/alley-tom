// One-voice square-wave "PC speaker" sound. All tunes are original compositions.
import { playThroughSilentSwitch, setSoundWanted } from './silentSwitch.js';

const SEMI = { C: 0, 'C#': 1, DB: 1, D: 2, 'D#': 3, EB: 3, E: 4, F: 5, 'F#': 6, GB: 6, G: 7, 'G#': 8, AB: 8, A: 9, 'A#': 10, BB: 10, B: 11 };

function hz(n) {
  const m = /^([A-G](?:#|b)?)(\d)$/.exec(n);
  if (!m) return 0;
  const midi = SEMI[m[1].toUpperCase()] + (Number(m[2]) + 1) * 12;
  return 440 * 2 ** ((midi - 69) / 12);
}
// token = NOTE[-len] where len counts eighth notes; R = rest; | is ignored
function parse(str) {
  return str
    .trim()
    .split(/\s+/)
    .filter((t) => t !== '|')
    .map((t) => {
      const [n, l] = t.split('-');
      return { f: n === 'R' ? 0 : hz(n), len: l ? Number(l) : 1 };
    });
}

const SONGS = {
  title: {
    bpm: 150, loop: true, notes: parse(`
      E4 G4 A4 C5-2 A4 G4 E4 | D4 E4 G4-2 E4 D4 C4-2 |
      E4 G4 A4 C5 D5 C5 A4 G4 | A4 G4 E4 D4 C4-3 R |
      G4 G4 A4 G4 E5-2 D5 C5 | A4 C5 D5-2 C5 A4 G4-2 |
      E4 G4 A4 C5 E5 D5 C5 A4 | G4 E4 D4 E4 C4-3 R`),
  },
  alley: {
    bpm: 132, loop: true, notes: parse(`
      C3 E3 G3 A3 Bb3 A3 G3 E3 | C3 E3 G3 A3 Bb3 A3 G3 E3 |
      F3 A3 C4 D4 Eb4 D4 C4 A3 | C3 E3 G3 A3 Bb3 A3 G3 E3 |
      G3 B3 D4 E4 F3 A3 C4 D4 | C3 E3 G3 A3 G3 F3 E3 D3`),
  },
  room: {
    bpm: 168, loop: true, notes: parse(`
      A3 R C4 R E4 D#4 E4 R | A3 R C4 R E4 F4 E4 R |
      D4 R F4 R A4 G#4 A4 R | E4 D4 C4 B3 A3-2 R-2 |
      A3 B3 C4 A3 E4-2 C4 R | F4 E4 D4 C4 B3-2 E3-2 |
      A3 B3 C4 D4 E4 F4 G#4 A4 | E4 C4 B3 G#3 A3-3 R`),
  },
  love: {
    bpm: 112, loop: true, notes: parse(`
      G4-3 E5-3 | D5-2 C5 B4-3 | C5-2 D5 E5-3 | R-3 G4-3 |
      A4-3 F5-3 | E5-2 D5 C5-3 | B4-2 C5 D5-3 | R-3 G4-3 |
      G4-3 G5-3 | F5-2 E5 D5-3 | C5-2 A4 B4-3 | C5-6`),
  },
  bonus: { bpm: 220, loop: false, notes: parse('C5 E5 G5 C6-2 G5 C6-4') },
  win: { bpm: 200, loop: false, notes: parse('G4 C5 E5 G5-2 E5 G5 C6-3 R G5 A5 B5 C6-6') },
  death: { bpm: 220, loop: false, notes: parse('G4 F#4 F4 E4 D#4 D4 C#4 C4 B3-2 C3-4') },
  gameover: { bpm: 110, loop: false, notes: parse('C4-2 G3-2 E3-2 A3 B3 A3 G#3 A#3 G#3 G3-2 F#3 G3-6') },
};

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.cur = null;
    this.timer = null;
    this.pending = null;
  }
  init() {
    playThroughSilentSwitch();
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.11;
        this.master.connect(this.ctx.destination);
        this.mg = this.ctx.createGain();
        this.mg.connect(this.master);
        this.sg = this.ctx.createGain();
        this.sg.connect(this.master);
        if (this.pending) {
          const p = this.pending;
          this.pending = null;
          this.playSong(p);
        }
      }
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    } catch (e) {
      /* audio unavailable */
    }
  }
  setMuted(m) {
    this.muted = m;
    setSoundWanted(!m);
    if (this.master) this.master.gain.value = m ? 0 : 0.11;
  }
  beep(f, t, d, dest, vol = 1) {
    if (!f || !this.ctx) return;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(f, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.setValueAtTime(vol, t + Math.max(0.005, d - 0.008));
    g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  sweep(f1, f2, t, d, dest = this.sg) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + d);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(1, t);
    g.gain.setValueAtTime(1, t + d - 0.01);
    g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + d + 0.02);
  }
  playSong(name) {
    if (!this.ctx) {
      this.pending = name;
      return;
    }
    if (this.cur && this.cur.name === name && SONGS[name].loop) return;
    this.stopSong();
    this.cur = { s: SONGS[name], i: 0, next: this.ctx.currentTime + 0.05, name };
    this.timer = setInterval(() => this.tick(), 25);
    this.tick();
  }
  tick() {
    const c = this.cur;
    if (!c || !this.ctx) return;
    const e = 60 / c.s.bpm / 2;
    while (c.next < this.ctx.currentTime + 0.12) {
      if (c.i >= c.s.notes.length) {
        if (c.s.loop) c.i = 0;
        else {
          this.stopSong();
          return;
        }
      }
      const n = c.s.notes[c.i++];
      const d = n.len * e;
      this.beep(n.f, c.next, d * 0.86, this.mg, 0.8);
      c.next += d;
    }
  }
  stopSong() {
    clearInterval(this.timer);
    this.timer = null;
    this.cur = null;
    this.pending = null;
  }
  sfx(name) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + 0.005;
    const S = this.sg;
    let d = 0.1;
    const seq = (fs, step, vol = 1) => {
      fs.forEach((f, i) => this.beep(f, t + i * step, step * 0.9, S, vol));
      return fs.length * step;
    };
    switch (name) {
      case 'jump': this.sweep(260, 640, t, 0.09); d = 0.09; break;
      case 'catch': d = seq([1046, 1568, 2093], 0.045); break;
      case 'gulp': this.sweep(520, 140, t, 0.13); d = 0.13; break;
      case 'slurp': d = seq([200 + Math.random() * 140], 0.04); break;
      case 'push': d = seq([95], 0.03); break;
      case 'crash': d = seq([900, 310, 760, 220, 640, 180, 420, 120], 0.03); break;
      case 'zap': d = seq([1800, 90, 1800, 90, 1800, 90, 1800, 90, 1800, 90], 0.03); break;
      case 'splash': d = seq([1200, 400, 900, 300, 700, 250], 0.025); break;
      case 'enter': d = seq([523, 659, 784, 1046], 0.05); break;
      case 'bark': d = seq([190, 0, 150], 0.06); break;
      case 'growl': this.sweep(95, 65, t, 0.45); d = 0.45; break;
      case 'throw': this.sweep(1100, 260, t, 0.18); d = 0.18; break;
      case 'broom': d = seq([660, 0, 660, 0, 660], 0.04); break;
      case 'swept': this.sweep(180, 1700, t, 0.4); d = 0.4; break;
      case 'hit': this.sweep(760, 180, t, 0.16); d = 0.16; break;
      case 'kiss': d = seq([1318, 1568, 1318, 1568, 1318, 1568, 2093], 0.045); break;
      case 'air': d = seq([1400], 0.03); break;
      case 'tick': d = seq([1800], 0.015); break;
      default: return;
    }
    // One voice: the tune drops out while an effect plays, like the real speaker
    this.mg.gain.cancelScheduledValues(t);
    this.mg.gain.setValueAtTime(0, t);
    this.mg.gain.setValueAtTime(1, t + d);
  }
}
