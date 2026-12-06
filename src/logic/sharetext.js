// The daily result as text that can be pasted anywhere without spoiling the day:
// the date, the stars, the bingo card as squares, and which tourist you were. No place names, no dishes, no link.
import { longDate } from './cheatsheet.js';

// again: a daily played again with new luck ("another go", Naya); otherwise a run with no date is "a free run".
export function shareText({ title, date, stars, memories, card, tourist, outcome = null, score = null, again = false }) {
  // route loop: the score out of 100 and no bingo grid (the card is off the screen). Stars only on a day that passed (v6 review)
  if (score !== null) return [`${title}, ${date ? longDate(date) : again ? 'another go' : 'a free run'}`, `${stars > 0 ? '★'.repeat(stars) + '☆'.repeat(3 - stars) + ' ' : ''}${score} out of 100`, tourist.name, ...(outcome ? [outcome] : [])].join('\n');
  const grid = [0, 1, 2].map((r) => card.slice(r * 3, r * 3 + 3).map((q) => (q.filled ? '🟧' : '⬜')).join(''));
  return [
    `${title}, ${date ? longDate(date) : 'a free run'}`,
    `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} ${memories} memories`,
    ...grid,
    tourist.name,
    ...(outcome ? [outcome] : []),   // round 2: how the day ended, without spoilers
  ].join('\n');
}
