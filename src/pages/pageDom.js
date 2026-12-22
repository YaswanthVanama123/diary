// The live, interactive HTML pages that sit exactly on top of the 3D pages.
import { PAGE, R, L } from './layout.js';
import { MOODS, moodSvg } from './moods.js';
import { getLang, t, weekdayLong, dateLong, monthYear, weekdayInitials, quoteFor } from '../lib/i18n.js';
import { fromKey, monthGrid, dayOfYear } from '../lib/dates.js';

const px = (n) => `${n}px`;

function el(tag, cls, style = {}, attrs = {}) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(style)) {
    if (k.startsWith('--')) e.style.setProperty(k, v);
    else e.style[k] = v;
  }
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

const FLOURISH = `<svg viewBox="0 0 320 16" aria-hidden="true"><path d="M10 8C70-2 120 18 148 8M172 8c28 10 78-10 138 0" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M160 2l6 6-6 6-6-6z" fill="currentColor"/></svg>`;

export class PageViews {
  /**
   * @param {object} h callbacks: onText(text), onMood(id), onPick(key), onFlip(dir), getEntry(key), moodOf(key), stats(y,m)
   */
  constructor(h) {
    this.h = h;
    this.key = null;
    this.viewYear = 0;
    this.viewMonth = 0;
    this.buildRight();
    this.buildLeft();
  }

  buildRight() {
    const page = el('div', 'page page-right', { width: px(PAGE.w), height: px(PAGE.h) });
    this.weekday = el('div', 'pr-weekday', { left: px(R.textX), top: px(R.weekdayTop), fontSize: px(R.weekdaySize), lineHeight: px(R.weekdaySize) });
    this.date = el('div', 'pr-date', { left: px(R.textX), top: px(R.dateTop), fontSize: px(R.dateSize), lineHeight: px(R.dateSize) });
    this.moods = el('div', 'pr-moods', { right: px(R.padX), top: px(R.moodTop), gap: px(R.moodGap) }, { role: 'radiogroup' });
    this.moodBtns = MOODS.map((m) => {
      const b = el('button', 'mood', { width: px(R.moodSize), height: px(R.moodSize), '--mood': m.color }, { type: 'button', role: 'radio', 'data-mood': m.id });
      b.innerHTML = moodSvg(m);
      b.addEventListener('click', () => this.h.onMood(b.getAttribute('aria-checked') === 'true' ? null : m.id));
      this.moods.append(b);
      return b;
    });

    this.ink = el('textarea', 'pr-ink', {
      left: px(R.ruleLeft),
      top: px(R.linesTop),
      width: px(PAGE.w - R.ruleLeft * 2),
      height: px(R.lineH * R.lines),
      paddingLeft: px(R.textX - R.ruleLeft),
      paddingRight: px(R.textRight - R.ruleLeft),
      fontSize: px(R.fontSize),
      lineHeight: px(R.lineH),
      '--line-h': px(R.lineH),
    }, { spellcheck: 'true', autocomplete: 'off', autocapitalize: 'sentences', 'aria-label': 'Diary entry' });
    this.ink.addEventListener('input', () => this.h.onText(this.ink.value));
    // Remember the caret so voice typing inserts where the user last was.
    const remember = () => {
      this.sel = [this.ink.selectionStart, this.ink.selectionEnd];
    };
    ['keyup', 'mouseup', 'input', 'select', 'blur', 'touchend'].forEach((ev) => this.ink.addEventListener(ev, remember));

    this.foot = el('div', 'pr-foot', { top: px(R.footTop), left: '0', width: px(PAGE.w), height: px(R.footSize), fontSize: px(R.footSize), lineHeight: px(R.footSize) });
    this.words = el('span', 'pr-words', { left: px(R.textX) });
    this.pageNo = el('span', 'pr-pageno', { left: px(PAGE.w / 2) });
    this.saved = el('span', 'pr-saved', { right: px(R.textRight + 26) });
    this.foot.append(this.words, this.pageNo, this.saved);

    this.cornerNext = el('button', 'corner corner-next', {}, { type: 'button' });
    this.cornerNext.addEventListener('click', () => this.h.onFlip(1));

    page.append(this.weekday, this.date, this.moods, this.ink, this.foot, this.cornerNext);
    this.right = page;
  }

  buildLeft() {
    const page = el('div', 'page page-left', { width: px(PAGE.w), height: px(PAGE.h) });
    this.big = el('div', 'pl-big', { left: px(L.padX), top: px(L.bigTop), fontSize: px(L.bigSize), lineHeight: px(L.bigSize) });
    this.lWeekday = el('div', 'pl-weekday', { left: px(L.sideX), top: px(L.weekdayTop), fontSize: px(L.weekdaySize), lineHeight: px(L.weekdaySize) });
    this.lMonth = el('div', 'pl-month', { left: px(L.sideX), top: px(L.monthTop), fontSize: px(L.monthSize), lineHeight: px(L.monthSize) });
    const flourish = el('div', 'pl-flourish', { top: px(L.flourishY - 8), left: px(PAGE.w / 2 - 160) });
    flourish.innerHTML = FLOURISH;

    const cal = el('div', 'pl-cal', { top: px(L.calTop), left: px(L.padX), width: px(PAGE.w - L.padX * 2) });
    const head = el('div', 'pl-cal-head', { height: px(L.calHeadH) });
    this.prevMonth = el('button', 'pl-nav', { width: px(28) }, { type: 'button', 'aria-label': 'Previous month' });
    this.prevMonth.textContent = '‹';
    this.nextMonth = el('button', 'pl-nav', { width: px(28) }, { type: 'button', 'aria-label': 'Next month' });
    this.nextMonth.textContent = '›';
    this.calTitle = el('div', 'pl-cal-title');
    head.append(this.prevMonth, this.calTitle, this.nextMonth);
    this.prevMonth.addEventListener('click', () => this.shiftMonth(-1));
    this.nextMonth.addEventListener('click', () => this.shiftMonth(1));
    this.dow = el('div', 'pl-dow', { height: px(L.calDowH), gridTemplateColumns: `repeat(7, ${px(L.cellW)})` });
    this.grid = el('div', 'pl-grid', { gridTemplateColumns: `repeat(7, ${px(L.cellW)})`, gridAutoRows: px(L.cellH) });
    this.cells = Array.from({ length: 42 }, () => {
      const b = el('button', 'pl-day', {}, { type: 'button' });
      b.addEventListener('click', () => b.dataset.key && this.h.onPick(b.dataset.key));
      this.grid.append(b);
      return b;
    });
    cal.append(head, this.dow, this.grid);

    this.stat1 = el('div', 'pl-stat', { top: px(L.statsTop), left: px(L.padX), fontSize: px(L.statsSize), lineHeight: px(L.statsSize + 4) });
    this.stat2 = el('div', 'pl-stat', { top: px(L.statsTop + L.statsGap), left: px(L.padX), fontSize: px(L.statsSize), lineHeight: px(L.statsSize + 4) });
    this.quote = el('div', 'pl-quote', { top: px(L.quoteTop), left: px(L.padX), right: px(L.padX), fontSize: px(L.quoteSize), lineHeight: px(L.quoteSize + 6) });

    this.cornerPrev = el('button', 'corner corner-prev', {}, { type: 'button' });
    this.cornerPrev.addEventListener('click', () => this.h.onFlip(-1));

    page.append(this.big, this.lWeekday, this.lMonth, flourish, cal, this.stat1, this.stat2, this.quote, this.cornerPrev);
    this.left = page;
  }

  /** Show a day on both pages. */
  show(key, today) {
    const changed = key !== this.key;
    this.key = key;
    this.today = today;
    const d = fromKey(key);
    if (changed) {
      this.viewYear = d.getFullYear();
      this.viewMonth = d.getMonth();
    }
    const entry = this.h.getEntry(key);
    if (changed || this.ink.value !== (entry?.text || '')) {
      this.ink.value = entry?.text || '';
      this.ink.scrollTop = 0;
      this.sel = [this.ink.value.length, this.ink.value.length];
    }
    this.refreshLabels();
    this.setMood(entry?.mood || null);
    this.updateWords();
    this.renderCalendar();
  }

  refreshLabels() {
    const key = this.key;
    if (!key) return;
    const te = getLang() === 'te';
    const d = fromKey(key);
    this.weekday.textContent = te ? weekdayLong(key) : weekdayLong(key).toUpperCase();
    this.date.textContent = dateLong(key);
    this.ink.placeholder = t('placeholder');
    this.ink.setAttribute('aria-label', `${t('appTitle')} — ${dateLong(key)}`);
    this.ink.lang = getLang();
    this.pageNo.textContent = String(dayOfYear(key));
    this.pageNo.title = `${t('page')} ${dayOfYear(key)}`;
    this.big.textContent = String(d.getDate());
    this.lWeekday.textContent = weekdayLong(key);
    this.lMonth.textContent = te ? monthYear(d.getFullYear(), d.getMonth()) : monthYear(d.getFullYear(), d.getMonth()).toUpperCase();
    this.quote.textContent = `“${quoteFor(key)}”`;
    this.cornerNext.setAttribute('aria-label', t('nextPageCorner'));
    this.cornerPrev.setAttribute('aria-label', t('prevPageCorner'));
    this.cornerNext.title = t('nextPageCorner');
    this.cornerPrev.title = t('prevPageCorner');
    this.moods.setAttribute('aria-label', t('howAreYou'));
    this.moodBtns.forEach((b) => {
      const label = t('moods')[b.dataset.mood];
      b.title = label;
      b.setAttribute('aria-label', label);
    });
    this.dow.replaceChildren(...weekdayInitials().map((w) => Object.assign(el('span'), { textContent: w })));
    this.renderCalendar();
  }

  setMood(id) {
    this.moodBtns.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mood === id)));
  }

  updateWords() {
    const n = (this.ink.value.match(/[^\s.,!?;:"“”'‘’()-]+/gu) || []).length;
    this.words.textContent = n ? t('words', n) : '';
  }

  setSaved(state) {
    this.saved.textContent = state === 'saving' ? t('saving') : state === 'saved' ? t('saved') : '';
    this.saved.dataset.state = state || '';
  }

  shiftMonth(delta) {
    const d = new Date(this.viewYear, this.viewMonth + delta, 1);
    this.viewYear = d.getFullYear();
    this.viewMonth = d.getMonth();
    this.renderCalendar();
  }

  renderCalendar() {
    if (!this.key) return;
    this.calTitle.textContent = monthYear(this.viewYear, this.viewMonth);
    monthGrid(this.viewYear, this.viewMonth).forEach((c, i) => {
      const b = this.cells[i];
      b.dataset.key = c.key;
      b.textContent = String(c.day);
      b.classList.toggle('out', !c.inMonth);
      b.classList.toggle('sel', c.key === this.key);
      b.classList.toggle('today', c.key === this.today);
      const mood = this.h.moodOf(c.key);
      b.classList.toggle('has', Boolean(mood));
      b.style.setProperty('--dot', MOODS.find((m) => m.id === mood)?.color || '#1f2b57');
      b.setAttribute('aria-label', dateLong(c.key));
      if (c.key === this.key) b.setAttribute('aria-current', 'date');
      else b.removeAttribute('aria-current');
    });
    const st = this.h.stats(this.viewYear, this.viewMonth);
    this.stat1.textContent = t('monthCount', st.monthCount);
    this.stat2.textContent = st.streak ? t('streak', st.streak) : t('noStreak');
  }

  /** Insert text at the remembered caret (used by voice typing). */
  insertAtCaret(text, trimBefore = 0) {
    const [s, e] = this.sel || [this.ink.value.length, this.ink.value.length];
    const start = Math.max(0, s - trimBefore);
    this.ink.setRangeText(text, start, e, 'end');
    this.sel = [this.ink.selectionStart, this.ink.selectionEnd];
    this.ink.dispatchEvent(new Event('input', { bubbles: true }));
    // Keep the newest words in view.
    const caretLine = this.ink.value.slice(0, this.sel[0]).split('\n').length;
    if (caretLine * R.lineH > this.ink.scrollTop + this.ink.clientHeight) this.ink.scrollTop = this.ink.scrollHeight;
  }

  textBeforeCaret() {
    const [s] = this.sel || [this.ink.value.length];
    return this.ink.value.slice(0, s);
  }
}
