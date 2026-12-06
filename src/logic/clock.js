// The day runs 09:00 to 18:30 in about ten real minutes of play.
// Cards and menus pause the clock, and their choices and meals then take minutes off it (a card costs 0 to 75 minutes,
// a meal 5 to 30). In a typical run that is around 250 game minutes, so the walking clock is set to cross a whole
// untouched day in 12.5 real minutes: about 7 minutes of walking plus the reading comes to about ten. A guess to tune.

export const START = 9 * 60;
export const END = 18 * 60 + 30;
export const REAL_SECONDS = 750;
export const RATE = (END - START) / REAL_SECONDS; // game minutes per real second
export const NEON_AT = 17 * 60;

export function advance(minute, addMinutes) { return Math.min(END, minute + addMinutes); }

export function clockLabel(minute) {
  const m = Math.floor(minute);
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
}
