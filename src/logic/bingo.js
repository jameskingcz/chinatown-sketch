// The foodie bingo card: 3 by 3, built from what the real places serve.
// One dish fills one square, so a full card is nine dishes at nine stops; a line is three.
import { START, END, NEON_AT } from './clock.js';
import { everOpenBetween } from './places.js';

export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const TEN = 10 * 60;

// Places that could fill a square today.
export function candidates(squareId, C, day) {
  const sq = C.square[squareId];
  const food = C.places.filter((p) => p.dishes.length);
  if (sq.rule === 'free') return [];
  if (sq.rule === 'after_1700') return food.filter((p) => everOpenBetween(p, day, NEON_AT, END)).map((p) => p.id);
  if (sq.rule === 'before_1000') return food.filter((p) => everOpenBetween(p, day, START, TEN)).map((p) => p.id);
  if (sq.rule === 'shared') return food.filter((p) => everOpenBetween(p, day, START, END)).map((p) => p.id);
  if (sq.rule === 'again' || sq.rule === 'finish') return food.filter((p) => everOpenBetween(p, day, START, END) && p.dishes.some((d) => d.tags.includes(sq.of))).map((p) => p.id);   // route loop: a second dish of that kind
  return food.filter((p) => everOpenBetween(p, day, START, END) && p.dishes.some((d) => d.tags.includes(squareId))).map((p) => p.id);
}

// Can every unfilled square be matched to a different place? (Each place feeds you once, the Yaowarat stalls up to three times.)
export function fillable(card, C, day, without = new Set()) {
  const open = card.squares.filter((s) => !s.filled);
  const slots = []; // one slot per dish a place may serve
  const cand = open.map((s) => candidates(s.id, C, day).filter((id) => !without.has(id)));
  const slotOwner = {}; // slot key -> square index
  const tryAssign = (i, seen) => {
    for (const pid of cand[i]) {
      const max = C.place[pid].maxDishes || 1;
      for (let k = 0; k < max; k++) {
        const key = pid + '#' + k;
        if (seen.has(key)) continue;
        seen.add(key);
        if (slotOwner[key] === undefined || tryAssign(slotOwner[key], seen)) { slotOwner[key] = i; return true; }
      }
    }
    return false;
  };
  void slots;
  for (let i = 0; i < open.length; i++) if (!tryAssign(i, new Set())) return false;
  return true;
}

// must: squares that have to be on the card (the quest's three). Without it, the card is drawn exactly as before round 2.
export function makeCard(rng, C, day, must = []) {
  const centre = day === 1 ? 'free' : 'neon';
  const musts = must.filter((id) => id !== centre);
  const pool = C.squares.map((s) => s.id).filter((id) => id !== 'free' && id !== 'neon' && !C.square[id].questOnly && !musts.includes(id) && candidates(id, C, day).length >= 2);
  const blank = (id) => ({ id, label: C.square[id].label, hint: C.square[id].hint || '', rule: C.square[id].rule || null, of: C.square[id].of || null, filled: id === 'free', by: id === 'free' ? { free: true } : null });
  for (let attempt = 0; attempt < 300; attempt++) {
    const eight = musts.length ? rng.shuffle([...musts, ...rng.shuffle(pool).slice(0, 8 - musts.length)]) : rng.shuffle(pool).slice(0, 8);
    const ids = [...eight.slice(0, 4), centre, ...eight.slice(4)];
    const card = { squares: ids.map(blank) };
    if (!fillable(card, C, day)) continue;
    const used = new Set(ids.flatMap((id) => candidates(id, C, day)));
    let robust = true;
    for (const gone of used) if (!fillable(card, C, day, new Set([gone]))) { robust = false; break; }
    if (robust) return card;
  }
  throw new Error('could not build a bingo card for day ' + day);
}

// Which unfilled squares on the card could this dish fill right now?
export function squaresFor(card, dish, { minute = 0, shared = false } = {}) {
  const out = [];
  for (const s of card.squares) {
    if (s.filled) continue;
    if (s.rule === 'after_1700') { if (minute >= NEON_AT) out.push(s.id); } else if (s.rule === 'before_1000') { if (minute < TEN) out.push(s.id); } else if (s.rule === 'shared') { if (shared) out.push(s.id); } else if (s.rule === 'finish') { if ((dish.tags || []).includes(s.of)) out.push(s.id); } else if (s.rule === 'again') { const first = card.squares.find((x) => x.id === s.of); if ((dish.tags || []).includes(s.of) && (!first || first.filled)) out.push(s.id); } else if ((dish.tags || []).includes(s.id)) out.push(s.id);
  }
  return out;
}

// Pick the square that is hardest to fill some other way. An open quest square always wins over a side order.
// all: the squares this dish may fill here (the route loop narrows squaresFor: the finish box only at the finish place).
export function autoSquare(card, dish, ctx, C, day, eatenPlaces, all = squaresFor(card, dish, ctx)) {
  if (!all.length) return null;
  const quest = all.filter((id) => card.squares.find((q) => q.id === id).quest);
  const can = quest.length ? quest : all;
  const ruleRank = { after_1700: 50, shared: 60, before_1000: 0, again: 55, finish: 55 }; // the early square can never be had later; the others can
  const score = (id) => {
    const s = C.square[id];
    if (s.rule) return ruleRank[s.rule];
    return candidates(id, C, day).filter((pid) => !eatenPlaces.has(pid)).length;
  };
  return can.slice().sort((a, b) => score(a) - score(b) || a.localeCompare(b))[0];
}

export function mark(card, squareId, by) {
  const s = card.squares.find((x) => x.id === squareId);
  if (!s || s.filled) return false;
  s.filled = true; s.by = by;
  return true;
}
export const countLines = (card) => LINES.filter((l) => l.every((i) => card.squares[i].filled)).length;
export const isFull = (card) => card.squares.every((s) => s.filled);
export const filledCount = (card) => card.squares.filter((s) => s.filled && !(s.by && s.by.free)).length;
