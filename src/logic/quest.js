// The quest (round 2): three of the nine bingo squares, the same every day, swapped only when today cannot do one.
import { START, END, NEON_AT } from './clock.js';
import { everOpenBetween } from './places.js';
import { candidates } from './bingo.js';

// A box stands today if the places it needs are open today and at least two places could fill it.
export function questFor(C, day, from = START) {   // from: the quest's start minute (route loop); a box must be doable after it
  const Q = C.S.quest;
  const can = (o) => (o.needsOpen || []).every((pid) => everOpenBetween(C.place[pid], day, from, END)) && candidates(o.square, C, day).length >= 2 && (!o.place || from === START || everOpenBetween(C.place[o.place], day, from, END));
  const used = new Set(Q.objectives.map((o) => o.square));
  let swapped = null; let note = null;
  const objectives = Q.objectives.map((o) => {
    if (can(o)) return o;
    const sw = (Q.swapIn || []).find((x) => !used.has(x.square) && can(x));
    if (!sw) return o; // nothing better: keep it (the content build and the tests make sure this never happens)
    used.add(sw.square);
    swapped = { from: o.square, to: sw.square };
    note = Q.swapNote.replace('{short}', sw.short);   // the note may or may not name the box
    return sw;
  });
  return { id: Q.id, name: Q.name, tapHint: Q.tapHint, win: Q.win, objectives, swapped, note };
}

// When a box can be done, for the strip: the neon box from 17:00, the early box until 10:00.
export function windowOf(C, squareId) {
  const rule = C.square[squareId].rule;
  return { from: rule === 'after_1700' ? NEON_AT : null, until: rule === 'before_1000' ? 600 : null };
}
