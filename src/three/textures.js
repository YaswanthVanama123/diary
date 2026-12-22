// Procedural textures painted on canvases — no image assets to download.
import * as THREE from 'three';
import { FONT_HAND, FONT_SERIF } from '../pages/layout.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Small deterministic value-noise for organic surfaces.
function makeNoise(seed = 1) {
  const perm = new Uint8Array(512);
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const vals = new Float32Array(256).map(() => rnd());
  const fade = (t) => t * t * (3 - 2 * t);
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255;
    const v = (a, b) => vals[perm[perm[a] + b]];
    const u = fade(xf), w = fade(yf);
    const top = v(X, Y) + (v(X + 1, Y) - v(X, Y)) * u;
    const bot = v(X, Y + 1) + (v(X + 1, Y + 1) - v(X, Y + 1)) * u;
    return top + (bot - top) * w;
  };
  n2.fbm = (x, y, oct = 4) => {
    let a = 0.5, f = 1, sum = 0, norm = 0;
    for (let i = 0; i < oct; i++) {
      sum += a * n2(x * f, y * f);
      norm += a;
      a *= 0.5;
      f *= 2.03;
    }
    return sum / norm;
  };
  n2.rnd = rnd;
  return n2;
}

function finish(tex, renderer, srgb = true, repeat = false) {
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Walnut desk planks. */
export function woodTexture(renderer, size = 1024) {
  const c = canvas(size, size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const n = makeNoise(7);
  const planks = 4;
  const plankH = size / planks;
  const tone = [0.0, 0.06, -0.04, 0.03];
  for (let y = 0; y < size; y++) {
    const pi = Math.floor(y / plankH);
    const py = (y % plankH) / plankH;
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const warp = n.fbm(u * 2 + pi * 9.1, v * 6, 3) * 1.6;
      const grain = Math.sin((v * 140 + warp * 2.2 + n.fbm(u * 30, v * 50 + pi, 2) * 0.5) * Math.PI);
      const fine = n(u * 1100, v * 46 + pi * 50);
      let k = 0.55 + 0.07 * grain + 0.12 * (fine - 0.5) + tone[pi % 4] + (n.fbm(u * 2.5, v * 3 + pi, 2) - 0.5) * 0.3;
      const edge = Math.min(py, 1 - py);
      if (edge < 0.01) k *= 0.5 + edge * 50; // seam between planks
      k = Math.max(0, Math.min(1.2, k));
      const i = (y * size + x) * 4;
      img.data[i] = 52 + 66 * k;
      img.data[i + 1] = 31 + 42 * k;
      img.data[i + 2] = 18 + 24 * k;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = finish(new THREE.CanvasTexture(c), renderer, true, true);
  return tex;
}

/** Leather grain: returns colour + bump canvases sharing the same pattern. */
function leatherCanvases(w, h, base, seed) {
  const col = canvas(w, h);
  const bump = canvas(w, h);
  const cctx = col.getContext('2d');
  const bctx = bump.getContext('2d');
  const cimg = cctx.createImageData(w, h);
  const bimg = bctx.createImageData(w, h);
  const n = makeNoise(seed);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const pebble = n(x * 0.09, y * 0.09);
      const pebble2 = n(x * 0.21 + 50, y * 0.21);
      const mottle = n.fbm(x / w * 4, y / h * 4, 3);
      const g = pebble * 0.6 + pebble2 * 0.4;
      const k = 0.82 + (mottle - 0.5) * 0.35 + (g - 0.5) * 0.22;
      const i = (y * w + x) * 4;
      cimg.data[i] = base[0] * k;
      cimg.data[i + 1] = base[1] * k;
      cimg.data[i + 2] = base[2] * k;
      cimg.data[i + 3] = 255;
      const b = 128 + (g - 0.5) * 200;
      bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = b;
      bimg.data[i + 3] = 255;
    }
  }
  cctx.putImageData(cimg, 0, 0);
  bctx.putImageData(bimg, 0, 0);
  // Worn, darker edges like real leather.
  const vg = cctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(20,4,2,0.45)');
  cctx.fillStyle = vg;
  cctx.fillRect(0, 0, w, h);
  return { col, bump };
}

const LEATHER = [104, 34, 30];

export function leatherMaterialSet(renderer, { title, subtitle, year } = {}) {
  const w = 768, h = 1108; // cover ratio ≈ 1.04 : 1.5
  const plain = leatherCanvases(256, 256, LEATHER, 3);
  const plainMap = finish(new THREE.CanvasTexture(plain.col), renderer, true, true);
  const plainBump = finish(new THREE.CanvasTexture(plain.bump), renderer, false, true);

  const front = leatherCanvases(w, h, LEATHER, 11);
  const rough = canvas(w, h);
  const metal = canvas(w, h);
  const rctx = rough.getContext('2d');
  const mctx = metal.getContext('2d');
  rctx.fillStyle = '#c4c4c4';
  rctx.fillRect(0, 0, w, h);
  mctx.fillStyle = '#000';
  mctx.fillRect(0, 0, w, h);

  // Everything gold is drawn three times: colour, roughness (shinier) and metalness.
  const drawFoil = (ctx, style) => {
    ctx.save();
    ctx.strokeStyle = style;
    ctx.fillStyle = style;
    ctx.lineWidth = 5;
    const m = 54;
    ctx.strokeRect(m, m, w - m * 2, h - m * 2);
    ctx.lineWidth = 2;
    ctx.strokeRect(m + 14, m + 14, w - (m + 14) * 2, h - (m + 14) * 2);
    // Corner ornaments
    for (const [cx, cy, sx, sy] of [[m + 14, m + 14, 1, 1], [w - m - 14, m + 14, -1, 1], [m + 14, h - m - 14, 1, -1], [w - m - 14, h - m - 14, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy + sy * 70);
      ctx.bezierCurveTo(cx + sx * 8, cy + sy * 30, cx + sx * 30, cy + sy * 8, cx + sx * 70, cy);
      ctx.moveTo(cx + sx * 18, cy + sy * 46);
      ctx.bezierCurveTo(cx + sx * 22, cy + sy * 26, cx + sx * 26, cy + sy * 22, cx + sx * 46, cy + sy * 18);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + sx * 24, cy + sy * 24, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Centre by measuring (WebKit ignores textAlign for Telugu).
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const centred = (str, y) => ctx.fillText(str, w / 2 - ctx.measureText(str).width / 2, y);
    ctx.font = `italic 500 112px ${FONT_SERIF}`;
    centred(title || 'My Diary', h * 0.42);
    ctx.font = `86px ${FONT_HAND}`;
    centred(subtitle || 'నా డైరీ', h * 0.42 + 120);
    // Flourish
    ctx.lineWidth = 3;
    ctx.beginPath();
    const fy = h * 0.42 + 175;
    ctx.moveTo(w / 2 - 120, fy);
    ctx.bezierCurveTo(w / 2 - 60, fy - 22, w / 2 - 30, fy + 22, w / 2, fy);
    ctx.bezierCurveTo(w / 2 + 30, fy - 22, w / 2 + 60, fy + 22, w / 2 + 120, fy);
    ctx.stroke();
    ctx.font = `600 34px ${FONT_SERIF}`;
    centred(String(year || new Date().getFullYear()).split('').join(' '), h - m - 60);
    ctx.restore();
  };
  // Paint the foil as a solid mask, then tint it with the gold gradient
  // (WebKit cannot fill Telugu glyphs with a gradient directly).
  const foil = canvas(w, h);
  const foctx = foil.getContext('2d');
  drawFoil(foctx, '#fff');
  foctx.globalCompositeOperation = 'source-in';
  const gold = foctx.createLinearGradient(0, 0, w, h);
  gold.addColorStop(0, '#f7dc94');
  gold.addColorStop(0.45, '#c99a3e');
  gold.addColorStop(0.7, '#f1d07d');
  gold.addColorStop(1, '#a87a2a');
  foctx.fillStyle = gold;
  foctx.fillRect(0, 0, w, h);
  front.col.getContext('2d').drawImage(foil, 0, 0);
  drawFoil(rctx, '#6e6e6e');
  drawFoil(mctx, '#9a9a9a');

  const turn = (tex) => {
    // The front cover is seen after rotating the board 180°, so pre-rotate.
    tex.center.set(0.5, 0.5);
    tex.rotation = Math.PI;
    return tex;
  };
  const frontMaterial = new THREE.MeshStandardMaterial({
    map: turn(finish(new THREE.CanvasTexture(front.col), renderer)),
    bumpMap: turn(finish(new THREE.CanvasTexture(front.bump), renderer, false)),
    bumpScale: 1.2,
    roughnessMap: turn(finish(new THREE.CanvasTexture(rough), renderer, false)),
    metalnessMap: turn(finish(new THREE.CanvasTexture(metal), renderer, false)),
    roughness: 1,
    metalness: 1,
  });

  const leather = new THREE.MeshStandardMaterial({ map: plainMap, bumpMap: plainBump, bumpScale: 1.1, roughness: 0.78 });
  plainMap.repeat.set(3, 3);
  plainBump.repeat.set(3, 3);

  return { frontMaterial, leather };
}

/** Fine horizontal lines for the edges of the paper block. */
export function pageEdgeTexture(renderer) {
  const c = canvas(64, 512);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#efe5cc';
  ctx.fillRect(0, 0, 64, 512);
  for (let y = 0; y < 512; y += 4) {
    ctx.fillStyle = `rgba(120, 95, 60, ${0.1 + Math.random() * 0.12})`;
    ctx.fillRect(0, y, 64, 1);
  }
  return finish(new THREE.CanvasTexture(c), renderer);
}

/** Cream paper with fibres and a gutter shadow, shared base for all pages. */
const paperCache = new Map();
export function paperBase(w, h, side) {
  const id = `${w}x${h}:${side}`;
  if (paperCache.has(id)) return paperCache.get(id);
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7efdc';
  ctx.fillRect(0, 0, w, h);
  const n = makeNoise(side === 'left' ? 5 : 9);
  // Low-frequency tone (tiny canvas, smoothly upscaled) …
  const lo = canvas(40, 57);
  const lctx = lo.getContext('2d');
  const limg = lctx.createImageData(40, 57);
  for (let i = 0; i < 40 * 57; i++) {
    const v = n.fbm((i % 40) / 13, Math.floor(i / 40) / 13, 3);
    limg.data[i * 4] = 120;
    limg.data[i * 4 + 1] = 90;
    limg.data[i * 4 + 2] = 50;
    limg.data[i * 4 + 3] = Math.max(0, (v - 0.35) * 70);
  }
  lctx.putImageData(limg, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(lo, 0, 0, w, h);
  // … plus fine grain from a repeating noise tile.
  const tile = canvas(128, 128);
  const tctx = tile.getContext('2d');
  const timg = tctx.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) {
    const v = n.rnd();
    timg.data[i * 4] = timg.data[i * 4 + 1] = timg.data[i * 4 + 2] = v > 0.5 ? 255 : 60;
    timg.data[i * 4 + 3] = Math.abs(v - 0.5) * 34;
  }
  tctx.putImageData(timg, 0, 0);
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(0, 0, w, h);
  // Fibres
  ctx.lineWidth = Math.max(1, w / 700);
  for (let i = 0; i < 260; i++) {
    const x = n.rnd() * w, y = n.rnd() * h, a = n.rnd() * Math.PI, l = (4 + n.rnd() * 10) * (w / 500);
    ctx.strokeStyle = `rgba(150, 120, 80, ${0.05 + n.rnd() * 0.06})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    ctx.stroke();
  }
  // Gutter shadow on the spine side, softer light falloff on the outer edge.
  const gutterLeft = side === 'right';
  const g = ctx.createLinearGradient(gutterLeft ? 0 : w, 0, gutterLeft ? w * 0.14 : w * 0.86, 0);
  g.addColorStop(0, 'rgba(70, 45, 20, 0.34)');
  g.addColorStop(0.35, 'rgba(70, 45, 20, 0.12)');
  g.addColorStop(1, 'rgba(70, 45, 20, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const e = ctx.createLinearGradient(gutterLeft ? w : 0, 0, gutterLeft ? w * 0.96 : w * 0.04, 0);
  e.addColorStop(0, 'rgba(120, 90, 50, 0.16)');
  e.addColorStop(1, 'rgba(120, 90, 50, 0)');
  ctx.fillStyle = e;
  ctx.fillRect(0, 0, w, h);
  paperCache.set(id, c);
  return c;
}

/** Soft round sprite for steam and dust. */
export function softDotTexture() {
  const c = canvas(64, 64);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
