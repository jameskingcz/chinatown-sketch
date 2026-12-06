// The stomach. Dishes take space; walking (and, slowly, time) makes room again. Numbers are guesses.

export const CAPACITY = 100;
export const PER_METRE = 0.008;  // a kilometre makes room for a couple of coffees, not a plate
export const PER_MINUTE = 0.04;  // game minutes: an hour makes room for a snack

export const fits = (stomach, size) => stomach + size <= CAPACITY;
export function digest(stomach, { metres = 0, minutes = 0 }) { return Math.max(0, stomach - metres * PER_METRE - minutes * PER_MINUTE); }
export const speedFor = (stomach) => (stomach > 85 ? 0.75 : 1);
