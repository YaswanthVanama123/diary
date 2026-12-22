// Date helpers. Diary days are identified by local-time keys: "YYYY-MM-DD".

const pad = (n) => String(n).padStart(2, '0');

export function toKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parse a key into a Date at local noon (noon avoids DST edge cases). */
export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function isValidKey(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  return toKey(fromKey(key)) === key;
}

export const todayKey = () => toKey(new Date());

export function addDays(key, n) {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function diffDays(a, b) {
  return Math.round((fromKey(b) - fromKey(a)) / 86400000);
}

export function dayOfYear(key) {
  const d = fromKey(key);
  return diffDays(`${d.getFullYear()}-01-01`, key) + 1;
}

/** 42 cells (6 weeks) for a month grid starting on Sunday. */
export function monthGrid(year, month) {
  const first = new Date(year, month, 1, 12);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    cells.push({ key: toKey(d), day: d.getDate(), inMonth: d.getMonth() === month });
  }
  return cells;
}
