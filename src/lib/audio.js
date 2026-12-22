// Tiny synthesized sounds: paper rustle for page turns, a soft thud for the cover.
let ctx = null;
let noise = null;
let enabled = true;

export const setSoundEnabled = (v) => (enabled = v);

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(c) {
  if (noise) return noise;
  const len = c.sampleRate;
  noise = c.createBuffer(1, len, c.sampleRate);
  const d = noise.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    brown = (brown + 0.04 * w) / 1.04;
    // Crackly paper: white noise with random grains
    d[i] = w * 0.5 + brown * 2.5 + (Math.random() < 0.004 ? (Math.random() - 0.5) * 2 : 0);
  }
  return noise;
}

export function playFlip(delay = 0) {
  if (!enabled) return;
  const c = audio();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.7;
  bp.frequency.setValueAtTime(1400, t0);
  bp.frequency.exponentialRampToValueAtTime(4200, t0 + 0.32);
  bp.frequency.exponentialRampToValueAtTime(1800, t0 + 0.6);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.08);
  g.gain.setValueAtTime(0.07, t0 + 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);
  src.connect(bp).connect(g).connect(c.destination);
  src.start(t0, Math.random() * 0.3, 0.75);
}

export function playThud(delay = 0) {
  if (!enabled) return;
  const c = audio();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 260;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
  src.connect(lp).connect(g).connect(c.destination);
  src.start(t0, 0, 0.3);
}
