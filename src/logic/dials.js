// Every tunable number of the quest loop (round 2), in one place. Guesses until people play; the world never copies one.
// Times are game minutes unless they say otherwise.

// Cards the street pushes on you unasked (ambient, weather and phone-zombie cards from tick).
export const QUIET_UNTIL_STAMP = true;   // none at all before the first quest stamp
export const UNASKED_MAX = 0;            // route loop: the street pushes no card on you. Cards come only from what you walk up to
export const UNASKED_MAX_OLD = 4;        // the version 4 street (createGame opts.oldStreet), kept for the tests of the deck engine

// The score: memories for finishing the quest (the three boxes), on top of the bingo squares they also fill.
export const QUEST_POINTS = 15;

// Health (route loop, step 3): one bar, 0 to 100. Hearts, their cool-downs and the rest are gone.
export const HEALTH_LOW = 34;            // "about a third": the low warning, and the bar pulses below it
export const HEALTH_LOW_REARM = 45;      // the warning can come again once you have been back above this
export const HEALTH_STEP = 15;           // nearly gone: the step scene (sit, or push on), once a day
export const RISK_WELL_AT = 50;          // a risky choice goes well at or above this, badly below it. No dice
export const HEALTH_LINE_GAP = 20;       // game minutes between two showings of the same small line by the bar
export const OFF_ROUTE_SUN = 0.5;        // the sun's part of the drain while the screen says you are well off the drawn line (facts.offRoute). 1: no easing. 0.5: option B, adopted 8 Dec 2026
// A stop its own place can no longer do today is missed and skipped (session 71, James), Monday included (the team, 8 Dec:
// on a Monday at 18:04 the old alternative, Hong Sieng Kong for "Something cold", was 20 min away and its drink ended the
// day without supper). true would bring back session 70's alternative on Mondays: another place where eating ticks that box.
export const KEEP_ALT_ON_MONDAY = false;
export const SHADE_CAP = 60;            // standing in the shade restores up to here; water, food and a seat do the rest
// A prompt waiting for the player (a kerb's Cross or Wait, "Walk on", "Go in" at a door): standing there costs nothing for this
// many real seconds (fix pass 2). Waiting at a kerb for a gap is not dawdling; standing about long after the prompt came up is.
export const PROMPT_HOLD_SECONDS = 12;
export const KERB_WARN_SECONDS = 8;      // real seconds a horn stays "heard": a hit inside it is earned, a hit outside it is only the horn
export const KERB_REACT_SECONDS = 1.5;   // real seconds after the horn before a hit can count: time to step back (cold review, must-fix 1)
export const KERB_STILL_SECONDS = 0.5;   // fix pass 2: a hit counts only after standing still on the asphalt this long. Walking across is not staying put
export const LATE_LEAD = 45;            // game minutes before the end (18:30) when the rules warn that supper is at risk (a 'late' happening, view().late)
export const SIT_MINUTES = 20;           // old street and loseDay false only: the sit-down when the bar empties and the day may not end
export const SIT_HEALTH = 55;            // ... and where the bar stands afterwards

// The tuk-tuk at the kerb.
export const KERB_CHANCE = 0.12;         // per arrival at a main-road kerb (after the first quest stamp)
export const KERB_MAX = 2;               // a day
export const KERB_GAP = 60;              // at least this long between two kerb scenes

// The monitor lizard.
export const LIZARD_CHANCE = 0.2;        // about one day in five

// For the screen-edge arrow: the bots' walking pace.
export const WALK_MPS = 13;              // real-map metres per real second
export const STREET_FACTOR = 1.3;        // streets are not straight lines
