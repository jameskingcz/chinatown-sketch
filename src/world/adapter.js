// The one seam between the world and the rules.
//
// The world only ever talks to the object made by createGame() in src/logic (see src/logic/API.md):
//   view(), tick(dt, facts), bump(type), visit(placeId), eat(placeId, dishId, opts), choose(i), closeCard(), hop(), finish(),
//   openScene(id), sceneChoose(i, opts), closeScene(), nextStop(lat, lon), minutesFor(metres, mps), notebook(placeId), guide
// Nothing else in src/world or src/ui imports from src/logic.
let rules = null;
export const log = [];          // everything the world asked the rules, newest last (handy in the debugger)
const note = (kind, data) => { log.push({ kind, ...data }); if (log.length > 400) log.shift(); };

export function connect(game) { rules = game; }

export const api = {
  view: () => rules.view(),
  tick: (dt, facts) => rules.tick(dt, facts),
  bump: (type) => { const r = rules.bump(type); note('bump', { type, got: r ? (r.card ? 'card:' + r.card.id : r.text) : null }); return r; },
  visit: (id) => { const r = rules.visit(id); note('visit', { id, got: r && r.kind }); return r; },
  eat: (id, dish, opts) => { const r = rules.eat(id, dish, opts); note('eat', { id, dish, ok: !!(r && r.ok) }); return r; },
  choose: (i) => { const r = rules.choose(i); note('choose', { i }); return r; },
  closeCard: () => rules.closeCard(),
  finish: () => { note('finish', {}); return rules.finish(); },
  // the quest loop (API.md, "Quest loop (round 2)")
  openScene: (id) => { const r = rules.openScene(id); note('scene', { id, got: r ? r.id : null }); return r; },
  sceneChoose: (i, opts) => { const r = rules.sceneChoose(i, opts); note('sceneChoose', { i, share: !!(opts && opts.share), ok: !!r, ended: r ? r.ended : null }); return r; },
  closeScene: () => rules.closeScene(),
  nextStop: (lat, lon) => rules.nextStop(lat, lon),
  // the route loop (API.md, "Route loop (round 3)")
  minutesFor: (metres, mps) => rules.minutesFor(metres, mps),      // honest walking minutes: the routed length and the walker's real speed
  notebook: (placeId) => rules.notebook(placeId),
  guide: () => rules.guide,
  kerbOffer: () => rules.kerbOffer(),                               // the kerb scene's own Wait and Dash, for the two buttons at a kerb
  kerbWait: () => { note('kerbWait', {}); return rules.kerbWait(); },
  kerbDash: () => { const r = rules.kerbDash(); note('kerbDash', { hit: !!(r && r.hit) }); return r; },   // after the horn, on into it: the hit
};

// Route loop: the rules take real-map metres (the map is drawn at `ppm` world pixels to a metre) and the walker's real speed.
export function makeFacts(world) {
  const m = world.map, [south, west, north, east] = m.bbox;
  return {
    latLon: (x, y) => ({ lat: north - (y / m.h) * (north - south), lon: west + (x / m.w) * (east - west) }),
    metres: (px) => px / (m.ppm || 2),
    xy: (lat, lon) => ({ x: (lon - west) / (east - west) * m.w, y: (north - lat) / (north - south) * m.h }),
  };
}
// The rules describe the sun as "the way shadows fall, east and north"; the world wants screen pixels towards the sun.
// How far a shadow reaches on screen is the world's call: long enough that the shady side is plain to see.
export function sunForWorld(s) {
  if (!s) return { up: false, dx: 0, dy: 1, len: 0, heat: 0 };
  const up = s.elevation > 0.03;
  return { up, dx: -s.shadowDx, dy: s.shadowDy, len: up ? Math.round(12 + 24 * s.shadowLength) : 0, heat: s.heat };
}
