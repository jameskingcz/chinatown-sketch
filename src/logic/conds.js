// Tiny condition language shared by the cheat sheet and the postcard.
// { flag } { card, choice? } { stat, gte | lt | eq } { day: [..] } { zoneMost: [..] } { arrive: [..] } { all: [..] } { not: cond } {} (always)

export function holds(cond, sum) {
  if (!cond || Object.keys(cond).length === 0) return true;
  if (cond.all) return cond.all.every((c) => holds(c, sum));
  if (cond.not) return !holds(cond.not, sum);
  if (cond.flag) return sum.flags.has(cond.flag);
  if (cond.card) return sum.cards.includes(cond.card) && (cond.choice === undefined || sum.choices[cond.card] === cond.choice);
  if (cond.stat) {
    const v = Number(sum.stats[cond.stat] || 0);
    if (cond.gte !== undefined) return v >= cond.gte;
    if (cond.lt !== undefined) return v < cond.lt;
    if (cond.eq !== undefined) return v === cond.eq;
    return v > 0;
  }
  if (cond.day) return cond.day.includes(sum.day);
  if (cond.zoneMost) return cond.zoneMost.includes(sum.zoneMost);
  if (cond.arrive) return cond.arrive.includes(sum.arriveAt);
  if (cond.tourist) return sum.tourist === cond.tourist;
  return false;
}
export const any = (conds, sum) => (conds || []).some((c) => holds(c, sum));
