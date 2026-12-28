import './fonts.css';
import './styles.css';
import { store } from './lib/store.js';
import { setLang, getLang, t, onLangChange } from './lib/i18n.js';
import { todayKey, diffDays, isValidKey, fromKey, addDays } from './lib/dates.js';
import { VoiceInput, voiceSupported, joinDictation } from './lib/speech.js';
import { playFlip, playThud, setSoundEnabled, unlockAudio } from './lib/audio.js';
import { PageViews } from './pages/pageDom.js';
import { paintRight, paintLeft, ruleOffset } from './pages/pageCanvas.js';
import { PAGE, R } from './pages/layout.js';

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const frames = (n = 1) => new Promise((r) => {
  const step = () => (--n <= 0 ? r() : requestAnimationFrame(step));
  requestAnimationFrame(step);
});

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

const state = {
  key: todayKey(),
  open: false,
  busy: false,
  pending: null,
  side: 'right', // which page is in view on narrow screens
  keyboard: false,
  look: 'night',
};

let scene = null;
let views = null;
let voice = null;
const undoStack = [];

/* ---------------- boot ---------------- */

async function boot() {
  // Telugu by default; a language the user has picked (EN / తెలుగు tab) is remembered.
  setLang(store.setting('lang', 'te'));
  translateHud(); // translate the loading screen and controls straight away
  setSoundEnabled(store.setting('sound', true));
  const hash = decodeURIComponent(location.hash.slice(1));
  const deepLink = isValidKey(hash);
  if (deepLink) state.key = hash;

  await loadFonts();
  applyRuleOffset();

  views = new PageViews({
    onText,
    onMood,
    onPick: (key) => goTo(key, { thenShowPage: true }),
    onFlip: step,
    getEntry: (k) => store.get(k),
    moodOf,
    stats: (y, m) => store.stats(y, m),
  });
  views.show(state.key, todayKey());
  translateHud();
  onLangChange(() => {
    // First: phones only allow (re)starting the mic, or opening the keyboard, inside the tap.
    if (voice?.listening && !canRecognise(getLang())) {
      voice.stop();
      keyboardDictation(getLang());
    } else {
      voice?.setLang(getLang());
    }
    translateHud();
    views.refreshLabels();
    paintBlanks();
  });

  try {
    const { DiaryScene } = await import('./three/scene.js');
    scene = new DiaryScene($('#stage'), {
      leftEl: views.left,
      rightEl: views.right,
      quality: coarse || Math.min(screen.width, screen.height) < 700 ? 'low' : 'high',
      reducedMotion,
      year: fromKey(state.key).getFullYear(),
    });
  } catch (err) {
    console.warn('3D unavailable, using flat diary', err);
    scene = null;
  }

  wireHud();
  wireKeyboard();
  wireViewport();

  if (scene) {
    scene.onTapClosed = () => openDiary();
    scene.onLayout = (layout) => {
      document.body.classList.toggle('single', layout === 'single');
      scene.focus = state.open ? (state.keyboard ? 'write' : pageFocus()) : 'closed';
    };
    document.body.classList.toggle('single', scene.layout === 'single');
    scene.focus = 'closed';
    measureInsets();
    paintBlanks();
    paintFull();
    setLook(autoLook(), false);
    await frames(2);
    hideLoader();
    if (deepLink) openDiary();
    else document.body.classList.add('closed');
  } else {
    startFlat();
    hideLoader();
  }

  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

async function loadFonts() {
  const jobs = [
    document.fonts.load(`${R.fontSize}px "Diary Hand"`, 'Aa'),
    document.fonts.load(`${R.fontSize}px "Diary Hand"`, 'తెలుగు'),
    document.fonts.load('600 28px "Diary Serif"', 'Aa'),
    document.fonts.load('italic 500 34px "Diary Serif"', 'Aa'),
    document.fonts.load('600 28px "Diary Serif"', 'తె'),
  ];
  await Promise.race([Promise.allSettled(jobs), wait(3500)]);
}

function applyRuleOffset() {
  const ctx = document.createElement('canvas').getContext('2d');
  document.documentElement.style.setProperty('--rule-y', `${ruleOffset(ctx)}px`);
}

function hideLoader() {
  const l = $('#loader');
  l.classList.add('done');
  setTimeout(() => l.remove(), 900);
}

/* ---------------- painting the 3D pages ---------------- */

function moodOf(key) {
  const e = store.get(key);
  if (!e) return null;
  return e.mood || (e.text?.trim() ? 'ink' : null);
}

const rightPainter = (key, full) => (c) => paintRight(c, { key, entry: store.get(key), full });

function leftPainter(key, full, view) {
  return (c) => {
    const d = fromKey(key);
    const y = view ? view[0] : d.getFullYear();
    const m = view ? view[1] : d.getMonth();
    paintLeft(c, { key, full, viewYear: y, viewMonth: m, today: todayKey(), moodOf, stats: store.stats(y, m) });
  };
}

/** Paint the current day fully (used under the HTML pages before they hide). */
function paintFull() {
  scene.paint('right', rightPainter(state.key, true));
  scene.paint('left', leftPainter(state.key, true, [views.viewYear, views.viewMonth]));
}

/** Paper only — the live HTML pages show the content. */
function paintBase() {
  scene.paint('right', rightPainter(state.key, false));
  scene.paint('left', leftPainter(state.key, false));
}

function paintBlanks() {
  if (!scene) return;
  scene.paintBlank('right', (c) => paintRight(c, { key: state.key, full: false, lines: true }));
  scene.paintBlank('left', (c) => paintLeft(c, { key: state.key, full: false }));
}

async function showLivePages() {
  scene.setPagesVisible(true);
  await wait(260);
  paintBase();
}

async function hideLivePages() {
  paintFull();
  await frames(2);
  scene.setPagesVisible(false, true);
}

/* ---------------- opening, closing, turning ---------------- */

const pageFocus = () => (scene.layout === 'spread' ? 'spread' : state.side);

async function openDiary() {
  if (!scene || state.open || state.busy) return;
  state.busy = true;
  document.body.classList.remove('closed');
  paintFull();
  playThud(1.35);
  await scene.open(pageFocus());
  state.open = true;
  document.body.classList.add('is-open');
  await showLivePages();
  state.busy = false;
  updateTodayBtn();
  if (!store.setting('tipShown', false)) {
    store.setSetting('tipShown', true);
    toast(`🎤 ${t('startVoice')} · English / తెలుగు`, 4200);
  }
  runPending();
}

async function closeDiary() {
  if (!scene || !state.open || state.busy) return;
  state.busy = true;
  voice?.stop();
  store.flush();
  document.activeElement?.blur?.();
  await hideLivePages();
  document.body.classList.remove('is-open');
  state.open = false;
  playThud(1.3);
  await scene.close();
  document.body.classList.add('closed');
  state.busy = false;
  updateTodayBtn();
}

function step(dir) {
  if (scene && !state.open) openDiary();
  else goTo(addDays(state.key, dir));
}

async function goTo(key, { thenShowPage = false } = {}) {
  if (!isValidKey(key)) return;
  if (!scene) {
    state.key = key;
    views.show(key, todayKey());
    updateTodayBtn();
    return;
  }
  if (!state.open) {
    state.key = key;
    views.show(key, todayKey());
    openDiary();
    return;
  }
  if (state.busy) {
    state.pending = { key, thenShowPage };
    return;
  }
  if (key === state.key) {
    if (thenShowPage) showWritingPage();
    return;
  }
  state.busy = true;
  store.flush();
  const from = state.key;
  const delta = diffDays(from, key);
  const dir = Math.sign(delta);
  const count = Math.min(Math.abs(delta), 3);

  const fromView = [views.viewYear, views.viewMonth];
  await hideLivePages();

  const faces = Array.from({ length: count }, () => ({}));
  if (dir > 0) {
    faces[0].front = rightPainter(from, true);
    faces[count - 1].back = leftPainter(key, true);
    scene.paint('right', rightPainter(key, true));
  } else {
    faces[0].back = leftPainter(from, true, fromView);
    faces[count - 1].front = rightPainter(key, true);
    scene.paint('left', leftPainter(key, true));
  }
  const turning = scene.turn({
    dir,
    count,
    faces,
    // First page at full (soft) volume; extra pages in a riffle a little quieter.
    onLeafStart: (i, duration) => playFlip({ dir, duration, volume: i === 0 ? 1 : 0.55 }),
  });
  if (thenShowPage && scene.layout === 'single' && state.side === 'left') {
    // On phones: after picking a date in the calendar, glide back to the writing page.
    state.side = 'right';
    updateCalBtn();
    wait(reducedMotion ? 0 : 500).then(() => scene.setFocus(pageFocus(), 0.9));
  }
  await turning;
  if (dir > 0) scene.paint('left', leftPainter(key, true));
  else scene.paint('right', rightPainter(key, true));

  state.key = key;
  undoStack.length = 0;
  views.show(key, todayKey());
  updateTodayBtn();
  history.replaceState(null, '', key === todayKey() ? location.pathname + location.search : `#${key}`);
  await frames(1);
  await showLivePages();
  state.busy = false;
  runPending();
}

function runPending() {
  if (!state.pending) return;
  const { key, thenShowPage } = state.pending;
  state.pending = null;
  goTo(key, { thenShowPage });
}

function showWritingPage() {
  if (scene?.layout === 'single' && state.side !== 'right') {
    state.side = 'right';
    updateCalBtn();
    scene.setFocus(pageFocus());
  }
}

function toggleCalendar() {
  if (!scene) {
    document.body.classList.toggle('flat-left');
    state.side = document.body.classList.contains('flat-left') ? 'left' : 'right';
    updateCalBtn();
    return;
  }
  if (!state.open) {
    state.side = 'left';
    updateCalBtn();
    openDiary();
    return;
  }
  state.side = state.side === 'left' ? 'right' : 'left';
  updateCalBtn();
  document.activeElement?.blur?.();
  scene.setFocus(pageFocus());
}

/* ---------------- writing ---------------- */

let savedTimer = 0;
function onText(text) {
  const had = store.has(state.key);
  store.set(state.key, { text });
  views.updateWords();
  views.setSaved('saving');
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => {
    views.setSaved('saved');
    if (had !== store.has(state.key)) views.renderCalendar();
  }, 700);
}

function onMood(id) {
  store.set(state.key, { mood: id });
  views.setMood(id);
  views.renderCalendar();
  views.setSaved('saved');
}

/* ---------------- voice ---------------- */

function setupVoice() {
  voice = new VoiceInput({
    onInterim: (text) => setBubble(text),
    onFinal: (text) => {
      undoStack.push({ value: views.ink.value, sel: views.sel ? [...views.sel] : null });
      if (undoStack.length > 30) undoStack.shift();
      const { text: out, trimBefore } = joinDictation(views.textBeforeCaret(), text, getLang());
      views.insertAtCaret(out, trimBefore);
      setBubble('');
    },
    onCommand: (name) => {
      if (name === 'stop') voice.stop();
      else if (name === 'undo') undoDictation();
      else if (name === 'next') step(1);
      else if (name === 'prev') step(-1);
      else if (name === 'today') goTo(todayKey(), { thenShowPage: true });
    },
    onState: (on) => {
      const mic = $('#btn-mic');
      mic.setAttribute('aria-pressed', String(on));
      mic.classList.toggle('on', on);
      mic.setAttribute('aria-label', on ? t('stopVoice') : t('startVoice'));
      mic.title = mic.getAttribute('aria-label');
      document.body.classList.toggle('listening', on);
      scene?.setListening(on);
      $('#bubble').hidden = !on;
      setBubble('');
    },
    onError: (code, lang) => {
      if (code === 'lang') {
        voiceUnavailable.add(lang); // next mic tap opens the keyboard instead
        toast(t('voiceLang', langName(lang), isIOS()), 7500);
        return;
      }
      const msg = { unsupported: 'voiceUnsupported', denied: 'micDenied', network: 'voiceNetwork', tap: 'voiceTap' }[code];
      if (msg) toast(t(msg), 5200);
    },
  });
}

function setBubble(text) {
  $('#bubble .bubble-status').textContent = t('listening');
  const el = $('#bubble .bubble-text');
  el.textContent = text;
  el.hidden = !text;
}

function undoDictation() {
  const last = undoStack.pop();
  if (!last) return;
  views.ink.value = last.value;
  views.sel = last.sel || [last.value.length, last.value.length];
  views.ink.dispatchEvent(new Event('input', { bubbles: true }));
}

/* iPhone/iPad browsers all use Apple's speech recognition, which has no Telugu for websites. */
const isIOS = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Languages this browser refused during this visit (e.g. Telugu on some Android phones).
const voiceUnavailable = new Set();
const canRecognise = (lang) => !(isIOS() && lang === 'te') && !voiceUnavailable.has(lang);
const langName = (lang) => t('langNames')[lang] || lang;

/**
 * Fallback when the browser can't recognise the language: open the keyboard on
 * the page so the keyboard's own 🎤 dictation can be used. Must run inside the tap,
 * because phones only show the keyboard for a focus that comes from a tap.
 */
function keyboardDictation(lang) {
  if (scene && !state.open) {
    openDiary();
    toast(t('voiceKeyboardClosed', langName(lang)), 6500);
    return;
  }
  showWritingPage();
  const ink = views.ink;
  ink.focus({ preventScroll: true });
  const end = ink.value.length;
  ink.setSelectionRange(end, end);
  toast(t('voiceKeyboard', langName(lang), isIOS()), 7000);
}

async function toggleMic() {
  if (voice?.listening) {
    voice.stop();
    return;
  }
  const lang = getLang();
  if (!canRecognise(lang)) {
    keyboardDictation(lang);
    return;
  }
  if (!voiceSupported()) {
    toast(t('voiceUnsupported'), 5200);
    return;
  }
  voice.start(lang);
  if (scene && !state.open) await openDiary();
  showWritingPage();
}

/* ---------------- HUD ---------------- */

function translateHud() {
  document.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll('[data-i18n-label]').forEach((el) => {
    const label = t(el.dataset.i18nLabel);
    el.setAttribute('aria-label', label);
    el.title = label;
  });
  document.title = `${t('appTitle')} · ${getLang() === 'te' ? 'My Diary' : 'నా డైరీ'}`;
  document.querySelectorAll('.lang [data-lang]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.lang === getLang())));
  const mic = $('#btn-mic');
  const listening = voice?.listening;
  mic.setAttribute('aria-label', listening ? t('stopVoice') : t('startVoice'));
  mic.title = mic.getAttribute('aria-label');
  $('#menu-sound').textContent = `${store.setting('sound', true) ? '🔊' : '🔇'}  ${getLang() === 'te' ? 'శబ్దం' : 'Sound'}: ${store.setting('sound', true) ? (getLang() === 'te' ? 'ఆన్' : 'On') : getLang() === 'te' ? 'ఆఫ్' : 'Off'}`;
  const rows = $('#help-rows');
  rows.replaceChildren(
    ...t('helpRows').flatMap(([say, does]) => [Object.assign(document.createElement('dt'), { textContent: say }), Object.assign(document.createElement('dd'), { textContent: does })]),
  );
  updateLookBtn();
  updateCalBtn();
  if (voice?.listening) setBubble($('#bubble .bubble-text').textContent);
}

function updateTodayBtn() {
  $('#btn-today').hidden = !(state.open || !scene) || state.key === todayKey();
}

function updateCalBtn() {
  const b = $('#btn-cal');
  const onCal = state.side === 'left';
  b.classList.toggle('on-cal', onCal);
  const label = onCal ? t('backToPage') : t('calendar');
  b.setAttribute('aria-label', label);
  b.title = label;
}

function autoLook() {
  const saved = store.setting('look', null);
  if (saved && saved.day === todayKey()) return saved.value;
  const h = new Date().getHours();
  return h >= 18 || h < 6 ? 'night' : 'day';
}

function setLook(look, animate = true) {
  state.look = look;
  document.body.classList.toggle('day', look === 'day');
  document.querySelector('meta[name="theme-color"]').content = look === 'day' ? '#cfbea4' : '#140e0a';
  scene?.setLook(look, animate);
  updateLookBtn();
}

function updateLookBtn() {
  const b = $('#btn-look');
  const label = state.look === 'night' ? t('day') : t('night');
  b.setAttribute('aria-label', label);
  b.title = label;
}

let toastTimer = 0;
function toast(msg, ms = 2600) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

function wireHud() {
  setupVoice();
  if (!voiceSupported()) $('#btn-mic').classList.add('unsupported');
  $('#btn-mic').addEventListener('click', toggleMic);
  $('#btn-prev').addEventListener('click', () => step(-1));
  $('#btn-next').addEventListener('click', () => step(1));
  $('#btn-cal').addEventListener('click', toggleCalendar);
  $('#btn-today').addEventListener('click', () => goTo(todayKey(), { thenShowPage: true }));
  $('#btn-look').addEventListener('click', () => {
    const next = state.look === 'night' ? 'day' : 'night';
    store.setSetting('look', { value: next, day: todayKey() });
    setLook(next);
  });
  document.querySelectorAll('.lang [data-lang]').forEach((b) =>
    b.addEventListener('click', () => {
      setLang(b.dataset.lang);
      store.setSetting('lang', b.dataset.lang);
    }),
  );

  const menu = $('#menu');
  const menuBtn = $('#btn-menu');
  const setMenu = (open) => {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
  };
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setMenu(menu.hidden);
  });
  document.addEventListener('click', (e) => {
    if (!menu.hidden && !menu.contains(e.target)) setMenu(false);
  });
  menu.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    setMenu(false);
    if (act === 'help') $('#help').showModal();
    if (act === 'export') exportBackup();
    if (act === 'import') $('#import-file').click();
    if (act === 'close') closeDiary();
    if (act === 'sound') {
      const on = !store.setting('sound', true);
      store.setSetting('sound', on);
      setSoundEnabled(on);
      translateHud();
    }
  });
  $('#import-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const n = store.importJSON(await file.text());
      toast(n ? t('imported', n) : t('importNothing'));
      views.show(state.key, todayKey());
      views.renderCalendar();
    } catch {
      toast(t('importFailed'));
    }
  });

  // Swipe across the desk or page edges to turn pages.
  let swipe = null;
  $('#stage').addEventListener('pointerdown', (e) => {
    if (e.target.closest('textarea, button')) return;
    swipe = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  $('#stage').addEventListener('pointerup', (e) => {
    if (!swipe || !state.open) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    const fast = performance.now() - swipe.t < 700;
    swipe = null;
    if (fast && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  });

  views.ink.addEventListener('focus', () => {
    if (scene) scene.parallax = false;
  });
  views.ink.addEventListener('blur', () => {
    if (scene) scene.parallax = true;
  });
}

function exportBackup() {
  const blob = new Blob([store.exportJSON()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `my-diary-backup-${todayKey()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(t('exported'));
}

function wireKeyboard() {
  // Phones only allow sound after a user gesture: wake the audio on the first touch or key.
  const wake = () => unlockAudio();
  document.addEventListener('pointerdown', wake, { once: true, capture: true });
  document.addEventListener('keydown', wake, { once: true, capture: true });
  document.addEventListener('keydown', (e) => {
    const target = e.target instanceof Element ? e.target : document.body;
    const typing = target.closest('textarea, input, [contenteditable]');
    if (e.altKey && e.code === 'KeyM') {
      e.preventDefault();
      toggleMic();
      return;
    }
    if (e.key === 'Escape') {
      if (voice?.listening) voice.stop();
      else if (typing) typing.blur();
      return;
    }
    if (typing || $('#help').open) return;
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else if ((e.key === 'Enter' || e.key === ' ') && !state.open && !target.closest('button')) {
      e.preventDefault();
      openDiary();
    }
  });
}

/* ---------------- viewport, insets & the on-screen keyboard ---------------- */

function measureInsets() {
  if (!scene) return;
  const app = $('#app').getBoundingClientRect();
  const top = $('.topbar').getBoundingClientRect().bottom - app.top;
  const dock = $('.dock').getBoundingClientRect();
  const bottom = app.bottom - dock.top + 6;
  scene.setInsets({ top: state.keyboard ? 6 : top + 4, bottom: Math.max(bottom, 60), side: scene.layout === 'single' ? 6 : 16 });
}

let fullHeight = window.innerHeight;
function wireViewport() {
  const vv = window.visualViewport;
  const update = () => {
    const h = vv ? vv.height : window.innerHeight;
    const app = $('#app');
    app.style.height = `${h}px`;
    app.style.transform = vv && vv.offsetTop ? `translateY(${vv.offsetTop}px)` : '';
    const inkFocused = document.activeElement === views.ink;
    if (!inkFocused) fullHeight = Math.max(window.innerHeight, h);
    const keyboard = Boolean(scene) && coarse && inkFocused && h < fullHeight * 0.8 && scene.layout === 'single';
    if (keyboard !== state.keyboard) {
      state.keyboard = keyboard;
      document.body.classList.toggle('keyboard', keyboard);
    }
    if (scene) {
      scene.resize();
      measureInsets();
      if (state.open && !state.busy) scene.setFocus(state.keyboard ? 'write' : pageFocus(), 0);
      fitInk();
    }
  };
  vv?.addEventListener('resize', update);
  vv?.addEventListener('scroll', update);
  window.addEventListener('resize', update);
  views.ink.addEventListener('focus', () => setTimeout(update, 300));
  views.ink.addEventListener('blur', () => setTimeout(update, 100));
  new ResizeObserver(() => measureInsets()).observe($('.dock'));
  update();
}

/** With the keyboard open on a phone, shorten the writing area so the caret stays visible. */
function fitInk() {
  if (!state.keyboard) {
    views.ink.style.height = `${R.lineH * R.lines}px`;
    return;
  }
  const rect = scene.pageScreenRect('right');
  const scale = (rect.bottom - rect.top) / PAGE.h;
  const dockTop = $('.dock').getBoundingClientRect().top - $('#app').getBoundingClientRect().top;
  const visible = (dockTop - 8 - rect.top) / scale - R.linesTop;
  const lines = Math.max(3, Math.min(R.lines, Math.floor(visible / R.lineH)));
  views.ink.style.height = `${lines * R.lineH}px`;
}

/* ---------------- no-WebGL fallback ---------------- */

function startFlat() {
  document.body.classList.add('flat', 'is-open');
  state.open = true;
  const flat = $('#flat');
  flat.hidden = false;
  flat.append(views.left, views.right);
  const fit = () => {
    const single = window.innerWidth < 760;
    document.body.classList.toggle('single', single);
    const availW = window.innerWidth - 24;
    const availH = window.innerHeight - 170;
    const s = Math.min(availW / (single ? PAGE.w : PAGE.w * 2), availH / PAGE.h, 1.4);
    flat.style.setProperty('--s', s);
  };
  fit();
  window.addEventListener('resize', fit);
  updateTodayBtn();
  setLook(autoLook(), false);
  toast(t('noWebgl'), 4000);
}

boot();
