// Where the sun is over Bangkok on a December day, simply. Enough to say which side of a street is shaded.
// Sunrise about 06:30, due south about 12:10, sunset about 17:50. A model, not an almanac.

const RISE = 6 * 60 + 30; const NOON = 12 * 60 + 10; const SET = 17 * 60 + 50;

export function sunAt(minute) {
  const tt = Math.max(RISE, Math.min(SET, minute));
  const azimuth = tt <= NOON ? 115 + (180 - 115) * (tt - RISE) / (NOON - RISE) : 180 + (245 - 180) * (tt - NOON) / (SET - NOON);
  const up = minute >= SET || minute <= RISE ? 0 : Math.sin(Math.PI * (minute - RISE) / (SET - RISE));
  const elevation = Math.max(0, up) * 0.6; // 0..0.6 of straight overhead (about 53 degrees at best in December)
  const rad = azimuth * Math.PI / 180;
  return {
    azimuth, elevation,
    shadowDx: -Math.sin(rad), shadowDy: -Math.cos(rad), // unit vector (east, north) along which shadows fall
    shadowLength: elevation === 0 ? 1 : Math.max(0.1, Math.min(1, 1 - elevation / 0.6 * 0.85)),
    heat: heatAt(minute),
  };
}

// 1 = an ordinary warm hour, 2 = the worst of the early afternoon.
export function heatAt(minute) {
  const x = (minute - (13 * 60 + 15)) / 150;
  return 1 + Math.exp(-x * x);
}
