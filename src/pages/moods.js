// Hand-drawn mood faces, defined once as SVG paths and used by both
// the HTML page (inline SVG) and the canvas textures (Path2D).

const dot = (x, y, r = 1.15) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const FACE = 'M12 3.4c4.9-.2 8.7 3.6 8.6 8.5.1 4.9-3.9 8.8-8.7 8.7-4.8.1-8.6-3.9-8.5-8.7-.1-4.7 3.7-8.4 8.6-8.5z';

export const MOODS = [
  { id: 'happy', color: '#f2b33d', strokes: [FACE, 'M7.8 13.6c1.4 3.2 7 3.3 8.4 0'], dots: [dot(9.2, 9.8), dot(14.8, 9.8)] },
  { id: 'calm', color: '#79b4a9', strokes: [FACE, 'M7.6 10.4c.9.9 2.2.9 3.1 0', 'M13.3 10.4c.9.9 2.2.9 3.1 0', 'M9.3 15.2c1.6 1.2 3.8 1.2 5.4 0'], dots: [] },
  { id: 'okay', color: '#c9b99a', strokes: [FACE, 'M8.8 15.3c2.1-.2 4.3-.1 6.4.1'], dots: [dot(9.2, 10), dot(14.8, 10)] },
  { id: 'sad', color: '#7f9fd6', strokes: [FACE, 'M8.4 16.4c1.9-2.4 5.3-2.4 7.2 0', 'M7.5 8.4c.8-.6 1.8-.8 2.8-.6', 'M16.5 8.4c-.8-.6-1.8-.8-2.8-.6'], dots: [dot(9.2, 10.6), dot(14.8, 10.6)] },
  { id: 'angry', color: '#e0705f', strokes: [FACE, 'M7.4 8.2l3.2 1.5', 'M16.6 8.2l-3.2 1.5', 'M9 16c1.8-1.3 4.2-1.3 6 0'], dots: [dot(9.4, 11.2), dot(14.6, 11.2)] },
];

export const moodById = (id) => MOODS.find((m) => m.id === id) || null;

export function moodSvg(mood) {
  const s = mood.strokes.map((d) => `<path d="${d}"/>`).join('');
  const f = mood.dots.map((d) => `<path d="${d}" fill="currentColor" stroke="none"/>`).join('');
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">${s}${f}</svg>`;
}

const pathCache = new Map();
const path2d = (d) => {
  if (!pathCache.has(d)) pathCache.set(d, new Path2D(d));
  return pathCache.get(d);
};

/** Draw a mood face at (x, y) with the given size in the current canvas units. */
export function drawMood(ctx, mood, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.45;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const d of mood.strokes) ctx.stroke(path2d(d));
  for (const d of mood.dots) ctx.fill(path2d(d));
  ctx.restore();
}

/** Soft highlighter blob drawn behind the chosen mood. */
export function drawHighlight(ctx, x, y, size, color) {
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x + size / 2, y + size / 2 + 1, size * 0.56, size * 0.5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
