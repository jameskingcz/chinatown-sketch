// Memories are the score. Several different days can reach three stars. Thresholds are guesses until people play.
import { countLines, isFull, filledCount } from './bingo.js';
import { QUEST_POINTS } from './dials.js';

export const STAR_2 = 85;
export const STAR_3 = 150;
export const VARIETY_KINDS = ['goose', 'noodles', 'seafood', 'sitdown', 'coffee', 'cold', 'sweet'];

export function tally(C, s) {
  const b = [];
  const add = (label, points) => { if (points) b.push({ label, points }); };
  const placesEaten = [...new Set(s.eaten.map((e) => e.place))];
  add('Places you ate at', placesEaten.reduce((sum, id) => sum + (C.place[id].foodie || 0) * 2, 0));
  add('Surprises, sights and small moments', Math.round(s.memories));
  const kinds = new Set([...s.eaten, ...s.snacks].map((e) => e.kind).filter((k) => VARIETY_KINDS.includes(k)));
  add(`Variety (${kinds.size} ${kinds.size === 1 ? 'kind' : 'kinds'} of thing)`, kinds.size * 2);
  add('The goose', s.flags.has('ate_goose') ? 5 : 0);
  add('Yaowarat at the right time', s.stats.yaowaratRightTime ? 10 : 0);
  add('Ate where the locals eat', s.flags.has('ate_where_locals_eat') ? 3 : 0);
  add('Paced yourself', s.flags.has('paced_myself') || s.flags.has('shared_a_dish') ? 3 : 0);
  add('Paid like a local', s.choices['cash-is-king'] === 0 ? 1 : 0);
  const squares = filledCount(s.bingo); const lines = countLines(s.bingo);
  add(`Bingo squares (${squares})`, squares * 3);
  add(`Bingo lines (${lines})`, lines * 6);
  add('The whole bingo card', isFull(s.bingo) ? 20 : 0);
  add(C.S ? C.S.quest.name : 'The quest', s.won ? QUEST_POINTS : 0);   // round 2: the quest is the point of the day
  add('Never needed a nap', s.stats.naps ? 0 : 5);
  add('Still standing at half past six', s.energy >= 50 ? 5 : 0);
  const memories = b.reduce((sum, x) => sum + x.points, 0);
  return { breakdown: b, memories };
}

export const starsFor = (memories) => (memories >= STAR_3 ? 3 : memories >= STAR_2 ? 2 : 1);
