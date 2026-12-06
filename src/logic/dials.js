// Every tunable number of the quest loop (round 2), in one place. Guesses until people play; the world never copies one.
// Times are game minutes unless they say otherwise.

// Cards the street pushes on you unasked (ambient, weather and phone-zombie cards from tick).
export const QUIET_UNTIL_STAMP = true;   // none at all before the first quest stamp
export const UNASKED_MAX = 4;            // and at most this many in a day (was up to 12 before round 2)

// The score: memories for finishing the quest (the three boxes), on top of the bingo squares they also fill.
export const QUEST_POINTS = 15;

// Hearts, counted in halves.
export const HALVES_MAX = 6;
export const SIT_MINUTES = 20;           // the heat clock ran out: a sit-down on a step (replaces the 45-minute nap)
export const KNOCK_COOLDOWN = { heat: 150, zombie: 45, scene: 30 };   // per kind; 'scene' is per scene id. Disasters have none
export const HEAL_COOLDOWN = 30;         // half a heart back (cold drink or air con) at most this often
export const REST_MINUTES = 45;          // loseDay: false only. Out of hearts: rest this long ...
export const REST_HALVES = 2;            // ... and get this many halves back

// The tuk-tuk at the kerb.
export const KERB_CHANCE = 0.12;         // per arrival at a main-road kerb (after the first quest stamp)
export const KERB_MAX = 2;               // a day
export const KERB_GAP = 60;              // at least this long between two kerb scenes

// The monitor lizard.
export const LIZARD_CHANCE = 0.2;        // about one day in five

// For the screen-edge arrow: the bots' walking pace.
export const WALK_MPS = 13;              // real-map metres per real second
export const STREET_FACTOR = 1.3;        // streets are not straight lines

// Patch, 5 Dec night: a risky scene choice is a gamble (seeded). This is the chance of the bad result; a choice can
// override it with "badChance". The disasters never roll: their bad choices always cost.
export const RISK_BAD_CHANCE = 0.6;
