// Soft, synthesized sounds (no audio files): a gentle page turn and a cover thud.
// Everything runs through one quiet master bus with a soft compressor, so no
// sound can ever jump out loudly.
let ctx = null;
let bus = null;
let pink = null;
let enabled = true;

export const setSoundEnabled = (v) => (enabled = v);

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    bus = ctx.createGain();
    bus.gain.value = 0.8;
    const soft = ctx.createDynamicsCompressor();
    soft.threshold.value = -26;
    soft.knee.value = 20;
    soft.ratio.value = 3;
    soft.attack.value = 0.004;
    soft.release.value = 0.25;
    bus.connect(soft).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

/** Call on the first tap/keypress: phones only allow sound after a user gesture. */
export function unlockAudio() {
  if (enabled) audio();
}

/** Two seconds of pink noise — warmer and less hissy than white noise. */
function pinkNoise(c) {
  if (pink) return pink;
  const len = c.sampleRate * 2;
  pink = c.createBuffer(1, len, c.sampleRate);
  const d = pink.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return pink;
}

function noise(c, at, length) {
  const src = c.createBufferSource();
  src.buffer = pinkNoise(c);
  src.start(at, Math.random() * (2 - length - 0.05), length);
  return src;
}

function filter(c, type, freq, q = 0.7, gainDb = 0) {
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  f.gain.value = gainDb;
  return f;
}

/** A gain envelope: silent → peak (after `attack`) → silent (at `end`). */
function envelope(c, at, peak, attack, end) {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + end);
  return g;
}

/**
 * A soft page turn: the corner lifts with a few tiny paper ticks, the page
 * swishes through the air (travelling right→left in stereo), then settles.
 * @param {{dir?: number, duration?: number, volume?: number}} opts
 *   dir: +1 forward / -1 back, duration: length of the turn animation (s),
 *   volume: 0..1 (extra pages in a riffle play quieter).
 */
export function playFlip({ dir = 1, duration = 1, volume = 1 } = {}) {
  if (!enabled) return;
  const c = audio();
  if (!c) return;
  const t0 = c.currentTime + 0.02;
  const d = Math.min(1.4, Math.max(0.35, duration));

  const out = c.createGain();
  out.gain.value = volume;
  if (c.createStereoPanner) {
    const pan = c.createStereoPanner();
    pan.pan.setValueAtTime(0.4 * dir, t0);
    pan.pan.linearRampToValueAtTime(-0.4 * dir, t0 + d);
    out.connect(pan).connect(bus);
  } else {
    out.connect(bus);
  }

  // 1. Lift: tiny, soft paper ticks as the corner is picked up.
  const ticks = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < ticks; i++) {
    const t = t0 + Math.random() * 0.14;
    noise(c, t, 0.05)
      .connect(filter(c, 'bandpass', 2400 + Math.random() * 1800, 1.2))
      .connect(envelope(c, t, 0.035 + Math.random() * 0.03, 0.004, 0.03 + Math.random() * 0.02))
      .connect(out);
  }

  // 2. Swish: air moving as the page sweeps over — rises, then falls away.
  const ts = t0 + 0.05;
  const band = filter(c, 'bandpass', 650, 0.6);
  band.frequency.setValueAtTime(650, ts);
  band.frequency.exponentialRampToValueAtTime(1700, ts + d * 0.45);
  band.frequency.exponentialRampToValueAtTime(700, ts + d * 0.85);
  noise(c, ts, d)
    .connect(band)
    .connect(filter(c, 'lowpass', 3200, 0.5))
    .connect(envelope(c, ts, 0.13, d * 0.4, d * 0.88))
    .connect(out);

  // 3. Settle: the page lands softly on the others.
  const tl = t0 + d * 0.84;
  noise(c, tl, 0.16)
    .connect(filter(c, 'lowpass', 900, 0.6))
    .connect(filter(c, 'peaking', 260, 1, 6)) // a little body, like paper landing
    .connect(envelope(c, tl, 0.07, 0.012, 0.14))
    .connect(out);
}

/** Soft, low thud of the cover closing or landing open. */
export function playThud(delay = 0) {
  if (!enabled) return;
  const c = audio();
  if (!c) return;
  const t0 = c.currentTime + delay;
  noise(c, t0, 0.3)
    .connect(filter(c, 'lowpass', 220, 0.7))
    .connect(envelope(c, t0, 0.45, 0.012, 0.26))
    .connect(bus);
}
