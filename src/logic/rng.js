// Seeded random numbers. Same seed, same day for everyone.

export function hashString(str) {
  let h = 2166136261 >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return h >>> 0;
}

export function makeRng(seed) {
  const base = typeof seed === 'number' ? seed >>> 0 : hashString(seed);
  let a = base;
  const next = () => { // mulberry32
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng = {
    next,
    int: (n) => Math.floor(next() * n),
    range: (lo, hi) => lo + next() * (hi - lo),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle: (arr) => { const out = arr.slice(); for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; },
    weighted: (items, weightOf) => {
      const total = items.reduce((s, it) => s + weightOf(it), 0);
      let r = next() * total;
      for (const it of items) { r -= weightOf(it); if (r < 0) return it; }
      return items[items.length - 1];
    },
    // A child generator that depends only on the seed and the label, not on how far the parent has run.
    fork: (label) => makeRng(hashString(base + ':' + label)),
  };
  return rng;
}

export function dailySeed(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) throw new Error('dailySeed needs a date like 2026-12-05');
  return 'bangkok-day:' + date;
}
