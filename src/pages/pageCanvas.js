// Paints diary pages onto canvases for the 3D page meshes. While a page is
// "live" the HTML overlay shows its content, so only the paper is painted
// ("base"); during flips and transitions the full content is painted.
import { paperBase } from '../three/textures.js';
import { PAGE, R, L, FONT_HAND, FONT_SERIF, INK, INK_SOFT, ACCENT, RULE, MARGIN } from './layout.js';
import { MOODS, moodById, drawMood, drawHighlight } from './moods.js';
import { getLang, t, weekdayLong, dateLong, monthYear, weekdayInitials, quoteFor } from '../lib/i18n.js';
import { fromKey, monthGrid, dayOfYear } from '../lib/dates.js';

const metricCache = new Map();
function metrics(ctx) {
  const id = ctx.font;
  if (!metricCache.has(id)) {
    const m = ctx.measureText('Hg');
    const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(id)?.[1] || '16');
    const a = m.fontBoundingBoxAscent ?? size * 0.8;
    const d = m.fontBoundingBoxDescent ?? size * 0.25;
    metricCache.set(id, { a, d });
  }
  return metricCache.get(id);
}
export const clearMetricCache = () => metricCache.clear();

/** Baseline for text whose CSS box (with the given line-height) starts at `top`. */
function baseline(ctx, top, lineH) {
  const { a, d } = metrics(ctx);
  return top + (lineH - (a + d)) / 2 + a;
}

// Alignment is done by hand: WebKit ignores textAlign for complex scripts such as Telugu.
function textAt(ctx, str, x, top, lineH, align = 'left') {
  ctx.textAlign = 'left';
  let dx = x;
  if (align !== 'left') {
    const w = ctx.measureText(str).width;
    dx = align === 'center' ? x - w / 2 : x - w;
  }
  ctx.fillText(str, dx, baseline(ctx, top, lineH));
}

/** Where the ruled line sits inside each line box (shared with CSS). */
export function ruleOffset(ctx) {
  ctx.font = `${R.fontSize}px ${FONT_HAND}`;
  return Math.round(baseline(ctx, 0, R.lineH) + R.fontSize * 0.14);
}

/** Wrap text like a textarea with `white-space: pre-wrap; overflow-wrap: anywhere`. */
export function wrapLines(ctx, text, maxW) {
  const out = [];
  for (const para of text.split('\n')) {
    if (!para) {
      out.push('');
      continue;
    }
    const tokens = para.match(/\s+|\S+/g) || [];
    let line = '';
    for (const tok of tokens) {
      const test = line + tok;
      if (ctx.measureText(test).width <= maxW || !line.trim()) {
        if (ctx.measureText(test).width > maxW && !/\s/.test(tok)) {
          // A single word wider than the line: break it by characters.
          let chunk = line;
          for (const ch of tok) {
            if (ctx.measureText(chunk + ch).width > maxW && chunk) {
              out.push(chunk);
              chunk = '';
            }
            chunk += ch;
          }
          line = chunk;
        } else line = test;
      } else if (/^\s+$/.test(tok)) {
        line += tok; // trailing spaces hang in the margin, like in a textarea
      } else {
        out.push(line.trimEnd());
        line = tok;
      }
    }
    out.push(line.trimEnd());
  }
  return out;
}

function drawRules(ctx) {
  const ruleY = ruleOffset(ctx);
  ctx.fillStyle = RULE;
  for (let i = 0; i < R.lines; i++) ctx.fillRect(R.ruleLeft, R.linesTop + i * R.lineH + ruleY, PAGE.w - R.ruleLeft * 2, 1.1);
}

function prepare(canvas, side) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(paperBase(canvas.width, canvas.height, side), 0, 0);
  const k = canvas.width / PAGE.w;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.textBaseline = 'alphabetic';
  return ctx;
}

/** Writing page. */
export function paintRight(canvas, { key, entry, full, lines = false }) {
  const ctx = prepare(canvas, 'right');
  // Static furniture of the page: margin line and header rule.
  ctx.fillStyle = MARGIN;
  ctx.fillRect(R.marginX, R.headRuleY + 1, 1.4, PAGE.h - R.headRuleY - 34);
  ctx.fillStyle = 'rgba(155, 47, 42, 0.35)';
  ctx.fillRect(R.ruleLeft, R.headRuleY, PAGE.w - R.ruleLeft * 2, 1.2);
  if (!full) {
    if (lines) drawRules(ctx);
    return;
  }

  const te = getLang() === 'te';
  ctx.fillStyle = ACCENT;
  ctx.font = `600 ${R.weekdaySize}px ${FONT_SERIF}`;
  if (!te) ctx.letterSpacing = '3px';
  textAt(ctx, te ? weekdayLong(key) : weekdayLong(key).toUpperCase(), R.textX, R.weekdayTop, R.weekdaySize);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = INK;
  ctx.font = `600 ${R.dateSize}px ${FONT_SERIF}`;
  textAt(ctx, dateLong(key), R.textX, R.dateTop, R.dateSize);

  // Moods, right-aligned like the HTML row.
  let mx = PAGE.w - R.padX - (MOODS.length * R.moodSize + (MOODS.length - 1) * R.moodGap);
  for (const m of MOODS) {
    const on = entry?.mood === m.id;
    if (on) drawHighlight(ctx, mx, R.moodTop, R.moodSize, m.color);
    drawMood(ctx, m, mx + 2, R.moodTop + 2, R.moodSize - 4, on ? INK : 'rgba(31,43,87,0.38)');
    mx += R.moodSize + R.moodGap;
  }

  // Ruled lines across the page
  drawRules(ctx);

  // The entry, in handwriting
  ctx.font = `${R.fontSize}px ${FONT_HAND}`;
  ctx.fillStyle = INK;
  const text = entry?.text || '';
  if (text) {
    const lines = wrapLines(ctx, text, PAGE.w - R.textX - R.textRight);
    lines.slice(0, R.lines).forEach((ln, i) => textAt(ctx, ln, R.textX, R.linesTop + i * R.lineH, R.lineH));
  } else {
    ctx.fillStyle = 'rgba(31,43,87,0.32)';
    textAt(ctx, t('placeholder'), R.textX, R.linesTop, R.lineH);
  }

  // Footer
  ctx.font = `${R.footSize}px ${FONT_SERIF}`;
  ctx.fillStyle = INK_SOFT;
  textAt(ctx, String(dayOfYear(key)), PAGE.w / 2, R.footTop, R.footSize, 'center');
}

/** Date + calendar page. */
export function paintLeft(canvas, { key, full, viewYear, viewMonth, today, moodOf, stats }) {
  const ctx = prepare(canvas, 'left');
  if (!full) return;
  const te = getLang() === 'te';
  const d = fromKey(key);

  ctx.fillStyle = ACCENT;
  ctx.font = `600 ${L.bigSize}px ${FONT_SERIF}`;
  textAt(ctx, String(d.getDate()), L.padX, L.bigTop, L.bigSize);
  ctx.fillStyle = INK;
  ctx.font = `${te ? '' : 'italic 500 '}${L.weekdaySize}px ${FONT_SERIF}`;
  textAt(ctx, weekdayLong(key), L.sideX, L.weekdayTop, L.weekdaySize);
  ctx.fillStyle = INK_SOFT;
  ctx.font = `600 ${L.monthSize}px ${FONT_SERIF}`;
  if (!te) ctx.letterSpacing = '2px';
  textAt(ctx, te ? monthYear(d.getFullYear(), d.getMonth()) : monthYear(d.getFullYear(), d.getMonth()).toUpperCase(), L.sideX, L.monthTop, L.monthSize);
  ctx.letterSpacing = '0px';

  drawFlourish(ctx, PAGE.w / 2, L.flourishY);

  // Calendar
  ctx.fillStyle = INK;
  ctx.font = `600 20px ${FONT_SERIF}`;
  textAt(ctx, monthYear(viewYear, viewMonth), PAGE.w / 2, L.calTop, L.calHeadH, 'center');
  ctx.fillStyle = INK_SOFT;
  ctx.font = `20px ${FONT_SERIF}`;
  textAt(ctx, '‹', L.padX + 14, L.calTop, L.calHeadH, 'center');
  textAt(ctx, '›', PAGE.w - L.padX - 14, L.calTop, L.calHeadH, 'center');
  ctx.font = `600 ${te ? 15 : 13}px ${FONT_SERIF}`;
  weekdayInitials().forEach((w, i) => textAt(ctx, w, L.padX + L.cellW * (i + 0.5), L.calTop + L.calHeadH, L.calDowH, 'center'));

  ctx.font = `19px ${FONT_SERIF}`;
  monthGrid(viewYear, viewMonth).forEach((c, i) => {
    const cx = L.padX + L.cellW * ((i % 7) + 0.5);
    const top = L.gridTop + Math.floor(i / 7) * L.cellH;
    if (c.key === key) {
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = '#f6d65a';
      ctx.beginPath();
      ctx.ellipse(cx, top + L.cellH / 2 - 2, 19, 14, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (c.key === today) {
      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, top + L.cellH / 2 - 2, 17, 13.5, -0.2, 0.3, Math.PI * 2.05);
      ctx.stroke();
    }
    ctx.fillStyle = c.inMonth ? INK : 'rgba(31,43,87,0.25)';
    textAt(ctx, String(c.day), cx, top, L.cellH - 6, 'center');
    const mood = moodOf(c.key);
    if (mood) {
      ctx.fillStyle = moodById(mood)?.color || INK;
      ctx.beginPath();
      ctx.arc(cx, top + L.cellH - 7, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Stats & thought for the day
  ctx.fillStyle = INK;
  ctx.font = `${L.statsSize}px ${FONT_HAND}`;
  textAt(ctx, t('monthCount', stats.monthCount), L.padX, L.statsTop, L.statsSize + 4);
  textAt(ctx, stats.streak ? t('streak', stats.streak) : t('noStreak'), L.padX, L.statsTop + L.statsGap, L.statsSize + 4);

  ctx.fillStyle = 'rgba(155,47,42,0.85)';
  ctx.font = `${L.quoteSize}px ${FONT_HAND}`;
  const lines = wrapLines(ctx, `“${quoteFor(key)}”`, PAGE.w - L.padX * 2);
  lines.slice(0, 2).forEach((ln, i) => textAt(ctx, ln, PAGE.w / 2, L.quoteTop + i * (L.quoteSize + 6), L.quoteSize + 6, 'center'));
}

export function drawFlourish(ctx, cx, y) {
  ctx.save();
  ctx.strokeStyle = 'rgba(155,47,42,0.55)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(cx - 150, y);
  ctx.bezierCurveTo(cx - 90, y - 10, cx - 40, y + 10, cx - 12, y);
  ctx.moveTo(cx + 12, y);
  ctx.bezierCurveTo(cx + 40, y + 10, cx + 90, y - 10, cx + 150, y);
  ctx.stroke();
  ctx.fillStyle = 'rgba(155,47,42,0.7)';
  ctx.beginPath();
  ctx.moveTo(cx, y - 6);
  ctx.lineTo(cx + 6, y);
  ctx.lineTo(cx, y + 6);
  ctx.lineTo(cx - 6, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
