// The route loop's score, out of 100 (step 4). Four lines, each capped; the caps are the quest's weights (quest.score).
//   ticks: 20 for each stop ticked. A pass is supper eaten at the finish (three ticks; s.won), and nothing else: the number
//   never decides it. On a day that did not pass, total is the points collected and band is null (fix pass, cold review).
//   food: what you ate was worth, up to 20          moments: photos and memories, two to a point, up to 10
//   health: what is left of the bar, up to 10 (none on a day that ended early)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function score100(s, W, of = 3) {
  const ticks = Math.min(of, s.questDone) * W.tick;
  const food = clamp(Math.round(s.food), 0, W.food);
  const moments = clamp(Math.floor(s.memories / W.momentsPerPoint), 0, W.moments);
  const health = s.lost ? 0 : clamp(Math.round(s.energy / 100 * W.health), 0, W.health);
  const total = ticks + food + moments + health;
  const passed = !!s.won && !s.lost;   // after the win nothing can set s.lost (game.js): the pass is locked
  const band = !passed ? null : total >= W.brag ? 'brag' : total >= W.good ? 'good' : 'pass';
  return { total, ticks, food, moments, health, of: 100, passed, band };
}
export const starsOfBand = (band) => (band === 'brag' ? 3 : band === 'good' ? 2 : band === 'pass' ? 1 : 0);
export function breakdown100(sc, W, of = 3) {
  return [
    { label: W.labels.ticks, points: sc.ticks, of: W.tick * of },
    { label: W.labels.food, points: sc.food, of: W.food },
    { label: W.labels.moments, points: sc.moments, of: W.moments },
    { label: W.labels.health, points: sc.health, of: W.health },
  ];
}
