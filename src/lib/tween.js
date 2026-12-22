// Minimal time-based tweening, driven by the render loop.

export const ease = {
  linear: (t) => t,
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2),
};

const active = new Set();

/**
 * Run fn(eased 0..1) every frame for `duration` seconds.
 * Returns { promise, cancel }.
 */
export function tween(duration, fn, { easing = ease.inOutCubic, delay = 0 } = {}) {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  const tw = { start: null, duration: Math.max(0.0001, duration), delay, fn, easing, resolve };
  active.add(tw);
  return {
    promise,
    cancel() {
      if (active.delete(tw)) resolve(false);
    },
  };
}

export function updateTweens(now) {
  for (const tw of active) {
    if (tw.start === null) tw.start = now + tw.delay;
    const raw = (now - tw.start) / tw.duration;
    if (raw < 0) continue;
    const k = Math.min(1, raw);
    tw.fn(tw.easing(k), k);
    if (k >= 1) {
      active.delete(tw);
      tw.resolve(true);
    }
  }
}

export const tweensRunning = () => active.size > 0;

export const lerp = (a, b, t) => a + (b - a) * t;
