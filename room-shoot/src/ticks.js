// The mission's ticks: eight true-or-false values. Pure functions, plus load and save that never throw.
// If storage is missing, blocked or full, ticks simply last for the visit.
export const TOTAL = 8;
export const KEY = 'room-shoot-ticks-v1';

export const empty = () => Array(TOTAL).fill(false);

export function toggle(ticks, i) {
  const next = ticks.slice();
  if (Number.isInteger(i) && i >= 0 && i < TOTAL) next[i] = !next[i];
  return next;
}

export const count = (ticks) => ticks.filter(Boolean).length;
export const allDone = (ticks) => count(ticks) === TOTAL;
export const countLine = (ticks) => `${count(ticks)} of ${TOTAL}`;

const valid = (v) => Array.isArray(v) && v.length === TOTAL && v.every((b) => typeof b === 'boolean');

export function load(storage) {
  try {
    const raw = storage ? storage.getItem(KEY) : null;
    if (raw) { const v = JSON.parse(raw); if (valid(v)) return v.slice(); }
  } catch { /* blocked or unreadable: start empty */ }
  return empty();
}

export function save(storage, ticks) {
  if (!storage) return false;
  try { storage.setItem(KEY, JSON.stringify(ticks)); return true; } catch { return false; }
}

export function getStorage(win) {
  try { return win.localStorage || null; } catch { return null; }
}
