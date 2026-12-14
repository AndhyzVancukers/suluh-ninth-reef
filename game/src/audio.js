// Tiny WebAudio synth: every sound is generated, nothing is loaded.
// A soft gamelan-ish pluck scale (pelog-flavoured) for UI, thuds and chimes for combat.

let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t0 = a.currentTime + delay;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, gain = 0.1, delay = 0, low = 400) {
  if (muted) return;
  const a = ac(); if (!a) return;
  const t0 = a.currentTime + delay;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource(); src.buffer = buf;
  const filt = a.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = low;
  const g = a.createGain(); g.gain.value = gain;
  src.connect(filt).connect(g).connect(a.destination);
  src.start(t0);
}

// Pelog-ish scale around D4.
const SCALE = [293.66, 311.13, 349.23, 440.0, 466.16, 587.33, 622.25, 698.46];

export const sfx = {
  select() { tone(SCALE[3], 0.14, 'triangle', 0.07); },
  move() { noise(0.12, 0.035, 0, 900); tone(SCALE[1], 0.1, 'sine', 0.04); },
  confirm() { tone(SCALE[4], 0.16, 'triangle', 0.08); tone(SCALE[5], 0.2, 'triangle', 0.06, null, 0.07); },
  cancel() { tone(SCALE[2], 0.14, 'triangle', 0.06, SCALE[0]); },
  hit() { noise(0.16, 0.16, 0, 700); tone(140, 0.18, 'square', 0.05, 70); },
  crit() { noise(0.22, 0.2, 0, 1400); tone(SCALE[7], 0.3, 'triangle', 0.12); tone(SCALE[5], 0.34, 'triangle', 0.1, null, 0.06); },
  miss() { noise(0.18, 0.06, 0, 2400); },
  heal() { tone(SCALE[5], 0.35, 'sine', 0.09); tone(SCALE[7], 0.45, 'sine', 0.07, null, 0.1); },
  burn() { noise(0.35, 0.1, 0, 1800); tone(220, 0.3, 'sawtooth', 0.03, 440); },
  death() { tone(196, 0.5, 'triangle', 0.1, 98); noise(0.4, 0.08, 0, 500); },
  turn() { tone(SCALE[0], 0.4, 'sine', 0.08); tone(SCALE[3], 0.5, 'sine', 0.06, null, 0.12); },
  enemyTurn() { tone(174.61, 0.45, 'triangle', 0.08); tone(155.56, 0.55, 'triangle', 0.07, null, 0.14); },
  victory() { [0, 2, 3, 5, 7].forEach((n, i) => tone(SCALE[n], 0.55, 'triangle', 0.1, null, i * 0.13)); },
  defeat() { [3, 2, 1, 0].forEach((n, i) => tone(SCALE[n] / 2, 0.6, 'triangle', 0.09, null, i * 0.18)); },
  levelup() { [4, 5, 7].forEach((n, i) => tone(SCALE[n], 0.3, 'sine', 0.08, null, i * 0.08)); },
};
