// Tiny WebAudio synth: every sound is an oscillator envelope, no audio
// files. The context is created lazily on the first user gesture so the
// browser autoplay policy never blocks the game, and ?shot= staging
// stays silent.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureCtx() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.12, slideTo = null, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, { gain = 0.08, delay = 0, lowpass = 1200 } = {}) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  click() { tone(660, 0.06, { type: 'triangle', gain: 0.06 }); },
  card() { noise(0.09, { gain: 0.05, lowpass: 2600 }); tone(520, 0.08, { type: 'triangle', gain: 0.05, slideTo: 780 }); },
  draw() { noise(0.07, { gain: 0.04, lowpass: 3000 }); },
  hit() { noise(0.14, { gain: 0.14, lowpass: 900 }); tone(160, 0.16, { type: 'square', gain: 0.07, slideTo: 70 }); },
  heavyHit() { noise(0.22, { gain: 0.18, lowpass: 600 }); tone(110, 0.26, { type: 'square', gain: 0.1, slideTo: 45 }); },
  block() { tone(300, 0.12, { type: 'triangle', gain: 0.1, slideTo: 220 }); noise(0.06, { gain: 0.05, lowpass: 1800 }); },
  hurt() { tone(240, 0.18, { type: 'sawtooth', gain: 0.08, slideTo: 120 }); },
  poison() { tone(420, 0.2, { type: 'sine', gain: 0.07, slideTo: 180 }); },
  buff() { tone(440, 0.12, { type: 'triangle', gain: 0.08 }); tone(660, 0.14, { type: 'triangle', gain: 0.08, delay: 0.09 }); },
  debuff() { tone(380, 0.16, { type: 'triangle', gain: 0.08, slideTo: 210 }); },
  heal() { tone(523, 0.16, { type: 'sine', gain: 0.08 }); tone(784, 0.22, { type: 'sine', gain: 0.08, delay: 0.12 }); },
  gold() { tone(988, 0.09, { type: 'square', gain: 0.05 }); tone(1319, 0.14, { type: 'square', gain: 0.05, delay: 0.07 }); },
  death() { tone(320, 0.4, { type: 'sawtooth', gain: 0.09, slideTo: 55 }); noise(0.3, { gain: 0.08, lowpass: 500 }); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, { type: 'triangle', gain: 0.1, delay: i * 0.14 })); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, { type: 'triangle', gain: 0.1, delay: i * 0.18 })); },
  potion() { tone(700, 0.12, { type: 'sine', gain: 0.08, slideTo: 1050 }); },
};
