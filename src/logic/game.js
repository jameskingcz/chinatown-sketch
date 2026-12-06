// The run: one day in Chinatown. The world calls in; nothing here touches the screen or the wall clock.
import { makeRng, dailySeed } from './rng.js';
import { drawDay, drawWeather, weatherAt, dayOfDate, todayInBangkok } from './day.js';
import { START, END, RATE, NEON_AT, clockLabel, advance } from './clock.js';
import { sunAt } from './sun.js';
import { energyRate, AIRCON_CAP, NAP_ENERGY } from './energy.js';
import { digest, fits, speedFor, CAPACITY } from './stomach.js';
import { indexContent, zoneOf } from './content.js';
import { isOpen, nextOpening } from './places.js';
import { makeCard, squaresFor, autoSquare, mark, countLines, isFull, filledCount } from './bingo.js';
import { newDeck, eligible, pick, roomFor, fire, desired, MAX_CARDS } from './deck.js';
import { tally, starsFor } from './score.js';
import { buildCheatSheet } from './cheatsheet.js';
import { buildPostcard } from './postcard.js';
import { pickTourist } from './tourist.js';
import { shareText } from './sharetext.js';
import { questFor, windowOf } from './quest.js';
import * as D from './dials.js';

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
const BUMP_COOLDOWN = 3;      // real seconds between bumps of one type
const ZOMBIE_SECONDS = 4;     // walking with the map open for this long and you hit something
const zeroFx = () => ({ time_min: 0, energy: 0, money_baht: 0, memories: 0 });
// Round 2: the five scene backdrops, by kind of place, for the standard scene.
const BACKDROP_OF = { street_food_eatery: 'stall', street_food_stall: 'stall', street: 'stall', temple: 'gate', shrine: 'gate' };
const K_LAT = Math.cos(13.74 * Math.PI / 180);
const straightMetres = (a, b) => Math.hypot((a.lat - b.lat) * 111320, (a.lon - b.lon) * 111320 * K_LAT);

export function createGame(rawContent, opts = {}) {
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
  const deckCards = opts.cards ? C.cards.filter((c) => opts.cards.includes(c.id)) : C.cards;
  const flags = new Set(C.start.flags);
  if (root.fork('socks').chance(0.5)) flags.add('has_socks');
  // Round 2: the quest is three squares that are always on the card (swapped on a day that cannot do one).
  const quest = questFor(C, day.index);
  const questIds = new Set(quest.objectives.map((o) => o.square));
  const shortOf = Object.fromEntries([...C.S.quest.objectives, ...(C.S.quest.swapIn || [])].map((o) => [o.square, o.short]));
  const lizardScene = C.S.disasters.lizard.scene; const kerbScene = C.S.disasters.tuk_tuk.scene;

  const shared = dice === root;   // a daily run played again with new luck is no longer the one everybody plays: its result carries no date
  const s = {
    seed, date, day, plan, phase: 'playing', minute: START, realSeconds: 0,
    energy: C.start.energy, money: C.start.cash_baht, stomach: 0, memories: 0, flags,
    bingo: makeCard(root.fork('bingo'), C, day.index, [...questIds]), deck: newDeck(dice.fork('target')),
    card: null, choices: {}, log: [], eaten: [], snacks: [], eatenAt: {}, visited: new Set(), looked: new Set(),
    delayed: [], blockedUntil: 0, halvedUntil: 0, drinks: 0, airConUsed: 0, airConAway: 0, zombieTimer: 0,
    slowUntil: 0, slowFactor: 1, bumps: {}, specials: new Set(), lastBump: {}, zone: null, carryingFood: false,
    weatherNow: weatherAt(plan, START), neon: false, music: null, ended: false, summary: null, gooseSoldOut: null,
    arriveAt: opts.arriveAt || 'mrt-hua-lamphong',
    stats: { metres: 0, minEnergy: C.start.energy, naps: 0, middayWalkMin: 0, mondayShutters: 0, queuedMin: 0, tukTukRides: 0, taxiMin: 0,
      usedMrt: 0, usedBoat: 0, turnedBack: 0, lateTemple: 0, lateMurals: 0, songWatWeekend: 0, zombieBumps: 0, sampengMetres: 0,
      yaowaratRightTime: 0, photobombs: 0, coldDoorways: 0, zoneSeconds: {} },
  };
  // round 2: quest, hearts, scenes, disasters
  Object.assign(s, {
    quest, questDone: 0, won: false, lost: null, endSent: false, loseDay: opts.loseDay !== false,
    halves: D.HALVES_MAX, knockAt: {}, healAt: -Infinity, pending: [], stampLog: [], souvenirs: [], scene: null, doneScenes: new Set(),
    unasked: 0, bad: {}, kerb: { count: 0, lastAt: -Infinity, was: false },
    lizard: root.fork('lizard').chance(D.LIZARD_CHANCE) ? root.fork('lizard-spot').pick(C.S.disasters.lizard.spots) : null,
  });
  for (const q of s.bingo.squares) { q.quest = questIds.has(q.id); q.short = shortOf[q.id] && q.quest ? shortOf[q.id] : q.label; }
  rng.kerb = dice.fork('kerb');
  rng.risk = dice.fork('risk');   // patch, 5 Dec night: risky scene choices roll on their own stream, so nothing else shifts
  if (s.arriveAt.startsWith('mrt-')) s.stats.usedMrt = 1;
  if (s.arriveAt.startsWith('pier-')) s.stats.usedBoat = 1;
  s.zone = C.place[s.arriveAt] ? C.place[s.arriveAt].zone : null;

  // ---------- small helpers ----------
  const line = (arr, n) => arr[Math.min(n, arr.length - 1)];
  const streetMood = () => (s.minute >= NEON_AT ? 'neon' : (s.minute >= 690 && s.minute < 900 && (s.weatherNow === 'hot' || s.weatherNow === 'cloudy')) ? 'haze' : 'main');
  const currentMood = () => (s.phase === 'card' && s.card && s.card.def.mood ? s.card.def.mood : streetMood());
  const setEnergy = (v) => { s.energy = Math.max(0, Math.min(100, v)); if (s.energy < s.stats.minEnergy) s.stats.minEnergy = s.energy; };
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

  // ---------- hearts (round 2) ----------
  function lose(why, text) {
    if (s.lost || s.endSent) return;
    s.lost = why; s.phase = 'ended';
    emit({ type: 'lose', why, text: text || C.S.endings[why].headline });
    emit({ type: 'end' }); s.endSent = true;
  }
  function outOfHearts() {
    if (s.loseDay) return lose('hearts');
    jump(D.REST_MINUTES);
    s.halves = D.REST_HALVES;
    emit({ type: 'hearts', change: D.REST_HALVES, halves: s.halves, why: 'rest' });
    emit({ type: 'nap', text: C.S.rest.text, minutes: D.REST_MINUTES, rest: true });
  }
  // A knock: kind picks the cool-down (heat, zombie, scene); key is what the cool-down is kept per; disasters bypass it.
  function knock(kind, n, why, { key = kind, bypass = false } = {}) {
    if (!bypass) {
      const cd = D.KNOCK_COOLDOWN[kind] !== undefined ? D.KNOCK_COOLDOWN[kind] : D.KNOCK_COOLDOWN.scene;
      if (s.knockAt[key] !== undefined && s.minute - s.knockAt[key] < cd) return 0;
    }
    s.knockAt[key] = s.minute;
    const before = s.halves;
    s.halves = Math.max(0, s.halves - n);
    const change = s.halves - before;
    if (change) emit({ type: 'hearts', change, halves: s.halves, why });
    if (change && s.halves === 0) outOfHearts();
    return change;
  }
  function heal(why) {
    if (s.halves >= D.HALVES_MAX || s.minute - s.healAt < D.HEAL_COOLDOWN) return 0;
    s.healAt = s.minute; s.halves++;
    emit({ type: 'hearts', change: 1, halves: s.halves, why });
    return 1;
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
  function applyFx(fx, total) {
    if (!fx) return;
    if (fx.time_min) { jump(fx.time_min); total.time_min += fx.time_min; }
    if (fx.energy) { setEnergy(s.energy + fx.energy); total.energy += fx.energy; }
    if (fx.money_baht) { const before = s.money; s.money = Math.max(0, s.money + fx.money_baht); total.money_baht += s.money - before; }
    if (fx.memories) { s.memories += fx.memories; total.memories += fx.memories; }
  }

  // ---------- eating ----------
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
    const can = squaresFor(s.bingo, dish, ctx);
    const linesBefore = countLines(s.bingo);
    const sq = square && can.includes(square) ? square : autoSquare(s.bingo, dish, ctx, C, s.day.index, eatenOut());
    const squaresFilled = [];
    if (sq && mark(s.bingo, sq, { place: place.id, dish: dish.id })) { squaresFilled.push(sq); onStamp(sq); }
    if ((dish.tags || []).includes('cold')) heal('cold');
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
  const unaskedOk = () => !!opts.cards || ((!D.QUIET_UNTIL_STAMP || s.questDone > 0) && s.unasked < D.UNASKED_MAX);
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

  function choose(index) {
    if (s.phase !== 'card') return null;
    return chooseCore(index);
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
      if (place.hours.sellsOut && s.minute >= 720 && s.minute < 780) {
        if (s.gooseSoldOut === null) s.gooseSoldOut = rng.roll.chance(0.5);
        if (s.gooseSoldOut) { addFlag('missed_goose'); return { kind: 'closed', text: closedText(place, 'soldout'), ...hoursWords(o.status) }; }
      }
      const already = new Set(s.eaten.filter((e) => e.place === placeId).map((e) => e.dish));
      const dishes = place.dishes.filter((d) => !already.has(d.id)).map((d) => ({
        id: d.id, name: d.name, line: d.line, price: d.price, priceIsReal: !!d.real, priceLabel: d.real ? 'from Tereza\u2019s guide' : 'game money', size: d.size,
        fits: fits(s.stomach, d.size), fitsShared: fits(s.stomach, Math.ceil(d.size / 2)),
        canAfford: s.money >= d.price, canAffordShared: s.money >= Math.ceil(d.price / 2),
        squares: squaresFor(s.bingo, d, { minute: s.minute, shared: false }),
        squaresShared: squaresFor(s.bingo, d, { minute: s.minute, shared: true }),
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
      return { kind: 'look', place: pub, text: L.text, effects: total };
    }
    return { kind: 'look', place: pub, text: place.name, effects: zeroFx() };
  }

  function eat(placeId, dishId, eatOpts = {}) {
    if (s.phase !== 'playing') return null;
    return eatCore(placeId, dishId, eatOpts);
  }
  function eatCore(placeId, dishId, opts = {}) {
    const place = C.place[placeId];
    const dish = place && place.dishes.find((d) => d.id === dishId);
    const no = (reason, text) => ({ ok: false, reason, text });
    if (!dish) return no('closed', 'That is not on the menu.');
    if (!isOpen(place, s.day.index, s.minute).open) return no('closed', closedText(place, 'hours'));
    if ((s.eatenAt[placeId] || 0) >= (place.maxDishes || 1) || s.eaten.some((e) => e.place === placeId && e.dish === dishId)) return no('eaten', rng.text.pick(C.extras.doneLines));
    if (s.minute < s.blockedUntil) return no('blocked', rng.text.pick(C.extras.blockedLines));
    const shared = !!opts.share;
    const size = shared ? Math.ceil(dish.size / 2) : dish.size;
    const price = shared ? Math.ceil(dish.price / 2) : dish.price;
    if (!fits(s.stomach, size)) return no('full', rng.text.pick(C.extras.fullLines));
    if (s.money < price) return no('broke', rng.text.pick(C.extras.brokeLines));
    s.visited.add(placeId);
    const total = zeroFx();
    applyFx({ money_baht: -price, energy: dish.energy }, total);
    const ate = consume(place, dish, { shared, square: opts.square || null });
    applyFx({ time_min: dish.time }, total);
    const text = shared ? `${dish.line} Half each, and room for the next place.` : dish.line;
    // the bill, then the moment after: a card may follow
    const deficit = s.deck.fired.length < desired(s.deck, s.minute) - 1;
    let card = null;
    if (deficit || rng.deck.chance(0.5)) card = tryCard({ on: 'paid', place: placeId, placeKind: place.kind }, 1) || tryCard({ on: 'served', place: placeId, placeKind: place.kind }, 1);
    return { ok: true, text, effects: total, ...ate, sfx: ate.linesCompleted || (ate.bingoFull && ate.squaresFilled.length) ? 'star' : 'eat', card };
  }

  // ---------- street life ----------
  function bump(type) {
    if (s.phase !== 'playing') return null;
    const hz = C.extras.hazards[type];
    if (!hz) return null;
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
      applyFx(b.effects, total);
      if (b.sets_flag) addFlag(b.sets_flag);
      if (b.also_flag) addFlag(b.also_flag);
      if (type === 'seven_eleven') { s.drinks++; heal('cold'); }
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
    if (s.phase !== 'playing') return null;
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

  // ---------- the frame ----------
  function tick(dt, facts = {}) {
    const happenings = s.pending;   // what eat, choose, scenes and bump queued since the last tick come out first
    s.pending = happenings;
    const out = () => { s.pending = []; return { happenings }; };
    if (s.phase !== 'playing' || !(dt > 0)) return out();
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
    if (!s.neon && s.minute >= NEON_AT) { s.neon = true; happenings.push({ type: 'neon' }); }
    for (const d of s.delayed.filter((x) => x.at <= s.minute)) {
      setEnergy(s.energy + d.energy);
      for (const f of d.flags) addFlag(f);
      happenings.push({ type: 'toast', text: d.text, sfx: 'nope' });
    }
    s.delayed = s.delayed.filter((x) => x.at > s.minute);

    // heat
    if (s.phase === 'playing') {
      let airCon = !!facts.airCon;
      if (airCon) { s.airConAway = 0; if (s.airConUsed >= AIRCON_CAP) airCon = false; } else { s.airConAway += dt; if (s.airConAway > 20) s.airConUsed = 0; }
      const rate = energyRate({ inSun: !!facts.inSun, indoors: !!facts.indoors, airCon, moving: moved > 0, minute: s.minute, weather: s.weatherNow, halved: s.minute < s.halvedUntil });
      if (airCon) { if (s.airConUsed === 0) { s.stats.coldDoorways++; heal('aircon'); } s.airConUsed += rate * dt; }
      setEnergy(s.energy + rate * dt);
      // round 2: the heat clock ran out. A sit-down on a step (was a 45-minute nap) and half a heart, inside its cool-down none.
      if (s.energy <= 0 && s.minute < END) {
        s.stats.naps++;
        jump(D.SIT_MINUTES); setEnergy(NAP_ENERGY);
        memo(C.S.heat);
        happenings.push({ type: 'nap', text: line(C.S.heat.sitLines, s.stats.naps - 1), minutes: D.SIT_MINUTES, sit: true });
        knock('heat', 1, 'heat');
      }
    }

    // phone zombie: walking with the map open
    if (s.phase === 'playing' && facts.mapOpen && moved > 0) {
      s.zombieTimer += dt;
      if (s.zombieTimer >= ZOMBIE_SECONDS) {
        s.zombieTimer = 0;
        const card = tryCard({ on: 'zombie' }, 2, { unasked: true });
        if (card) happenings.push({ type: 'card', card });
        else {
          const n = s.stats.zombieBumps++;
          setEnergy(s.energy - 3);
          if (n === 0) memo(C.extras.extraMemos.zombie);
          if (n >= 1) addFlag('walked_into_something');
          happenings.push({ type: 'blocked', text: line(C.extras.zombieLines, n), sfx: 'bump' });
          knock('zombie', 1, 'zombie');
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
    if (!def || s.deck.fired.includes(id)) return false;
    return def.when.some((alt) => (alt.from === undefined || s.minute >= alt.from) && (alt.to === undefined || s.minute < alt.to)
      && (!alt.days || alt.days.includes(s.day.index)) && (!alt.weather || (Array.isArray(alt.weather) ? alt.weather.includes(s.weatherNow) : alt.weather === s.weatherNow)));
  }
  const plannedAfter = (sc, i) => sc.beats.slice(i + 1).filter((b) => !(b.card && !cardBeatOk(b.card))).length;
  const beatBase = { title: null, text: null, quote: null, hoursNote: null, priceNote: null, opensAt: null, choices: [] };

  function dishChoice(d, blocked) {
    const mk = (shared) => {
      const size = shared ? Math.ceil(d.size / 2) : d.size; const price = shared ? Math.ceil(d.price / 2) : d.price;
      const why = blocked ? L.blocked : !fits(s.stomach, size) ? L.full : s.money < price ? L.broke : null;
      const sq = autoSquare(s.bingo, d, { minute: s.minute, shared }, C, s.day.index, eatenOut());
      const stamps = sq ? [sq] : [];
      return { price: { time_min: d.time, money_baht: price, stomach: size }, disabled: !!why, why, stamps, quest: stamps.some(isQuestSq) };
    };
    const whole = mk(false); const half = mk(true);
    return { label: d.name, line: d.line, price: whole.price, priceIsReal: !!d.real, roll: false, risk: false,
      disabled: whole.disabled, why: whole.why, stamps: whole.stamps, quest: whole.quest, share: half };
  }
  function menuBeat(sc, intro) {
    const place = C.place[sc.placeId];
    const m = placeMenu(place);
    const head = { ...beatBase, title: place.name, quote: place.quote };
    if (m.kind === 'closed') return { ...head, kind: 'closed', text: m.text, hoursNote: m.hoursNote, opensAt: nextOpening(place, s.day.index, s.minute) };
    if (m.kind === 'done') return { ...head, kind: 'done', text: m.text };
    sc.menuDishes = m.dishes.map((d) => d.id);
    const blocked = s.minute < s.blockedUntil;
    return { ...head, kind: 'menu', text: intro || null, hoursNote: m.hoursNote, priceNote: m.priceNote,
      choices: m.dishes.map((d) => dishChoice(place.dishes.find((x) => x.id === d.id), blocked)) };
  }
  function cardBeat() {
    const { def, pub } = s.card;
    const eatsSize = (e) => { if (!e) return 0; if (e.generic) return e.generic.size || 0; const p = C.place[e.place === '$here' ? s.scene.placeId : e.place]; const d = p && (e.dish === '$first' ? p.dishes[0] : p.dishes.find((x) => x.id === e.dish)); return d ? d.size : 0; };
    return { ...beatBase, kind: 'card', title: pub.title, text: pub.text, tone: pub.tone, portrait: pub.portrait,
      choices: pub.choices.map((c, k) => { const ch = def.choices[k]; return { label: c.label, line: null,
        price: { time_min: ch.effects.time_min || 0, money_baht: Math.max(0, -(ch.effects.money_baht || 0)), stomach: eatsSize(ch.eats) },
        priceIsReal: false, roll: !!ch.roll, risk: false, disabled: c.disabled, why: c.why, stamps: [], quest: false, share: null }; }) };
  }
  // Patch, 5 Dec night: a risky choice outside the disasters is a gamble. The disasters' choices never roll.
  const gambles = (ch) => !!ch.risk && !ch.bad && !(s.scene && s.scene.disaster);
  // The lucky result: the choice's own lucky block, or the same choice with the hearts loss removed and a default line.
  function luckyOf(ch) {
    const fx = { ...(ch.effects || {}) }; if (fx.halves < 0) delete fx.halves;
    if (!ch.lucky) return { ...ch, effects: fx, result: ch.result + ' ' + rng.risk.pick(C.extras.luckyLines) };
    const L2 = ch.lucky;
    return { ...ch, result: L2.text, tip: L2.tip || ch.tip, effects: L2.effects || fx, heal: L2.heal || ch.heal, souvenir: L2.souvenir, memo: L2.memo, funny: L2.funny,
      sets_flags: L2.sets_flags, next: L2.next !== undefined ? L2.next : ch.next };
  }
  function choiceBeat(b) {
    return { ...beatBase, kind: 'choice', title: b.title || null, text: b.text,
      choices: b.choices.map((ch) => {
        const pr = ch.price || {};
        const price = { time_min: pr.time_min || 0, money_baht: pr.money_baht || 0, stomach: pr.stomach || 0 };
        const why = s.money < price.money_baht ? L.broke : !fits(s.stomach, price.stomach) ? L.full : null;
        let stamps = [];
        if (ch.eats) { const p = C.place[ch.eats.place]; const d = p.dishes.find((x) => x.id === ch.eats.dish); const sq = autoSquare(s.bingo, d, { minute: s.minute, shared: false }, C, s.day.index, eatenOut()); stamps = sq ? [sq] : []; }
        return { label: ch.label, line: null, price, priceIsReal: false, roll: gambles(ch), risk: !!ch.risk, disabled: !!why, why, stamps, quest: stamps.some(isQuestSq), share: null };
      }) };
  }
  // Move to beat i (skipping card beats that cannot be played now), or to the card that eating brought on (follow).
  function enterBeat(i, follow = false) {
    const sc = s.scene;
    if (follow) { sc.shown++; sc.follow = true; sc.beat = cardBeat(); sc.of = sc.shown + plannedAfter(sc, sc.i); return; }
    sc.follow = false;
    while (i >= 0 && i < sc.beats.length) {
      const b = sc.beats[i];
      if (b.card && !cardBeatOk(b.card)) { i++; continue; }
      sc.i = i; sc.shown++;
      if (b.done) sc.beat = { ...beatBase, kind: 'done', text: L.seen };
      else if (b.menu) sc.beat = menuBeat(sc, b.text);
      else if (b.card) { openCard(C.card[b.card], { on: 'scene', place: sc.placeId, minute: s.minute, day: s.day.index, zone: s.zone }); sc.beat = cardBeat(); }
      else sc.beat = choiceBeat(b);
      sc.of = sc.shown + plannedAfter(sc, i);
      return;
    }
    sc.beat = null; sc.of = sc.shown;
  }
  function openSceneDef(def, { disaster = null } = {}) {
    const hasMenu = def.beats.some((b) => b.menu);
    const once = disaster === 'tuk_tuk' ? false : def.once !== undefined ? def.once : !hasMenu;
    const beats = once && s.doneScenes.has(def.id) ? [{ done: true }] : def.beats;
    s.scene = { def, id: def.id, placeId: def.place || null, thing: def.thing || null, beats, i: -1, shown: 0, of: 0, beat: null, result: null, once, disaster, follow: false, menuDishes: [] };
    s.phase = 'scene';
    if (def.place) s.visited.add(def.place);
    enterBeat(0);
    return sceneView();
  }
  function openScene(id) {
    if (s.phase !== 'playing' || typeof id !== 'string') return null;
    if (id === kerbScene.id) return null;   // only the rules open the kerb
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
      step: sc.shown, of: sc.of, beat: sc.beat, result: sc.result };
  }
  // A choice in a hand-written beat (and in the disasters).
  function sceneChoice(sc, ch0) {
    const total = zeroFx();
    let rolled = null; let ch = ch0;
    if (gambles(ch0)) {
      const bad = ch0.badChance !== undefined ? ch0.badChance : D.RISK_BAD_CHANCE;
      rolled = rng.risk.next() < bad ? 'unlucky' : 'lucky';
      if (rolled === 'lucky') ch = luckyOf(ch0);
    }
    const pr = ch.price || {}; const fx = ch.effects || {};
    const why = sc.disaster;
    if (why && ch.bad) {
      s.bad[why] = (s.bad[why] || 0) + 1;
      if (s.bad[why] >= 2 && s.loseDay) {
        memo(ch);
        const text = ch.lostResult || ch.result;
        lose(why, text);
        return { text, tip: ch.tip || null, fx: total, stomachIn: 0, sfx: 'uhoh', next: -1, rolled };
      }
    }
    applyFx({ time_min: pr.time_min || 0, money_baht: -(pr.money_baht || 0), energy: fx.energy || 0, memories: fx.memories || 0 }, total);
    if (pr.stomach) s.stomach = Math.min(CAPACITY, s.stomach + pr.stomach);
    if (fx.halves < 0) knock(why ? 'disaster' : 'scene', -fx.halves, why || 'risk', { key: why || 'scene:' + sc.id, bypass: !!why });
    else if (fx.halves > 0) heal(ch.heal || 'cold');
    for (const f of ch.sets_flags || []) addFlag(f);
    memo(ch);
    let ate = null;
    if (ch.eats) ate = doEats(ch.eats, sc.placeId);
    const sfx = fx.halves < 0 ? 'nope' : rolled === 'lucky' ? 'star' : ate && ate.squaresFilled.length ? 'eat' : sc.thing === 'cat' ? 'purr' : fx.halves > 0 ? 'coin' : 'card';
    const next = ch.next === 'end' ? -1 : Number.isInteger(ch.next) ? ch.next : sc.i + 1;
    return { text: ch.result, tip: ch.tip || null, fx: total, stomachIn: pr.stomach || 0, sfx, next, souvenir: ch.souvenir || null, rolled };
  }
  function sceneChoose(i, chooseOpts = {}) {
    const sc = s.scene;
    if (s.phase !== 'scene' || !sc || !sc.beat) return null;
    const b = sc.beat; const c = b.choices[i];
    if (!c) return null;
    const share = !!chooseOpts.share && !!c.share;
    if (share ? c.share.disabled : c.disabled) return null;
    const before = { halves: s.halves, stamps: s.stampLog.length, won: s.won, lost: s.lost };
    let r;
    if (b.kind === 'menu') {
      const e = eatCore(sc.placeId, sc.menuDishes[i], { share });
      if (!e || !e.ok) return null;
      r = { text: e.text, tip: null, fx: e.effects, stomachIn: (share ? c.share : c).price.stomach, sfx: e.sfx, follow: !!e.card, next: sc.i + 1 };
    } else if (b.kind === 'card') {
      const e = chooseCore(i);
      if (!e) return null;
      s.card = null;
      r = { text: e.text, tip: e.tip, fx: e.effects, stomachIn: b.choices[i].price.stomach, sfx: e.sfx, next: sc.i + 1 };
    } else if (b.kind === 'choice') r = sceneChoice(sc, sc.beats[sc.i].choices[i]);
    else return null;
    if (sc.once) s.doneScenes.add(sc.id);
    const souvenir = r.souvenir ? addSouvenir(r.souvenir) : null;
    const stamped = s.stampLog.slice(before.stamps);
    const ended = s.lost && !before.lost ? s.lost : null;
    if (ended) { sc.beat = null; sc.of = sc.shown; } else if (r.follow) enterBeat(null, true); else enterBeat(r.next);
    const result = {
      text: r.text, tip: r.tip,
      effects: { time_min: r.fx.time_min, energy: r.fx.energy, money_baht: r.fx.money_baht, memories: r.fx.memories, stomach: r.stomachIn, halves: s.halves - before.halves },
      stamped, quest: stamped.filter((id) => s.bingo.squares.find((q) => q.id === id).quest),
      souvenir: souvenir ? { ...souvenir } : null, sfx: ended ? 'uhoh' : r.sfx, more: !!sc.beat, win: s.won && !before.won, ended,
      rolled: r.rolled || null,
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
      const left = p.dishes.filter((d) => !s.eaten.some((e) => e.place === p.id && e.dish === d.id));
      const squaresAt = (minute) => [...new Set(left.flatMap((d) => squaresFor(s.bingo, d, { minute, shared: false })))];
      const base = { id: p.id, sceneId: hand ? hand.id : p.id, placeId: p.id, name: p.name, lat: p.lat, lon: p.lon };
      if (!isOpen(p, s.day.index, s.minute).open) {
        const opensAt = nextOpening(p, s.day.index, s.minute);
        const squares = opensAt === null ? [] : squaresAt(opensAt);
        out.push({ ...base, kind: 'closed', opensAt, quest: squares.some(isQuestSq), squares });
        continue;
      }
      const squares = squaresAt(s.minute);
      const gold = s.minute >= s.blockedUntil && left.some((d) => canHave(d) && squaresFor(s.bingo, d, { minute: s.minute, shared: false }).some(isQuestSq));
      out.push({ ...base, kind: gold ? 'quest' : 'scene', opensAt: null, quest: gold, squares });
    }
    if (s.lizard && !s.doneScenes.has(lizardScene.id)) out.push({ id: lizardScene.id, sceneId: lizardScene.id, placeId: null, name: lizardScene.name, lat: s.lizard.lat, lon: s.lizard.lon, kind: 'scene', opensAt: null, quest: false, squares: [] });
    return out;
  }
  function walkMinutes(lat, lon, target) {
    let to = target;
    if (typeof target === 'string') to = C.place[target] || markers().find((m) => m.id === target);
    if (!to) return null;
    return straightMetres({ lat, lon }, to) * D.STREET_FACTOR / D.WALK_MPS * RATE;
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
    const open = quest.objectives.filter((o) => isQuestSq(o.square));
    if (!open.length) return null;
    const afford = (d) => s.money >= Math.ceil(d.price / 2);
    const room = (d) => fits(s.stomach, d.size) || fits(s.stomach, Math.ceil(d.size / 2));
    const froms = open.map((o) => windowOf(C, o.square).from).filter((t) => t != null);
    let best = null;
    for (const m of markers()) {
      if (!m.placeId) continue;
      const p = C.place[m.placeId];
      const left = p.dishes.filter((d) => afford(d) && !s.eaten.some((e) => e.place === p.id && e.dish === d.id));
      if (!left.length) continue;
      const times = [...new Set([Math.max(s.minute, s.blockedUntil), m.opensAt, ...froms].filter((t) => t != null && t >= s.minute && t < END))].sort((a, b) => a - b);
      for (const t of times) {
        if (t < s.blockedUntil || !isOpen(p, s.day.index, t).open) continue;
        const ok = left.map((d) => [d, squaresFor(s.bingo, d, { minute: t, shared: false }).filter(isQuestSq)]).filter(([, q]) => q.length);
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
      done: s.questDone, of: 3, outcome: s.won ? 'won' : null, note: quest.note, swapped: quest.swapped, tapHint: quest.tapHint };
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
    const ending = C.S.endings[outcome];
    const sum = summarise();
    const stars = sum.stats.stars;
    const squares = filledCount(s.bingo);
    const label = s.date || 'free run';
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
      shareText: shareText({ title, date: shared ? s.date : null, stars, memories: sum.tally.memories, card, tourist, outcome: ending.share }),
      outcome, questDone: s.won, headline: ending.headline, souvenirs: s.souvenirs.map((x) => ({ ...x })),
      quest: { name: quest.name, objectives: quest.objectives.map((o) => ({ square: o.square, short: o.short, done: !!s.bingo.squares.find((q) => q.id === o.square).filled })) },
      share: `Bangkok day ${label}: ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)} ${sum.tally.memories} memories, ${squares} bingo squares${s.stats.naps ? `, ${s.stats.naps} sit-down${s.stats.naps > 1 ? 's' : ''}` : ''}`,
    };
    return s.summary;
  }

  function view() {
    const slow = s.realSeconds < s.slowUntil ? s.slowFactor : 1;
    return {
      phase: s.phase, minute: s.minute, clock: clockLabel(s.minute), day: s.day, weather: s.weatherNow,
      energy: Math.round(s.energy), money: s.money, stomach: Math.round(s.stomach),
      speedFactor: Math.min(speedFor(s.stomach), slow), memories: tally(C, s).memories, neon: s.minute >= NEON_AT,
      music: currentMood(), sun: sunAt(s.minute),
      bingo: { squares: s.bingo.squares.map((q) => ({ id: q.id, label: q.label, hint: q.hint, filled: q.filled, by: q.by, quest: q.quest, short: q.short })), lines: countLines(s.bingo), full: isFull(s.bingo) },
      cardsFired: s.deck.fired.length, flags: [...s.flags], eaten: s.eaten.map((e) => ({ place: e.place, dish: e.dish, name: e.name })),
      card: s.phase === 'card' && s.card ? s.card.pub : null, seed: s.seed,
      // round 2
      hearts: { halves: s.halves, max: D.HALVES_MAX }, quest: questView(), scene: sceneView(), souvenirs: s.souvenirs.map((x) => ({ ...x })),
      get markers() { return markers(); },   // worked out only when read (view() is called a lot), and cached
    };
  }

  return { view, tick, visit, eat, choose, closeCard, bump, hop, finish, zoneOf: (lat, lon) => zoneOf(C, lat, lon),
    openScene, sceneChoose, closeScene, walkMinutes, nearestQuest, nextStop, _state: s, _content: C };
}
