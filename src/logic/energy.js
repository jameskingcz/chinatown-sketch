// Energy and heat. All numbers are guesses to be tuned by playing.
import { heatAt } from './sun.js';

export const AIRCON_CAP = 10;      // most energy one doorway visit can give back
export const AIRCON_RATE = 2.5;    // per real second while in the cold blast
export const NAP_MINUTES = 45;
export const NAP_ENERGY = 55;

// Energy change per real second.
export function energyRate({ inSun = false, indoors = false, airCon = false, moving = false, minute, weather = 'hot', halved = false }) {
  if (airCon) return AIRCON_RATE;
  if (indoors) return 0.15;
  const heat = heatAt(minute);
  const sky = weather === 'cloudy' ? 0.65 : weather === 'rain' ? 0.4 : weather === 'fresh' ? 0.45 : 1;
  const sunny = inSun && weather !== 'rain';
  let rate = (moving ? 0.1 : 0.02) + (sunny ? 0.32 : 0.09) * heat * sky;
  if (halved) rate *= 0.5;
  return -rate;
}
