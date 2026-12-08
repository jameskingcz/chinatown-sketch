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
  // Session 73: the finish picks first (the boxes are looked at from the last), and a box with a place of its own (a stop of
  // the route) only takes a swap-in that has one too. Every real day swaps at most one box, so nothing changes for them; a
  // debug start on a Monday at 18:00 or later (FV and Yaowarat both out) used to give stop 2 the noodle supper and the
  // finish a box with no place, and threw. Now supper stays at Lanzhou and stop 2 keeps FV (missed).
  const objectives = Q.objectives.slice();
  for (let i = objectives.length - 1; i >= 0; i--) {
    const o = objectives[i];
    if (can(o)) continue;
    const sw = (Q.swapIn || []).find((x) => !used.has(x.square) && (!o.place || x.place) && can(x));
    if (!sw) continue; // nothing better: keep it (the content build and the tests make sure this never happens on a real start)
    used.add(sw.square);
    if (!swapped) { swapped = { from: o.square, to: sw.square }; note = Q.swapNote.replace('{short}', sw.short); }   // the note may or may not name the box
    objectives[i] = sw;
  }
  return { id: Q.id, name: Q.name, tapHint: Q.tapHint, win: Q.win, objectives, swapped, note };
}

// When a box can be done, for the strip: the neon box from 17:00, the early box until 10:00.
export function windowOf(C, squareId) {
  const rule = C.square[squareId].rule;
  return { from: rule === 'after_1700' ? NEON_AT : null, until: rule === 'before_1000' ? 600 : null };
}
