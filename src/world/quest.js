// The quest in the world: what can be tapped (targets), the whole planned walk drawn on the ground, walking it one leg at a
// time, the kerb, the blocked pavement, and stepping into a close-up scene. The rules decide everything (src/logic/API.md, "Quest loop");
// this file only knows where things are. The markers themselves are DOM (src/ui/questhud.js).
import { makeRouter, findVia, pointAt, nearestOnPath, pathLength, arrivedAt } from './route.js';
import { api } from './adapter.js';
import { lizardCanvas } from '../ui/portraits.js';

const NEAR = 30;                       // world pixels: close enough to look closer
const FOOD = { food: 1, cafe: 1, drink: 1, sweet: 1 };
const SUNNY = 0xff8a1f, SHADY = 0xffffff, INK = 0x1f1a24, DETOUR = 0x7fd6e0;
// Two doors can be a few pixels apart (Lanzhou Noodles and Chop Chop are 5). Standing between them, the one the day is
// pointing at wins: the next stop first, then any place that would tick an open box. Worth this many pixels of distance.
// The next stop counts only while it is open and has room (a shut one, or one "when you have room", is just a neighbour).
export function doorBias(t, hintId, hintWait) { return t.id === hintId && !hintWait ? 2 : t.kind === 'quest' ? 1 : 0; }
// near: [[target, distance]] already within reach. The nearest wins, unless a door that matters more is no more than
// TIE px further away. Never more than that: standing right at the lizard must not open the restaurant behind it.
const TIE = 8;
export function pickDoor(near, hintId, hintWait = false) {
  let best = null; for (const q of near) if (!best || q[1] < best[1]) best = q;
  if (!best) return null; let pick = best;
  for (const q of near) if (q[1] - best[1] <= TIE && doorBias(q[0], hintId, hintWait) > doorBias(pick[0], hintId, hintWait)) pick = q;
  return pick[0];
}

export const GAP_SECONDS = 1.4;         // a gap: nothing will reach this crossing inside this long (a main road is about half a second of walking)
export const OFF_LINE = 70;             // world pixels from the drawn line before "Back to the route" is offered
export class Quest {
  constructor(sc) {
    this.sc = sc; this.w = sc.world; this.router = makeRouter(sc.world);
    this.targets = []; this.byId = new Map(); this.sig = ''; this.t = 9; this.sel = null; this.route = null; this.walk = null; this.at = null; this.nearest = null; this.inScene = null; this.owned = new Set(); this.hint = null;
    this.line = null; this.off = false; this.lenCache = {}; this.forkTold = false;
    this.gfx = sc.add.graphics().setDepth(-45000); this.ring = sc.add.graphics().setDepth(-44990);
    const names = sc.opts.sceneNames || {};
    this.fixed = sc.props.cool.map((c, i) => ({ id: 'cold-' + i, sceneId: 'seven_eleven', name: names.seven_eleven || '', kind: 'scene', quest: false, icon: 'shop', x: c.x, y: c.y, h: 34, fixed: true }));   // the cold doorways: the world knows where they are
  }

  // ---------- targets, from the rules' markers ----------
  sync(v, dt, force) {
    this.t += dt; if (this.t < 0.5 && !force) return; this.t = 0;
    const ms = v.markers || [], q = v.quest || { objectives: [] }, open = q.objectives.filter((o) => !o.done), R = v.route, det = R && R.detour;
    const p = this.sc.player, ll = this.sc.facts.latLon(p.x, p.y), ns = api.nextStop(ll.lat, ll.lon), nsId = ns ? ns.marker.id : '';
    const onRoute = new Set(R ? [...R.stops.map((s) => s.placeId), det ? det.placeId : ''] : []);
    const sig = ms.map((m) => m.id + m.kind + (m.quest ? 1 : 0) + m.opensAt + m.squares.join('')).join('|') + '#' + q.done + '#' + nsId + '#' + (det ? det.state + det.reachable : '');
    if (sig !== this.sig) {
      this.sig = sig; const old = this.byId; this.byId = new Map(); this.targets = [];
      for (const m of ms) {
        if (m.placeId) this.owned.add(m.placeId);                                   // a place with dishes or a scene: the quest's to open, never the old "Eat here?" card
        if (m.kind === 'closed' && !m.quest && m.id !== nsId && m.id !== this.sel && !onRoute.has(m.id)) continue;   // a shutter only where it matters: a stop of the walk, the detour, or a place that would tick an open box
        const prev = old.get(m.id), pos = prev || this.locate(m), ob = open.find((o) => m.squares.includes(o.square)), pl = this.sc.props.places.find((p) => p.id === m.placeId);
        const stop = R && R.stops.find((s) => s.placeId === m.id), isDet = !!det && det.placeId === m.id;
        const t = { id: m.id, sceneId: m.sceneId, placeId: m.placeId, name: (pl && pl.renamed ? pl.name : m.name).replace(/ \(.*\)$/, ''), kind: m.kind, quest: m.kind === 'quest' || !!m.quest, opensAt: m.opensAt, tag: ob ? ob.short : '', lat: m.lat, lon: m.lon, prompt: m.prompt || null,
          stop: stop ? stop.n : 0, detour: isDet, soldOut: !!m.soldOut, word: isDet ? (det.state === 'soldout' ? 'sold out' : det.state === 'eaten' ? '' : det.reachable === false ? 'too late now' : det.reachable === true && det.state !== 'early' ? 'still time' : '') : '',
          icon: m.id === 'lizard' ? 'lizard' : (pl && FOOD[pl.kind]) || m.squares.length || stop || isDet ? 'bowl' : 'look', x: pos.x, y: pos.y, h: pos.h };
        this.targets.push(t); this.byId.set(t.id, t);
      }
      for (const t of this.fixed) { this.targets.push(t); this.byId.set(t.id, t); }
      if (this.back) this.byId.set('route-line', this.back);
      if (this.sel && !this.byId.has(this.sel)) this.clear();
      this.lizard(); this.lineT = 9;
    }
    if (R && !this.line) this.buildLine(R);
    // the next stop (the rules' nextStop, the first undone stop in order): its marker says "Next: ...", and the arrow leads there while you are on the line
    const nt = ns && this.byId.get(ns.marker.id);
    this.nearest = nt ? { t: nt, minutes: this.minutesTo(nt), at: ns.at, why: ns.why, full: ns.full, short: ns.short } : null;
    const st = this.sel && this.byId.get(this.sel); if (st && st !== nt) st.minutes = this.minutesTo(st); else if (st) st.minutes = this.nearest.minutes;
    const n = this.nearest, clk = (m) => { m = Math.ceil(m); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };   // whole minutes: "from 17:16.79..." was on screen
    this.hint = n && q.outcome !== 'won' ? { id: n.t.id, short: n.short, wait: n.why !== 'now' || n.full,
      word: n.full ? 'when you have room' : n.why === 'opens' ? 'opens ' + clk(n.at) : n.why === 'from' ? 'from ' + clk(n.at) : (q.tapHint || '') } : null;
    this.sc.ui.quest.setTargets(this.targets, this.sel, this.hint);
  }
  locate(m) { // where a marker stands: its place's door, or the nearest pavement to its lat and lon
    const sc = this.sc, pl = sc.props.places.find((p) => p.id === m.placeId);
    if (pl) return { x: pl.door[0], y: pl.door[1], h: pl.approx ? 40 : 48 };
    let { x, y } = sc.facts.xy(m.lat, m.lon);
    if (sc.props.places.some((p) => Math.hypot(p.door[0] - x, p.door[1] - y) < 24)) x -= 50;     // not on top of a neighbour's marker
    const s = this.router.snap(x, y) || [x, y]; return { x: s[0], y: s[1], h: 30 };
  }
  lizard() { // the monitor lizard is where the rules say it is, minding its own business
    const t = this.byId.get('lizard'), sc = this.sc;
    if (!t) { if (this.liz) { this.liz.destroy(); this.liz = null; } return; }
    if (this.liz) return;
    if (!sc.textures.exists('lizard')) sc.textures.addCanvas('lizard', lizardCanvas(false));
    this.liz = sc.add.image(t.x + 12, t.y - 2, 'lizard').setOrigin(0.5, 0.8).setScale(40 / 600).setDepth(t.y - 2); t.h = 24;
  }

  // ---------- the planned walk: one line from the start through the three stops, and the detour as a side branch ----------
  // Planned once with the route finder (route.js findVia): the line is the plan and does not move when the player wanders.
  buildLine(R) {
    const sc = this.sc, at = (q) => { const t = this.byId.get(q.placeId) || this.locate(q); return [t.x, t.y]; };
    const start = [sc.world.map.start[0], sc.world.map.start[1]];
    const legs = findVia(this.router, [start, ...R.stops.map(at)]); if (!legs) { this.line = { legs: [], detour: [], blocked: [], all: [] }; return; }
    const d = R.detour, detour = (d && findVia(this.router, d.line.map(at))) || [];
    const blocked = [];
    for (const e of R.legEnds) { if (e.kind !== 'blocked' && e.kind !== 'crossing') continue; const leg = legs[e.leg - 1]; if (!leg) continue; const b = this.placeBlock(leg, e.at); if (b) blocked.push({ ...b, id: e.id, sceneId: e.sceneId, leg: e.leg }); }
    for (const l of legs) l.sunny = null;
    this.line = { legs, detour, blocked, stops: R.stops.map((s, k) => ({ id: s.placeId, n: s.n, x: at(s)[0], y: at(s)[1] })), start, goose: d ? { id: d.placeId, x: at(d)[0], y: at(d)[1] } : null };
    for (const b of blocked) this.scooters(b);
  }
  // The authored point (the pavement runs out): the rules give a fraction of the leg. It must be on pavement with a road with
  // traffic beside it, and never beside a real named shop front; the nearest fraction that fits is used.
  placeBlock(leg, frac) {
    const sc = this.sc, places = sc.props.places.filter((pl) => pl.kind !== 'mrt' && pl.kind !== 'pier'); let best = null;   // a station entrance is not a shop front
    let lead = 0; while (lead < leg.kinds.length && leg.kinds[lead] >= 3) lead++;   // the start itself may stand on the asphalt: that is not one of the line's crossings
    for (let k = 0; k <= 40 && !best; k++) for (const sgn of k ? [1, -1] : [1]) {
      const f = frac + sgn * k * 0.01; if (f < 0.03 || f > 0.97) continue; const q = pointAt(leg.pts, f); if (!q || leg.kinds[q.i] !== 1) continue;
      if (places.some((pl) => Math.hypot(pl.door[0] - q.x, pl.door[1] - q.y) < 70)) continue;
      const a = leg.pts[Math.max(0, q.i - 3)], b = leg.pts[Math.min(leg.pts.length - 1, q.i + 3)]; let ux = b[0] - a[0], uy = b[1] - a[1]; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
      for (const s2 of [1, -1]) { const nx = -uy * s2, ny = ux * s2; let hit = 0; for (let r = 6; r <= 34 && !hit; r += 4) if (this.router.kindAt(q.x + nx * r, q.y + ny * r) >= 3) hit = r;
        if (hit) { let kerbNear = false; for (let j = Math.max(lead, q.i - 10); j <= Math.min(leg.kinds.length - 1, q.i + 16); j++) if (leg.kinds[j] >= 3) kerbNear = true;   // not on top of one of the line's own crossings
          if (!kerbNear) { best = { x: q.x, y: q.y, i: q.i, f, ux, uy, nx, ny, road: hit }; break; } } }
      if (best) break;
    }
    if (!best) { // no stretch of this leg has traffic beside it (leg 3 is a lane, which is why the point is on leg 1 now): keep the authored point; "walk round" is then only a walk on
      const q = pointAt(leg.pts, frac); if (!q) return null; const a = leg.pts[Math.max(0, q.i - 3)], b = leg.pts[Math.min(leg.pts.length - 1, q.i + 3)]; let ux = b[0] - a[0], uy = b[1] - a[1]; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
      best = { x: q.x, y: q.y, i: q.i, f: frac, ux, uy, nx: -uy, ny: ux, road: 0 }; }
    return best;
  }
  scooters(b) { // parked nose to tail across the pavement (scenery; the walker squeezes through or goes round)
    const sc = this.sc; for (let k = -1; k <= 1; k++) for (const side of [0, 1]) { const x = b.x + b.ux * k * 13 - b.nx * (side ? 9 : -1), y = b.y + b.uy * k * 13 - b.ny * (side ? 9 : -1); sc.spr('scooter' + ((k + 1 + side * 2) % 5), x, y + 4).setFlipX((k + side) % 2 === 0); }
  }
  blockedNow(v) { // the authored point you have reached, if its scene has not been played
    const p = this.sc.player, L = this.line, ends = (v.route && v.route.legEnds) || []; if (!L) return null;
    for (const b of L.blocked) { const e = ends.find((q) => q.id === b.id), d = Math.hypot(b.x - p.x, b.y - p.y);
      if (this.snooze && this.snooze.id === b.id) { const z = this.snooze; z.far = Math.max(z.far, d);   // "Not now": not again until you have stepped away and come back
        if (d > 22 || (z.far >= z.d + 4 && d < 13)) this.snooze = null; else continue; }
      if (e && !e.done && d < 13) return b; }
    return null;
  }
  // "Not now" at the blocked pavement (v6 review must-fix 3): a real way out. The walker steps back along the line, away from
  // the scooters (never on to the asphalt), and the scene does not open again until they have left and come back.
  notNowAt(b) {
    const sc = this.sc, p = sc.player, d0 = Math.hypot(p.x - b.x, p.y - b.y); let to = null;
    for (let k = 2; k <= 26; k += 2) { const x = p.x - b.ux * k, y = p.y - b.uy * k; if (!sc.canStand(x, y) || this.router.kindAt(x, y) >= 3) break; to = [x, y]; }   // back the way you came, on the pavement only
    this.snooze = { id: b.id, d: d0, far: d0 }; this.stepBackTo = to; this.stepBackT = 0;
    if (this.walk) { this.walk.active = false; this.walk.wait = 'hand'; }
  }
  // The walker must stand on pavement whenever a scene opens or shuts (v6 review: left in Song Wat Road after the goose; the
  // step scene can open mid-crossing). Mid-crossing on a walk: on to the far kerb along the walk. Else the nearest pavement.
  toPavement() {
    const sc = this.sc, p = sc.player; if (this.router.kindAt(p.x, p.y) < 3) return false;
    const r = this.route, wk = this.walk; let q = null;
    if (r && wk) for (let k = r.i; k < Math.min(r.pts.length, r.i + 40); k++) if (r.kinds[k] < 3 && this.router.kindAt(r.pts[k][0], r.pts[k][1]) < 3) { q = r.pts[k]; r.i = k; break; }
    if (!q) q = this.router.snap(p.x, p.y);
    if (!q || this.router.kindAt(q[0], q[1]) >= 3) return false;
    p.x = q[0]; p.y = q[1]; if (wk) { wk.crossing = false; wk.cross = false; wk.dash = 0; }
    return true;
  }
  roundInRoad(b) { // "Walk round in the road": the walker steps off the kerb past the scooters and back. The traffic there is real
    // out on to the asphalt beside you, along the road itself (its own direction, not the pavement's: on Charoen Krung they part)
    // past the scooters, and back to the line at its nearest point ahead of that
    const sc = this.sc, p = sc.player, d = b.road + 7, a = [p.x + b.nx * d, p.y + b.ny * d]; let vx = b.ux, vy = b.uy;
    const st = this.w.nearestStreet(a[0], a[1], 20); if (st) { let ex = st.x1 - st.x0, ey = st.y1 - st.y0; const el = Math.hypot(ex, ey) || 1; ex /= el; ey /= el; if (ex * b.ux + ey * b.uy < 0) { ex = -ex; ey = -ey; } vx = ex; vy = ey; }
    const c = [a[0] + vx * 50, a[1] + vy * 50];
    sc.kerbPass = 6; const r = this.route;
    if (!b.road) { if (this.walk && this.sel) { const wk = this.walk; wk.wait = null; wk.hand = false; wk.grace = 2.5; wk.stall = 0; wk.tries = 0; wk.active = !!r; } return; }
    if (r && this.sel) { let j = r.i + 4, jd = Infinity; for (let k = r.i + 4; k < Math.min(r.pts.length, r.i + 40); k++) { const q = Math.hypot(r.pts[k][0] - c[0], r.pts[k][1] - c[1]); if (q < jd) { jd = q; j = k; } } j = Math.min(r.pts.length - 1, j + 2);
      r.pts.splice(r.i, j - r.i, [p.x, p.y], a, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2], c); r.kinds.splice(r.i, j - r.i, 1, 4, 4, 4); r.sunny = null; r.loose = true; if (this.walk) { const wk = this.walk; wk.cross = true; wk.crossing = false; wk.wait = null; wk.hand = false; wk.grace = 2.5; wk.stall = 0; wk.tries = 0; wk.active = true; } }
  }
  // Honest walking time (API.md: minutesFor, the routed length and the walker's real speed). On the line: what is left of the
  // drawn leg. Off it: the route finder's own path, asked for again only when you have moved on a bit.
  lengthTo(t) {
    const p = this.sc.player, leg = this.legTo(t);
    if (leg) return pathLength(leg.pts, leg.from);
    const key = t.id + '|' + (p.x >> 5) + ',' + (p.y >> 5), c = this.lenCache; if (c.key === key) return c.len;
    const r = this.router.find(p.x, p.y, t.x, t.y); c.key = key; c.len = r ? r.length : Math.hypot(t.x - p.x, t.y - p.y) * 1.3; return c.len;
  }
  minutesTo(t) { const sc = this.sc; return api.minutesFor(sc.facts.metres(this.lengthTo(t)), sc.facts.metres(sc.walkSpeed())); }
  // The leg of the drawn line that leads to this target from where you stand, if you are on it: { pts, kinds, from }.
  legTo(t) {
    const L = this.line, p = this.sc.player; if (!L) return null; let best = null;
    for (const l of [...L.legs, ...L.detour]) { const e = l.pts[l.pts.length - 1]; if (Math.hypot(e[0] - t.x, e[1] - t.y) > 24) continue; const n = nearestOnPath(l.pts, p.x, p.y); if (n.d < 26 && (!best || n.d < best.d)) best = { pts: l.pts, kinds: l.kinds, from: n.i, d: n.d }; }
    return best;
  }
  nearLine() { // the nearest point of the walk that is still ahead (legs not yet done, and the detour while it can be had): { x, y, d }
    const L = this.line, p = this.sc.player, v = this.sc.view || {}, R = v.route; if (!L || !R) return null; let best = null;
    // a leg counts while some stop at or after it can still be done (session 73): before supper the leg to a missed stop still
    // counts (stood at stop 1 you are not "off the route"); after supper nothing is ahead, as after a win
    const use = L.legs.filter((_, k) => !R.stops[k].done && R.stops.slice(k).some((q) => !q.done && !q.missed)); if (R.detour && R.detour.state !== 'soldout' && R.detour.state !== 'eaten' && R.stops[1] && R.stops[1].done) use.push(...L.detour);
    else if (R.detour && R.detour.state === 'eaten' && R.stops[2] && !R.stops[2].done && L.detour[1]) use.push(L.detour[1]);   // after the goose: on towards the finish, not back to FV (v6 review)
    for (const l of use) { const n = nearestOnPath(l.pts, p.x, p.y); if (!best || n.d < best.d) best = { x: l.pts[n.i][0], y: l.pts[n.i][1], d: n.d }; }
    return best;
  }
  nearPlace() { const p = this.sc.player; let id = null, bd = 80; for (const t of this.targets) if (t.stop || t.detour) { const d = Math.hypot(t.x - p.x, t.y - p.y); if (d < bd) { bd = d; id = t.placeId; } } return id; }   // for the five o'clock moment: beside a stop of the walk
  info() { // for the map: the line in world pixels
    const L = this.line, v = this.sc.view || {}, R = v.route; if (!L || !R) return null; const thin = (pts) => pts.filter((_, k) => k % 4 === 0 || k === pts.length - 1);
    // a missed stop's leg is greyed like its pin (session 73)
    return { legs: L.legs.map((l, k) => ({ pts: thin(l.pts), done: R.stops[k].done, missed: !R.stops[k].done && !!R.stops[k].missed })), detour: L.detour.map((l) => thin(l.pts)), start: L.start,
      stops: L.stops.map((s, k) => ({ ...s, done: R.stops[k].done, missed: !R.stops[k].done && !!R.stops[k].missed, next: !R.stops[k].done && !R.stops[k].missed && R.stops.slice(0, k).every((q) => q.done || q.missed), name: R.stops[k].name, short: R.stops[k].short })),
      goose: L.goose && R.detour ? { ...L.goose, note: R.detour.note, state: R.detour.state, name: R.detour.name, soldOutAt: R.detour.soldOutAt } : null };
  }

  // ---------- tap a marker: the walk goes one leg, to the next decision ----------
  goTo(id, noWalk) {
    const sc = this.sc; if (id === 'route-line') { const n = this.nearLine(); if (!n) return; this.back = { id, x: n.x, y: n.y, name: '', kind: 'line', hidden: true }; this.byId.set(id, this.back); }
    const t = this.byId.get(id); if (!t || sc.paused || sc.ui.blocking()) return;
    if (sc.ui.hideTeach) sc.ui.hideTeach(); this.sel = id; this.plan();
    this.walk = { active: !noWalk && !!this.route, wait: null, cross: false, crossing: false, grace: 0, stall: 0, tries: 0 };
    sc.ui.signal({ type: 'sfx', sfx: 'coin' }); this.sync(sc.view, 0, true);
  }
  plan() {
    const p = this.sc.player, t = this.byId.get(this.sel); if (!t) { this.route = null; return; }
    const leg = this.legTo(t);   // on the drawn line: walk the line itself, so the feet follow the dots
    const r = leg ? { pts: leg.pts.slice(leg.from), kinds: leg.kinds.slice(leg.from) } : this.router.find(p.x, p.y, t.x, t.y); this.route = r ? { ...r, i: 0 } : null;
  }
  clear() { this.sel = null; this.route = null; this.walk = null; this.ring.clear(); this.sc.ui.quest.setTargets(this.targets, null, this.hint); }
  manual() { // keys or the stick: the player has taken over. The line stays where it is
    this.stepBackTo = null;
    if (this.walk && (this.walk.active || this.walk.wait)) { this.walk.active = false; this.walk.wait = null; this.walk.hand = true; }
  }
  stop() { // a tap anywhere while the walk is going: stand still. "Walk on" picks it up again
    const wk = this.walk; if (!wk || !wk.active || wk.crossing) return false; wk.active = false; wk.wait = 'hand'; return true;
  }
  resume() { // the player's own decision: carry on, or step off the kerb
    const wk = this.walk; if (!this.sel || !wk) return false;
    if (wk.wait === 'kerb' || wk.wait === 'road') { if (!this.gap()) return false; wk.cross = true; }
    else { if (this.router.kindAt(this.sc.player.x, this.sc.player.y) < 3) wk.cross = false; if (!(this.route && this.route.loose)) this.plan(); }   // stopped on the kerb after Cross: walking on asks again (the road has moved on)
    wk.wait = null; wk.hand = false; wk.grace = 2.5; wk.stall = 0; wk.tries = 0; wk.active = !!this.route; return wk.active;
  }
  // ---------- the kerb while traffic is coming (fix pass 2): the content's Wait, or its risky Dash ----------
  kerbWait() { const wk = this.walk; if (!wk || !this.sel) return false;
    if (wk.wait === 'road') { wk.backTo = wk.kerbPt || null; wk.wait = null; wk.active = !!wk.backTo; wk.dash = 0; if (!wk.backTo) this.waitAtKerb(); return true; }   // out in the road: back to the kerb first
    if (wk.wait === 'kerb') { this.waitAtKerb(); return true; } return false; }
  waitAtKerb() { const wk = this.walk; wk.wait = 'gap'; wk.waitT = 0; wk.gapT = 0; api.kerbWait(); this.sc.applyView(api.view()); this.tukTukPast(); }
  dash() { const wk = this.walk, sc = this.sc; if (!wk || !this.sel || (wk.wait !== 'kerb' && wk.wait !== 'road')) return false;
    if (wk.wait === 'road' && !this.gap()) { // on, into it, after the horn: the kerb scene's Dash. You jump back; your flip-flop does not
      const v = this.oncoming(); if (v) sc.veh.by = v; const r = api.kerbDash();
      if (r && r.hit) { wk.backTo = wk.kerbPt || null; wk.wait = null; wk.active = !!wk.backTo; wk.after = 'kerb'; return true; } }
    wk.dash = wk.wait === 'road' ? 2 : 1; wk.cross = true; wk.wait = null; wk.hand = false; wk.grace = 2.5; wk.stall = 0; wk.tries = 0; wk.active = !!this.route; sc.kerbPass = Math.max(sc.kerbPass || 0, 1.5); return true; }
  horn() { // the horn after a dash: the walker stops where it stands, at the edge of the road. Back to the kerb (Wait), or on (Dash)?
    const wk = this.walk, p = this.sc.player; if (!wk || wk.dash !== 1 || !wk.active || this.router.kindAt(p.x, p.y) < 3) return;
    wk.active = false; wk.wait = 'road'; wk.dash = 0; }
  oncoming() { const p = this.sc.player; let best = null, bd = Infinity; for (const v of this.sc.life.vehicles) { const dx = p.x - v.x, dy = p.y - v.y, ahead = dx * v.wk.dx + dy * v.wk.dy; if (ahead > -20 && ahead < bd && Math.abs(dx * v.wk.dy - dy * v.wk.dx) < 44) { bd = ahead; best = v; } } return best; }
  gap() { // is the road clear enough to cross? Nothing bearing down on this spot inside about two seconds
    const p = this.sc.player;
    for (const v of this.sc.life.vehicles) { const dx = p.x - v.x, dy = p.y - v.y, ahead = dx * v.wk.dx + dy * v.wk.dy, lat = Math.abs(dx * v.wk.dy - dy * v.wk.dx); if (ahead > -20 && ahead < v.speed * GAP_SECONDS && lat < 44) return false; }
    return true;
  }
  crowd(dx, dy) { // a tour group in the way ahead
    const p = this.sc.player;
    for (const g of this.sc.life.groups) for (const m of [g.leader, ...g.members]) { const ex = m.x - p.x, ey = m.y - p.y, d = Math.hypot(ex, ey); if (d < 34 && ex * dx + ey * dy > d * 0.3) return true; }
    return false;
  }
  // Called every frame the player is not steering by hand. Returns a direction, or null (standing still).
  steer(dt) {
    const wk = this.walk, r = this.route, sc = this.sc;
    if (this.stepBackTo) { const q = this.stepBackTo, p = sc.player, ex = q[0] - p.x, ey = q[1] - p.y, L = Math.hypot(ex, ey);   // "Not now" at the scooters
      if (L < 3 || (this.stepBackT += dt) > 2) { this.stepBackTo = null; return null; } return { x: ex / L, y: ey / L }; }
    // a tour group in the way is not a decision: stand a moment, then carry on through (after a few goes with no luck, hand over)
    if (wk && !wk.active && wk.wait === 'crowd' && r) { wk.crowdT = (wk.crowdT || 0) + dt; if (wk.crowdT > 1.1) { wk.crowdT = 0; if ((wk.autoN = (wk.autoN || 0) + 1) > 4) wk.wait = 'hand'; else { wk.wait = null; wk.active = true; wk.grace = 3; wk.stall = 0; wk.tries = 0; } } }
    // the kerb's Wait was pressed: a minute passes (the rules), a tuk-tuk goes by, and the walker crosses by itself once the road
    // has been clear for a moment. Stepping back from the road first, if Wait was pressed out there after a dash
    if (wk && !wk.active && wk.wait === 'gap') { wk.waitT = (wk.waitT || 0) + dt; wk.gapT = this.gap() ? (wk.gapT || 0) + dt : 0; if (wk.waitT > 2.5 && wk.gapT > 0.6) { wk.wait = null; wk.cross = true; wk.active = true; wk.grace = 2.5; wk.stall = 0; wk.tries = 0; } }
    if (wk && wk.active && wk.backTo) { const q = wk.backTo, p = sc.player, ex = q[0] - p.x, ey = q[1] - p.y, L = Math.hypot(ex, ey);
      if (L < 3 || (wk.backT = (wk.backT || 0) + dt) > 3) { wk.backTo = null; wk.backT = 0; wk.active = false; wk.cross = false; wk.crossing = false; if (r) r.i = wk.kerbI || r.i; if (wk.after === 'kerb') { wk.after = null; wk.wait = 'kerb'; } else this.waitAtKerb(); return null; }
      return { x: ex / L, y: ey / L }; }
    if (!wk || !wk.active || !r) return null;
    const p = sc.player, t = this.byId.get(this.sel), last = r.pts.length - 1; if (!t) { this.clear(); return null; }
    while (r.i < last && (Math.hypot(r.pts[r.i][0] - p.x, r.pts[r.i][1] - p.y) < 7 || (r.loose && Math.hypot(r.pts[r.i + 1][0] - p.x, r.pts[r.i + 1][1] - p.y) < 7))) r.i++;   // a loose path has corners far apart: reaching the next one counts too
    if (arrivedAt({ dDoor: Math.hypot(t.x - p.x, t.y - p.y), i: r.i, last, dLast: Math.hypot(r.pts[last][0] - p.x, r.pts[last][1] - p.y), kind: this.router.kindAt(p.x, p.y) })) { wk.active = false; this.route = null; if (t.hidden) this.clear(); return null; }   // arrived: never on traffic asphalt (route.js arrivedAt)
    const here = this.router.kindAt(p.x, p.y), next = Math.max(r.kinds[r.i], r.kinds[Math.min(last, r.i + 1)]);
    if (here >= 3) wk.crossing = true; else if (wk.crossing && next < 3) { wk.crossing = false; wk.cross = false; wk.dash = 0; }
    if (next >= 3 && here < 3 && !wk.cross) { wk.active = false; wk.wait = 'kerb'; wk.kerbI = r.i; wk.kerbPt = [p.x, p.y]; return null; }           // every kerb of a road with traffic: the leg ends here. Crossing is the player's call
    // aim two points ahead (one on a loose path), but only along a straight run the feet can really take: a corner pixel once
    // pinned the walker in a pocket on leg 1 for six seconds in the sun (fix pass 2). Else a nearer point, else one just behind.
    const ahead = r.loose ? 1 : 2, open = (q) => { const ex = q[0] - p.x, ey = q[1] - p.y, L = Math.hypot(ex, ey); for (let t = 1.5; t < L; t += 1.5) if (!sc.canStand(p.x + ex / L * t, p.y + ey / L * t)) return false; return true; };
    let a = r.pts[Math.min(last, r.i + ahead)]; for (const k of [ahead, ahead - 1, 0, -1, -2]) { const q = r.pts[Math.max(0, Math.min(last, r.i + k))]; if (open(q)) { a = q; break; } }
    let dx = a[0] - p.x, dy = a[1] - p.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    wk.grace -= dt; if (!wk.crossing && wk.grace <= 0 && this.crowd(dx, dy)) { wk.active = false; wk.wait = 'crowd'; return null; }
    // not getting anywhere (something solid in the way): plan again, then hand over (never in the middle of a road: it keeps trying)
    if ((wk.stall += dt) > 1.4) { const went = Math.hypot(p.x - (wk.px || 0), p.y - (wk.py || 0)); wk.px = p.x; wk.py = p.y; wk.stall = 0; if (went > 5) { wk.tries = 0; return { x: dx, y: dy }; } if (++wk.tries > 2 && !wk.crossing) { wk.active = false; wk.wait = 'crowd'; return null; } const tid = this.sel; this.route = null; const fr = this.router.find(p.x, p.y, t.x, t.y); this.route = fr ? { ...fr, i: 0 } : null; this.sel = tid; return null; }
    return { x: dx, y: dy };
  }
  draw(dt) { // the whole walk on the ground from the start: dots, orange where the sun is on them; done legs fade; the detour is a fainter side branch
    const sc = this.sc, L = this.line, R = (sc.view || {}).route;
    this.lineT = (this.lineT || 0) + dt;
    if (L && R && this.lineT > 1) { this.lineT = 0; const g = this.gfx, s = sc.sun, on = s.up && !sc.rain; g.clear(); this.sunT = (this.sunT || 9) + 1;
      const fresh = this.sunT > 4; if (fresh) this.sunT = 0;
      const dots = (l, alpha, detour) => { if (fresh || !l.sunny) l.sunny = l.pts.map((q) => on && !this.w.inShade(q[0], q[1], s));
        for (let k = l.pts.length % 2; k < l.pts.length; k += (detour ? 3 : 2)) { const q = l.pts[k]; g.fillStyle(INK, alpha); g.fillCircle(q[0], q[1], detour ? 1.7 : 2.1); g.fillStyle(detour ? DETOUR : l.sunny[k] ? SUNNY : SHADY, alpha); g.fillCircle(q[0], q[1], detour ? 1.1 : 1.4); } };
      L.legs.forEach((l, k) => dots(l, R.stops[k].done ? 0.22 : 1, false));
      const d = R.detour; if (d && L.detour.length) { const gone = d.state === 'soldout' || d.state === 'eaten' || R.stops[2].done; L.detour.forEach((l) => dots(l, gone ? 0.15 : 0.9, true)); }
    }
    const t = this.sel && this.byId.get(this.sel), g2 = this.ring; g2.clear();
    const r = this.route; if (r && t && !this.legTo(t)) for (let k = r.i + ((r.pts.length - r.i) % 2); k < r.pts.length; k += 2) { const q = r.pts[k]; g2.fillStyle(INK, 0.8); g2.fillCircle(q[0], q[1], 1.8); g2.fillStyle(0xf6c443, 0.9); g2.fillCircle(q[0], q[1], 1.1); }   // a walk that is not along the line (back to it, or somewhere of your own) shows its own small dots
    if (t && !t.hidden) { g2.lineStyle(1.2, INK, 1); g2.strokeCircle(t.x, t.y, 9 + Math.sin(sc.time.now / 200) * 1.2); g2.lineStyle(0.8, 0xf6c443, 1); g2.strokeCircle(t.x, t.y, 8 + Math.sin(sc.time.now / 200) * 1.2); }
  }

  // ---------- every frame: where you are, what the prompt says, where the markers sit ----------
  update(dt) {
    const sc = this.sc, p = sc.player, st = this.sel && this.byId.get(this.sel), v = sc.view || {}; let at = null;
    if (st && !st.hidden && Math.hypot(st.x - p.x, st.y - p.y) < NEAR) at = st;                // where you were going wins over a neighbour a few pixels away
    else at = pickDoor(this.targets.map((t) => [t, Math.hypot(t.x - p.x, t.y - p.y)]).filter((q) => q[1] < NEAR), this.hint && this.hint.id, !!(this.hint && this.hint.wait));   // the nearest; of two doors side by side, the next stop or an open quest box
    this.at = at;
    const b = v.phase === 'playing' && !this.inScene ? this.blockedNow(v) : null;          // the pavement runs out: the walk stops here and the rules' scene opens
    if (b) { const sv = api.openScene(b.sceneId); if (sv) { this.blockAt = b; this.show(sv, b.x, b.y - 12); return; } }
    // What Space, Enter or a tap will do, and the prompt says the same: step into the place you are at; or, if you are on your way
    // somewhere and have stopped (a kerb, a tour group, your own hands), take the next leg.
    const wk = this.walk, stopped = st && wk && !wk.active && !(at && at.id === this.sel);
    const kerb = stopped && (wk.wait === 'kerb' || wk.wait === 'road'), clear = kerb && this.gap(), held = stopped && wk.wait === 'gap';
    this.act = kerb ? (clear ? 'resume' : 'kwait') : held ? 'wait' : at ? 'open' : stopped ? 'resume' : null;   // standing at a place: look closer (a kerb on the way still asks to cross first)
    if (kerb && clear) sc.ui.teach('kerb');
    else if (sc.ui.teachKey && sc.ui.teachKey() === 'kerb' && !(kerb && clear)) sc.ui.hideTeach();   // the line says "Tap Cross": it goes when Cross does   // "Tap Cross when there is a gap": taught the first time "Cross" is really on screen (stranger test)
    const to = st && !st.hidden ? 'to ' + st.name : 'to the route', ko = (kerb || held) ? (this.offer || (this.offer = api.kerbOffer())) : null;
    // a door you can go through (a menu, the corner shop): "Go in" (or the rules' own verb, "Eat here"); a street thing, a gate or a shutter: "Look closer"
    sc.ui.quest.setPrompt(this.act === 'open' ? { label: at.prompt || (at.kind !== 'closed' && (at.icon === 'bowl' || at.icon === 'shop') ? 'Go in' : 'Look closer'), sub: at.name }
      : kerb ? (clear ? { label: 'Cross', sub: to, cls: 'cross' } : { label: ko.wait.label, sub: ko.wait.shows, cls: 'wait pick', alt: { label: ko.dash.label, sub: ko.dash.shows || ko.dash.hint, cls: 'danger' } })
      : held ? { label: ko.wait.label, sub: ko.wait.shows, cls: 'wait' }
      : this.act === 'resume' ? { label: 'Walk on', sub: to, cls: 'walk' } : null);
    if (at && this.sel === at.id && wk && !wk.active) { this.route = null; }
    // off the line: the line stays drawn, and a small button offers the way back. No arrow nags
    const n = this.nearLine(); this.offLine = !!n && n.d > OFF_LINE;   // for the rules (facts.offRoute): far from the line, walking or not
    this.off = !!n && n.d > OFF_LINE && !(wk && wk.active) && v.phase === 'playing' && !(v.quest && v.quest.outcome === 'won');
    this.draw(dt);
  }
  frame() {
    const sc = this.sc, cam = sc.cameras.main, k = sc.game.scale.zoom || 1, z = cam.zoom * k, cx = sc.camPos.x, cy = sc.camPos.y, hw = cam.width * k / 2, hh = cam.height * k / 2;
    const n = this.nearest, sel = this.sel && this.byId.get(this.sel), tgt = sel && !sel.hidden ? sel : (n && n.t);
    // The one pointer (version 7): the way to the next stop and how far ("Nai Ek Roll Noodle · 2 min"); off the route, the way
    // back to it. A tap walks the leg. It points along the walk itself (about 110 world pixels ahead on the line), not through walls.
    let pointer = null;
    if (!sc.paused && this.off && this.sel !== 'route-line') { const nl = this.nearLine(), mins = nl ? api.minutesFor(sc.facts.metres(nl.d * 1.3), sc.facts.metres(sc.walkSpeed())) : 0;
      if (nl) pointer = { id: 'route-line', back: true, text: 'Back to the route', sub: Math.max(1, Math.round(mins)) + ' min', aim: [nl.x, nl.y] }; }
    else if (tgt && !sc.paused) {
      const mins = sel === tgt ? tgt.minutes : n.minutes, minTxt = mins ? Math.max(1, Math.round(mins)) + ' min' : '', h = this.hint;
      const oa = tgt.opensAt != null ? Math.ceil(tgt.opensAt) : null, shut = tgt.kind === 'closed' && oa != null ? 'opens ' + String(Math.floor(oa / 60)).padStart(2, '0') + ':' + String(oa % 60).padStart(2, '0') : '';
      const word = h && n && n.t === tgt ? (h.wait ? h.word : '') : shut;
      pointer = { id: tgt.id, text: tgt.name, sub: [word, minTxt].filter(Boolean).join(' · '), aim: this.aimAhead(tgt) };
    }
    sc.ui.quest.frame((x, y) => [(x - cx) * z + hw, (y - cy) * z + hh], hw * 2, hh * 2, pointer, sc.ui.mapOpen() || sc.paused, sc.playerBox());
  }
  aimAhead(t) { // a point on the way to t, about 110 world pixels ahead along the walk; the door itself when it is nearer than that or you are off the line
    let pts = null, from = 0; if (this.route && this.sel === t.id) { pts = this.route.pts; from = this.route.i; } else { const leg = this.legTo(t); if (leg) { pts = leg.pts; from = leg.from; } }
    if (!pts) return [t.x, t.y - 14];
    let d = 0; for (let k = from + 1; k < pts.length; k++) { d += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); if (d >= 110) return [pts[k][0], pts[k][1] - 14]; }
    return [t.x, t.y - 14];
  }
  screenOf(x, y) { const sc = this.sc, cam = sc.cameras.main, k = sc.game.scale.zoom || 1, z = cam.zoom * k; return [(x - sc.camPos.x) * z + cam.width * k / 2, (y - sc.camPos.y) * z + cam.height * k / 2]; }

  // ---------- stepping closer ----------
  interact() { // Space, Enter or a tap: stop a walk that is going; else look closer if you are somewhere; else take the next leg
    if (this.stop()) return true;
    if (this.act === 'wait') return true;
    if (this.act === 'kwait') return this.kerbWait() || true;   // Space or Enter at a kerb with traffic coming: the safe one
    if (this.act === 'resume') return this.resume() || true;
    if (this.act === 'open' && this.at) return this.open(this.at);
    return false;
  }
  // A place's own door prompt (props.js "Go in" or "Look"), shown only where the place has no marker: the two places the route
  // hides on the finish corner (session 71). It opens the standard scene panel, as every place off the route does in version 7;
  // only a place the rules have no scene for (no dishes, no scene of its own) still gets its look card (fallback).
  door(pl, fallback) { return this.open({ id: pl.id, sceneId: pl.id, x: pl.door[0], y: pl.door[1] }) || (fallback(), false); }
  open(t) { // t: a target, or { sceneId, x, y } for a street thing
    const sv = api.openScene(t.sceneId || t.id); if (!sv) return false;
    if (this.sel && t.id && t.id !== this.sel) this.clear();                        // you stopped somewhere else on the way: that walk is over
    this.show(sv, t.x, t.y - 12); return true;
  }
  show(sv, x, y) { // also called when the rules open a scene themselves (the kerb, the step). Version 7: the street is already close up and the panel covers it, so the camera stays where it is (the walker never jumps under the top row when the panel shuts)
    const sc = this.sc; this.toPavement(); this.stepBackTo = null; if (this.walk) { this.walk.active = false; }
    this.inScene = sv; sc.ui.signal({ type: 'sfx', sfx: 'card' });
    sc.ui.showScene(sv, this.screenOf(x, y));
  }
  closed(r) {
    const sc = this.sc, sv = this.inScene, b = this.blockAt; api.closeScene(); this.inScene = null; this.blockAt = null; sc.focus = null; sc.zoomK = 1;
    if (r && r.effects) sc.popFx(r.effects);
    const onWay = sv && (sv.id === 'kerb' || sv.id === 'step' || (b && sv.id === b.sceneId));   // things that happen on the way: the walk you were on is still yours to carry on
    if (sv && sv.id === 'kerb' && r && !(r.effects && r.effects.health < 0) && !r.ended) this.tukTukPast();
    if (b && sv && sv.id === b.sceneId && !r) this.notNowAt(b);   // "Not now" at the scooters: step back; not again until you come back
    this.toPavement();
    if (!onWay) this.clear(); else if (this.walk && this.sel) { this.walk.wait = sv.id === 'kerb' ? 'kerb' : 'hand'; if (b && r && r.road) this.roundInRoad(b); if (r && r.ended) this.walk.wait = null; }
    else if (b && r && r.road) sc.kerbPass = 6;
    this.sig = ''; sc.applyView(api.view()); this.sync(sc.view, 0, true);
    const R = sc.view.route, d = R && R.detour;                                      // the fork: after stop 2 both ways on are shown, once
    if (d && !this.forkTold && sv && R.stops[1] && sv.id === R.stops[1].sceneId && R.stops[1].done && !R.stops[2].done) { this.forkTold = true; this.lineT = 9; sc.ui.fork(d); }
  }
  tukTukPast() { // you waited: one goes by
    const sc = this.sc, p = sc.player; let best = null, bd = 1e9;
    for (const n of this.w.vehNodes) { const d = Math.hypot(n.x - p.x, n.y - p.y); if (d > 110 && d < 320 && d < bd) { bd = d; best = n; } }
    if (best) sc.life.spawnVehicle('tuktuk', best);
  }
}
