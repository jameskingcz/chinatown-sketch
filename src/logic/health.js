// Health on the route loop: what the street does to the one bar, per real second. Numbers tuned against the bots
// (tests/questruns.test.mjs, NOTES.md). The old street keeps energy.js.
import { heatAt, sunAt } from './sun.js';
import { AIRCON_RATE } from './energy.js';
import { SHADE_CAP } from './dials.js';

export const SUN = 1.45;            // direct sun, at an ordinary warm hour (fix pass 2: was 1.3, tuned against the measured sun on the line, tests/sunshare.json)
export const THIRST = 0.2;          // walking, anywhere outdoors
export const STANDING_GRACE = 4;    // real seconds you may stand in the sun before it counts as standing about
export const STANDING_EXTRA = 0.5;  // standing about in the sun: this much more sun
export const SHADE_REST = 0.25;     // standing still in the shade
export const INDOORS_REST = 0.3;

// { rate, why }: why is the small line the bar may show (sun, standing, thirst, shade) or null.
export function healthRate({ inSun = false, indoors = false, airCon = false, moving = false, minute, weather = 'hot', stillSeconds = 0, health = 100, sunScale = 1 }) {   // sunScale: dials OFF_ROUTE_SUN while off the line (1 = no change)
  if (airCon) return { rate: AIRCON_RATE, why: 'shade' };
  if (indoors) return { rate: INDOORS_REST, why: 'shade' };
  const heat = heatAt(minute);
  const sky = weather === 'cloudy' ? 0.65 : weather === 'rain' ? 0.4 : weather === 'fresh' ? 0.45 : 1;
  const sunny = inSun && weather !== 'rain' && sunAt(minute).elevation > 0;
  if (sunny) {
    const standing = !moving && stillSeconds > STANDING_GRACE;
    return { rate: -(THIRST + SUN * sunScale * (standing ? 1 + STANDING_EXTRA : 1)) * heat * sky, why: standing ? 'standing' : 'sun' };
  }
  if (!moving) return health < SHADE_CAP ? { rate: SHADE_REST, why: 'shade' } : { rate: 0, why: null };
  return { rate: -THIRST * heat * sky, why: 'thirst' };
}
