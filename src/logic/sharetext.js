// The daily result as text that can be pasted anywhere without spoiling the day:
// the date, the stars, the bingo card as squares, and which tourist you were. No place names, no dishes, no link.
import { longDate } from './cheatsheet.js';

export function shareText({ title, date, stars, memories, card, tourist, outcome = null }) {
  const grid = [0, 1, 2].map((r) => card.slice(r * 3, r * 3 + 3).map((q) => (q.filled ? '🟧' : '⬜')).join(''));
  return [
    `${title}, ${date ? longDate(date) : 'a free run'}`,
    `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} ${memories} memories`,
    ...grid,
    tourist.name,
    ...(outcome ? [outcome] : []),   // round 2: how the day ended, without spoilers
  ].join('\n');
}
