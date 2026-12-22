// iOS mutes plain Web Audio when the phone is on silent. Asking for a
// "playback" session and looping a silent <audio> element makes it treat the
// game as media, which still plays.
let el = null;
let wanted = true;

// Half a second of 8-bit silence as a WAV.
function silentWavUrl() {
  const rate = 8000;
  const n = rate / 2;
  const buf = new ArrayBuffer(44 + n);
  const v = new DataView(buf);
  const str = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + n, true);
  str(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  str(36, 'data');
  v.setUint32(40, n, true);
  new Uint8Array(buf, 44).fill(128);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

// Call from a user gesture, before creating or resuming the AudioContext.
export function playThroughSilentSwitch() {
  if (!wanted || document.hidden) return;
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
  } catch (e) {
    /* not supported */
  }
  try {
    if (!el) {
      el = document.createElement('audio');
      el.setAttribute('playsinline', '');
      el.setAttribute('x-webkit-airplay', 'deny');
      el.loop = true;
      el.src = silentWavUrl();
    }
    if (el.paused) el.play().catch(() => {});
  } catch (e) {
    /* not supported */
  }
}

// Tell us when the game's own sound is switched on or off.
export function setSoundWanted(on) {
  wanted = on;
  if (!on) el?.pause();
  else if (el) playThroughSilentSwitch();
}

// iOS only allows audio to start when a finger lifts, not when it lands, so
// games unlock on these as well as on their own controls.
export function onAudioGesture(fn) {
  const events = ['touchend', 'click'];
  events.forEach((n) => window.addEventListener(n, fn, true));
  return () => events.forEach((n) => window.removeEventListener(n, fn, true));
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) el?.pause();
  else if (el) playThroughSilentSwitch();
});
