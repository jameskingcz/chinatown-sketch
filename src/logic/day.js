// The day of the week and the weather, both drawn from the seed.

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Monday is the hard day for a foodie (stalls shut), so it is rare: about one run in thirteen. A guess.
const DAY_WEIGHTS = [2, 1, 2, 2, 2, 2, 2];

export function drawDay(rng) {
  const idx = rng.weighted([0, 1, 2, 3, 4, 5, 6], (i) => DAY_WEIGHTS[i]);
  return { index: idx, name: DAY_NAMES[idx], weekend: idx === 0 || idx === 6 };
}

export function drawWeather(rng) {
  const r = rng.next();
  if (r < 0.55) return { kind: 'hot' };
  if (r < 0.8) return { kind: 'cloudy' };
  // A rain day is hot until the sky falls in, some time in the afternoon; then fresh for a while.
  return { kind: 'rain', rainAt: Math.round(rng.range(13 * 60, 17 * 60)), rainMin: 25, freshMin: 40 };
}

export function weatherAt(plan, minute) {
  if (plan.kind !== 'rain') return plan.kind;
  if (minute < plan.rainAt) return 'hot';
  if (minute < plan.rainAt + plan.rainMin) return 'rain';
  if (minute < plan.rainAt + plan.rainMin + plan.freshMin) return 'fresh';
  return 'cloudy';
}

// A daily run is played on the real day of the week of its date, so Monday really is Monday and the game teaches the real closed days.
export function dayOfDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  const idx = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { index: idx, name: DAY_NAMES[idx], weekend: idx === 0 || idx === 6 };
}

// Today's date for the daily run: the date in Bangkok (UTC+7, no daylight saving), so the day turns at Bangkok midnight for every player.
export function todayInBangkok(nowMs = Date.now()) { return new Date(nowMs + 7 * 3600 * 1000).toISOString().slice(0, 10); }
