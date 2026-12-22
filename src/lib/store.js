// Local-first storage. Everything stays on this device (localStorage).
import { addDays, isValidKey, todayKey } from './dates.js';

const KEY = 'mydiary.v1';

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw && typeof raw === 'object') {
      return { entries: raw.entries || {}, settings: raw.settings || {} };
    }
  } catch {
    /* corrupted or unavailable storage: start fresh */
  }
  return { entries: {}, settings: {} };
}

let db = load();
let saveTimer = 0;
let persistAsked = false;

function writeNow() {
  clearTimeout(saveTimer);
  saveTimer = 0;
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
    return true;
  } catch (err) {
    console.error('Could not save diary', err);
    return false;
  }
}

function scheduleWrite() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeNow, 350);
  if (!persistAsked && navigator.storage?.persist) {
    persistAsked = true;
    // Ask the browser not to evict the diary under storage pressure.
    navigator.storage.persist().catch(() => {});
  }
}

const isEmpty = (e) => !e || (!e.text?.trim() && !e.mood);

export const store = {
  get(key) {
    return db.entries[key] || null;
  },

  has(key) {
    return !isEmpty(db.entries[key]);
  },

  set(key, patch) {
    const next = { ...db.entries[key], ...patch, updatedAt: Date.now() };
    if (isEmpty(next)) delete db.entries[key];
    else db.entries[key] = next;
    scheduleWrite();
  },

  flush: writeNow,

  setting(name, fallback) {
    return name in db.settings ? db.settings[name] : fallback;
  },

  setSetting(name, value) {
    db.settings[name] = value;
    scheduleWrite();
  },

  /** Entries in a month plus the current writing streak ending today (or yesterday). */
  stats(year, month) {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    let monthCount = 0;
    for (const k of Object.keys(db.entries)) if (k.startsWith(prefix) && this.has(k)) monthCount++;
    let day = todayKey();
    if (!this.has(day)) day = addDays(day, -1);
    let streak = 0;
    while (this.has(day) && streak < 10000) {
      streak++;
      day = addDays(day, -1);
    }
    return { monthCount, streak };
  },

  exportJSON() {
    writeNow();
    return JSON.stringify({ app: 'my-diary', version: 1, exportedAt: new Date().toISOString(), entries: db.entries }, null, 2);
  },

  /** Merge a backup. Newer edits win when the same day exists in both. Returns entries imported. */
  importJSON(text) {
    const data = JSON.parse(text);
    const entries = data?.entries;
    if (!entries || typeof entries !== 'object') throw new Error('Not a diary backup');
    let count = 0;
    for (const [k, e] of Object.entries(entries)) {
      if (!isValidKey(k) || !e || typeof e !== 'object') continue;
      const clean = {
        text: typeof e.text === 'string' ? e.text : '',
        mood: typeof e.mood === 'string' ? e.mood : null,
        updatedAt: Number(e.updatedAt) || Date.now(),
      };
      const mine = db.entries[k];
      if (isEmpty(clean) || (mine && mine.updatedAt >= clean.updatedAt)) continue;
      db.entries[k] = clean;
      count++;
    }
    writeNow();
    return count;
  },
};

addEventListener('pagehide', writeNow);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') writeNow();
});
