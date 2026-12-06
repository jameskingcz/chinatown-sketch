// The quest in the world: what can be tapped (targets), the route to it drawn on the ground, walking it in hops,
// the kerb, and stepping into a close-up scene. The rules decide everything (src/logic/API.md, "Quest loop");
// this file only knows where things are. The markers themselves are DOM (src/ui/questhud.js).
import { makeRouter } from './route.js';
import { api } from './adapter.js';
import { lizardCanvas } from '../ui/portraits.js';

const NEAR = 30;                       // world pixels: close enough to look closer
const FOOD = { food: 1, cafe: 1, drink: 1, sweet: 1 };
const SUNNY = 0xff8a1f, SHADY = 0xffffff, INK = 0x1f1a24;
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

export class Quest {
  constructor(sc) {
    this.sc = sc; this.w = sc.world; this.router = makeRouter(sc.world);
    this.targets = []; this.byId = new Map(); this.sig = ''; this.t = 9; this.sel = null; this.route = null; this.walk = null; this.at = null; this.nearest = null; this.inScene = null; this.catDone = false; this.owned = new Set(); this.hint = null;
    this.gfx = sc.add.graphics().setDepth(-45000);
    const names = sc.opts.sceneNames || {};
    this.fixed = sc.props.cool.map((c, i) => ({ id: 'cold-' + i, sceneId: 'seven_eleven', name: names.seven_eleven || '', kind: 'scene', quest: false, icon: 'shop', x: c.x, y: c.y, h: 34, fixed: true }));   // the cold doorways: the world knows where they are
  }

  // ---------- targets, from the rules' markers ----------
  sync(v, dt, force) {
    this.t += dt; if (this.t < 0.5 && !force) return; this.t = 0;
    const ms = v.markers || [], q = v.quest || { objectives: [] }, open = q.objectives.filter((o) => !o.done);
    const p = this.sc.player, ll = this.sc.facts.latLon(p.x, p.y), ns = api.nextStop(ll.lat, ll.lon), nsId = ns ? ns.marker.id : '';
    const sig = ms.map((m) => m.id + m.kind + (m.quest ? 1 : 0) + m.opensAt + m.squares.join('')).join('|') + '#' + q.done + '#' + nsId;
    if (sig !== this.sig) {
      this.sig = sig; const old = this.byId; this.byId = new Map(); this.targets = [];
      for (const m of ms) {
        if (m.placeId) this.owned.add(m.placeId);                                   // a place with dishes or a scene: the quest's to open, never the old "Eat here?" card
        if (m.kind === 'closed' && !m.quest && m.id !== nsId && m.id !== this.sel) continue;             // a shutter only where it would tick an open box; other closed places show nothing until they open
        const prev = old.get(m.id), pos = prev || this.locate(m), ob = open.find((o) => m.squares.includes(o.square)), pl = this.sc.props.places.find((p) => p.id === m.placeId);
        const t = { id: m.id, sceneId: m.sceneId, placeId: m.placeId, name: (pl && pl.renamed ? pl.name : m.name).replace(/ \(.*\)$/, ''), kind: m.kind, quest: m.kind === 'quest' || !!m.quest, opensAt: m.opensAt, tag: ob ? ob.short : '', lat: m.lat, lon: m.lon,
          icon: m.id === 'lizard' ? 'lizard' : (pl && FOOD[pl.kind]) || m.squares.length ? 'bowl' : 'look', x: pos.x, y: pos.y, h: pos.h };
        this.targets.push(t); this.byId.set(t.id, t);
      }
      for (const t of this.fixed) { this.targets.push(t); this.byId.set(t.id, t); }
      if (this.sel && !this.byId.has(this.sel)) this.clear();
      this.lizard();
    }
    // the next stop (the rules' nextStop): the arrow leads there for the whole quest, and its marker says "Next: ..."
    this.nearest = ns && this.byId.get(ns.marker.id) ? { t: this.byId.get(ns.marker.id), minutes: ns.minutes, at: ns.at, why: ns.why, full: ns.full, short: ns.short } : null;
    const st = this.sel && this.byId.get(this.sel); if (st) st.minutes = st.lat ? api.walkMinutes(ll.lat, ll.lon, st) : null;
    const n = this.nearest, clk = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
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

  // ---------- tap a marker: name, route, go ----------
  goTo(id, noWalk) {
    const t = this.byId.get(id), sc = this.sc; if (!t || sc.paused || sc.ui.blocking()) return;
    this.sel = id; this.plan();
    this.walk = { active: !noWalk && !!this.route, wait: null, cross: false, crossing: false, grace: 0, stall: 0, tries: 0 };
    sc.ui.signal({ type: 'sfx', sfx: 'coin' }); this.sync(sc.view, 0, true);
  }
  plan() {
    const p = this.sc.player, t = this.byId.get(this.sel); if (!t) { this.route = null; return; }
    const r = this.router.find(p.x, p.y, t.x, t.y); this.route = r ? { ...r, i: 0, sunT: 9, sunny: null } : null; this.drawT = 9;
  }
  clear() { this.sel = null; this.route = null; this.walk = null; this.gfx.clear(); this.sc.ui.quest.setTargets(this.targets, null, this.hint); }
  manual() { // keys or the stick: the player has taken over. The route stays drawn and follows them
    if (this.walk && (this.walk.active || this.walk.wait)) { this.walk.active = false; this.walk.wait = null; this.walk.hand = true; }
    if (this.sel) this.replanT = (this.replanT || 0) + 1;
  }
  resume() { // the player's own decision: carry on, or step off the kerb
    const wk = this.walk; if (!this.sel || !wk) return false;
    if (wk.wait === 'kerb') wk.cross = true; else this.plan();
    wk.wait = null; wk.hand = false; wk.grace = 2.5; wk.stall = 0; wk.tries = 0; wk.active = !!this.route; return wk.active;
  }
  crowd(dx, dy) { // a tour group in the way ahead
    const p = this.sc.player;
    for (const g of this.sc.life.groups) for (const m of [g.leader, ...g.members]) { const ex = m.x - p.x, ey = m.y - p.y, d = Math.hypot(ex, ey); if (d < 34 && ex * dx + ey * dy > d * 0.3) return true; }
    return false;
  }
  // Called every frame the player is not steering by hand. Returns a direction, or null (standing still).
  steer(dt) {
    const wk = this.walk, r = this.route, sc = this.sc; if (!wk || !wk.active || !r) return null;
    const p = sc.player, t = this.byId.get(this.sel), last = r.pts.length - 1; if (!t) { this.clear(); return null; }
    while (r.i < last && Math.hypot(r.pts[r.i][0] - p.x, r.pts[r.i][1] - p.y) < 7) r.i++;
    if (Math.hypot(t.x - p.x, t.y - p.y) < 16 || (r.i >= last - 2 && Math.hypot(t.x - p.x, t.y - p.y) < NEAR - 4) || (r.i >= last && Math.hypot(r.pts[last][0] - p.x, r.pts[last][1] - p.y) < 7)) { wk.active = false; this.route = null; this.gfx.clear(); return null; }   // arrived
    const here = this.router.kindAt(p.x, p.y), next = Math.max(r.kinds[r.i], r.kinds[Math.min(last, r.i + 1)]);
    if (here >= 3) wk.crossing = true; else if (wk.crossing && next < 3) { wk.crossing = false; wk.cross = false; }
    if (next >= 3 && here < 3 && !wk.cross) { wk.active = false; wk.wait = 'kerb'; return null; }           // every kerb of a road with traffic: stop. Crossing is the player's call
    const a = r.pts[Math.min(last, r.i + 2)]; let dx = a[0] - p.x, dy = a[1] - p.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    wk.grace -= dt; if (!wk.crossing && wk.grace <= 0 && this.crowd(dx, dy)) { wk.active = false; wk.wait = 'crowd'; return null; }
    // not getting anywhere (something solid in the way): plan again, then hand over
    if ((wk.stall += dt) > 1.4) { const went = Math.hypot(p.x - (wk.px || 0), p.y - (wk.py || 0)); wk.px = p.x; wk.py = p.y; wk.stall = 0; if (went > 8) { wk.tries = 0; return { x: dx, y: dy }; } if (++wk.tries > 2) { wk.active = false; wk.wait = 'crowd'; return null; } this.plan(); return null; }
    return { x: dx, y: dy };
  }
  draw(dt) { // the route on the ground: dots, orange where the sun is on it
    const r = this.route, sc = this.sc, g = this.gfx; this.drawT = (this.drawT || 0) + dt; if (this.drawT < 0.2) return; this.drawT = 0; g.clear();
    if (this.replanT && this.sel && this.walk && !this.walk.active) { this.replanT = 0; this.plan(); }        // walking by hand: the dots follow you
    if (!r || !this.sel) return;
    r.sunT += 0.2; if (!r.sunny || r.sunT > 4) { r.sunT = 0; const s = sc.sun, on = s.up && !sc.rain; r.sunny = r.pts.map((q) => on && !this.w.inShade(q[0], q[1], s)); }
    for (let k = r.i + ((r.pts.length - r.i) % 2); k < r.pts.length; k += 2) { const q = r.pts[k]; g.fillStyle(INK, 1); g.fillCircle(q[0], q[1], 2.1); g.fillStyle(r.sunny[k] ? SUNNY : SHADY, 1); g.fillCircle(q[0], q[1], 1.4); }
    const t = this.byId.get(this.sel); if (t) { g.lineStyle(1.2, INK, 1); g.strokeCircle(t.x, t.y, 9 + Math.sin(sc.time.now / 200) * 1.2); g.lineStyle(0.8, 0xf6c443, 1); g.strokeCircle(t.x, t.y, 8 + Math.sin(sc.time.now / 200) * 1.2); }
  }

  // ---------- every frame: where you are, what the prompt says, where the markers sit ----------
  update(dt) {
    const sc = this.sc, p = sc.player, st = this.sel && this.byId.get(this.sel); let at = null, bd = NEAR;
    if (st && Math.hypot(st.x - p.x, st.y - p.y) < NEAR) at = st;                // where you were going wins over a neighbour a few pixels away
    else at = pickDoor(this.targets.map((t) => [t, Math.hypot(t.x - p.x, t.y - p.y)]).filter((q) => q[1] < NEAR), this.hint && this.hint.id, !!(this.hint && this.hint.wait));   // the nearest; of two doors side by side, the next stop or an open quest box
    this.at = at;
    // What Space, Enter or a tap will do, and the prompt says the same: step into the place you are at; or, if you are on your way
    // somewhere else and have stopped (a kerb, a tour group, your own hands), take the next hop.
    const wk = this.walk, stopped = st && wk && !wk.active && !(at && at.id === this.sel);
    this.act = stopped && wk.wait === 'kerb' ? 'resume' : at ? 'open' : stopped ? 'resume' : null;   // standing at a place: look closer (a kerb on the way still asks to cross first)
    // a door you can go through (a menu, the corner shop): "Go in"; a street thing, a gate or a shutter: "Look closer"
    sc.ui.quest.setPrompt(this.act === 'open' ? { label: at.kind !== 'closed' && (at.icon === 'bowl' || at.icon === 'shop') ? 'Go in' : 'Look closer', sub: at.name } : this.act === 'resume' ? (wk.wait === 'kerb' ? { label: 'Cross the road', sub: 'to ' + st.name, cls: 'cross' } : { label: 'Keep walking', sub: 'to ' + st.name, cls: 'walk' }) : null);
    if (at && this.sel === at.id && wk && !wk.active) { this.route = null; }
    this.draw(dt);
  }
  frame() {
    const sc = this.sc, cam = sc.cameras.main, k = sc.game.scale.zoom || 1, z = cam.zoom * k, cx = sc.camPos.x, cy = sc.camPos.y, hw = cam.width * k / 2, hh = cam.height * k / 2;
    const n = this.nearest, sel = this.sel && this.byId.get(this.sel), tgt = sel || (n && n.t);
    let pointer = null;
    if (tgt && !sc.paused) {
      const mins = sel ? tgt.minutes : n.minutes, minTxt = mins ? Math.max(1, Math.round(mins)) + ' min' : '', h = this.hint;
      if (h && n && n.t === tgt) pointer = { id: tgt.id, gold: !h.wait, shut: h.wait, text: 'Next: ' + h.short, sub: [tgt.name, h.wait ? h.word : '', minTxt, 'tap to go'].filter(Boolean).join(' \u00b7 ') };
      else { const shut = tgt.kind === 'closed' && tgt.opensAt != null ? 'opens ' + String(Math.floor(tgt.opensAt / 60)).padStart(2, '0') + ':' + String(tgt.opensAt % 60).padStart(2, '0') : '';
        pointer = { id: tgt.id, gold: tgt.kind === 'quest', shut: !!shut, text: tgt.name, sub: [shut, minTxt, tgt.tag].filter(Boolean).join(' \u00b7 ') }; }
    }
    sc.ui.quest.frame((x, y) => [(x - cx) * z + hw, (y - cy) * z + hh], hw * 2, hh * 2, pointer, sc.ui.mapOpen() || sc.paused, [sc.player.x, sc.player.y]);
  }
  screenOf(x, y) { const sc = this.sc, cam = sc.cameras.main, k = sc.game.scale.zoom || 1, z = cam.zoom * k; return [(x - sc.camPos.x) * z + cam.width * k / 2, (y - sc.camPos.y) * z + cam.height * k / 2]; }

  // ---------- stepping closer ----------
  interact() { // Space, Enter or a tap: look closer if you are somewhere, else take the next hop
    if (this.act === 'resume') return this.resume() || true;
    if (this.act === 'open' && this.at) return this.open(this.at);
    return false;
  }
  open(t) { // t: a target, or { sceneId, x, y } for a street thing
    const sc = this.sc, sv = api.openScene(t.sceneId || t.id); if (!sv) return false;
    if (this.sel && t.id && t.id !== this.sel) this.clear();                        // you stopped somewhere else on the way: that walk is over
    this.show(sv, t.x, t.y - 12); return true;
  }
  show(sv, x, y) { // also called when the rules open a scene themselves (the kerb)
    const sc = this.sc; if (this.walk) { this.walk.active = false; }
    this.inScene = sv; sc.focus = { x, y }; sc.zoomK = 1.5; sc.ui.signal({ type: 'sfx', sfx: 'card' });
    sc.ui.showScene(sv, this.screenOf(x, y));
  }
  closed(r) {
    const sc = this.sc, sv = this.inScene; api.closeScene(); this.inScene = null; sc.focus = null; sc.zoomK = 1;
    if (r && r.effects) sc.popFx(r.effects);
    if (sv && sv.id === 'kerb' && r && !(r.effects && r.effects.halves < 0)) this.tukTukPast();
    if (sv && sv.id !== 'kerb') this.clear(); else if (this.walk && this.sel) { this.walk.wait = 'kerb'; }
    this.sig = ''; sc.applyView(api.view()); this.sync(sc.view, 0, true);
  }
  tukTukPast() { // you waited: one goes by
    const sc = this.sc, p = sc.player; let best = null, bd = 1e9;
    for (const n of this.w.vehNodes) { const d = Math.hypot(n.x - p.x, n.y - p.y); if (d > 110 && d < 320 && d < bd) { bd = d; best = n; } }
    if (best) sc.life.spawnVehicle('tuktuk', best);
  }
  intro() { // the first seconds: the camera shows the first gold marker, then comes home to you
    const sc = this.sc; this.sync(sc.view, 0, true); const n = this.nearest && this.nearest.t; if (!n) return;
    const p = sc.player, cam = sc.cameras.main; if (Math.abs(n.x - p.x) < cam.width / cam.zoom / 2 - 30 && Math.abs(n.y - p.y) < cam.height / cam.zoom / 2 - 40) return;
    sc.focus = { x: n.x, y: n.y - 10, snap: true }; sc.time.delayedCall(1500, () => { if (sc.focus && sc.focus.snap) sc.focus = null; });
  }
}
