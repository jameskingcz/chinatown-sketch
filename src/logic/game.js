// The run: one day in Chinatown. The world calls in; nothing here touches the screen or the wall clock.
import { makeRng, dailySeed } from './rng.js';
import { drawDay, drawWeather, weatherAt, dayOfDate, todayInBangkok } from './day.js';
import { START, END, RATE, NEON_AT, clockLabel, advance } from './clock.js';
import { sunAt } from './sun.js';
import { energyRate, AIRCON_CAP } from './energy.js';
import { healthRate } from './health.js';
import { digest, fits, speedFor, CAPACITY } from './stomach.js';
import { indexContent, zoneOf } from './content.js';
import { isOpen, nextOpening } from './places.js';
import { makeCard, squaresFor, autoSquare, mark, countLines, isFull, filledCount } from './bingo.js';
import { newDeck, eligible, pick, roomFor, fire, desired, MAX_CARDS } from './deck.js';
import { tally, starsFor } from './score.js';
import { score100, starsOfBand, breakdown100 } from './score100.js';
import { buildCheatSheet } from './cheatsheet.js';
import { buildPostcard } from './postcard.js';
import { pickTourist } from './tourist.js';
import { shareText } from './sharetext.js';
import { questFor, windowOf } from './quest.js';
import { safeLink } from './links.js';
import * as DIALS from './dials.js';

const CAFE_KINDS = ['cafe', 'cafe_restaurant', 'historic_house_cafe', 'shop_cafe'];
const QUEUE_CHOICES = { 'sticker-queue': [0], 'worth-the-wait': [0], 'last-goose': [0] };
const TUKTUK_CHOICES = { 'hop-in': [0, 1], 'twenty-baht-tour': [1, 2] };
const TAXI_MIN = { 'yaowarat-car-park': { 1: 25 }, 'sleeping-meter': { 1: 15 } };
const HOPS = {
  tuk_tuk: { time_min: 5, energy: 5, money_baht: -150, text: 'Loud, breezy, brilliant.' },
  taxi: { time_min: 12, energy: 5, money_baht: -100, text: 'Air con, and a long look at the traffic.' },
  mrt: { time_min: 8, energy: 5, money_baht: -20, text: 'Cool, quick and about the price of a snack.' },
  boat: { time_min: 15, energy: 12, money_baht: -20, text: 'Breeze, river, temples sliding past.' },
  muvmi: { time_min: 12, energy: 5, money_baht: -65, text: 'Fixed price, no haggling, nearly silent.' },
};
const UNFED_ENDINGS = new Set(['time', 'health']);   // endings whose headline says supper was not had ("still peckish", "before supper"): session 73
const BUMP_COOLDOWN = 3;      // real seconds between bumps of one type
const ZOMBIE_SECONDS = 4;     // walking with the map open for this long and you hit something
const zeroFx = () => ({ time_min: 0, energy: 0, money_baht: 0, memories: 0 });
// Round 2: the five scene backdrops, by kind of place, for the standard scene.
const BACKDROP_OF = { street_food_eatery: 'stall', street_food_stall: 'stall', street: 'stall', temple: 'gate', shrine: 'gate' };
const K_LAT = Math.cos(13.74 * Math.PI / 180);
const straightMetres = (a, b) => Math.hypot((a.lat - b.lat) * 111320, (a.lon - b.lon) * 111320 * K_LAT);

export function createGame(rawContent, opts = {}) {
  // opts.dials (measurement only, never set by the screen): numbers from dials.js replaced for this one game, e.g.
  // { HEALTH_LOW: 50 }. Left out, the game reads dials.js exactly as before (tools/dev/first-timer.mjs).
  const D = opts.dials ? { ...DIALS, ...opts.dials } : DIALS;
  const C = indexContent(rawContent);
  const daily = opts.seed === undefined;
  const date = daily ? (opts.date || todayInBangkok()) : null;
  const seed = daily ? dailySeed(date) : String(opts.seed);
  const root = makeRng(seed);
  // opts.luck ("Try the day again"): the same day (weekday, weather, bingo card, socks, the lizard's spot all come from the seed)
  // with new dice (card order and rolls, the kerb, risky choices). Left out, the seed alone fixes everything, as before.
  const dice = opts.luck === undefined || opts.luck === null ? root : makeRng(seed + '#luck:' + opts.luck);
  const rng = { deck: dice.fork('deck'), roll: dice.fork('roll'), text: dice.fork('text') };
  const day = daily ? dayOfDate(date) : drawDay(root.fork('day'));   // daily: the real weekday; free run: drawn from the seed
  const plan = drawWeather(root.fork('weather'));
  // opts.cards: only these card ids may fire (for tests, and for showing one card off). Not for real runs.
  // Route loop, step 1 (truth pass). opts.oldStreet (tests of the kept engine only): the version 4 street, with its unasked
  // cards, every card in the deck and transport hops. Left out, the quest's cut list applies, nothing is pushed on you and hop() is off.
  const oldStreet = !!opts.oldStreet;
  const cutCards = new Set(oldStreet ? [] : (C.S.quest.cutCards || []));
  const transport = oldStreet || C.S.quest.transport !== false;
  const liveCards = C.cards.filter((c) => !cutCards.has(c.id));
  const deckCards = opts.cards ? liveCards.filter((c) => opts.cards.includes(c.id)) : liveCards;   // ?cards= picks from what is live: it cannot bring a cut card back
  const flags = new Set(C.start.flags);
  if (root.fork('socks').chance(0.5)) flags.add('has_socks');
  // Round 2: the quest is three squares that are always on the card (swapped on a day that cannot do one).
  // Route loop, step 2: the route (start minute, recommended places, detour, wait) is quest data. The old street has none.
  const R = oldStreet ? null : (C.S.quest.route || null);
  const startMinute = opts.startMinute !== undefined ? opts.startMinute : R ? R.startMinute : START;
  const detour = R && R.detour ? R.detour : null;
  const quest = questFor(C, day.index, startMinute);
  const questIds = new Set(quest.objectives.map((o) => o.square));
  const shortOf = Object.fromEntries([...C.S.quest.objectives, ...(C.S.quest.swapIn || [])].map((o) => [o.square, o.short]));
  const lizardScene = C.S.disasters.lizard.scene; const kerbScene = C.S.disasters.tuk_tuk.scene; const stepScene = C.S.disasters.step.scene;
  const HIT = C.S.disasters.tuk_tuk.hit; const HL = C.S.health;

  const shared = dice === root;   // a daily run played again with new luck is no longer the one everybody plays: its result carries no date
  const s = {
    seed, date, day, plan, phase: 'playing', minute: startMinute, realSeconds: 0,
    energy: C.start.energy, money: C.start.cash_baht, stomach: 0, memories: 0, flags,
    bingo: makeCard(root.fork('bingo'), C, day.index, [...questIds]), deck: newDeck(dice.fork('target')),
    card: null, choices: {}, log: [], eaten: [], snacks: [], eatenAt: {}, visited: new Set(), looked: new Set(),
    delayed: [], blockedUntil: 0, halvedUntil: 0, drinks: 0, airConUsed: 0, airConAway: 0, zombieTimer: 0,
    slowUntil: 0, slowFactor: 1, bumps: {}, specials: new Set(), lastBump: {}, zone: null, carryingFood: false,
    weatherNow: weatherAt(plan, startMinute), neon: false, fiveSeen: false, music: null, ended: false, summary: null, gooseSoldOut: null,
    arriveAt: opts.arriveAt || (R ? R.startAt : 'mrt-hua-lamphong'),
    stats: { metres: 0, minEnergy: C.start.energy, naps: 0, middayWalkMin: 0, mondayShutters: 0, queuedMin: 0, tukTukRides: 0, taxiMin: 0,
      usedMrt: 0, usedBoat: 0, turnedBack: 0, lateTemple: 0, lateMurals: 0, songWatWeekend: 0, zombieBumps: 0, sampengMetres: 0,
      yaowaratRightTime: 0, photobombs: 0, coldDoorways: 0, zoneSeconds: {} },
  };
  // round 2: quest, hearts, scenes, disasters
  Object.assign(s, {
    quest, questDone: 0, won: false, lost: null, endSent: false, loseDay: opts.loseDay !== false,
    food: 0, scoreSeen: 0, lowWarned: false, stepDone: false, lineAt: {}, stillSeconds: 0, kerbWarnAt: -Infinity, drift: { sun: 0, standing: 0, thirst: 0, shade: 0 }, trayEaten: false, takenAt: {}, pending: [], stampLog: [], souvenirs: [], scene: null, doneScenes: new Set(),
    unasked: 0, bad: {}, kerb: { count: 0, lastAt: -Infinity, was: false },
    lizard: root.fork('lizard').chance(D.LIZARD_CHANCE) ? root.fork('lizard-spot').pick(C.S.disasters.lizard.spots) : null,
  });
  Object.defineProperty(s, 'health', { get: () => s.energy, enumerable: false });   // the bar's number is kept in s.energy (the old name); s.health reads it
  for (const q of s.bingo.squares) { q.quest = questIds.has(q.id); q.short = shortOf[q.id] && q.quest ? shortOf[q.id] : q.label; }
  rng.kerb = dice.fork('kerb');
  rng.risk = dice.fork('risk');   // only picks the default going-well line now: risky choices go by health, not by dice (route loop, step 3)
  if (s.arriveAt.startsWith('mrt-')) s.stats.usedMrt = 1;
  if (s.arriveAt.startsWith('pier-')) s.stats.usedBoat = 1;
  s.zone = C.place[s.arriveAt] ? C.place[s.arriveAt].zone : null;

  // ---------- the score (route loop, step 4): out of 100, and every result says what it changed ----------
  const SW = C.S.quest.score;
  const scoreNow = () => score100(s, SW, quest.objectives.length);
  // The change in the score since it was last reported. Each public action puts this on its result; tick reports the rest.
  const scoreDelta = () => { if (!R) return 0; const t = scoreNow().total; const d = t - s.scoreSeen; s.scoreSeen = t; return d; };
  // What a dish is worth in food on this quest (two thirds when shared).
  const foodOf = (place, dish, shared) => { const T = (R && R.dishes) || {}; const o = T[place.id + '/' + dish.id]; const base = o ? o.food : (T.dishDefault !== undefined ? T.dishDefault : 3); return shared ? Math.round(base * (T.sharedShare || 0.67)) : base; };

  if (R) s.scoreSeen = scoreNow().total;   // the day starts with its health points

  // ---------- small helpers ----------
  const line = (arr, n) => arr[Math.min(n, arr.length - 1)];
  const streetMood = () => (s.minute >= NEON_AT ? 'neon' : (s.minute >= 690 && s.minute < 900 && (s.weatherNow === 'hot' || s.weatherNow === 'cloudy')) ? 'haze' : 'main');
  const currentMood = () => (s.phase === 'card' && s.card && s.card.def.mood ? s.card.def.mood : streetMood());
  // After the win (route loop) the bar stops at 1: a passed day cannot be ended early (fix pass, cold review).
  const setEnergy = (v) => { s.energy = Math.max(s.won && R ? 1 : 0, Math.min(100, v)); if (s.energy < s.stats.minEnergy) s.stats.minEnergy = s.energy; };
  const addFlag = (f) => {
    s.flags.add(f);
    if (f === 'walk_cost_halved_30min') s.halvedUntil = s.minute + 30;
    if (f === 'sold_own_cover_up') s.flags.delete('has_cover_up');
    if (f === 'photobombed') s.stats.photobombs++;
    if (f === 'took_boat') s.stats.usedBoat = 1;
    if (f === 'tapped_card_mrt') s.stats.usedMrt = 1;
  };
  const memo = (m) => { if (m && m.memo) s.log.push({ memo: m.memo, funny: m.funny || 1 }); };
  const L = C.S.lines;
  // Happenings from outside tick (eat, choose, scenes, bump) wait here and come out of the next tick.
  const emit = (h) => { s.pending.push(h); };

  // ---------- health (route loop, step 3): one bar. s.energy is the number; hearts are gone ----------
  // After the win the day cannot be lost (fix pass, cold review): the pass is locked. Callers check s.won first; this is the guard.
  function lose(why, text) {
    if (s.lost || s.endSent || s.won) return;
    s.lost = why; s.phase = 'ended';
    emit({ type: 'lose', why, text: text || C.S.endings[why].headline });
    emit({ type: 'end' }); s.endSent = true;
  }
  // The small line by the bar for this reason, or null if it was shown too recently.
  const say = (why) => { const t = HL.lines[why]; if (!t) return null; if (s.lineAt[why] !== undefined && s.minute - s.lineAt[why] < D.HEALTH_LINE_GAP) return null; s.lineAt[why] = s.minute; return t; };
  // The bar is empty. On the route that ends the day; on the old street (or loseDay false) it is a sit-down and the day goes on.
  function emptied(why, text) {
    if (s.energy > 0 || s.lost || s.minute >= END) return false;
    if (s.loseDay && !oldStreet) { lose(why || 'health', text || stepScene.beats[0].choices.find((c) => c.bad).lostResult); return true; }
    s.stats.naps++;
    jump(D.SIT_MINUTES); setEnergy(D.SIT_HEALTH);
    memo(C.S.heat);
    emit({ type: 'nap', text: line(C.S.heat.sitLines, s.stats.naps - 1), minutes: D.SIT_MINUTES, sit: true });
    return false;
  }
  // A change that happens at once (food, water, a seat, a knock): moves the bar, says why, and checks for empty.
  // A knock that empties the bar ends the day with the knock's own line (health.ended), not the heat's sit-down.
  function healthNow(change, why, { loseWhy = null, loseText = null, quiet = false } = {}) {
    if (!change) return 0;
    const before = s.energy; setEnergy(s.energy + change);
    const real = Math.round(s.energy - before);
    if (real) emit({ type: 'health', change: real, health: Math.round(s.energy), why, text: quiet ? null : say(why) });
    emptied(loseWhy, loseText || (change < 0 && HL.ended ? HL.ended.knock : null));
    return real;
  }
  // The kerb (incident 1): a vehicle reaches you on the asphalt, after its horn. About 80, which usually empties the bar.
  // announce: put the 'hit' happening out first, so a day-ending hit reads hit, lose, end (cold review).
  function roadHit(announce = false) {
    const before = s.energy;
    const ends = before + HIT.health <= 0 && s.loseDay && !oldStreet && !s.won;
    setEnergy(s.energy + HIT.health);
    const change = Math.round(s.energy - before);
    memo(HIT);
    const souvenir = ends ? null : addSouvenir(HIT.souvenir);
    const text = ends ? HIT.lost : HIT.survive;
    if (announce) emit({ type: 'hit', why: 'kerb', text, change, ended: ends ? 'tuk_tuk' : null, souvenir: souvenir ? { ...souvenir } : null });
    if (ends) { lose('tuk_tuk', HIT.lost); return { ended: 'tuk_tuk', text, change, souvenir: null }; }
    emit({ type: 'health', change, health: Math.round(s.energy), why: 'knock', text: say('knock') });
    emptied();
    return { ended: null, text, change, souvenir };
  }
  function addSouvenir(id) {
    if (!id || s.souvenirs.some((x) => x.id === id)) return null;
    const sv = { id, name: C.S.souvenirs[id].name };
    s.souvenirs.push(sv);
    return sv;
  }
  function onStamp(sq) {
    const q = s.bingo.squares.find((x) => x.id === sq);
    s.stampLog.push(sq);
    if (q.quest) s.questDone++;
    emit({ type: 'stamp', square: sq, short: q.short, quest: !!q.quest, done: s.questDone, of: 3 });
    if (q.quest && s.questDone >= 3 && !s.won) { s.won = true; emit({ type: 'win', text: quest.win }); }
  }

  // Move the clock without walking (cards, meals, naps). Digestion by time only.
  function jump(minutes) {
    if (minutes <= 0) return;
    const before = s.minute;
    s.minute = advance(s.minute, minutes);
    s.stomach = digest(s.stomach, { minutes: s.minute - before });
  }
  // On the route a health change goes through healthNow, so totals report what really happened (not what was asked).
  function applyFx(fx, total, why = null) {
    if (!fx) return;
    if (fx.time_min) { jump(fx.time_min); total.time_min += fx.time_min; }
    if (fx.energy) { if (R) total.energy += healthNow(fx.energy, why || (fx.energy > 0 ? 'sit' : 'knock')); else { setEnergy(s.energy + fx.energy); total.energy += fx.energy; } }
    if (fx.money_baht) { const before = s.money; s.money = Math.max(0, s.money + fx.money_baht); total.money_baht += s.money - before; }
    if (fx.memories) { s.memories += fx.memories; total.memories += fx.memories; }
  }

  // ---------- eating ----------
  // Which quest boxes a dish could tick here. Route loop (cold review, must-fix 2): the finish box is supper at the finish
  // place, with a dish (not a drink); nothing eaten anywhere else ticks it, at any hour. Boxes 1 and 2 still tick wherever a
  // qualifying dish is eaten. The old street has no such rule.
  const finishObj = quest.objectives[quest.objectives.length - 1];
  function ticksFor(place, dish, ctx) {
    const can = squaresFor(s.bingo, dish, ctx);
    if (!R) return can;
    return place.id === finishObj.place && !dish.drink ? can : can.filter((q) => q !== finishObj.square);
  }
  // Which box a dish ticks. Route loop: at a stop's recommended place, that stop's box wins if the dish can tick it at all
  // (ice cream at the finish is supper, not "Something cold"). Otherwise the bingo engine picks, quest boxes first.
  function pickSquare(place, dish, ctx) {
    const can = ticksFor(place, dish, ctx);
    if (R) {
      const own = quest.objectives.find((o) => o.place === place.id && can.includes(o.square));
      if (own) return own.square;
    }
    return autoSquare(s.bingo, dish, ctx, C, s.day.index, eatenOut(), can);
  }
  // The detour's tray (the goose): empty from a fixed minute. A game rule, labelled as one; never a roll.
  const trayEmpty = (place) => !!(detour && place.id === detour.place && s.minute >= detour.soldOutAt && !s.eatenAt[place.id]);
  const eatenOut = () => new Set(Object.entries(s.eatenAt).filter(([id, n]) => n >= (C.place[id].maxDishes || 1)).map(([id]) => id));
  function consume(place, dish, { shared = false, square = null } = {}) {
    const size = shared ? Math.ceil(dish.size / 2) : dish.size;
    if (s.stomach + size > CAPACITY) addFlag('over_ordered');
    s.stomach = Math.min(CAPACITY, s.stomach + size);
    if (dish.sets_flag) addFlag(dish.sets_flag);
    if (dish.sets_flag === 'full_by_noon') s.blockedUntil = Math.max(s.blockedUntil, s.minute + 90);
    if (dish.id === 'goose') addFlag('ate_goose');
    if (dish.id === 'omelette-s') addFlag('paced_myself');
    if (dish.id === 'pizza-slice') memo(C.extras.extraMemos.pizza);
    if (shared) addFlag('shared_a_dish');
    if (s.minute >= NEON_AT && ['yaowarat-road', 'thai-crispy-pancake-yaowarat', 'ba-hao-tian-mi'].includes(place.id)) addFlag('ate_yaowarat_street_food');
    if (place.zone === 'yaowarat' && s.minute >= NEON_AT && s.day.index !== 1 && s.energy >= 30) s.stats.yaowaratRightTime = 1;
    if (CAFE_KINDS.includes(place.kind)) s.drinks = 0; else if (dish.drink) s.drinks++;
    s.carryingFood = !!dish.standing;
    const ctx = { minute: s.minute, shared };
    const can = ticksFor(place, dish, ctx);
    const linesBefore = countLines(s.bingo);
    const sq = square && can.includes(square) ? square : pickSquare(place, dish, ctx);
    const squaresFilled = [];
    if (sq && mark(s.bingo, sq, { place: place.id, dish: dish.id })) { squaresFilled.push(sq); onStamp(sq); }
    s.food += foodOf(place, dish, shared);
    s.eaten.push({ place: place.id, dish: dish.id, name: dish.name, kind: dish.kind, drink: !!dish.drink, minute: s.minute, shared });
    s.eatenAt[place.id] = (s.eatenAt[place.id] || 0) + 1;
    const linesCompleted = countLines(s.bingo) - linesBefore;
    const bingoFull = isFull(s.bingo);
    if (bingoFull && squaresFilled.length) memo(C.extras.extraMemos.bingo);
    return { squaresFilled, linesCompleted, bingoFull };
  }
  function snack(g) {
    s.stomach = Math.min(CAPACITY, s.stomach + g.size);
    if (g.drink) s.drinks++;
    s.snacks.push({ name: g.name, kind: g.kind || null, drink: !!g.drink, minute: s.minute, shared: false });
  }
  function doEats(e, herePlace) {
    const none = { squaresFilled: [], linesCompleted: 0, bingoFull: isFull(s.bingo) };
    if (!e) return none;
    if (e.generic) { snack(e.generic); return none; }
    const place = C.place[e.place === '$here' ? herePlace : e.place];
    if (!place) return none;
    const dish = e.dish === '$first' ? place.dishes[0] : place.dishes.find((d) => d.id === e.dish);
    if ((s.eatenAt[place.id] || 0) >= (place.maxDishes || 1)) { snack({ name: dish.name, size: dish.size, kind: dish.kind, drink: dish.drink }); return none; }
    s.visited.add(place.id);
    return consume(place, dish, {});
  }

  // ---------- cards ----------
  function publicCard(def) {
    const choices = def.choices.map((ch) => {
      let disabled = false; let why = null;
      if (ch.requires_flag && !s.flags.has(ch.requires_flag)) { disabled = true; why = 'You do not have that with you.'; }
      else if (ch.effects.money_baht < 0 && s.money + ch.effects.money_baht < 0) { disabled = true; why = 'Not enough baht.'; }
      return { label: ch.label, disabled, why };
    });
    if (choices.every((c) => c.disabled)) { const i = choices.findIndex((c, k) => !def.choices[k].requires_flag); const k = i < 0 ? choices.length - 1 : i; choices[k].disabled = false; choices[k].why = null; }
    return { id: def.id, title: def.title, tone: def.tone, portrait: def.portrait, text: def.text, mood: def.mood || streetMood(), choices };
  }
  function openCard(def, ctx) {
    fire(s.deck, def, s.realSeconds);
    if (s.phase !== 'scene') s.phase = 'card';   // inside a scene, a card is a beat of the scene
    s.card = { def, ctx, pub: publicCard(def), result: null };
    if (def.id === 'tap-and-go') s.stats.usedMrt = 1;
    return s.card.pub;
  }
  const finaleReserve = () => (s.day.index !== 1 && !s.deck.fired.includes('neon-oclock') ? 1 : 0);
  // unasked: a card the street pushes on you (ambient, weather, zombie). Throttled (dials.js); opts.cards (showing one card off) switches that off.
  const unaskedOk = () => (!!opts.cards && oldStreet) || ((!D.QUIET_UNTIL_STAMP || s.questDone > 0) && s.unasked < (oldStreet ? D.UNASKED_MAX_OLD : D.UNASKED_MAX));
  function tryCard(ctx, slack, { force = false, unasked = false } = {}) {
    if (s.phase !== 'playing' && s.phase !== 'scene') return null;
    if (unasked && !unaskedOk()) return null;
    const got = tryCardInner(ctx, slack, force);
    if (got && unasked) s.unasked++;
    return got;
  }
  function tryCardInner(ctx, slack, force) {
    const full = { minute: s.minute, day: s.day.index, weather: s.weatherNow, zone: s.zone, drinks: s.drinks, ...ctx };
    const list = eligible(deckCards, s.deck, full);
    if (!list.length) return null;
    const hasFinale = list.some((c) => c.finale);
    if (hasFinale) { if (s.deck.fired.length >= MAX_CARDS) return null; return openCard(list.find((c) => c.finale), full); }
    if (!force && !roomFor(s.deck, s.minute, slack, finaleReserve())) return null;
    if (force && s.deck.fired.length >= MAX_CARDS - finaleReserve()) return null;
    return openCard(pick(rng.deck, list), full);
  }

  // Route loop: a result's effects carry health (the true change), as scene results do. energy stays for the old screen.
  const withHealth = (r) => { if (r && R && r.effects) r.effects.health = r.effects.energy; return r; };
  function choose(index) {
    if (s.phase !== 'card') return null;
    const r = withHealth(chooseCore(index));
    if (r) r.score = scoreDelta();
    return r;
  }
  function chooseCore(index) {
    if (!s.card || s.card.result) return null;
    const { def, ctx, pub } = s.card;
    const ch = def.choices[index];
    if (!ch || pub.choices[index].disabled) return null;
    const total = zeroFx();
    s.choices[def.id] = index;
    applyFx(ch.effects, total);
    let text = ch.text;
    let eats = ch.eats; let m = ch.memo ? ch : null;
    for (const f of ch.sets_flags || []) addFlag(f);
    if (ch.roll) {
      let r = rng.roll.next(); let out = ch.roll[ch.roll.length - 1];
      for (const o of ch.roll) { r -= o.chance; if (r < 0) { out = o; break; } }
      text = out.text;
      if (out.delay_min) {
        s.delayed.push({ at: s.minute + out.delay_min, energy: out.effects.energy || 0, flags: out.sets_flags || [], text: out.text });
        applyFx({ ...out.effects, energy: 0 }, total);
      } else {
        applyFx(out.effects, total);
        for (const f of out.sets_flags || []) addFlag(f);
      }
      if (out.eats) eats = out.eats;
      if (out.memo) m = out;
    }
    memo(m);
    if (ch.delayed) s.delayed.push({ at: ch.delayed.at, energy: ch.delayed.energy, flags: [], text: 'The sunburn arrives. You are glowing, and not in the good way.' });
    if (ch.blocks && ch.blocks.what === 'eating') s.blockedUntil = Math.max(s.blockedUntil, s.minute + ch.blocks.for_min);
    if (ch.resets === 'drinks') s.drinks = 0;
    const ate = doEats(eats, ctx.place);
    if ((QUEUE_CHOICES[def.id] || []).includes(index)) s.stats.queuedMin += ch.effects.time_min || 0;
    if ((TUKTUK_CHOICES[def.id] || []).includes(index)) s.stats.tukTukRides++;
    if (TAXI_MIN[def.id] && TAXI_MIN[def.id][index]) s.stats.taxiMin += TAXI_MIN[def.id][index];
    let routesTo = ch.routes_to || null;
    if (routesTo === '$other_pier') routesTo = ctx.place === 'pier-ratchawong' ? 'pier-marine-department' : 'pier-ratchawong';
    const fell = (ch.sets_flags || []).some((f) => f.startsWith('fell_for'));
    const sfx = ate.linesCompleted || ate.bingoFull && ate.squaresFilled.length ? 'star' : eats ? 'eat' : fell || total.memories < 0 ? 'nope' : total.money_baht > 0 ? 'coin' : 'card';
    const result = { text, effects: total, tip: def.tip, squaresFilled: ate.squaresFilled, linesCompleted: ate.linesCompleted, bingoFull: ate.bingoFull, sfx, routesTo };
    s.card.result = result;
    return result;
  }
  function closeCard() {
    if (s.phase !== 'card') return;
    s.card = null;
    s.phase = 'playing';
  }

  // ---------- places ----------
  // What a player is told about opening hours. Never our internal words (placeholder, unverified, conflict).
  const HOURS_WORDS = {
    placeholder: ['a guess until someone checks', 'We guessed these hours for the game. Check before you go.'],
    unverified: ['as in Tereza\u2019s guide', 'Opening hours as in Tereza\u2019s guide. They change. Check before you go.'],
    conflict: ['as in Tereza\u2019s guide; other sources differ', 'Opening hours as in Tereza\u2019s guide. Other sources say different. Check before you go.'],
    verified: ['as in Tereza\u2019s guide', 'Opening hours as in Tereza\u2019s guide. Check before you go.'],
  };
  const hoursWords = (status) => { const w = HOURS_WORDS[status]; return w ? { hoursFlag: w[0], hoursNote: w[1], hoursStatus: status } : { hoursFlag: null, hoursNote: null, hoursStatus: status }; };
  function closedText(place, why) {
    const L = C.closedLines;
    const pool = why === 'day' && s.day.index === 1 ? L.monday : why === 'soldout' ? L.soldOut : (place.closedLines || L.default);
    return rng.text.pick(pool).replace('{name}', place.name);
  }
  function visit(placeId) {
    if (s.phase !== 'playing') return null;
    const place = C.place[placeId];
    if (!place) return null;
    const first = !s.visited.has(placeId);
    s.visited.add(placeId);
    if (placeId === 'talad-noi-street-art' && first && s.minute > 630) s.stats.lateMurals = 1;
    const card = tryCard({ on: 'place', place: placeId, placeKind: place.kind }, 3);
    if (card) return { kind: 'card', card };
    const pub = { id: place.id, name: place.name, quote: place.quote };
    if (place.dishes.length) return placeMenu(place);
    return lookAt(place, pub, placeId);
  }
  // A place's food: closed, done for today, or its menu. Used by visit() and by the menu beat of a scene.
  function placeMenu(place) {
    const placeId = place.id;
    const pub = { id: place.id, name: place.name, quote: place.quote };
    {
      const o = isOpen(place, s.day.index, s.minute);
      if (!o.open) {
        if (o.why === 'day' && s.day.index === 1) s.stats.mondayShutters++;
        return { kind: 'closed', text: closedText(place, o.why), ...hoursWords(o.status) };
      }
      if ((s.eatenAt[placeId] || 0) >= (place.maxDishes || 1)) return { kind: 'done', text: rng.text.pick(C.extras.doneLines) };
      if (trayEmpty(place)) { addFlag('missed_goose'); return { kind: 'closed', soldOut: true, text: detour.soldOutLine, ...hoursWords(o.status) }; }
      if (oldStreet && place.hours.sellsOut && s.minute >= 720 && s.minute < 780) {   // the old street's coin flip (a roll, so gone from the route loop)
        if (s.gooseSoldOut === null) s.gooseSoldOut = rng.roll.chance(0.5);
        if (s.gooseSoldOut) { addFlag('missed_goose'); return { kind: 'closed', text: closedText(place, 'soldout'), ...hoursWords(o.status) }; }
      }
      const already = new Set(s.eaten.filter((e) => e.place === placeId).map((e) => e.dish));
      const dishes = place.dishes.filter((d) => !already.has(d.id)).map((d) => ({
        id: d.id, name: d.name, line: d.line, price: d.price, priceIsReal: !!d.real, priceLabel: d.real ? 'from Tereza\u2019s guide' : 'game money', size: d.size,
        fits: fits(s.stomach, d.size), fitsShared: fits(s.stomach, Math.ceil(d.size / 2)),
        canAfford: s.money >= d.price, canAffordShared: s.money >= Math.ceil(d.price / 2),
        squares: ticksFor(place, d, { minute: s.minute, shared: false }),
        squaresShared: ticksFor(place, d, { minute: s.minute, shared: true }),
      }));
      // Most prices are made up for the game; only a few are in her articles. The menu must say which is which.
      const priceNote = dishes.some((d) => !d.priceIsReal) ? (dishes.some((d) => d.priceIsReal) ? 'Game prices, except the ticked ones, which are from Tereza\u2019s guide.' : 'Game prices, not real ones.') : null;
      return { kind: 'menu', place: pub, dishes, priceNote, ...hoursWords(o.status), blocked: s.minute < s.blockedUntil ? rng.text.pick(C.extras.blockedLines) : null };
    }
  }
  function lookAt(place, pub, placeId) {
    if (place.look) {
      const L = place.look;
      const o = isOpen(place, s.day.index, s.minute);
      if (!o.open) {
        if (placeId === 'wat-mangkon-kamalawat' && s.minute >= 990) s.stats.lateTemple = 1;
        return { kind: 'closed', text: closedText(place, o.why), ...hoursWords(o.status) };
      }
      if (L.needs && !s.flags.has(L.needs)) { s.stats.turnedBack++; return { kind: 'look', place: pub, text: L.turnedBack, effects: zeroFx(), turnedBack: true }; }
      if (s.looked.has(placeId)) return { kind: 'look', place: pub, text: 'Seen it. It has not changed. You are sweatier.', effects: zeroFx() };
      if (L.fee && s.money < L.fee) return { kind: 'look', place: pub, text: `Entry is ${L.fee} baht. You count your coins and admire it from outside.`, effects: zeroFx() };
      s.looked.add(placeId);
      const total = zeroFx();
      applyFx({ time_min: L.time, energy: L.energy, memories: L.memories, money_baht: L.fee ? -L.fee : 0 }, total);
      return withHealth({ kind: 'look', place: pub, text: L.text, effects: total });
    }
    return { kind: 'look', place: pub, text: place.name, effects: zeroFx() };
  }

  // What a dish gives the bar. The route's own numbers (quest.route.dishes) win over the dish's old energy value.
  const dishHealth = (place, dish) => { const o = R && R.dishes && R.dishes[place.id + '/' + dish.id]; return o && o.health !== undefined ? o.health : dish.energy; };
  function eat(placeId, dishId, eatOpts = {}) {
    if (s.phase !== 'playing') return null;
    const r = eatCore(placeId, dishId, eatOpts);
    if (r && r.ok) { withHealth(r); r.score = scoreDelta(); }
    return r;
  }
  function eatCore(placeId, dishId, opts = {}) {
    const place = C.place[placeId];
    const dish = place && place.dishes.find((d) => d.id === dishId);
    const no = (reason, text) => ({ ok: false, reason, text });
    if (!dish) return no('closed', 'That is not on the menu.');
    if (!isOpen(place, s.day.index, s.minute).open) return no('closed', closedText(place, 'hours'));
    if (trayEmpty(place)) return no('closed', detour.soldOutLine);
    if ((s.eatenAt[placeId] || 0) >= (place.maxDishes || 1) || s.eaten.some((e) => e.place === placeId && e.dish === dishId)) return no('eaten', rng.text.pick(C.extras.doneLines));
    if (s.minute < s.blockedUntil) return no('blocked', rng.text.pick(C.extras.blockedLines));
    const shared = !!opts.share;
    const size = shared ? Math.ceil(dish.size / 2) : dish.size;
    const price = shared ? Math.ceil(dish.price / 2) : dish.price;
    if (!fits(s.stomach, size)) return no('full', rng.text.pick(C.extras.fullLines));
    if (s.money < price) return no('broke', rng.text.pick(C.extras.brokeLines));
    s.visited.add(placeId);
    const total = zeroFx();
    applyFx({ money_baht: -price }, total);
    const fed = dishHealth(place, dish);
    if (R) total.energy += healthNow(fed, 'food'); else applyFx({ energy: fed }, total);
    const ate = consume(place, dish, { shared, square: opts.square || null });
    applyFx({ time_min: opts.time !== undefined ? opts.time : dish.time }, total);
    const text = shared ? `${dish.line} Half each, and room for the next place.` : dish.line;
    // the bill, then the moment after: a card may follow
    const deficit = s.deck.fired.length < desired(s.deck, s.minute) - 1;
    let card = null;
    if (deficit || rng.deck.chance(0.5)) card = tryCard({ on: 'paid', place: placeId, placeKind: place.kind }, 1) || tryCard({ on: 'served', place: placeId, placeKind: place.kind }, 1);
    return { ok: true, text, effects: total, ...ate, sfx: ate.linesCompleted || (ate.bingoFull && ate.squaresFilled.length) ? 'star' : 'eat', card };
  }

  // ---------- street life ----------
  function bump(type) { const r = withHealth(bumpCore(type)); if (r) r.score = scoreDelta(); return r; }
  function bumpCore(type) {
    if (s.phase !== 'playing') return null;
    const hz = C.extras.hazards[type];
    if (!hz) return null;
    // route loop: a vehicle that reaches you on the asphalt is the kerb incident, not a shove (the world calls bump('tuk_tuk') for it)
    if (R && type === 'tuk_tuk') { const o = vehicleHit(); return { text: o.text, effects: { ...zeroFx(), energy: o.change, health: o.change }, sfx: o.hit ? 'uhoh' : 'beep', card: null, speed: null, hit: o.hit, ended: o.ended }; }
    if (s.lastBump[type] !== undefined && s.realSeconds - s.lastBump[type] < BUMP_COOLDOWN) return null;
    s.lastBump[type] = s.realSeconds;
    if (hz.card) {
      const card = tryCard({ on: 'bump', type }, 2);
      if (card) return { text: null, effects: zeroFx(), sfx: 'card', card, speed: null };
    }
    const n = s.bumps[type] || 0;
    s.bumps[type] = n + 1;
    const pool = type === 'pigeon' && s.carryingFood ? hz.withFood : hz.bumps;
    // a one-off line when the place and the hour are right (for example the influencer on Yaowarat after five)
    const special = (hz.special || []).find((x, i) => !s.specials.has(type + i) && (!x.zones || x.zones.includes(s.zone)) && (x.from === undefined || s.minute >= x.from) && s.specials.add(type + i));
    const b = special || line(pool, n);
    const total = zeroFx();
    let text = b.text;
    if (b.needsMoney && s.money < b.needsMoney) text = b.broke;
    else {
      // route loop: a cold doorway is shade, so it only takes you up to SHADE_CAP (fix pass; the fridge has the same cap)
      const fx = R && type === 'seven_eleven' && b.effects && b.effects.energy > 0 ? { ...b.effects, energy: Math.max(0, Math.min(b.effects.energy, D.SHADE_CAP - s.energy)) } : b.effects;
      applyFx(fx, total, type === 'seven_eleven' ? 'shade' : null);
      if (b.sets_flag) addFlag(b.sets_flag);
      if (b.also_flag) addFlag(b.also_flag);
      if (type === 'seven_eleven') { s.drinks++; s.drift.thirst = 0; }
      if (type === 'trouser_seller' && n === 0) memo(C.extras.extraMemos.trousers);
    }
    if (hz.sets_flag) addFlag(hz.sets_flag);
    if (type === 'seven_eleven') s.stats.coldDoorways++;
    if (type === 'tour_group' && n === 2) memo(C.extras.extraMemos.absorbed);
    if (type === 'twenty_years' && n === 4) memo(C.extras.extraMemos.twenty);
    if (type === 'phone_zombie' && n === 0) { /* being walked into is their fault, not yours */ }
    let speed = null;
    if (hz.speed) { speed = hz.speed; s.slowUntil = s.realSeconds + hz.speed.seconds; s.slowFactor = hz.speed.factor; }
    return { text, effects: total, sfx: hz.sfx || 'bump', card: null, speed };
  }

  function hop(mode, toId) {
    if (s.phase !== 'playing' || !transport) return null;   // route loop: no hops on this quest (stations and piers are scenery)
    const base = HOPS[mode];
    if (!base) return null;
    const card = tryCard({ on: 'hop', mode, mainRoad: true }, 3);
    if (card) { if (mode === 'mrt') s.stats.usedMrt = 1; return { ok: true, text: null, effects: zeroFx(), card, to: toId || null }; }
    if (mode === 'boat' && s.minute >= 1080) return { ok: false, text: 'The ticket window is shut. No more boats today.', effects: zeroFx(), card: null, to: null };
    if (s.money < -base.money_baht) return { ok: false, text: rng.text.pick(C.extras.brokeLines), effects: zeroFx(), card: null, to: null };
    const total = zeroFx();
    applyFx(base, total);
    if (mode === 'mrt') s.stats.usedMrt = 1;
    if (mode === 'muvmi') { addFlag('used_muvmi'); s.stats.tukTukRides++; }
    if (mode === 'boat') addFlag('took_boat');
    if (mode === 'tuk_tuk') s.stats.tukTukRides++;
    if (mode === 'taxi') s.stats.taxiMin += base.time_min;
    if (toId && C.place[toId]) s.zone = C.place[toId].zone;
    return { ok: true, text: base.text, effects: total, card: null, to: toId || null };
  }

  // A vehicle and you on the asphalt. arrived false: it is coming (the horn). arrived true: it is here. A hit with no horn
  // inside the last few seconds is treated as the horn: an incident has to be earned. A hit within KERB_REACT_SECONDS of
  // the horn does not count yet (the player has not had time to act); still being there after that is the mistake.
  // Everything it says goes out through emit, in order.
  const NO_HIT = { hit: false, ended: null, text: null, change: 0 };
  function vehicleHit(arrived = true) {
    const since = s.realSeconds - s.kerbWarnAt;
    if (since > D.KERB_WARN_SECONDS) {   // not warned (or long ago): this is the horn
      s.kerbWarnAt = s.realSeconds; s.kerbHornAt = s.realSeconds;
      emit({ type: 'warning', why: 'kerb', text: HIT.warning, sfx: 'beep' });
      return { ...NO_HIT, text: HIT.warning };
    }
    if (!arrived) {   // fix pass 2: another horn while you are still out there is the same warning; it does not restart the clock
      if (s.realSeconds - (s.kerbHornAt ?? -Infinity) >= 3) { s.kerbHornAt = s.realSeconds; emit({ type: 'warning', why: 'kerb', text: HIT.warning, sfx: 'beep' }); return { ...NO_HIT, text: HIT.warning }; }
      return NO_HIT;
    }
    if (since < D.KERB_REACT_SECONDS) return NO_HIT;
    if ((s.roadStill || 0) < D.KERB_STILL_SECONDS) return NO_HIT;   // on the move across: it brushes past. Staying put is the mistake
    s.kerbWarnAt = -Infinity;
    const o = roadHit(true);
    return { hit: true, ended: o.ended, text: o.text, change: o.change };
  }

  // ---------- the frame ----------
  function tick(dt, facts = {}) {
    const happenings = s.pending;   // what eat, choose, scenes and bump queued since the last tick come out first
    s.pending = happenings;
    const out = () => { s.pending = []; return { happenings }; };
    if (s.phase !== 'playing' || !(dt > 0)) return out();
    if (facts.lat !== undefined && facts.lon !== undefined) s.lastPos = { lat: facts.lat, lon: facts.lon };
    if (facts.mps > 0) s.walkMps = facts.mps;
    // Route loop (fix pass): reading costs nothing. paused (a panel: the opening card, the notebook, the win), or the map open
    // while the walker stands still: the clock and the bar stand still too. Walking with the map open is walking.
    if (R && (facts.paused || (facts.mapOpen && !(facts.moved > 0)))) return out();
    dt = Math.min(dt, 1);
    const moved = Math.max(0, facts.moved || 0);
    const minutes = dt * RATE;
    s.realSeconds += dt;
    s.minute = advance(s.minute, minutes);
    if (facts.zone) s.zone = facts.zone; else if (facts.lat !== undefined && facts.lon !== undefined) s.zone = zoneOf(C, facts.lat, facts.lon);
    if (facts.carryingFood !== undefined) s.carryingFood = !!facts.carryingFood;
    if (s.zone) s.stats.zoneSeconds[s.zone] = (s.stats.zoneSeconds[s.zone] || 0) + dt;
    const outdoors = !facts.indoors;

    // walking
    s.stats.metres += moved;
    if (s.zone === 'sampeng') s.stats.sampengMetres += moved;
    if (moved > 0 && outdoors && s.minute >= 720 && s.minute < 900) s.stats.middayWalkMin += minutes;
    if (s.zone === 'song_wat' && s.day.weekend && s.minute >= 660 && s.minute < 1140) s.stats.songWatWeekend = 1;
    s.stomach = digest(s.stomach, { metres: moved, minutes });

    // weather, neon, things that arrive later
    const w = weatherAt(s.plan, s.minute);
    if (w !== s.weatherNow) {
      s.weatherNow = w;
      happenings.push({ type: 'weather', weather: w });
      if (w === 'rain' && s.flags.has('has_umbrella') && L.umbrella) happenings.push({ type: 'toast', text: L.umbrella, sfx: 'coin' });   // patch, 5 Dec night
      else if (w === 'rain' || w === 'fresh') s.weatherCard = w;
    }
    // the weather's card waits while you stand at a place with the "Look closer" prompt (fix pass, 6 Dec)
    if (s.weatherCard && !facts.atMarker) { const wc = s.weatherCard; s.weatherCard = null; if (wc === s.weatherNow) { const card = tryCard({ on: 'weather', weather: wc }, 0, { force: true, unasked: true }); if (card) happenings.push({ type: 'card', card }); } }
    if (!s.neon && s.minute >= NEON_AT) {
      s.neon = true; happenings.push({ type: 'neon' });
      // route loop: standing at the finish when the signs come on is a moment, once (the wait choice gives the same)
      const W = R && R.wait; const last = quest.objectives[quest.objectives.length - 1];
      if (W && !s.fiveSeen && facts.nearPlace && facts.nearPlace === last.place) { s.fiveSeen = true; s.memories += W.moments || 0; happenings.push({ type: 'five', text: W.fiveLine, moments: W.moments || 0 }); }
    }
    for (const d of s.delayed.filter((x) => x.at <= s.minute)) {
      for (const f of d.flags) addFlag(f);
      if (d.block) s.blockedUntil = Math.max(s.blockedUntil, s.minute + d.block);
      happenings.push({ type: 'toast', text: d.text, sfx: 'nope' });
      if (R) healthNow(d.energy, 'knock', { loseText: d.cause && HL.ended ? HL.ended[d.cause] : null, quiet: true }); else setEnergy(s.energy + d.energy);   // its toast is the line
    }
    s.delayed = s.delayed.filter((x) => x.at > s.minute);

    // health (route loop) or heat (old street)
    if (s.phase === 'playing' && R) {
      // Reading never drains: scenes, cards, paused panels and a map read standing still stop tick before here.
      {
        let airCon = !!facts.airCon;
        if (airCon) { s.airConAway = 0; if (s.airConUsed >= AIRCON_CAP) airCon = false; } else { s.airConAway += dt; if (s.airConAway > 20) s.airConUsed = 0; }
        s.stillSeconds = moved > 0 ? 0 : s.stillSeconds + dt;
        // a prompt is waiting for the player: no drain for a while (fix pass 2). One hold each time a prompt comes up: a nudge
        // while it stays up does not start it again (v6 review). Held at a kerb by the game itself (Wait pressed, the road
        // still busy): never a cost for waiting.
        s.holdT = facts.waiting ? (s.holdT || 0) + dt : 0;
        const held = !(moved > 0) && (!!facts.kerbHeld || (!!facts.waiting && s.holdT <= D.PROMPT_HOLD_SECONDS));
        // facts.offRoute: the screen says the walker is well off the drawn line (world/quest.js OFF_LINE). The sun's part of the
        // drain is scaled by OFF_ROUTE_SUN there (0.5 since 8 Dec 2026, option B; 1 would be no easing).
        let hr = healthRate({ inSun: !!facts.inSun, indoors: !!facts.indoors, airCon, moving: moved > 0, minute: s.minute, weather: s.weatherNow, stillSeconds: s.stillSeconds, health: s.energy, sunScale: facts.offRoute ? D.OFF_ROUTE_SUN : 1 });
        if (held && hr.rate < 0) hr = { rate: 0, why: null };   // shade at a prompt still gives back
        if (airCon) { if (s.airConUsed === 0) s.stats.coldDoorways++; s.airConUsed += hr.rate * dt; }
        const before = s.energy;
        let next = s.energy + hr.rate * dt * (s.minute < s.halvedUntil && hr.rate < 0 ? 0.5 : 1);
        if (hr.rate > 0 && !airCon && !facts.indoors) next = Math.max(before, Math.min(D.SHADE_CAP, next));   // shade alone only takes you so far
        setEnergy(next);
        // the small line by the bar: once enough has drifted for this reason, and not too often
        if (hr.why) {
          s.drift[hr.why] += s.energy - before;
          if (Math.abs(s.drift[hr.why]) >= (hr.why === 'thirst' ? 8 : 4)) { const text = say(hr.why); if (text) { happenings.push({ type: 'health', change: Math.round(s.drift[hr.why]), health: Math.round(s.energy), why: hr.why, text }); s.drift[hr.why] = 0; } }
        }
      }
      if (s.energy >= D.HEALTH_LOW_REARM) s.lowWarned = false;
      if (s.energy < D.HEALTH_LOW && !s.lowWarned && s.energy > 0) { s.lowWarned = true; happenings.push({ type: 'health', change: 0, health: Math.round(s.energy), why: 'low', text: HL.lines.low, low: true }); }
      if (s.energy <= 0) emptied();
      else if (s.energy <= D.HEALTH_STEP && !s.stepDone && !s.won && s.minute < END) {   // incident 3: the step. After the warning; once a day
        s.stepDone = true;
        happenings.push({ type: 'scene', scene: openSceneDef(stepScene, { disaster: 'step' }) });
      }
      // incident 1: the kerb. The horn is the warning; still being there when it arrives is the mistake.
      // Standing still in the road is going nowhere over half a second, not "moved nothing this tick": a wiggle of the stick in
      // the carriageway is still standing in it (v6 review). Without a position, moving at all counts as on the move.
      if (facts.onRoad) {
        let still = !(moved > 0);
        if (facts.lat !== undefined && facts.lon !== undefined) {
          const tr = s.roadTrail || (s.roadTrail = []); tr.push({ t: s.realSeconds, lat: facts.lat, lon: facts.lon });
          while (tr.length > 1 && tr[1].t <= s.realSeconds - 0.5) tr.shift();
          const a = tr[0], span = s.realSeconds - a.t, dy = (facts.lat - a.lat) * 111320, dx = (facts.lon - a.lon) * 111320 * Math.cos(facts.lat * Math.PI / 180);
          if (span >= 0.25) still = Math.hypot(dx, dy) < 0.5 * (facts.mps || s.walkMps || 33) * span;
        }
        if (facts.walkingAcross) still = false;   // the game is walking you across (Cross was pressed in a gap): a slow foot is not a stop
        s.roadStill = still ? (s.roadStill || 0) + dt : Math.max(0, (s.roadStill || 0) - dt);
      } else { s.roadStill = 0; s.roadTrail = null; }
      if (s.phase === 'playing' && facts.onRoad && (facts.vehicleNear || facts.vehicleHit)) vehicleHit(!!facts.vehicleHit);
      s.offRoad = facts.onRoad ? 0 : (s.offRoad || 0) + dt; if (s.offRoad > 0.5) s.kerbWarnAt = -Infinity;   // back on the pavement: the next time out gets its own horn
    } else if (s.phase === 'playing') {
      let airCon = !!facts.airCon;
      if (airCon) { s.airConAway = 0; if (s.airConUsed >= AIRCON_CAP) airCon = false; } else { s.airConAway += dt; if (s.airConAway > 20) s.airConUsed = 0; }
      const rate = energyRate({ inSun: !!facts.inSun, indoors: !!facts.indoors, airCon, moving: moved > 0, minute: s.minute, weather: s.weatherNow, halved: s.minute < s.halvedUntil });
      if (airCon) { if (s.airConUsed === 0) s.stats.coldDoorways++; s.airConUsed += rate * dt; }
      setEnergy(s.energy + rate * dt);
      if (s.energy <= 0 && s.minute < END) emptied();   // old street: a sit-down on a step, and the day goes on
    }

    // phone zombie: walking with the map open
    if (s.phase === 'playing' && facts.mapOpen && moved > 0 && !R) {   // the old street only: on the route an incident needs a warning first
      s.zombieTimer += dt;
      if (s.zombieTimer >= ZOMBIE_SECONDS) {
        s.zombieTimer = 0;
        const card = tryCard({ on: 'zombie' }, 2, { unasked: true });
        if (card) happenings.push({ type: 'card', card });
        else {
          const n = s.stats.zombieBumps++;
          if (R) healthNow(-5, 'knock'); else setEnergy(s.energy - 3);
          if (n === 0) memo(C.extras.extraMemos.zombie);
          if (n >= 1) addFlag('walked_into_something');
          happenings.push({ type: 'blocked', text: line(C.extras.zombieLines, n), sfx: 'bump' });
        }
      }
    } else if (!facts.mapOpen) s.zombieTimer = 0;

    // round 2: the tuk-tuk. Arriving at a main-road kerb (not standing there) may open the kerb scene, rarely and seeded.
    const atKerb = !!facts.atMainRoadKerb;
    if (atKerb && !s.kerb.was && s.phase === 'playing' && s.minute < END && s.questDone > 0 && s.kerb.count < D.KERB_MAX
      && s.minute - s.kerb.lastAt >= D.KERB_GAP && rng.kerb.chance(D.KERB_CHANCE)) {
      s.kerb.count++; s.kerb.lastAt = s.minute;
      happenings.push({ type: 'scene', scene: openSceneDef(kerbScene, { disaster: 'tuk_tuk' }) });
    }
    s.kerb.was = atKerb;

    // an ambient card, if the pace wants one
    if (s.phase === 'playing' && s.minute < END && s.realSeconds - s.deck.lastReal >= 12 && !facts.atMarker) {   // never over the "Look closer" prompt
      const card = tryCard({ on: 'ambient', indoors: !!facts.indoors, mainRoad: !!facts.mainRoad || !!facts.onMainRoad, mapOpen: !!facts.mapOpen, place: facts.nearPlace || null }, 0, { unasked: true });
      if (card) happenings.push({ type: 'card', card });
    }

    // running late (fix pass): once, LATE_LEAD game minutes before the end, while supper is not eaten (session 73: supper
    // ticked with a stop missed is not a win, and still not "at risk")
    if (R && s.phase === 'playing' && !s.won && !supperEaten() && !s.lateSent && s.minute >= END - D.LATE_LEAD && s.minute < END) {
      s.lateSent = true; happenings.push({ type: 'late', text: HL.late || null, minutesLeft: Math.round(END - s.minute) });
    }
    // whatever moved the score in this tick and was not on a result (the sun, the shade, five o'clock, a delayed complaint)
    { const d = scoreDelta(); if (d) happenings.push({ type: 'score', change: d, total: s.scoreSeen }); }
    const mood = currentMood();
    if (mood !== s.music) { s.music = mood; happenings.push({ type: 'mood', music: mood }); }
    if (s.minute >= END && s.phase === 'playing') { s.phase = 'ended'; s.endSent = true; happenings.push({ type: 'end' }); }
    return out();
  }

  // ---------- scenes (round 2): a close-up with beats, the clock paused ----------
  const standardScenes = {};
  const standardScene = (place) => (standardScenes[place.id] ||= { id: place.id, place: place.id, backdrop: BACKDROP_OF[place.kind] || 'cafe', portrait: null, beats: [{ menu: true }] });
  const isQuestSq = (id) => { const q = s.bingo.squares.find((x) => x.id === id); return !!(q && q.quest && !q.filled); };
  // A card used as a beat: not fired yet today, and its time window (ignoring where and how it is triggered) fits now.
  function cardBeatOk(id) {
    const def = C.card[id];
    if (!def || cutCards.has(id) || s.deck.fired.includes(id)) return false;   // a cut card is not a beat either (khop-khun at Jam Jam)
    return def.when.some((alt) => (alt.from === undefined || s.minute >= alt.from) && (alt.to === undefined || s.minute < alt.to)
      && (!alt.days || alt.days.includes(s.day.index)) && (!alt.weather || (Array.isArray(alt.weather) ? alt.weather.includes(s.weatherNow) : alt.weather === s.weatherNow)));
  }
  const plannedAfter = (sc, i) => sc.beats.slice(i + 1).filter((b) => !(b.card && !cardBeatOk(b.card))).length;
  const beatBase = { title: null, text: null, quote: null, hoursNote: null, priceNote: null, opensAt: null, choices: [] };

  function dishChoice(d, blocked) {
    const mk = (shared) => {
      const size = shared ? Math.ceil(d.size / 2) : d.size; const price = shared ? Math.ceil(d.price / 2) : d.price;
      const why = blocked ? L.blocked : !fits(s.stomach, size) ? L.full : s.money < price ? L.broke : null;
      const sq = pickSquare(C.place[s.scene.placeId], d, { minute: s.minute, shared });
      const stamps = sq ? [sq] : [];
      return { price: { time_min: d.time, money_baht: price, stomach: size }, disabled: !!why, why, stamps, quest: stamps.some(isQuestSq) };
    };
    const whole = mk(false); const half = mk(true);
    return { label: d.name, shows: null, goesWell: null, hint: null, endsDay: false, line: d.line, price: whole.price, priceIsReal: !!d.real, roll: false, risk: false,
      disabled: whole.disabled, why: whole.why, stamps: whole.stamps, quest: whole.quest, share: half };
  }
  function menuBeat(sc, intro, exchange = null) {
    const place = C.place[sc.placeId];
    const m = placeMenu(place);
    const head = { ...beatBase, title: place.name, quote: place.quote };
    if (m.kind === 'closed') {
      const opensAt = m.soldOut ? null : nextOpening(place, s.day.index, s.minute);
      const W = R && R.wait; const last = quest.objectives[quest.objectives.length - 1];
      // the finish before five: one honest choice with its price shown, "wait for five" (route loop, step 2)
      const choices = W && !m.soldOut && place.id === last.place && opensAt !== null && opensAt <= W.until && s.minute < W.until
        ? [{ label: W.label, shows: W.shows, goesWell: null, hint: null, endsDay: false, line: null, price: { time_min: Math.ceil(W.until - s.minute), money_baht: 0, stomach: 0 }, priceIsReal: false, roll: false, risk: false, disabled: false, why: null, stamps: [], quest: false, share: null, wait: true }] : [];
      const T4 = R && R.tray;
      if (choices.length && T4 && !s.trayEaten) { const pr = T4.price || {}; const price = { time_min: pr.time_min || 0, money_baht: pr.money_baht || 0, stomach: pr.stomach || 0 };
        const why = s.money < price.money_baht ? L.broke : !fits(s.stomach, price.stomach) ? L.full : null;
        const tv = warned({}, { hint: null, pays: { memories: 0, food: 0, health: T4.health } });
        choices.push({ label: T4.label, shows: T4.shows, goesWell: null, hint: tv.hint, endsDay: tv.endsDay, line: T4.line, price, priceIsReal: false, roll: false, risk: false, disabled: !!why, why, stamps: [], quest: false, share: null, tray: true }); }
      return { ...head, kind: 'closed', text: m.text, hoursNote: m.hoursNote, opensAt, soldOut: !!m.soldOut, choices };
    }
    if (m.kind === 'done') return { ...head, kind: 'done', text: m.text };
    sc.menuDishes = m.dishes.map((d) => d.id);
    const blocked = s.minute < s.blockedUntil;
    if (exchange && m.dishes.length) {
      // Route loop, step 5: the one dish offered as an exchange. Each option is a way to have it (whole or shared), with its own
      // label, the line shown before the tap, and what else it pays. Closed, sold out, no room and no money work as on any menu.
      const d = place.dishes.find((x) => x.id === m.dishes[0].id); const base = dishChoice(d, blocked);
      sc.exchange = exchange;
      return { ...head, kind: 'menu', exchange: true, title: exchange.title, text: exchange.text, hoursNote: m.hoursNote, priceNote: m.priceNote,
        choices: exchange.options.map((o) => { const w = o.share ? base.share : base; const extra = o.stomach_extra || 0;
          const why = w.why || (!fits(s.stomach, w.price.stomach + extra) ? L.full : null); const fx = fxOf(o);
          return { label: o.label, shows: o.shows, goesWell: null, hint: null, endsDay: false, line: null, price: { time_min: o.time_min !== undefined ? o.time_min : w.price.time_min, money_baht: w.price.money_baht, stomach: w.price.stomach + extra },
            priceIsReal: !!d.real, roll: false, risk: false, pays: { ...fx, food: fx.food + foodOf(place, d, !!o.share) }, disabled: !!why, why, stamps: w.stamps, quest: w.quest, share: null }; }) };
    }
    return { ...head, kind: 'menu', text: intro || null, hoursNote: m.hoursNote, priceNote: m.priceNote,
      choices: m.dishes.map((d) => dishChoice(place.dishes.find((x) => x.id === d.id), blocked)) };
  }
  function cardBeat() {
    const { def, pub } = s.card;
    const eatsSize = (e) => { if (!e) return 0; if (e.generic) return e.generic.size || 0; const p = C.place[e.place === '$here' ? s.scene.placeId : e.place]; const d = p && (e.dish === '$first' ? p.dishes[0] : p.dishes.find((x) => x.id === e.dish)); return d ? d.size : 0; };
    return { ...beatBase, kind: 'card', title: pub.title, text: pub.text, tone: pub.tone, portrait: pub.portrait,
      choices: pub.choices.map((c, k) => { const ch = def.choices[k]; return { label: c.label, line: null, shows: null, hint: null, endsDay: canEndDay() && s.energy + (ch.effects.energy || 0) <= 0,
        price: { time_min: ch.effects.time_min || 0, money_baht: Math.max(0, -(ch.effects.money_baht || 0)), stomach: eatsSize(ch.eats) },
        priceIsReal: false, roll: !!ch.roll, risk: false, disabled: c.disabled, why: c.why, stamps: [], quest: false, share: null }; }) };
  }
  // Route loop, step 3: a risky choice is not a gamble. At or above half health it goes well, below it badly, and the
  // button says which. The disasters' bad choices never go well.
  const gambles = (ch) => !!ch.risk && !ch.bad && !(s.scene && s.scene.disaster);
  const goesWell = () => s.energy >= D.RISK_WELL_AT;
  const fxOf = (ch) => { const fx = ch.effects || {}; return { memories: (fx.memories || 0) + (fx.moments || 0), health: fx.health || 0, food: fx.food || 0 }; };
  // Free shade (the fridge: shade_cap in the content) only takes you up to SHADE_CAP, like standing in the shade on the street
  // (cold review, must-fix 4). Other choices tagged 'shade' (FV's spoonfuls) keep their own numbers.
  const healthGain = (ch, h) => (h > 0 && ch.shade_cap ? Math.max(0, Math.min(h, D.SHADE_CAP - s.energy)) : h);
  const payOf = (ch) => { const fx = fxOf(ch); return { ...fx, health: Math.round(healthGain(ch, fx.health)) }; };
  // A choice that may be had only once every so many game minutes (ch.every_min; the fridge): when it was last taken.
  const againKey = (ch) => (s.scene ? s.scene.id : '') + '|' + ch.label;
  const tooSoon = (ch) => !!ch.every_min && s.takenAt[againKey(ch)] !== undefined && s.minute - s.takenAt[againKey(ch)] < ch.every_min;
  // The result when it goes well: the choice's own block for that, or the same choice with the health loss removed and a default line.
  function luckyOf(ch) {
    const fx = { ...(ch.effects || {}) }; if (fx.health < 0) delete fx.health;
    if (!ch.lucky) return { ...ch, effects: fx, result: ch.result + ' ' + rng.risk.pick(C.extras.luckyLines) };
    const L2 = ch.lucky;
    return { ...ch, result: L2.text, tip: L2.tip || ch.tip, effects: L2.effects || fx, souvenir: L2.souvenir, memo: L2.memo, funny: L2.funny,
      sets_flags: L2.sets_flags, next: L2.next !== undefined ? L2.next : ch.next };
  }
  // What the button may say about a choice before the tap: the branch that will happen (it is known), in numbers.
  function riskView(ch) {
    if (!ch.risk) return { goesWell: null, hint: null, pays: payOf(ch) };
    if (!gambles(ch)) return { goesWell: false, hint: null, pays: payOf(ch) };   // a disaster's mistake: it never goes well, and its own 'shows' line says so
    const well = gambles(ch) && goesWell();
    return { goesWell: well, hint: well ? HL.risky.well : HL.risky.badly, pays: payOf(well ? luckyOf(ch) : ch) };
  }
  // Would taking this choice now end the day (cold review must-fix 5)? At today's health, by the branch that will happen.
  // The tray counts its complaint half an hour on. One warning, not two (Naya's hook 4): a choice with no warning of its
  // own (no hint, not a disaster's mistake) gets HL.endsDay as its hint; the others keep theirs.
  const canEndDay = () => !!R && s.loseDay && !s.won;
  function endsDayOf(ch, pays) {
    if (!canEndDay()) return false;
    const dis = s.scene && s.scene.disaster;
    if (ch.bad && dis === 'tuk_tuk') return s.energy + HIT.health <= 0;
    if (ch.bad && dis === 'step') return true;
    if (ch.bad && dis && (s.bad[dis] || 0) + 1 >= 2) return true;
    return s.energy + (pays ? pays.health : 0) <= 0;
  }
  const warned = (ch, v) => { const ends = endsDayOf(ch, v.pays); return { ...v, endsDay: ends, hint: ends && !v.hint && !ch.bad ? HL.endsDay || null : v.hint }; };
  function choiceBeat(b) {
    return { ...beatBase, kind: 'choice', title: b.title || null, text: b.text,
      choices: b.choices.map((ch) => {
        const pr = ch.price || {};
        const price = { time_min: pr.time_min || 0, money_baht: pr.money_baht || 0, stomach: pr.stomach || 0 };
        const why = tooSoon(ch) ? ch.again : s.money < price.money_baht ? L.broke : !fits(s.stomach, price.stomach) ? L.full : null;
        let stamps = [];
        if (ch.eats) { const p = C.place[ch.eats.place]; const d = p.dishes.find((x) => x.id === ch.eats.dish); const sq = pickSquare(p, d, { minute: s.minute, shared: false }); stamps = sq ? [sq] : []; }
        return { label: ch.label, shows: ch.shows || null, line: null, price, priceIsReal: false, roll: false, risk: !!ch.risk, ...warned(ch, riskView(ch)), disabled: !!why, why, stamps, quest: stamps.some(isQuestSq), share: null };
      }) };
  }
  // Move to beat i (skipping card beats that cannot be played now), or to the card that eating brought on (follow).
  function enterBeat(i, follow = false) {
    const sc = s.scene;
    if (follow) { sc.shown++; sc.follow = true; sc.beat = cardBeat(); sc.of = sc.shown + plannedAfter(sc, sc.i); return; }
    sc.follow = false; sc.exchange = null;
    while (i >= 0 && i < sc.beats.length) {
      const b = sc.beats[i];
      if (b.card && !cardBeatOk(b.card)) { i++; continue; }
      sc.i = i; sc.shown++;
      if (b.done) sc.beat = { ...beatBase, kind: 'done', text: L.seen };
      else if (b.menu) sc.beat = menuBeat(sc, b.text, b.exchange || null);
      else if (b.card) { openCard(C.card[b.card], { on: 'scene', place: sc.placeId, minute: s.minute, day: s.day.index, zone: s.zone }); sc.beat = cardBeat(); }
      else sc.beat = choiceBeat(b);
      sc.of = sc.shown + plannedAfter(sc, i);
      return;
    }
    sc.beat = null; sc.of = sc.shown;
  }
  function openSceneDef(def, { disaster = null } = {}) {
    const hasMenu = def.beats.some((b) => b.menu);
    const once = disaster === 'tuk_tuk' || disaster === 'step' ? false : def.once !== undefined ? def.once : !hasMenu;
    const beats = once && s.doneScenes.has(def.id) ? [{ done: true }] : def.beats;
    s.scene = { def, id: def.id, placeId: def.place || null, thing: def.thing || null, beats, i: -1, shown: 0, of: 0, beat: null, result: null, once, disaster, follow: false, menuDishes: [] };
    s.phase = 'scene';
    if (def.place) s.visited.add(def.place);
    enterBeat(0);
    return sceneView();
  }
  function openScene(id) {
    if (s.phase !== 'playing' || typeof id !== 'string') return null;
    if (id === kerbScene.id || id === stepScene.id) return null;   // only the rules open the kerb and the step
    let def = null; let disaster = null;
    if (id === lizardScene.id) { if (!s.lizard) return null; def = lizardScene; disaster = 'lizard'; }
    else def = C.scene[id] || C.sceneOfPlace[id] || C.sceneOfThing[id] || (C.place[id] && C.place[id].dishes.length ? standardScene(C.place[id]) : null);
    return def ? openSceneDef(def, { disaster }) : null;
  }
  function sceneView() {
    const sc = s.scene;
    if (!sc) return null;
    return { id: sc.id, placeId: sc.placeId, thing: sc.thing, name: sc.def.name || (sc.placeId ? C.place[sc.placeId].name : sc.id),
      backdrop: sc.def.backdrop, portrait: sc.def.portrait || null, placeholder: !!sc.def.placeholder,
      step: sc.shown, of: sc.of, beat: sc.beat, result: sc.result, notebook: sc.placeId ? notebook(sc.placeId) : null };
  }
  // A choice in a hand-written beat (and in the disasters and incidents).
  function sceneChoice(sc, ch0) {
    const total = zeroFx();
    let went = null; let ch = ch0;
    if (gambles(ch0)) { went = goesWell() ? 'well' : 'badly'; if (went === 'well') ch = luckyOf(ch0); }
    const pr = ch.price || {}; const fx = fxOf(ch);
    const why = sc.disaster;
    const done = (text, extra = {}) => ({ text, tip: ch.tip || null, fx: total, stomachIn: 0, sfx: 'uhoh', next: -1, went: 'badly', ...extra });
    if (why === 'tuk_tuk' && ch.bad) {   // Dash: the mistake. The outcome is the hit, by itself
      const o = roadHit(false); total.energy += o.change;
      return done(o.text, { sfx: o.ended ? 'uhoh' : 'nope', souvenirGot: o.souvenir });
    }
    if (why === 'step' && ch.bad) { memo(ch); const text = ch.lostResult || ch.result; setEnergy(0); if (s.loseDay) lose('health', text); else emptied(); return done(text); }
    if (why && ch.bad) {   // the lizard: a warning beat, then the second bad choice ends the day
      s.bad[why] = (s.bad[why] || 0) + 1;
      if (s.bad[why] >= 2 && s.loseDay && !s.won) { memo(ch); const text = ch.lostResult || ch.result; lose(why, text); return done(text); }
    }
    applyFx({ time_min: pr.time_min || 0, money_baht: -(pr.money_baht || 0), memories: fx.memories }, total);
    if (pr.stomach) s.stomach = Math.min(CAPACITY, s.stomach + pr.stomach);
    if (ch.every_min) s.takenAt[againKey(ch)] = s.minute;
    if (fx.health) total.energy += healthNow(healthGain(ch, fx.health), ch.why || (fx.health > 0 ? 'sit' : 'knock'));
    if (fx.food) s.food += fx.food;
    if (ch.why === 'water') { s.drinks = 0; s.drift.thirst = 0; }
    for (const f of ch.sets_flags || []) addFlag(f);
    memo(ch);
    let ate = null;
    if (ch.eats) ate = doEats(ch.eats, sc.placeId);
    const sfx = fx.health < 0 ? 'nope' : went === 'well' ? 'star' : ate && ate.squaresFilled.length ? 'eat' : sc.thing === 'cat' ? 'purr' : fx.health > 0 ? 'coin' : 'card';
    const next = ch.next === 'end' ? -1 : Number.isInteger(ch.next) ? ch.next : sc.i + 1;
    return { text: ch.result, tip: ch.tip || null, fx: total, stomachIn: pr.stomach || 0, sfx, next, souvenir: ch.souvenir || null, went, road: !!ch.road };
  }
  function sceneChoose(i, chooseOpts = {}) {
    const sc = s.scene;
    if (s.phase !== 'scene' || !sc || !sc.beat) return null;
    const b = sc.beat; const c = b.choices[i];
    if (!c) return null;
    const share = !!chooseOpts.share && !!c.share;
    if (share ? c.share.disabled : c.disabled) return null;
    const before = { stamps: s.stampLog.length, won: s.won, lost: s.lost };
    let r;
    if (b.kind === 'menu' && sc.exchange) {
      const o = sc.exchange.options[i]; const fx = fxOf(o);
      const e = eatCore(sc.placeId, sc.menuDishes[0], { share: !!o.share, time: o.time_min });
      if (!e || !e.ok) return null;
      if (o.stomach_extra) s.stomach = Math.min(CAPACITY, s.stomach + o.stomach_extra);
      if (fx.memories) applyFx({ memories: fx.memories }, e.effects);
      if (fx.food) s.food += fx.food;
      if (fx.health) e.effects.energy += healthNow(fx.health, fx.health > 0 ? 'food' : 'knock');
      for (const f of o.sets_flags || []) addFlag(f);
      memo(o);
      r = { text: o.result, tip: o.tip || null, fx: e.effects, stomachIn: c.price.stomach, sfx: e.sfx, follow: !!e.card, next: sc.i + 1 };
    } else if (b.kind === 'menu') {
      const e = eatCore(sc.placeId, sc.menuDishes[i], { share });
      if (!e || !e.ok) return null;
      r = { text: e.text, tip: null, fx: e.effects, stomachIn: (share ? c.share : c).price.stomach, sfx: e.sfx, follow: !!e.card, next: sc.i + 1 };
    } else if (b.kind === 'card') {
      const e = chooseCore(i);
      if (!e) return null;
      s.card = null;
      r = { text: e.text, tip: e.tip, fx: e.effects, stomachIn: b.choices[i].price.stomach, sfx: e.sfx, next: sc.i + 1 };
    } else if (b.kind === 'choice') r = sceneChoice(sc, sc.beats[sc.i].choices[i]);
    else if (b.kind === 'closed' && c.wait) {   // wait for five: the clock skips, a rest, and the moment the signs come on
      const W = R.wait; const fx = zeroFx();
      applyFx({ time_min: Math.max(0, W.until - s.minute), energy: W.health || 0 }, fx, 'sit');
      if (!s.fiveSeen) { s.fiveSeen = true; applyFx({ memories: W.moments || 0 }, fx); }
      r = { text: W.result, tip: W.tip || null, fx, stomachIn: 0, sfx: 'star', next: sc.i };
    } else if (b.kind === 'closed' && c.tray) {   // incident 4, the tray in the sun: nothing now, a complaint in half an hour
      const T4 = R.tray; const fx = zeroFx(); const pr = T4.price || {};
      applyFx({ time_min: pr.time_min || 0, money_baht: -(pr.money_baht || 0) }, fx);
      if (pr.stomach) s.stomach = Math.min(CAPACITY, s.stomach + pr.stomach);
      snack({ name: T4.snack, size: 0, kind: 'snack' }); memo(T4); s.trayEaten = true;
      s.delayed.push({ at: s.minute + T4.delay_min, energy: T4.health, flags: ['dodgy_stomach'], text: T4.later, block: T4.block_min || 0, cause: 'stomach' });
      r = { text: T4.result, tip: T4.tip || null, fx, stomachIn: pr.stomach || 0, sfx: 'eat', next: sc.i };
    } else return null;
    if (sc.once) s.doneScenes.add(sc.id);
    const souvenir = r.souvenirGot || (r.souvenir ? addSouvenir(r.souvenir) : null);
    const stamped = s.stampLog.slice(before.stamps);
    const ended = s.lost && !before.lost ? s.lost : null;
    if (ended) { sc.beat = null; sc.of = sc.shown; } else if (r.follow) enterBeat(null, true); else enterBeat(r.next);
    const result = {
      text: r.text, tip: r.tip,
      effects: { time_min: r.fx.time_min, health: r.fx.energy, money_baht: r.fx.money_baht, memories: r.fx.memories, stomach: r.stomachIn },
      stamped, quest: stamped.filter((id) => s.bingo.squares.find((q) => q.id === id).quest),
      souvenir: souvenir ? { ...souvenir } : null, sfx: ended ? 'uhoh' : r.sfx, more: !!sc.beat, win: s.won && !before.won, ended,
      score: scoreDelta(),   // the true change in the score from this choice (ticks, food, moments and health together)
      went: r.went || null, road: !!r.road,   // went: 'well' | 'badly' for a risky choice, else null. road: the walker may now step into the road
    };
    sc.result = result;
    return result;
  }
  function closeScene() {
    if (!s.scene) return null;
    s.scene = null; s.card = null;
    if (s.phase === 'scene') s.phase = 'playing';
    return { ok: true };
  }

  // ---------- markers (round 2) ----------
  // Cached on what can change a marker, because view() is called every frame (and thousands of times by the bots).
  let markerCache = { key: null, list: null };
  function markers() {
    const key = [Math.floor(s.minute), Math.floor(s.stomach), s.money, s.eaten.length, s.stampLog.length, s.blockedUntil, s.doneScenes.size].join('|');
    if (markerCache.key !== key) markerCache = { key, list: Object.freeze(buildMarkers().map((m) => Object.freeze({ ...m, squares: Object.freeze(m.squares) }))) };
    return markerCache.list;   // frozen: read it, do not change it
  }
  function buildMarkers() {
    const out = [];
    const gone = eatenOut();
    const canHave = (d) => (fits(s.stomach, d.size) && s.money >= d.price) || (fits(s.stomach, Math.ceil(d.size / 2)) && s.money >= Math.ceil(d.price / 2));
    for (const p of C.places) {
      const hand = C.sceneOfPlace[p.id];
      if (!p.dishes.length && !hand) continue;
      if (p.dishes.length && gone.has(p.id)) continue;
      if (R && (R.hideMarkers || []).includes(p.id)) continue;   // one marker on the finish corner
      const left = p.dishes.filter((d) => !s.eaten.some((e) => e.place === p.id && e.dish === d.id));
      const squaresAt = (minute) => [...new Set(left.flatMap((d) => ticksFor(p, d, { minute, shared: false })))];
      const base = { id: p.id, sceneId: hand ? hand.id : p.id, placeId: p.id, name: p.name, lat: p.lat, lon: p.lon, prompt: p.kind === 'street' ? 'Eat here' : null };   // you cannot go into a road
      if (trayEmpty(p)) { out.push({ ...base, kind: 'closed', opensAt: null, soldOut: true, quest: false, squares: [] }); continue; }
      if (!isOpen(p, s.day.index, s.minute).open) {
        const opensAt = nextOpening(p, s.day.index, s.minute);
        const squares = opensAt === null ? [] : squaresAt(opensAt);
        out.push({ ...base, kind: 'closed', opensAt, quest: squares.some(isQuestSq), squares });
        continue;
      }
      const squares = squaresAt(s.minute);
      const gold = s.minute >= s.blockedUntil && left.some((d) => canHave(d) && ticksFor(p, d, { minute: s.minute, shared: false }).some(isQuestSq));
      out.push({ ...base, kind: gold ? 'quest' : 'scene', opensAt: null, quest: gold, squares });
    }
    if (s.lizard && !s.doneScenes.has(lizardScene.id)) out.push({ id: lizardScene.id, sceneId: lizardScene.id, placeId: null, name: lizardScene.name, lat: s.lizard.lat, lon: s.lizard.lon, prompt: null, kind: 'scene', opensAt: null, quest: false, squares: [] });
    return out;
  }
  function walkMinutes(lat, lon, target) {
    let to = target;
    if (typeof target === 'string') to = C.place[target] || markers().find((m) => m.id === target);
    if (!to) return null;
    return straightMetres({ lat, lon }, to) * D.STREET_FACTOR / D.WALK_MPS * RATE;
  }
  // Minutes on the game clock for a walk of this many real-map metres at this many metres a real second. The screen passes
  // its own route length and walking speed, so the arrow says what the clock will do (the old label assumed the bots' pace).
  const minutesFor = (metres, mps) => (metres > 0 && mps > 0 ? metres / mps * RATE : 0);
  // Can the walker still make it (fix pass)? to: 'goose' (the detour, before its tray is empty) or 'finish' (supper before the
  // end). metres: the screen's routed length; mps: the walker's real speed. arrive is the game minute on arrival, wait the
  // minutes until the place opens after that, deadline the minute it must be reached by, inTime the answer.
  function reach(to, metres, mps) {
    const arrive = s.minute + minutesFor(metres, mps);
    if (to === 'goose') {
      if (!detour) return null;
      const gone = !!s.eatenAt[detour.place] || s.minute >= detour.soldOutAt;
      return { to, arrive, wait: Math.max(0, detour.opensAt - arrive), deadline: detour.soldOutAt, inTime: !gone && arrive < detour.soldOutAt };
    }
    if (to === 'finish') {
      const p = C.place[finishObj.place]; const win = windowOf(C, finishObj.square).from || 0;
      const opens = Math.max(win, isOpen(p, s.day.index, arrive).open ? 0 : (nextOpening(p, s.day.index, arrive) || END));
      return { to, arrive, wait: Math.max(0, opens - arrive), deadline: END, inTime: !s.won && Math.max(arrive, opens) < END };
    }
    return null;
  }
  function nearestQuest(lat, lon) {
    let best = null;
    for (const m of markers()) {
      if (m.kind !== 'quest') continue;
      const metres = straightMetres({ lat, lon }, m) * D.STREET_FACTOR;
      if (!best || metres < best.metres) best = { marker: m, metres, minutes: metres / D.WALK_MPS * RATE };
    }
    return best;
  }
  // The next stop, for the screen's "Next:" arrow (fix pass, 6 Dec): the place where an open quest box can be ticked
  // soonest, counting the walk and any wait (until it opens, or until the box's own window, such as the neon from 17:00).
  // Places where something fits your tummy come first; if nothing fits, the soonest anyway, with full: true.
  function nextStop(lat, lon) {
    if (s.won || s.phase === 'ended') return null;
    let open = quest.objectives.filter((o) => isQuestSq(o.square));
    if (!open.length) return null;
    if (R) {
      // Route loop: the first undone box in order, at its recommended place. The walk has an order; ticking out of order is still allowed.
      // Session 71 (James, 8 Dec): a stop its own place can no longer do today is missed and skipped: the pointer goes on to
      // the next stop that can still be done, in that stop's own words. Monday too; with dials.js KEEP_ALT_ON_MONDAY on (it is off)
      // a Monday would first try another place where eating really ticks the same box.
      for (const o of open) {
        const n = quest.objectives.indexOf(o) + 1;
        const extra = { n, finish: n === quest.objectives.length, title: o.title || null };
        const own = ownStop(o);
        if (own) {
          const { m, t, left } = own, metres = straightMetres({ lat, lon }, m) * D.STREET_FACTOR;
          return { marker: m, square: o.square, short: o.short, at: t > s.minute ? t : null, why: t <= s.minute ? 'now' : m.kind === 'closed' ? 'opens' : 'from',
            full: !left.some((d) => fits(s.stomach, d.size) || fits(s.stomach, Math.ceil(d.size / 2))), metres, minutes: metres / D.WALK_MPS * RATE, ...extra };
        }
        if (altKept()) { const alt = nextStopAny(lat, lon, [o]); if (alt) return { ...alt, ...extra }; }
      }
      return null;
    }
    return nextStopAny(lat, lon, open);
  }
  // Can a stop's own place still tick its box today? { m: its marker, t: the soonest minute, left: dishes not yet had }, or null
  // (shut for the rest of the day, eaten at, sold out, or open again only after the end, or nothing left there ticks the box).
  function ownStop(o) {
    const p = C.place[o.place], m = markers().find((x) => x.placeId === o.place);
    if (!m || (m.kind === 'closed' && m.opensAt === null)) return null;
    const win = windowOf(C, o.square).from;
    const t = Math.max(s.minute, s.blockedUntil, m.opensAt || 0, win || 0);
    if (t >= END || !isOpen(p, s.day.index, t).open) return null;
    const left = p.dishes.filter((d) => !s.eaten.some((e) => e.place === p.id && e.dish === d.id));
    if (!left.some((d) => ticksFor(p, d, { minute: t, shared: false }).includes(o.square))) return null;
    return { m, t, left };
  }
  const altKept = () => !!D.KEEP_ALT_ON_MONDAY && s.day.index === 1;
  // supper (the finish, the last stop) is ticked. Not the same as s.won: a stop before it may be missed (session 73)
  function supperEaten() { const f = quest.objectives[quest.objectives.length - 1]; const q = f && s.bingo.squares.find((x) => x.id === f.square); return !!(q && q.filled); }
  // missed (session 71): not done, its own place cannot do it today, and (Monday) no other place can either. Never depends on
  // where the walker stands (the search below starts at the stop's own place only to have somewhere to measure from).
  function stopMissed(o) {
    if (!isQuestSq(o.square) || ownStop(o)) return false;
    if (!altKept()) return true;
    const p = C.place[o.place]; return !nextStopAny(p.lat, p.lon, [o]);
  }
  function nextStopAny(lat, lon, open) {
    const afford = (d) => s.money >= Math.ceil(d.price / 2);
    const room = (d) => fits(s.stomach, d.size) || fits(s.stomach, Math.ceil(d.size / 2));
    const froms = open.map((o) => windowOf(C, o.square).from).filter((t) => t != null);
    let best = null;
    for (const m of markers()) {
      if (!m.placeId) continue;
      const p = C.place[m.placeId];
      let left = p.dishes.filter((d) => afford(d) && !s.eaten.some((e) => e.place === p.id && e.dish === d.id));
      // Route (session 71): a place counts only if the cheapest dish still to be had there, at a price you can pay (or half),
      // ticks the box asked about when eaten (pickSquare, as eating does: at a later stop's own place its own box wins)
      if (R) { const all = p.dishes.filter((d) => !s.eaten.some((e) => e.place === p.id && e.dish === d.id)).sort((a, b) => a.price - b.price); left = all.length && afford(all[0]) ? [all[0]] : []; }
      if (!left.length) continue;
      const times = [...new Set([Math.max(s.minute, s.blockedUntil), m.opensAt, ...froms].filter((t) => t != null && t >= s.minute && t < END))].sort((a, b) => a - b);
      for (const t of times) {
        if (t < s.blockedUntil || !isOpen(p, s.day.index, t).open) continue;
        const ok = left.map((d) => [d, (R ? [pickSquare(p, d, { minute: t, shared: s.money < d.price })] : ticksFor(p, d, { minute: t, shared: false })).filter((sq) => sq && isQuestSq(sq) && open.some((x) => x.square === sq))]).filter(([, q]) => q.length);   // only the boxes asked about (session 70: the route's fallback asks for one, and a place that only ticks a later box threw)
        if (!ok.length) continue;
        const sqs = new Set(ok.flatMap(([, q]) => q)), o = open.find((x) => sqs.has(x.square));
        const metres = straightMetres({ lat, lon }, m) * D.STREET_FACTOR, minutes = metres / D.WALK_MPS * RATE;
        const full = !ok.some(([d]) => room(d)), ready = Math.max(s.minute + minutes, t);
        const rank = [full ? 1 : 0, ready, metres];
        if (!best || rank[0] < best.rank[0] || (rank[0] === best.rank[0] && (rank[1] < best.rank[1] - 1e-9 || (Math.abs(rank[1] - best.rank[1]) < 1e-9 && rank[2] < best.rank[2])))) {
          best = { rank, marker: m, square: o.square, short: o.short, at: t > s.minute ? t : null, why: t <= s.minute ? 'now' : m.kind === 'closed' && t === m.opensAt ? 'opens' : 'from', full, metres, minutes };
        }
        break;
      }
    }
    if (!best) return null;
    const { rank, ...out } = best; return out;
  }
  // The route, for the strip and the line on the street (route loop, step 2). Leg n ends at stop n.
  let routeCache = { key: null, v: null };
  function routeView() {
    if (!R) return null;
    const pos = s.lastPos ? Math.round(s.lastPos.lat * 1e4) + ',' + Math.round(s.lastPos.lon * 1e4) : '';
    const key = [Math.floor(s.minute), s.stampLog.length, s.eaten.length, s.doneScenes.size, pos, walkMps(), s.money, s.blockedUntil].join('|');
    if (routeCache.key !== key) routeCache = { key, v: routeNow() };
    return routeCache.v;   // read it, do not change it
  }
  const walkMps = () => s.walkMps || opts.walkMps || null;
  function routeNow() {
    const at = (id) => { const p = C.place[id]; const hand = C.sceneOfPlace[id]; return { placeId: id, sceneId: hand ? hand.id : id, name: p.name, lat: p.lat, lon: p.lon }; };
    const filled = (sq) => !!s.bingo.squares.find((q) => q.id === sq).filled;
    const N = quest.objectives.length;
    const stops = quest.objectives.map((o, i) => { const p = C.place[o.place]; const open = isOpen(p, s.day.index, s.minute).open; const win = windowOf(C, o.square).from;
      return { n: i + 1, square: o.square, short: o.short, ...at(o.place), title: o.title || null, finish: i === N - 1, done: filled(o.square),
        missed: stopMissed(o),   // session 71: it can no longer be done today; the pointer has gone on past it. Never ticked by that, worth nothing
        opensAt: open ? (win && win > s.minute ? win : null) : nextOpening(p, s.day.index, s.minute) }; });
    const start = at(R.startAt);
    let det = null;
    if (detour) {
      const p = C.place[detour.place];
      const state = s.eatenAt[p.id] ? 'eaten' : s.minute >= detour.soldOutAt ? 'soldout' : isOpen(p, s.day.index, s.minute).open ? 'open' : 'early';
      const fromStop = stops.find((x) => x.placeId === detour.from);
      // reachable: from where the walker last was (tick's lat, lon) at its speed (createGame walkMps, or tick's mps), along the
      // streets (straight line times STREET_FACTOR); null when the rules do not know the speed or the position
      const mps = walkMps(); const reachable = state === 'eaten' || state === 'soldout' ? false : !(mps > 0 && s.lastPos) ? null
        : reach('goose', straightMetres(s.lastPos, p) * D.STREET_FACTOR, mps).inTime;
      det = { ...at(p.id), from: detour.from, opensAt: detour.opensAt, soldOutAt: detour.soldOutAt, note: detour.label, state, reachable,
        line: [at(detour.from), at(p.id), { ...at(stops[N - 1].placeId) }], leg: fromStop ? fromStop.n + 1 : N };
    }
    const legEnds = [
      ...stops.map((x) => ({ kind: x.finish ? 'finish' : 'stop', id: x.placeId, placeId: x.placeId, sceneId: x.sceneId, leg: x.n, at: 1, done: x.done, fork: !!(detour && detour.from === x.placeId) })),
      ...(R.points || []).map((p) => ({ kind: p.kind, id: p.id, placeId: null, sceneId: p.scene || p.id, leg: p.leg, at: p.at, done: s.doneScenes.has(p.scene || p.id), fork: false })),
    ].sort((a, b) => a.leg - b.leg || a.at - b.at);
    return { startMinute: R.startMinute, start, stops, line: [start, ...stops.map((x) => ({ placeId: x.placeId, sceneId: x.sceneId, name: x.name, lat: x.lat, lon: x.lon }))],
      detour: det, legEnds, monday: s.day.index === 1 && !!quest.swapped, note: quest.note || null };
  }
  // Tereza's notebook (route loop, step 5): her quote for a place, the link to her article, and a photo slot. The link is
  // only ever one of her own article pages; the photo is only ever a bundled file the build was given (opts.photos), never a URL.
  const NB = C.S.notebook || { title: 'Tereza\u2019s notebook', link: 'Read her guide' };
  function notebook(placeId) {
    const p = C.place[placeId];
    if (!p || !p.quote || !p.quote.text || p.quote.by !== 'tereza') return null;
    const url = safeLink(p.quote.url); if (!url) return null;
    const ph = opts.photos && opts.photos[placeId];
    return { title: NB.title, quote: p.quote.text, by: 'tereza', url, link: NB.link, photo: typeof ph === 'string' && !/^[a-z]+:|^\/\//i.test(ph) ? ph : null };
  }
  let questCache = { key: null, v: null };
  function questView() {
    const key = s.stampLog.length;
    if (questCache.key !== key) questCache = { key, v: questViewNow() };
    const v = questCache.v;
    return { ...v, objectives: v.objectives.map((o) => ({ ...o })) };
  }
  const doneTitle = ((quest.win || '').match(/^[^.!?]*[.!?]/) || [quest.name])[0];   // the strip's heading at three of three: the content's own first words
  function questViewNow() {
    return { id: quest.id, name: quest.name, title: s.won ? doneTitle : quest.name,
      objectives: quest.objectives.map((o) => ({ square: o.square, short: o.short, label: C.square[o.square].label, done: !!s.bingo.squares.find((q) => q.id === o.square).filled, ...windowOf(C, o.square) })),
      done: s.questDone, of: 3, outcome: s.won ? 'won' : null, note: quest.note, swapped: quest.swapped, tapHint: quest.tapHint, transport };
  }

  // ---------- the end ----------
  function summarise() {
    const zs = s.stats.zoneSeconds;
    const zoneMost = Object.keys(zs).sort((a, b) => zs[b] - zs[a])[0] || null;
    const t = tally(C, s);
    return {
      flags: s.flags, cards: s.deck.fired.slice(), choices: { ...s.choices }, day: s.day.index, zoneMost, arriveAt: s.arriveAt,
      bumps: { ...s.bumps },
      stats: { ...s.stats, endEnergy: s.energy, placesVisited: s.visited.size, foodStops: new Set(s.eaten.map((e) => e.place)).size,
        bingoFull: isFull(s.bingo) ? 1 : 0, bingoLines: countLines(s.bingo), stars: starsFor(t.memories) },
      tally: t,
    };
  }
  function finish() {
    if (s.summary) return s.summary;
    s.phase = 'ended'; s.card = null; s.scene = null;
    const outcome = s.lost || (s.won ? 'won' : 'time');
    // Session 73: a day that ended fed but not passed (a stop missed) gets no headline rather than one that says supper is
    // missing ("Out of time, still peckish", "Out of puff before supper"); no ending in the content fits it. The outcome,
    // the share line and the score are unchanged. The end screen's not-passed line says which stops were missed.
    const ending = { ...C.S.endings[outcome], ...(R && !s.won && supperEaten() && UNFED_ENDINGS.has(outcome) ? { headline: null } : {}) };
    const sum = summarise();
    const sc = R ? scoreNow() : null;
    if (sc) { sum.stats.stars = starsOfBand(sc.band); sum.tally = { memories: sc.total, breakdown: breakdown100(sc, SW, quest.objectives.length) }; }
    const stars = sum.stats.stars;
    const squares = filledCount(s.bingo);
    // a retried daily is not the shared challenge: no date (cold review, session 63). run tells the end screen which kind of
    // run this was (Naya's hook 3): 'daily' (today's challenge), 'again' (today's, played again: "Another go at today"), 'free'.
    const run = daily ? (shared ? 'daily' : 'again') : 'free';
    const label = run === 'daily' ? s.date : run === 'again' ? 'another go' : 'free run';
    const tourist = pickTourist(C, sum);
    sum.tourist = tourist.id;
    const card = s.bingo.squares.map((q) => {
      const free = !!(q.by && q.by.free);
      const e = q.filled && !free ? s.eaten.find((x) => x.place === q.by.place && x.dish === q.by.dish) : null;
      return { id: q.id, label: q.label, filled: q.filled, free, dish: e ? e.name : null };
    });
    const title = C.extras.title;
    s.summary = {
      title, date: shared ? s.date : null, stars, memories: sum.tally.memories, breakdown: sum.tally.breakdown,
      day: s.day, cardsFired: s.deck.fired.length,
      bingo: { squares, lines: countLines(s.bingo), full: isFull(s.bingo), card },
      tourist,
      postcard: { ...buildPostcard(C, s, sum), outcome, headline: ending.headline, souvenirs: s.souvenirs.map((x) => ({ ...x })) },
      cheatSheet: buildCheatSheet(C, sum),
      checked: C.checked,
      shareText: shareText({ title, date: shared ? s.date : null, stars, memories: sum.tally.memories, card, tourist, outcome: ending.share, score: sc ? sc.total : null, again: run === 'again' }),
      run,
      score: sc ? sc.total : null, band: sc ? sc.band : null, bandName: sc && sc.band ? SW.bandNames[sc.band] : null, passed: sc ? sc.passed : null, scoreParts: sc,
      outcome, questDone: s.won, headline: ending.headline, souvenirs: s.souvenirs.map((x) => ({ ...x })),
      quest: { name: quest.name, objectives: quest.objectives.map((o) => ({ square: o.square, short: o.short, done: !!s.bingo.squares.find((q) => q.id === o.square).filled })) },
      share: sc ? `Bangkok day ${label}: ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} ${sc.total} out of 100` : `Bangkok day ${label}: ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} ${sum.tally.memories} memories, ${squares} bingo squares${s.stats.naps ? `, ${s.stats.naps} sit-down${s.stats.naps > 1 ? 's' : ''}` : ''}`,
    };
    return s.summary;
  }

  // The words for the screen. On a Monday (the swapped finish) the opening card's text is Naya's Monday line (hook 2).
  function guideOfDay() {
    const G = C.S.guide; const { monday, ...opening } = G.opening;
    return { ...G, opening: { ...opening, text: R && s.day.index === 1 && quest.swapped && monday ? monday : opening.text } };
  }
  function view() {
    const slow = s.realSeconds < s.slowUntil ? s.slowFactor : 1;
    return {
      phase: s.phase, minute: s.minute, clock: clockLabel(s.minute), day: s.day, weather: s.weatherNow,
      health: Math.round(s.energy), healthLow: s.energy < D.HEALTH_LOW, ...(oldStreet ? { energy: Math.round(s.energy) } : {}), money: s.money, stomach: Math.round(s.stomach),
      speedFactor: Math.min(speedFor(s.stomach), slow), memories: R ? scoreNow().total : tally(C, s).memories, score: R ? scoreNow() : null, neon: s.minute >= NEON_AT,
      music: currentMood(), sun: sunAt(s.minute),
      bingo: { squares: s.bingo.squares.map((q) => ({ id: q.id, label: q.label, hint: q.hint, filled: q.filled, by: q.by, quest: q.quest, short: q.short })), lines: countLines(s.bingo), full: isFull(s.bingo) },
      cardsFired: s.deck.fired.length, flags: [...s.flags], eaten: s.eaten.map((e) => ({ place: e.place, dish: e.dish, name: e.name })),
      card: s.phase === 'card' && s.card ? s.card.pub : null, seed: s.seed,
      // round 2
      late: !!R && s.phase === 'playing' && !s.won && !supperEaten() && s.minute >= END - D.LATE_LEAD,   // supper at risk: show it from the 'late' happening on, until supper is ticked (session 73)
      quest: questView(), get route() { return routeView(); }, scene: sceneView(), souvenirs: s.souvenirs.map((x) => ({ ...x })),
      get markers() { return markers(); },   // worked out only when read (view() is called a lot), and cached
    };
  }

  return { view, tick, visit, eat, choose, closeCard, bump, hop, finish, zoneOf: (lat, lon) => zoneOf(C, lat, lon),
    openScene, sceneChoose, closeScene, notebook, walkMinutes, minutesFor, reach, guide: guideOfDay(), healthName: HL.name,
    _openKerb: () => (s.phase === 'playing' ? openSceneDef(kerbScene, { disaster: 'tuk_tuk' }) : null),   // tests only
    // Fix pass 2: the kerb on the street. While traffic is coming the screen offers the kerb scene's own two choices as buttons:
    // Wait (its price, one minute, and nothing else) and Dash (the walker steps into the road; the horn and the hit are then
    // incident 1 as above: onRoad, vehicleNear, vehicleHit). The words are the content's.
    kerbOffer() { const ch = kerbScene.beats[0].choices, w = ch.find((c) => !c.risk), d = ch.find((c) => c.risk);
      return { wait: { label: w.label, shows: w.shows || null }, dash: { label: d.label, shows: d.shows || null, hint: null, risk: true } }; },
    // After the horn, pressing Dash again while the traffic is still coming (the screen asks only then) is the kerb scene's Dash:
    // the hit, same 80, same ending. Without a horn in the last KERB_WARN_SECONDS it is not a hit: stepping out gets its horn first.
    kerbDash() { if (s.phase !== 'playing') return null; if (s.realSeconds - s.kerbWarnAt > D.KERB_WARN_SECONDS) return { hit: false, ended: null, change: 0 };
      s.kerbWarnAt = -Infinity; const o = roadHit(true); return { hit: true, ended: o.ended, text: o.text, change: o.change }; },
    kerbWait() { if (s.phase !== 'playing') return null; const ch = kerbScene.beats[0].choices.find((c) => !c.risk), m = (ch.price && ch.price.time_min) || 1; s.minute = advance(s.minute, m); return { minutes: m }; },
    nearestQuest, nextStop, _state: s, _content: C, _liveCards: liveCards, _routeView: routeView };   // _routeView: view().route alone, for the tests' sweeps
}
