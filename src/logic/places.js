// Is a place open? Hours come from the content data, which carries the bible's flags.

const isWeekend = (day) => day === 0 || day === 6;
const windowsFor = (place, day) => (isWeekend(day) && place.hours.weekendWindows ? place.hours.weekendWindows : place.hours.windows);

export function isOpen(place, day, minute) {
  const h = place.hours;
  const status = h.status;
  if (h.closedDays.includes(day)) return { open: false, why: 'day', status };
  const open = windowsFor(place, day).some(([a, b]) => minute >= a && minute < b);
  return { open, why: open ? null : 'hours', status };
}

export function everOpenBetween(place, day, from, to) {
  if (place.hours.closedDays.includes(day)) return false;
  return windowsFor(place, day).some(([a, b]) => a < to && b > from);
}

// Minutes during which the place is open inside [from, to).
export function openWindows(place, day, from, to) {
  if (place.hours.closedDays.includes(day)) return [];
  return windowsFor(place, day).map(([a, b]) => [Math.max(a, from), Math.min(b, to)]).filter(([a, b]) => b > a);
}

// The next minute today at which a closed place opens, or null if it does not open again today.
export function nextOpening(place, day, minute) {
  if (place.hours.closedDays.includes(day)) return null;
  const starts = windowsFor(place, day).map(([a]) => a).filter((a) => a > minute).sort((x, y) => x - y);
  return starts.length ? starts[0] : null;
}
