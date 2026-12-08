// The street kit: awning clutter, carts, signs, cats, pigeons, drips, fans. Placed by rule and by seed
// along the edges of the real streets, a chunk at a time. Also the markers for the real places.
import { CLS, FACADE, STREET } from './mapdata.js';
import { CHUNK } from './chunks.js';
import { frontsNear } from './fronts.js';
import { THAI } from './signs.js';
import { rng, hash2 } from './pix.js';
import { bubbleTexture, fasciaTexture, CAT_COLOURS, SIGNSETS } from './sprites.js';
import { underRow } from '../ui/strip.js';
import { labelFoot } from './cover.js';

const TOP = 400000;
const CAT_NAMES = ['CASH ONLY', 'SMALL NOTES', 'MAEO', 'SIR NAPS', 'GENERAL NOODLE', 'MANGO', 'THE LANDLORD', 'DUMPLING', 'MISS WHISKERS', 'BOSS', 'TOFU', 'CHAIRMAN MEOW', 'STICKY RICE', 'PROFESSOR', 'SOY SAUCE'];
const PURR = ['PRRR', 'PRRRRR', 'MRRP'];

export class Props {
  constructor(scene) {
    this.sc = scene; this.w = scene.world; this.seed = scene.opts.seedNum || 20261205;
    this.neonSprites = new Set(); this.eveningSprites = new Set(); this.neon = false; this.cool = [];
    this.kit = { fan: [], drip: [], puddle: [], pigeons: [], cat: [] };   // where the reactive bits are, for the debugger and for tuning
    scene.chunks.onAdd = (ch) => this.populate(ch); scene.chunks.onRemove = (ch) => this.clear(ch);
    this.places = []; this.makePlaces();
    for (const [x, y] of this.w.map.cool) { const a = this.wallBase(x, y, 30) || this.nearWallBase(x, y, 70); if (a) this.cool.push({ x: a[0], y: a[1] + 6, wx: a[0], wy: a[1] }); }   // a doorway needs a wall to be in
  }

  wallBase(x, y, maxUp) { // the foot of the nearest shopfront above a point
    const w = this.w;
    for (let d = 0; d <= maxUp; d++) if (w.at(x, y - d - 1) === CLS.WALL && w.walkable(x, y - d)) return [x, y - d];
    return null;
  }
  nearWallBase(x, y, r) { // any shopfront foot within r pixels, nearest first
    const w = this.w; let best = null, bd = 1e9;
    for (let dy = -r; dy <= r; dy += 2) for (let dx = -r; dx <= r; dx += 2) { const X = x + dx, Y = y + dy, d = dx * dx + dy * dy; if (d < bd && w.at(X, Y - 1) === CLS.WALL && w.walkable(X, Y) && w.at(X - 10, Y - 1) === CLS.WALL && w.at(X + 10, Y - 1) === CLS.WALL) { bd = d; best = [X, Y]; } }
    return best;
  }
  // One report per doorway visit: stand in it and the rules get the airCon fact; press "Cool off" in the first moments and
  // they get the seven_eleven bump instead. Never both, so a doorway is counted once.
  inCool(x, y) {
    const now = this.sc.time.now; let hit = false;
    for (const c of this.cool) { const inside = Math.abs(x - c.x) < 15 && Math.abs(y - c.y) < 12;
      if (!inside) { c.in = 0; c.mode = null; continue; }
      if (!c.in) c.in = now; if (!c.mode && now - c.in > 1500) c.mode = 'air';
      if (c.mode === 'air') hit = true; }
    return hit;
  }

  setNeon(on) {
    this.neon = on;
    for (const s of this.neonSprites) s.setVisible(on);
    for (const s of this.eveningSprites) s.setVisible(on);
  }

  // ---------- the real places ----------
  makePlaces() {
    const sc = this.sc, w = this.w;
    const sameSpot = {};
    for (const p of w.map.places) {
      if (p.hidden || !p.door || p.kind === 'street') continue;
      let [x, y] = p.door;
      const NAMES = { 'bumblebee-statue': 'Giant yellow robot', 'optimus-prime-statue': 'Giant red robot' };   // the statues' film names are trade marks
      const pl = { id: p.id, name: NAMES[p.id] || p.name, renamed: !!NAMES[p.id], kind: p.kind, approx: !!p.approx, door: [x, y] };
      const label = pl.name.toUpperCase().replace(/[^A-Z0-9 .,!?':\-+/()&]/g, ' ').replace(/\s+/g, ' ').replace(/ \(.*\)$/, '').replace(/ AT THE START OF.*$/, '').replace(/ FLAGSHIP STORE$/, '').trim();
      if (p.approx) {
        // Position not confirmed: a dotted ring on the street and a question-mark sign, never a particular building.
        const k = `${x},${y}`; const n = sameSpot[k] = (sameSpot[k] || 0) + 1; if (n > 1) { x += (n - 1) * 46; y = w.settle(x, y); pl.door = [x, y]; }
        sc.spr('ringzone', x, y, -50000); pl.sign = sc.spr('sign_q', x, y - 2); pl.h = 34;
        pl.label = sc.add.image(x, labelFoot(y) - (n - 1) * 10, bubbleTexture(sc, 'Near here: ' + pl.name.replace(/ \(.*\)$/, ''), 'name')).setOrigin(0.5, 1).setScale(sc.K).setDepth(TOP + 5).setVisible(false);
      } else {
        const base = (p.kind === 'photo' || p.kind === 'gate') ? null : this.wallBase(x, y, 44);
        const sx = base ? base[0] : x, sy = base ? base[1] : y;
        if (p.id === 'chinatown-gate') { sc.spr('gate', p.x, p.y + 14); pl.h = 44; pl.signAt = [p.x, p.y - 30]; }
        else if (p.id === 'bumblebee-statue') { sc.spr('robot0', sx + 10, sy - 2); }
        else if (p.id === 'optimus-prime-statue') { sc.spr('robot1', sx + 10, sy - 2); }
        const at = pl.signAt || [sx - (base ? 0 : 8), sy];
        pl.sign = sc.spr('sign_' + (p.kind in { food: 1, cafe: 1, drink: 1, sweet: 1, photo: 1, temple: 1, shrine: 1, art: 1, shop: 1, gate: 1, mrt: 1, pier: 1 } ? p.kind : 'shop'), at[0], at[1]);
        pl.arrow = sc.spr(p.group === 'transport' ? 'arrow' : 'arrow_gold', at[0], at[1] - 33, TOP - 6); pl.arrowY = at[1] - 33; pl.arrow.setVisible(false);   // the quest markers (DOM) say what is tappable now; the old gold arrows would compete
        pl.label = sc.add.image(at[0], labelFoot(at[1]), bubbleTexture(sc, pl.name.replace(/ \(.*\)$/, '').replace(/ at the start of.*$/, '').replace(/ Flagship Store$/, ''), 'name')).setOrigin(0.5, 1).setScale(sc.K).setDepth(TOP + 5).setVisible(false);
        pl.h = pl.h || 30;
      }
      const verb = p.kind in { food: 1, cafe: 1, drink: 1, sweet: 1 } ? 'Go in' : 'Look';
      if (p.group !== 'transport') sc.interactables.add({ placeId: pl.id, x: pl.door[0], y: pl.door[1], r: 24, h: -16, label: verb, use: () => sc.quest.door(pl, () => sc.ui.openPlace(pl)) });   // stations and piers are scenery on this walk: no ride, no boat   // the prompt sits under your feet, clear of the name plate
      sc.sign(pl.sign, 'place'); sc.sign(pl.label, 'label');   // they fade while they stand over the walker (cover.js); the label is lifted clear of the marker at the door (labelFoot, session 71)
      this.places.push(pl);
    }
    sc.actors.add({ update: () => {
      const p = sc.player, t = sc.time.now;
      for (const pl of this.places) {
        const d = Math.hypot(pl.door[0] - p.x, pl.door[1] - p.y);
        let lv = d < 110; if (lv && sc.quest && sc.ui.topEdge) { const [, sy] = sc.quest.screenOf(pl.label.x, pl.label.y - pl.label.displayHeight); if (underRow(sy, sc.ui.topEdge())) lv = false; }   // never under the top row (cold review)
        pl.label.setVisible(lv);
        if (pl.arrow) pl.arrow.y = pl.arrowY + Math.round(Math.sin(t / 220 + pl.door[0]) * 2);
      }
    } });
  }

  pointAt(id) { const pl = this.places.find((p) => p.id === id); if (pl && pl.arrow) { pl.label.setVisible(true); } if (this.sc.quest.byId.has(id)) this.sc.quest.goTo(id, true); }   // a card sent you somewhere: its route is drawn; walking it is up to you   // a card sent you somewhere: its arrow grows

  // The streets the day is about get more life than the rest.
  lively(x, y, st) { return (st && /Yaowarat|Song Wat|Wanit|Sampeng|Phat Sai|Plaeng Nam/.test(st.name)) || (x > 1750 && x < 2560 && y > 2000 && y < 2800); }

  // ---------- chunk furniture ----------
  populate(ch) {
    const sc = this.sc, w = this.w, at = w.at, X0 = ch.cx * CHUNK, Y0 = ch.cy * CHUNK;
    const R = rng(this.seed ^ (ch.cx * 7919 + ch.cy * 104729)), items = [], actors = [], inter = [];
    ch.items = items; ch.actors = actors; ch.inter = inter;
    const put = (frame, x, y, depth) => { const im = sc.spr(frame, x, y, depth); items.push(im); return im; };
    const actor = (a) => { actors.push(a); sc.actors.add(a); return a; };
    const touch = (o) => { inter.push(o); sc.interactables.add(o); return o; };
    const pick = (n) => (R() * n) | 0; let lastStall = -99;

    const neonTwin = (frame, x, y) => { const n = sc.spr(frame, x, y, TOP + y / 10000 + 1); n.setVisible(this.neon); items.push(n); this.neonSprites.add(n); sc.sign(n, 'neon'); };
    // the fronts: the same bays the ground was drawn with, each with its own board (sheared to sit on the wall) and matching blade
    const big = sc.opts.signScale || 1;
    for (const f of frontsNear(w, X0, Y0, X0 + CHUNK, Y0 + CHUNK)) {
      if (f.cx < X0 || f.cx >= X0 + CHUNK || f.cy < Y0 || f.cy >= Y0 + CHUNK) continue;
      const bladeAt = (i, x, y) => { sc.sign(put('vsign' + i, x, y, y - 8), 'blade'); neonTwin('neon' + i, x, y); };
      if (f.kind === 'f') {
        if (!f.whole) continue;
        const base = f.cy + FACADE, free = w.walkable(f.cx, base + 5), r = R();
        if (f.thai >= 0 && Math.abs(f.m) <= 1.05) { const im = sc.add.image(f.cx + (f.type === 'ware' ? 8 : 0), f.cy + (f.type === 'ware' ? 9 : 0.6), fasciaTexture(sc, f.thai, f.m)).setScale(sc.K * (f.type === 'ware' ? 0.55 : Math.min(big, (f.bw - 1) / 22 * 1.2))).setDepth(f.cy + 0.5); items.push(sc.sign(im, 'board')); }
        if (f.blade >= 0) bladeAt(f.blade, f.x0 + f.bw - 2, f.y0 + f.m * (f.bw - 2) + 9);
        const t = f.thai >= 0 ? THAI[f.thai].t : '';
        if (f.type === 'shop' && free && r < 0.3 && (t ? !/ร้านขายยา|ซ่อมพัดลม/.test(t) : f.blade >= 0)) put('board' + [0, 1, 3, 4][pick(4)], f.cx - 6, base + 6);   // a food or drink board outside a food or drink shop; the "open" placard is left off
        if (t === 'ซ่อมพัดลม' && free) this.fan(put, actor, f.cx + 4, base + 4, R);                                      // the fan that takes your receipt stands outside the fan-repair shop
        if (f.type === 'gold' && free && r < 0.55) put('goldcase', f.cx, base + 4);
        else if (f.type === 'work' && free && r < 0.6) put('gears', f.cx - 4 + pick(8), base + 4);
        else if (f.type === 'ware' && free && r < 0.5) put(r < 0.25 ? 'handcart' : 'sacks', f.cx - 3 + pick(6), base + 5);
        else if (f.spirit && free) put('spirit', f.cx + 8, base + 3);     // spirit house outside a home: background only, nothing can touch it
      } else {
        if (f.blade >= 0) bladeAt(f.blade, f.cx - f.sd * 3, f.cy + 8);
        else if (f.thai >= 0 && f.type !== 'ware') { const im = sc.add.image(f.cx - f.sd * 9, f.cy - 4, fasciaTexture(sc, f.thai, 0)).setScale(sc.K * 0.8 * big).setDepth(f.cy + 1); items.push(sc.sign(im, 'board')); }
      }
    }
    // junctions: blue street-name plates (OSM name:th, verbatim, over the romanised name) and motorbike-taxi ranks at lane mouths
    for (const n of w.nodes) {
      if (n.x < X0 || n.x >= X0 + CHUNK || n.y < Y0 || n.y >= Y0 + CHUNK || n.e.length < 3) continue;
      const hh = hash2(n.x, n.y, 77), e = n.e.find((q) => q.th && q.c <= 2) || n.e.find((q) => q.th);
      const agree = (q) => !/Sao Flaet|Tranok|Piraya|Porisapha/.test(q.name) && (q.th.match(/\d+/g) || []).join() === (q.name.match(/\d+/g) || []).join() && /^(ซอย|ตรอก|ถนน)/.test(q.th) === /^(Soi|Trok)|Road$/.test(q.name);   // a plate whose Thai and English lines disagree is left off
      if (e && agree(e) && hh < 0.42) { const dx = (e.to.x - n.x) / e.len, dy = (e.to.y - n.y) / e.len, off = STREET[e.c].a / 2 + 7, px = Math.round(n.x + dx * 30 + dy * off), py = Math.round(w.settle(n.x + dx * 30 + dy * off, n.y + dy * 30 - dx * off));
        if (w.walkable(px, py) && at(px, py) !== CLS.ROAD) { const im = sc.add.image(px, py, bubbleTexture(sc, e.th, 'plate', e.name)).setOrigin(0.5, 1).setScale(sc.K).setDepth(py); items.push(sc.sign(im, 'plate')); } }
      const lane = n.e.find((q) => q.c >= 3), road = n.e.find((q) => q.c <= 1);
      if (lane && road && hh > 0.7) { const dx = (lane.to.x - n.x) / lane.len, dy = (lane.to.y - n.y) / lane.len, bx = n.x + dx * (STREET[road.c].w / 2 + 6) + dy * 9, by = w.settle(n.x + dx * (STREET[road.c].w / 2 + 6) + dy * 9, n.y + dy * (STREET[road.c].w / 2 + 6) - dx * 9);
        if (w.walkable(bx, by) && w.walkable(bx + 14, by) && at(bx, by) !== CLS.ROAD) { put('bike', bx, by + 1); put('bike', bx + 13, by + 2); put('winman_f0', bx + 3, by - 2, by - 1); put('winman_s0', bx + 17, by - 1, by); put('fascia' + SIGNSETS.win, bx + 8, by - 22, by - 0.5); put('shadow', bx + 3, by - 2, by - 3); } }
    }
    for (let x = X0 + 2 + pick(8); x < X0 + CHUNK; x += 11 + pick(9)) {
      for (let y = Y0; y < Y0 + CHUNK; y++) {
        const c = at(x, y); if (c !== CLS.PAVE && c !== CLS.ALLEY) continue;
        const up = at(x, y - 1), dn = at(x, y + 1);
        if (up === CLS.WALL) { // the foot of a shopfront
          let depthFree = 0; while (depthFree < 18 && w.walkable(x, y + depthFree)) depthFree++;
          const busy = c === CLS.PAVE, st = w.nearestStreet(x, y + 12, 34), hot = this.lively(x, y, st);
          let r = R(); if (hot && r < 0.5) r = 0.5 + R() * 0.5;                                  // named streets: half the gaps get filled
          const yaowarat = st && /Yaowarat Road/.test(st.name);
          if (yaowarat && r > 0.3 && x - lastStall > 38 && depthFree >= 6) { lastStall = x; this.cart(put, actor, x, y + 3, R, true); continue; }      // evening stalls roll out on Yaowarat
          if (r < (busy ? 0.4 : 0.5)) continue;
          else if (r < 0.44) put('plant' + pick(2), x, y + 1);
          else if (r < 0.52) { put('stool' + pick(3), x - 3, y + 2); if (R() < 0.6) put('stool' + pick(3), x + 4, y + 3); if (hot && R() < 0.6) { put('table', x + 1, y + 6); put('local' + pick(3) + '_f0', x - 3, y + 1, y + 1.5); } }
          else if (r < 0.59) { put('crate' + pick(4), x, y + 2); if (R() < 0.4) put('crate' + pick(4), x + 1, y - 4, y + 2.1); }
          else if (r < 0.63) { /* sandwich boards now stand only outside food and drink fronts: see the fronts loop */ }
          else if (r < 0.65) put('cone', x, y + 3);
          else if (r < 0.72) this.scooter(put, actor, touch, x, y + 3, R, hot);
          else if (r < (busy ? 0.76 : 0.735) && depthFree >= 13) this.cart(put, actor, x, y + 4, R, false);
          else if (r < (hot ? 0.775 : 0.79)) put('pole', x, y + 1);
          else if (r < 0.815) { put('dog', x, y + 3); actor(this.zeds(x + 8, y - 6)); }
          else if (r < 0.84) this.fan(put, actor, x, y + 2, R);
          else if (r < (busy ? 0.93 : 0.9)) { if (busy) put('grate', x, y + 9, -50000); }
          else if (r < 0.97) { put('ac', x, y - 20, y - 0.5); actor(this.drip(x + 2, y - 14, y + 2 + pick(4), R)); }
          else { for (let i = 0; i < 3; i++) put('lantern', x - 8 + i * 8, y - 13 + (i === 1 ? 1.5 : 0), y - 0.4); }
        } else if (dn === CLS.BLOCK && c !== CLS.ROAD) { // the back of the buildings on the south side
          const hot = this.lively(x, y, w.nearestStreet(x, y - 12, 34)), r = R() * (hot ? 0.5 : 1);
          if (r < 0.1) put('plant' + pick(2), x, y);
          else if (r < 0.16) put('crate' + pick(4), x, y);
          else if (r < 0.2) this.scooter(put, actor, touch, x, y, R, hot);
          else if (r < 0.215) put('pole', x, y);
          else if (hot && r < 0.28) { put('stool' + pick(3), x - 4, y - 1); put('table', x + 3, y); put('local' + pick(3) + '_f0', x - 4, y - 3, y - 1.5); }
          else if (hot && r < 0.33 && w.walkable(x, y - 16) && c === CLS.PAVE) this.cart(put, actor, x, y - 1, R, false);
        }
      }
    }
    // pigeons, a puddle
    for (let i = 0; i < 2; i++) {
      const x = X0 + 10 + pick(CHUNK - 20), y = Y0 + 10 + pick(CHUNK - 20), c = at(x, y);
      if ((c === CLS.PAVE || c === CLS.ALLEY || c === CLS.COURT) && w.walkable(x - 8, y) && w.walkable(x + 8, y) && R() < 0.7) actor(this.pigeons(x, y, 3 + pick(3), R));
    }
    { const x = X0 + 10 + pick(CHUNK - 20), y = Y0 + 10 + pick(CHUNK - 20), c = at(x, y);
      if ((c === CLS.ROAD || c === CLS.ALLEY) && R() < 0.8) { put('puddle', x, y, -40000); actor(this.puddle(x, y)); } }
    // cold doorways
    for (const c of this.cool) if (c.wx >= X0 && c.wx < X0 + CHUNK && c.wy >= Y0 && c.wy < Y0 + CHUNK) {
      put('mart', c.wx, c.wy, c.wy - 0.6); actor(this.coldAir(c.wx, c.wy));
      // the doorway's close-up scene is the quest's to open (quest.js keeps a marker on every cold doorway)
    }
  }

  clear(ch) {
    const sc = this.sc;
    for (const im of ch.items || []) { this.neonSprites.delete(im); this.eveningSprites.delete(im); sc.signs.delete(im); im.destroy(); }
    for (const a of ch.actors || []) { sc.actors.delete(a); if (a.destroy) a.destroy(); }
    for (const o of ch.inter || []) { sc.interactables.delete(o); if (sc.nearest === o) sc.nearest = undefined; }
  }

  // ---------- the kit ----------
  cart(put, actor, x, y, R, evening) {
    const sc = this.sc, parts = [];
    parts.push(put('vendor_f0', x - 4, y - 5, y - 3)); parts.push(put('cart' + SIGNSETS.cart[(R() * SIGNSETS.cart.length) | 0], x, y)); parts.push(put('umbrella' + ((R() * 4) | 0), x - 7, y - 16, y + 0.2)); parts.push(put('shadow_big', x, y, y - 20));
    if (R() < 0.5) parts.push(put('stool' + ((R() * 3) | 0), x + 20, y + 1));
    if (R() < 0.55) parts.push(put('local' + ((R() * 3) | 0) + '_b0', x + 6 + ((R() * 8) | 0), y + 7));   // somebody waiting for their order
    if (evening) for (const p of parts) { p.setVisible(this.neon); this.eveningSprites.add(p); }
    let t = R();
    actor({ update: (dt) => { if (evening && !this.neon) return; t += dt; if (t > 0.45) { t = 0; sc.particle('puff', x + 10 + Math.random() * 3, y - 16, { vx: 2 + Math.random() * 3, vy: -9, life: 1.5, fade: 0.9, grow: 0.5, depth: y + 0.3 }); } } });
  }
  zeds(x, y) { const sc = this.sc; let t = Math.random() * 2; return { update: (dt) => { t += dt; if (t > 1.6) { t = 0; sc.particle('zed', x, y, { vx: 3, vy: -7, life: 1.4, fade: 0.6, depth: TOP - 20 }); } } }; }
  scooter(put, actor, touch, x, y, R, hot) {
    const sc = this.sc; put('scooter' + ((R() * 5) | 0), x, y).setFlipX(R() < 0.5);
    if (R() > (hot ? 0.45 : 0.25)) return;
    const k = (R() * CAT_COLOURS.length) | 0, name = CAT_NAMES[(hash2(x, y, 5) * CAT_NAMES.length) | 0];
    const cat = put(`cat${k}_sleep`, x + 1, y - 9, y + 0.1); let awake = 0, pets = 0, zt = 0;
    const me = { x, y: y - 6, bubbleDy: -14 };
    actor({ update: (dt) => {
      if (awake > 0) { awake -= dt; if (awake <= 0) sc.setFrame(cat, `cat${k}_sleep`); }
      else { zt += dt; if (zt > 1.8) { zt = 0; sc.particle('zed', x + 6, y - 16, { vx: 3, vy: -7, life: 1.4, fade: 0.6, depth: TOP - 20 }); } }
    } });
    touch({ x, y: y + 2, r: 20, h: 30, label: 'Pet the cat', use: () => {
      if (!sc.quest.catDone && sc.quest.open({ sceneId: 'cat', x, y: y - 4 })) { sc.quest.catDone = true; awake = 2.2; sc.setFrame(cat, `cat${k}_up`); return; }   // the first cat of the day is a close-up scene; after that, a stroke
      pets++; awake = 2.2; sc.hidePrompt = 1.6; sc.setFrame(cat, `cat${k}_up`);
      for (let i = 0; i < 3; i++) sc.particle('heart', x + 2 + (i - 1) * 5, y - 16, { vx: (i - 1) * 6, vy: -16 - i * 3, life: 0.9 + i * 0.15, fade: 0.4, depth: TOP - 20 });
      sc.say(me, pets === 1 ? name : PURR[pets % PURR.length], 1.4);
      if (name === 'MAEO' && pets === 2) sc.ui.toast('Maeo. Thai for cat. Also what the cat says. Efficient.');
      sc.bump('cat', x, y);
    } });
  }
  fan(put, actor, x, y, R) {
    this.kit.fan.push([x, y]);
    const sc = this.sc, im = put('fan_a', x, y); let t = 0, f = 0, wt = 0, cool = 0;
    actor({ update: (dt) => {
      t += dt; if (t > 0.07) { t = 0; f ^= 1; sc.setFrame(im, f ? 'fan_b' : 'fan_a'); }
      wt += dt; if (wt > 0.35) { wt = 0; sc.particle('wind', x + 8, y - 14 + Math.random() * 8, { vx: 46, vy: 0, life: 0.5, fade: 0.3, depth: y + 1 }); }
      cool -= dt; const p = sc.player;
      if (cool <= 0 && p.x > x + 2 && p.x < x + 30 && Math.abs(p.y - (y + 3)) < 9) { // walk through the breeze and your receipt leaves you
        cool = 8; const r = sc.bump('fan', x, y);
        if (r !== null) this.flyReceipt(p.x + 4, p.y - 12);
      }
    } });
  }
  flyReceipt(x, y) {
    const sc = this.sc, w = this.w, im = sc.spr('receipt', x, y, TOP - 30); let t = 0, vx = 58, vy = -10, done = false;
    const a = { update: (dt) => {
      t += dt; vx *= Math.exp(-dt * 0.5); vy = Math.sin(t * 7) * 16 + (t > 1.2 ? 8 : -4);
      const nx = im.x + vx * dt, ny = im.y + vy * dt; if (w.walkable(nx, ny + 10) || t < 0.4) { im.x = nx; im.y = ny; } else vx = -vx * 0.6;
      im.setAngle(Math.sin(t * 9) * 35);
      const p = sc.player;
      if (t > 0.5 && Math.hypot(p.x - im.x, p.y - 10 - im.y) < 9) { done = true; sc.burst('spark', im.x, im.y, 5, 30); sc.pop('GOT IT!', im.x, im.y - 6); }
      if (t > 7) done = true;
      if (done) { im.destroy(); sc.actors.delete(a); }
    } };
    sc.actors.add(a);
  }
  drip(x, y0, y1, R) {
    this.kit.drip.push([x, y1]);
    const sc = this.sc; let t = R() * 2.5;
    return { update: (dt) => { t -= dt; if (t > 0) return; t = 1.4 + Math.random() * 1.8;
      sc.particle('drip', x, y0, { vy: 20, g: 90, life: 2, fade: 0, floor: y1, depth: y1 + 1, onEnd: (px, py) => {
        sc.particle('splash', px, y1 + 1, { life: 0.25, fade: 0.2, depth: y1 + 1 });
        const p = sc.player; if (Math.abs(p.x - px) < 5 && Math.abs(p.y - y1) < 7) sc.bump('drip', px, py);
      } }); } };
  }
  coldAir(x, y) { const sc = this.sc; let t = 0; return { update: (dt) => { t += dt; if (t > 0.22) { t = 0; sc.particle('cold', x - 8 + Math.random() * 16, y - 1, { vx: (Math.random() - 0.5) * 8, vy: 14, life: 0.9, fade: 0.6, depth: y + 0.5 }); } } }; }
  puddle(x, y) { this.kit.puddle.push([x, y]); const sc = this.sc; let cool = 0; return { update: (dt) => { cool -= dt; const p = sc.player; if (cool <= 0 && p.moving && Math.abs(p.x - x) < 8 && Math.abs(p.y - y) < 5) { cool = 2; for (let i = 0; i < 5; i++) sc.particle('splash', x + (i - 2) * 3, y, { vx: (i - 2) * 14, vy: -30, g: 160, life: 0.4, fade: 0.2 }); sc.bump('puddle', x, y); } } }; }

  pigeons(x, y, n, R) {
    this.kit.pigeons.push([x, y]);
    const sc = this.sc, w = this.w, birds = [];
    for (let i = 0; i < n; i++) { const bx = x + (R() - 0.5) * 22, by = y + (R() - 0.5) * 10; birds.push({ hx: bx, hy: by, x: bx, y: by, z: 0, st: 'peck', t: R() * 2, flip: R() < 0.5, im: sc.spr('pigeon_a', bx, by), sh: sc.spr('shadow', bx, by, by - 1).setScale(0.5 * sc.K) }); }
    let alarm = 0, told = 0;
    return {
      update: (dt) => {
        const p = sc.player, d = Math.hypot(p.x - x, p.y - y), food = sc.carrying > 0;
        alarm -= dt; told -= dt;
        if (!food && d < 26 && alarm <= 0 && birds.some((b) => b.st !== 'fly')) { alarm = 6; for (const b of birds) { b.st = 'fly'; b.t = 0; b.vx = (b.x - p.x) * 1.2 + (Math.random() - 0.5) * 30; b.vy = (b.y - p.y) * 0.8 - 10; } }
        for (const b of birds) {
          b.t += dt;
          if (b.st === 'fly') { b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.min(46, b.z + 60 * dt); if (b.t > 2.2 && (d > 60 || b.t > 5)) { b.st = 'land'; b.t = 0; } }
          else if (b.st === 'land') { b.x += (b.hx - b.x) * dt * 2.5; b.y += (b.hy - b.y) * dt * 2.5; b.z = Math.max(0, b.z - 34 * dt); if (b.z <= 0 && Math.abs(b.x - b.hx) < 3) { b.st = 'peck'; b.t = 0; } }
          else if (food && d < 90) { // they know you have food
            const tx = p.x + (b.hx - x) * 0.6, ty = p.y + 4 + (b.hy - y) * 0.5, dd = Math.hypot(tx - b.x, ty - b.y);
            if (dd > 4) { const nx = b.x + (tx - b.x) / dd * 44 * dt, ny = b.y + (ty - b.y) / dd * 44 * dt; if (w.walkable(nx, ny)) { b.x = nx; b.y = ny; } b.flip = tx > b.x; }
            if (dd < 12 && told <= 0) { told = 3.2; sc.bump('pigeon', b.x, b.y); }
          } else if (b.t > 1.5 + (b.hx % 1)) { b.t = 0; b.flip = Math.random() < 0.5; const nx = b.x + (b.flip ? 3 : -3); if (w.walkable(nx, b.y) && Math.abs(nx - b.hx) < 14) b.x = nx; }
          const fr = b.st === 'peck' ? ((b.t % 0.6) < 0.18 ? 'pigeon_b' : 'pigeon_a') : (Math.floor(b.t * 10) % 2 ? 'pigeon_f1' : 'pigeon_f2');
          sc.setFrame(b.im, fr); b.im.setFlipX(b.flip).setPosition(Math.round(b.x), Math.round(b.y - b.z)).setDepth(b.z > 4 ? TOP - 40 : b.y);
          b.sh.setPosition(Math.round(b.x), Math.round(b.y)).setAlpha(b.z > 30 ? 0.4 : 1);
        }
      },
      destroy: () => { for (const b of birds) { b.im.destroy(); b.sh.destroy(); } },
    };
  }
}
