// Shared page geometry (in "page pixels") used by BOTH the live HTML pages
// and the canvas textures painted onto the 3D pages, so they line up exactly.

export const PAGE = { w: 500, h: 710 };

export const FONT_HAND = '"Diary Hand", "Noto Sans Telugu", "Telugu Sangam MN", cursive';
export const FONT_SERIF = '"Diary Serif", "Diary Hand", Georgia, serif';

export const INK = '#1f2b57';
export const INK_SOFT = 'rgba(31, 43, 87, 0.55)';
export const ACCENT = '#9b2f2a';
export const RULE = 'rgba(64, 104, 170, 0.28)';
export const MARGIN = 'rgba(205, 70, 70, 0.55)';

// Right page: the writing page.
export const R = {
  padX: 30,
  weekdayTop: 30, weekdaySize: 15,
  dateTop: 50, dateSize: 28,
  moodTop: 40, moodSize: 30, moodGap: 6,
  headRuleY: 104,
  marginX: 64,
  textX: 76,
  textRight: 30,
  ruleLeft: 14,
  linesTop: 112,
  lineH: 34,
  lines: 16,
  fontSize: 27,
  footTop: 672, footSize: 15,
};
R.linesBottom = R.linesTop + R.lineH * R.lines;

// Left page: date, calendar and a thought.
export const L = {
  padX: 40,
  bigTop: 34, bigSize: 104,
  sideX: 160, weekdayTop: 52, weekdaySize: 34, monthTop: 98, monthSize: 18,
  flourishY: 168,
  calTop: 194, calHeadH: 40, calDowH: 28, cellH: 40,
  statsTop: 556, statsSize: 21, statsGap: 28,
  quoteTop: 630, quoteSize: 23,
};
L.cellW = (PAGE.w - L.padX * 2) / 7;
L.gridTop = L.calTop + L.calHeadH + L.calDowH;
