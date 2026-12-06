// Which tourist were you today? Named from behaviour. The loudest thing you did wins.
// Names and verdicts are content (extras.json, tourists); the rules for picking are here.

const has = (sum, f) => (sum.flags.has(f) ? 1 : 0);
const st = (sum, k) => Number(sum.stats[k] || 0);

// A score per type. The highest wins; ties go to the earlier type in the content list.
export function touristScores(sum) {
  const bumps = sum.bumps || {};
  const silly = ['fell_for_temple_closed', 'fell_for_cheap_tour', 'sunburnt', 'walked_through_midday_heat', 'walked_into_something', 'has_elephant_trousers', 'full_by_noon',
    'over_ordered', 'dodgy_stomach', 'ignored_monday', 'tuktuk_no_price', 'paid_fixed_taxi', 'paid_atm_fee', 'let_food_go_cold', 'loud_on_the_train', 'overplanned', 'photobombed', 'got_soaked']
    .some((f) => sum.flags.has(f)) || st(sum, 'naps') > 0 || st(sum, 'zombieBumps') > 0;
  const monday = sum.day === 1;
  return {
    special_price_friend: 7 * has(sum, 'fell_for_temple_closed') + 7 * has(sum, 'fell_for_cheap_tour') + 3 * has(sum, 'tuktuk_no_price') + 3 * has(sum, 'paid_fixed_taxi') + 2 * has(sum, 'paid_atm_fee'),
    human_lobster: 3 * has(sum, 'sunburnt') + 3 * has(sum, 'walked_through_midday_heat') + 3 * st(sum, 'naps') + (st(sum, 'minEnergy') < 10 && sum.stats.minEnergy !== undefined ? 1 : 0),
    phone_zombie: 3 * st(sum, 'zombieBumps') + 3 * has(sum, 'walked_into_something'),
    hidden_gem_hunter: 2 * st(sum, 'photobombs') + 3 * has(sum, 'let_food_go_cold'),
    elephant_trouser_convert: 5 * has(sum, 'has_elephant_trousers') + Math.max(0, (bumps.trouser_seller || 0) - 1),
    xl_before_noon: 5 * has(sum, 'full_by_noon') + 3 * has(sum, 'over_ordered') + 2 * has(sum, 'dodgy_stomach'),
    monday_optimist: monday ? 6 * has(sum, 'ignored_monday') + 2 * st(sum, 'mondayShutters') : 0,
    air_con_pilgrim: st(sum, 'coldDoorways') >= 4 ? 4 + (st(sum, 'coldDoorways') - 4) * 0.5 : 0,
    bingo_shark: 8 * st(sum, 'bingoFull') + (st(sum, 'bingoLines') >= 3 ? 2 * st(sum, 'bingoLines') : 0),
    sensible_one: st(sum, 'stars') >= 3 && !silly ? 5 : 0,
    happy_wanderer: 1,
  };
}

export function pickTourist(C, sum) {
  const scores = touristScores(sum);
  let best = null;
  for (const t of C.extras.tourists) if (scores[t.id] !== undefined && (!best || scores[t.id] > scores[best.id])) best = t;
  const n = best.id === 'hidden_gem_hunter' ? Math.max(1, Number(sum.stats.photobombs || 0)) : 0;
  const verdict = best.verdict.replace('{n} videos', n === 1 ? 'a video' : `${n} videos`).replace('{n} cold doorways', `${Number(sum.stats.coldDoorways || 0)} cold doorways`);
  return { id: best.id, name: best.name, icon: best.icon, verdict };
}
