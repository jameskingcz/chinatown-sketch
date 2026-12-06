// The end postcard: what you ate, the funniest thing that happened, and a comment from someone back home where it is raining.
import { holds } from './conds.js';

export function buildPostcard(C, s, sum) {
  const all = [...s.eaten, ...s.snacks].sort((a, b) => a.minute - b.minute);
  const ate = all.map((e) => e.name + (e.shared ? ' (shared)' : ''));
  // the same list as kinds of thing, for drawing little icons: goose, noodles, seafood, sitdown, coffee, cold, sweet, pizza, drink, snack
  const plate = all.map((e) => (e.drink && !['coffee', 'cold'].includes(e.kind) ? 'drink' : e.kind || 'snack'));
  let funniest = null;
  for (const m of s.log) if (!funniest || m.funny >= funniest.funny) funniest = m;
  const home = C.extras.home.lines.find((l) => holds(l.if, sum));
  return {
    ate, plate,
    funniest: funniest ? funniest.memo : C.extras.funniestFallback,
    photobombs: s.stats.photobombs || 0,
    photoOfTheDay: s.flags.has('photo_of_the_day'),   // route loop: the proper shoot at stop 1 bought this (and cold noodles)
    neonPhoto: s.flags.has('neon_photo'),             // fix pass: the road photo at the finish, taken fresh (worn out, it is an elbow)
    home: { from: home.from, place: C.extras.home.place, text: home.text },
  };
}
