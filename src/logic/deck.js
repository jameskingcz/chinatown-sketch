// The event deck: which cards can fire, when, and how many. 10 to 12 a run. Good surprises always outnumber hazards.
import { START, END } from './clock.js';

export const MAX_CARDS = 12;
export const MIN_CARDS = 10;
const WEIGHT = { good_surprise: 3, choice: 2, hazard: 1.5 };

export function newDeck(rng) {
  return { target: MIN_CARDS + rng.int(MAX_CARDS - MIN_CARDS + 1), fired: [], goods: 0, hazards: 0, lastReal: -999 };
}

export function altMatches(alt, ctx) {
  if (alt.on !== ctx.on) return false;
  if (alt.from !== undefined && ctx.minute < alt.from) return false;
  if (alt.to !== undefined && ctx.minute >= alt.to) return false;
  if (alt.days && !alt.days.includes(ctx.day)) return false;
  if (alt.weather) { if (Array.isArray(alt.weather) ? !alt.weather.includes(ctx.weather) : alt.weather !== ctx.weather) return false; }
  if (alt.zones && !alt.zones.includes(ctx.zone)) return false;
  if (alt.places && !alt.places.includes(ctx.place)) return false;
  if (alt.kinds && !alt.kinds.includes(ctx.placeKind)) return false;
  if (alt.outdoors && ctx.indoors) return false;
  if (alt.mainRoad && !ctx.mainRoad) return false;
  if (alt.mapOpen && !ctx.mapOpen) return false;
  if (alt.minDrinks && !(ctx.drinks >= alt.minDrinks)) return false;
  if (alt.mode && alt.mode !== ctx.mode) return false;
  if (alt.type && alt.type !== ctx.type) return false;
  return true;
}

// A hazard may only fire if good surprises will still outnumber hazards afterwards.
export const toneAllowed = (card, deck) => card.tone !== 'hazard' || deck.goods >= deck.hazards + 2;

export function eligible(cards, deck, ctx) {
  return cards.filter((c) => !deck.fired.includes(c.id) && toneAllowed(c, deck) && c.when.some((alt) => altMatches(alt, ctx)));
}

export function pick(rng, list) {
  if (!list.length) return null;
  const finale = list.find((c) => c.finale);
  if (finale) return finale;
  return rng.weighted(list, (c) => WEIGHT[c.tone] || 1);
}

// How many cards should have fired by now for the run to land on its target.
// Runs a little ahead of an even pace (the last card is due by about 17:30), so a slow patch can be made up.
export const desired = (deck, minute) => Math.min(deck.target, Math.floor(deck.target * (minute - START + 60) / (END - START)));

// slack: how far ahead of the pace this kind of trigger may run. reserve: keep a slot back for the finale.
export function roomFor(deck, minute, slack, reserve = 0) {
  const n = deck.fired.length;
  return n < MAX_CARDS - reserve && n < desired(deck, minute) + slack;
}

export function fire(deck, card, realSeconds) {
  deck.fired.push(card.id);
  if (card.tone === 'good_surprise') deck.goods++;
  if (card.tone === 'hazard') deck.hazards++;
  deck.lastReal = realSeconds;
}
