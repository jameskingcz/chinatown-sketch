// Street life that moves: tuk-tuks that do not stop, phone zombies, tour groups behind a flag,
// influencers and their ring lights, and the tank-top man at the temple gate.
// Everything the player collides with is reported through scene.bump(type); the rules decide what it means.
import { CLS, STREET } from './mapdata.js';
import { rng } from './pix.js';
import { looksFor } from './sprites.js';

const TOP = 400000;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Something that follows the street graph from node to node.
class Walker {
  constructor(world, node, filter, R, off) { this.w = world; this.filter = filter; this.R = R; this.off = off || 0; this.from = node; this.prev = null; this.pick(); this.x = this.tx; this.y = this.ty; }
  pick() {
    const n = this.from; let opts = n.e.filter((e) => this.filter(e) && e.to !== this.prev);
    if (!opts.length) opts = n.e.filter((e) => this.filter(e));
    if (!opts.length) opts = n.e;
    this.edge = opts[(this.R() * opts.length) | 0]; this.t = 0;
    const e = this.edge; this.dx = (e.to.x - n.x) / e.len; this.dy = (e.to.y - n.y) / e.len;
    this.target();
  }
  target() { const n = this.from; this.tx = n.x + this.dx * this.t + this.dy * this.off; this.ty = n.y + this.dy * this.t - this.dx * this.off; }   // off > 0 = to the left of travel
  step(d) {
    this.t += d;
    while (this.t >= this.edge.len) { const over = this.t - this.edge.len; this.prev = this.from; this.from = this.edge.to; this.pick(); this.t = over; }
    this.target();
  }
  ease(dt, k) { const f = 1 - Math.exp(-dt * k); this.x += (this.tx - this.x) * f; this.y += (this.ty - this.y) * f; }
}

export class Life {
  constructor(scene) {
    this.sc = scene; this.w = scene.world; this.R = rng((scene.opts.seedNum || 20261205) + 99); this.lines = scene.opts.lines || {}; this.looks = looksFor(scene.opts.seedNum);
    this.ambient = []; this.seller = null; this.sellerDone = false; this.sellerT = 25 + this.R() * 50;
    this.vehicles = []; this.zombies = []; this.groups = []; this.influencers = [];
    this.spawnT = 0; this.groupT = 0; this.inGroup = 0;
    const place = (id) => this.w.map.places.find((p) => p.id === id);
    const nearNode = (x, y, ok) => { let b = null, bd = 1e9; for (const n of this.w.nodes) { if (ok && !ok(n)) continue; const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; b = n; } } return b; };
    this.nearNode = nearNode;
    for (const id of ['sampeng-lane', 'wat-traimit', 'talad-noi-museum']) { const p = place(id); if (p && p.door) this.makeGroup(nearNode(p.door[0], p.door[1], (n) => n.e.some((e) => e.c >= 2))); }
    ['talad-noi-street-art', 'song-wat-elephants-mural', '32bar-turtle-car', 'optimus-prime-statue', 'chinatown-gate', 'bumblebee-statue'].forEach((id, i) => { const p = place(id); if (p && p.door) this.makeInfluencer(p, i); });
    const t = place('wat-traimit'); if (t && t.door) this.makeTankTop(t.door[0] + 14, t.door[1] + 4);
    const sw = place('30-6-songwat'); if (sw && sw.door) this.makeOldMan(sw.door[0] + 26, sw.door[1] + 3);
    if (scene.opts.demo) this.demo();
  }

  person(prefix, x, y) { const sc = this.sc; return { x, y, prefix, face: 'f', flip: false, t: Math.random(), im: sc.spr(prefix + '_f0', x, y), sh: sc.spr('shadow', x, y, y - 0.5), bubbleDy: -27 }; }
  draw(o, moving, dt, dx, dy) {
    const sc = this.sc;
    if (moving) { o.t += dt; if (Math.abs(dx) > Math.abs(dy) * 1.1) { o.face = 's'; o.flip = dx < 0; } else o.face = dy < 0 ? 'b' : 'f'; }
    const pose = moving ? 1 + (Math.floor(o.t * 6) % 2) : 0, X = Math.round(o.x), Y = Math.round(o.y);
    sc.setFrame(o.im, `${o.prefix}_${o.face}${pose}`); o.im.setFlipX(o.face === 's' && o.flip).setPosition(X, Y).setDepth(Y); o.sh.setPosition(X, Y).setDepth(Y - 0.5);
  }
  kill(o) { o.dead = true; o.im.destroy(); o.sh.destroy(); if (o.extra) for (const e of o.extra) e.destroy(); }

  // ---------- tuk-tuks and delivery riders: they do not stop ----------
  spawnVehicle(kind, node) {
    const w = this.w, sc = this.sc, p = sc.player;
    if (!node) { const c = w.vehNodes.filter((n) => { const d = Math.hypot(n.x - p.x, n.y - p.y); return d > 330 && d < 700; }); if (!c.length) return; node = c[(this.R() * c.length) | 0]; }
    const wk = new Walker(w, node, (e) => e.veh, this.R, 0); if (!wk.edge.veh) return;
    if (this.vehicles.some((o) => Math.hypot(o.x - wk.x, o.y - wk.y) < 120)) return;
    const v = { kind, wk, x: wk.x, y: wk.y, speed: (kind === 'rider' ? 165 : 135) + this.R() * 35, honk: 0, hit: 0, puff: 0, bubbleDy: -30,
      im: sc.spr(kind + '_s', wk.x, wk.y), sh: sc.spr(kind === 'rider' ? 'shadow' : 'shadow_big', wk.x, wk.y, 0) };
    this.vehicles.push(v);
  }
  updateVehicles(dt) {
    const sc = this.sc, p = sc.player, w = this.w;
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i], wk = v.wk;
      wk.off = STREET[wk.edge.c].a / 4;                   // Thailand drives on the left
      let sp = v.speed;   // they do not stop for you, but they do queue behind each other
      for (const o of this.vehicles) { if (o === v) continue; const ox = o.x - v.x, oy = o.y - v.y, a = ox * wk.dx + oy * wk.dy; if (a > 0 && a < 46 && Math.abs(ox * wk.dy - oy * wk.dx) < 10) sp = Math.min(sp, o.speed * 0.8); }
      wk.step(sp * dt); wk.ease(dt, 9); v.x = wk.x; v.y = wk.y;
      const side = Math.abs(wk.dx) > Math.abs(wk.dy) * 0.8, X = Math.round(v.x), Y = Math.round(v.y);
      sc.setFrame(v.im, v.kind + (side ? '_s' : wk.dy > 0 ? '_f' : '_b')); v.im.setFlipX(side && wk.dx > 0).setPosition(X, Y + (Math.floor(sc.time.now / 90) % 2) * 0.5).setDepth(Y); v.sh.setPosition(X, Y).setDepth(Y - 0.5);
      v.puff += dt; if (v.puff > 0.12 && v.kind !== 'rider') { v.puff = 0; sc.particle('puff', v.x - wk.dx * 20, v.y - 5 - wk.dy * 12, { vx: -wk.dx * 12, vy: -6, life: 0.5, fade: 0.4, grow: 0.8, depth: Y - 1 }); }
      const dx = p.x - v.x, dy = p.y - v.y, ahead = dx * wk.dx + dy * wk.dy, lat = Math.abs(dx * wk.dy - dy * wk.dx), onRoad = w.at(p.x, p.y) === CLS.ROAD;
      v.honk -= dt; v.hit -= dt;
      if (onRoad && ahead > 10 && ahead < 95 && lat < 12 && v.honk <= 0) { v.honk = 1.4; sc.pop(v.kind === 'rider' ? 'MEEP!' : 'BEEP!', v.x + wk.dx * 14, v.y - 26); sc.ui.signal({ type: 'sfx', sfx: 'beep' }); }
      if (onRoad && v.hit <= 0 && Math.abs(ahead) < (v.kind === 'rider' ? 12 : 17) && lat < 8) { // on the asphalt you are fair game; on the pavement you are safe
        v.hit = 1.5; const s = (dx * wk.dy - dy * wk.dx) > 0 ? 1 : -1;
        sc.knock(wk.dy * s + wk.dx * 0.5, -wk.dx * s + wk.dy * 0.5, 230, 0.55); sc.burst('star', p.x, p.y - 18, 5, 46); sc.cameras.main.shake(140, 0.006);
        sc.bump(v.kind === 'tuktuk' ? 'tuk_tuk' : 'tuk_tuk', v.x, v.y);
      }
      if (Math.hypot(dx, dy) > 860) { v.im.destroy(); v.sh.destroy(); this.vehicles.splice(i, 1); }
    }
  }

  // ---------- phone zombies: they walk into you ----------
  spawnZombie(node) {
    const w = this.w, sc = this.sc, p = sc.player;
    if (!node) { const c = w.nodes.filter((n) => { const d = Math.hypot(n.x - p.x, n.y - p.y); return d > 240 && d < 520 && n.e.length; }); if (!c.length) return; node = c[(this.R() * c.length) | 0]; }
    const wk = new Walker(w, node, (e) => true, this.R, (this.R() - 0.5) * 12);
    const z = this.person('zombie' + ((this.R() * 4) | 0), wk.x, w.settle(wk.x, wk.y)); z.wk = wk; z.mode = 'walk'; z.cool = 0; z.lock = 0;
    this.zombies.push(z);
  }
  updateZombies(dt) {
    const sc = this.sc, p = sc.player, w = this.w, LINES = ['SORRY, LAMP POST', 'RECALCULATING', 'WHICH LEFT?', 'IT SAYS I AM HERE'];
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i], d = dist(z, p); let dx = 0, dy = 0, moving = true;
      z.cool -= dt;
      if (z.mode === 'walk' && z.cool <= 0 && d < 52) { z.mode = 'drift'; z.lock = 3.5; }
      if (z.mode === 'drift') { // not chasing you. Just somehow always heading exactly where you are.
        z.lock -= dt; dx = (p.x - z.x) / (d || 1); dy = (p.y - z.y) / (d || 1);
        const nx = z.x + dx * 40 * dt, ny = z.y + dy * 40 * dt; if (w.walkable(nx, ny)) { z.x = nx; z.y = ny; }
        if (d < 9) { z.mode = 'stunned'; z.lock = 1.3; z.cool = 5; sc.say(z, LINES[(Math.random() * LINES.length) | 0], 1.2); sc.knock(dx, dy, 120, 0.12); sc.burst('star', (z.x + p.x) / 2, p.y - 16, 3, 30); sc.bump('phone_zombie', z.x, z.y); }
        else if (z.lock <= 0 || d > 80) { z.mode = 'walk'; z.cool = 2.5; }
      } else if (z.mode === 'stunned') { z.lock -= dt; moving = false; if (z.lock <= 0) z.mode = 'walk'; }
      else {
        z.wk.step(30 * dt); const tx = z.wk.tx, ty = w.settle(z.wk.tx, z.wk.ty), dd = Math.hypot(tx - z.x, ty - z.y) || 1, sp = Math.min(dd, (dd > 12 ? 70 : 30) * dt);
        dx = (tx - z.x) / dd; dy = (ty - z.y) / dd; z.x += dx * sp; z.y += dy * sp;
      }
      this.draw(z, moving, dt, dx, dy);
      if (d > 640) { this.kill(z); this.zombies.splice(i, 1); }
    }
  }

  // ---------- the flag and the forty ----------
  makeGroup(node) {
    if (!node) return; const sc = this.sc, w = this.w, R = this.R;
    const wk = new Walker(w, node, (e) => e.c >= 2, R, 0);
    const g = { wk, trail: [], members: [], stop: 0, next: 8 + R() * 8, x: wk.x, y: wk.y, moved: 0 };
    const leader = this.person('leader', wk.x, wk.y); leader.flagIm = sc.spr('flag', wk.x, wk.y); leader.extra = [leader.flagIm]; g.leader = leader;
    for (let i = 0; i < 8; i++) { const m = this.person('tour' + (i % 4), wk.x, wk.y); m.side = (i % 2 ? 1 : -1) * (4 + R() * 3); m.lag = 16 + i * 10 + R() * 4; g.members.push(m); }
    for (let i = 0; i < 90; i++) g.trail.push({ x: wk.x, y: w.settle(wk.x, wk.y), dx: 0, dy: 1 });
    this.groups.push(g);
  }
  updateGroups(dt) {
    const sc = this.sc, p = sc.player, w = this.w; let inside = false, pushX = 0, pushY = 0;
    for (const g of this.groups) {
      if (dist(g, p) > 900) continue;                    // far away groups stand still until you come near
      const L = g.leader; let moving = false;
      if (g.stop > 0) { g.stop -= dt; if (g.stop <= 0) g.next = 10 + this.R() * 10; }
      else {
        g.next -= dt; if (g.next <= 0) { g.stop = 4.5; sc.say(L, this.line('tour_group', (this.R() * 9) | 0, 'THIS WAY PLEASE!'), 2.6); }
        g.wk.step(21 * dt); g.wk.ease(dt, 6); moving = true;
        const y = w.settle(g.wk.x, g.wk.y); g.moved += Math.hypot(g.wk.x - g.x, y - g.y); g.x = g.wk.x; g.y = y;
        while (g.moved >= 2) { g.moved -= 2; g.trail.unshift({ x: g.x, y: g.y, dx: g.wk.dx, dy: g.wk.dy }); g.trail.pop(); }
      }
      L.x = g.x; L.y = g.y; this.draw(L, moving, dt, g.wk.dx, g.wk.dy);
      L.flagIm.setPosition(Math.round(L.x + 5), Math.round(L.y - 12 - (g.stop > 0 ? 4 : 0))).setDepth(L.y + 0.2);
      for (const m of g.members) {
        const t = g.trail[Math.min(g.trail.length - 1, Math.round(m.lag / 2))];
        let tx = t.x + t.dy * m.side, ty = t.y - t.dx * m.side; if (!w.walkable(tx, ty)) { tx = t.x; ty = t.y; }
        const dd = Math.hypot(tx - m.x, ty - m.y), sp = Math.min(dd, 60 * dt), mv = dd > 0.6;
        const dx = dd ? (tx - m.x) / dd : 0, dy = dd ? (ty - m.y) / dd : 0; m.x += dx * sp; m.y += dy * sp;
        this.draw(m, mv, dt, dx, dy);
        if (g.stop > 0 && Math.random() < dt * 0.25) sc.particle('spark', m.x + (Math.random() - 0.5) * 6, m.y - 14, { life: 0.18, fade: 0.1, depth: TOP - 30 });
        if (Math.hypot(m.x - p.x, (m.y - p.y) * 1.3) < 7) { inside = true; pushX += t.dx; pushY += t.dy; }
      }
      if (Math.hypot(L.x - p.x, L.y - p.y) < 9) inside = true;
    }
    if (inside) { // wading through forty hats
      this.inGroup += dt;   // no extra slow-down here: the rules' speedFactor does it once
      const n = Math.hypot(pushX, pushY) || 1; sc.player.kx += pushX / n * 25 * dt * 7; sc.player.ky += pushY / n * 25 * dt * 7;
      this.groupT -= dt; if (this.groupT <= 0) { this.groupT = 14; sc.bump('tour_group', p.x, p.y); }   // one bump per wade, not one every three seconds
    } else { this.inGroup = 0; this.groupT = Math.min(this.groupT, 6); }
  }

  // ---------- take forty-seven ----------
  makeInfluencer(place, i) {
    const sc = this.sc, w = this.w;
    const st = w.nearestStreet(place.door[0], place.door[1], 40); if (!st) return;
    let dx = (st.x1 - st.x0) / st.len, dy = (st.y1 - st.y0) / st.len; if (i % 2) { dx = -dx; dy = -dy; }
    // find a stretch of street near the place where the whole shoot fits
    let base = null;
    for (const s of [26, -40, 60, -70, 90]) { const bx = place.door[0] + dx * s, by = place.door[1] + dy * s; let ok = true; for (let k = 0; k <= 50; k += 5) if (!w.walkable(bx + dx * k, by + dy * k)) ok = false; if (ok) { base = [bx, by]; break; } }
    if (!base) return;
    const P = (k, side) => ({ x: base[0] + dx * k + dy * (side || 0), y: base[1] + dy * k - dx * (side || 0) });
    const light = P(0), A = P(48), B = P(13); let fr = P(4, 10); if (!w.walkable(fr.x, fr.y)) fr = P(4, -10);
    const k = (this.R() * 3) | 0, k2 = (this.R() * 3) | 0;
    const inf = this.person('influencer' + k, A.x, A.y); inf.bubbleDy = -30;
    const friend = this.person('friend' + k2, fr.x, fr.y); friend.face = dy > 0.5 ? 'b' : 'f'; this.draw(friend, false, 0, 0, 0);
    const lightIm = sc.spr('ring_on', light.x, light.y);
    const solids = [{ x: light.x, y: light.y, r: 5 }, { x: fr.x, y: fr.y, r: 6 }, { x: A.x, y: A.y, r: 6 }]; solids.forEach((s) => sc.solids.add(s));
    const o = { look: this.looks[k].star, inf, A, B, light, dx, dy, state: 'pose', t: 0, take: 47, solid: solids[2], lightIm, cool: 0, place: place.id, x: A.x, y: A.y };
    sc.interactables.add({ x: fr.x, y: fr.y, r: 16, h: 30, label: 'Say hi', use: () => sc.say(friend, ['I JUST HOLD THE THING', 'THREE HOURS NOW', 'SEND HELP'][(Math.random() * 3) | 0], 1.8) });
    this.influencers.push(o);
  }
  updateInfluencers(dt) {
    const sc = this.sc, p = sc.player;
    for (const o of this.influencers) {
      const f = o.inf; if (dist(f, p) > 500) continue;
      o.t += dt; o.cool -= dt; let moving = false, mx = 0, my = 0;
      const go = (to, sp) => { const d = Math.hypot(to.x - f.x, to.y - f.y); if (d < 1) return true; mx = (to.x - f.x) / d; my = (to.y - f.y) / d; f.x += mx * Math.min(d, sp * dt); f.y += my * Math.min(d, sp * dt); moving = true; return false; };
      if (o.state === 'pose') { if (o.t > 1.3) { o.state = 'walk'; o.t = 0; sc.say(f, this.line('influencer', o.take, 'HI GUYS!'), 1.8); } }
      else if (o.state === 'walk') {
        if (go(o.B, 26)) { o.state = 'check'; o.t = 0; }
        if (Math.random() < dt * 3) sc.particle('spark', f.x + (Math.random() - 0.5) * 16, f.y - 8 - Math.random() * 16, { life: 0.25, fade: 0.15, depth: TOP - 30 });
        // are you in the shot?
        const ax = o.A.x - o.light.x, ay = o.A.y - o.light.y, l2 = ax * ax + ay * ay; let t = ((p.x - o.light.x) * ax + (p.y - o.light.y) * ay) / l2; t = Math.max(0, Math.min(1, t));
        if (o.cool <= 0 && Math.hypot(p.x - o.light.x - ax * t, p.y - o.light.y - ay * t) < 9 && dist(f, p) > 7) {
          o.cool = 6; o.take++; o.state = 'back'; o.t = 0; sc.say(f, 'CUT!', 1.4, 'coral'); sc.bump('influencer', f.x, f.y, o.look);
        }
      } else if (o.state === 'check') { if (o.t > 1.5) { o.take++; o.state = 'back'; o.t = 0; sc.say(f, 'TAKE ' + o.take, 1.3); } }
      else if (o.state === 'back') { if (go(o.A, 52)) { o.state = 'pose'; o.t = 0; f.face = o.dy < -0.5 ? 'f' : o.dy > 0.5 ? 'b' : 's'; f.flip = o.dx > 0; } }
      o.solid.x = f.x; o.solid.y = f.y; o.x = f.x; o.y = f.y;
      this.draw(f, moving, dt, mx, my);
      if (!moving && o.state !== 'back') { f.face = Math.abs(o.dx) > Math.abs(o.dy) ? 's' : (o.dy > 0 ? 'b' : 'f'); f.flip = o.dx > 0; this.draw(f, false, 0, 0, 0); }
      sc.setFrame(o.lightIm, o.state === 'walk' || Math.floor(sc.time.now / 400) % 2 ? 'ring_on' : 'ring_off');
    }
  }

  line(type, n, fallback) { const l = this.lines[type] || []; return l.length ? l[n % l.length].slice(0, 44) : fallback; }

  // The man who has been coming here twenty years: always seated, always mid-sentence. Walk too close and he starts.
  makeOldMan(x, y) {
    const sc = this.sc, w = this.w; y = w.settle(x, y);
    const m = this.person('oldman', x, y); this.draw(m, false, 0, 0, 0); sc.spr('table', x + 11, y + 1); sc.spr('stool0', x + 1, y + 2, y - 1);
    let t = 0, cool = 0;
    sc.actors.add({ update: (dt) => {
      t += dt; cool -= dt; const d = dist(m, sc.player);
      if (t > 3.2 && d < 110) { t = 0; sc.say(m, this.line('twenty_years', (Math.random() * 9) | 0, '...'), 2.4); }
      if (d < 17 && cool <= 0) { cool = 9; sc.bump('twenty_years', x, y); }
    } });
  }

  // Elephant trousers: he finds you once a run, and only once.
  updateSeller(dt) {
    const sc = this.sc, p = sc.player, w = this.w;
    if (!this.seller) {
      if (this.sellerDone) return; this.sellerT -= dt; if (this.sellerT > 0) return;
      // he steps out from somewhere with a clear walk to you, so he always arrives
      let spot = null;
      for (let k = 0; k < 24 && !spot; k++) { const a = this.R() * Math.PI * 2, r = 100 + this.R() * 60, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r * 0.7; let ok = true; for (let t = 0; t <= 1; t += 0.05) if (!w.walkable(p.x + (x - p.x) * t, p.y + (y - p.y) * t)) { ok = false; break; } if (ok) spot = [x, y]; }
      if (!spot) { this.sellerT = 3; return; }
      const s = this.person('seller', spot[0], spot[1]); s.mode = 'come'; s.t2 = 0; this.seller = s; this.sellerDone = true;
      return;
    }
    const s = this.seller, d = dist(s, p); let dx = 0, dy = 0; s.t2 += dt;
    if (s.mode === 'come') {
      dx = (p.x - s.x) / (d || 1); dy = (p.y - s.y) / (d || 1); const nx = s.x + dx * 70 * dt, ny = s.y + dy * 70 * dt;
      if (w.walkable(nx, ny)) { s.x = nx; s.y = ny; } else if (w.walkable(nx, s.y)) s.x = nx; else if (w.walkable(s.x, ny)) s.y = ny;
      if (Math.floor(s.t2 / 2.5) !== Math.floor((s.t2 - dt) / 2.5)) sc.say(s, this.line('trouser_seller', Math.floor(s.t2 / 2.5), 'ELEPHANT TROUSERS!'), 2);
      if (d < 11) { s.mode = 'sold'; s.t2 = 0; sc.bump('trouser_seller', s.x, s.y); }
      else if (s.t2 > 30) { s.mode = 'go'; s.t2 = 0; }
    } else if (s.mode === 'sold') { if (s.t2 > 0.9 && !s.said && (sc.view.flags || []).includes('has_elephant_trousers')) { s.said = true; sc.say(s, this.line('trouser_seller_after', 0, 'NICE TROUSERS'), 2.2); }   // the vendor gets the last word
      if (s.t2 > 3.2) { s.mode = 'go'; s.t2 = 0; } }
    else { dx = -(p.x - s.x) / (d || 1); dy = -(p.y - s.y) / (d || 1); const nx = s.x + dx * 60 * dt, ny = s.y + dy * 60 * dt; if (w.walkable(nx, ny)) { s.x = nx; s.y = ny; } if (s.t2 > 9 || d > 420) { this.kill(s); this.seller = null; return; } }
    this.draw(s, s.mode !== 'sold', dt, dx, dy);
  }

  // People going about their day. Not hazards, never a joke: they walk past and that is all.
  updateAmbient(dt) {
    const sc = this.sc, p = sc.player, w = this.w;
    if (this.ambient.length < 12 && this.R() < dt * 2) {
      const c = w.nodes.filter((n) => { const d = Math.hypot(n.x - p.x, n.y - p.y); return d > 200 && d < 460; });
      if (c.length) { const n = c[(this.R() * c.length) | 0], kind = ['porter', 'auntie', 'local0', 'local1', 'local2', 'local0', 'auntie'][(this.R() * 7) | 0];
        const wk = new Walker(w, n, (e) => e.c >= 1, this.R, (this.R() - 0.5) * 22), a = this.person(kind, wk.x, w.settle(wk.x, wk.y)); a.wk = wk; a.speed = kind === 'porter' ? 44 : 30 + this.R() * 14;
        if (kind === 'auntie') { a.par = sc.spr('parasol', a.x, a.y); a.extra = [a.par]; }
        this.ambient.push(a); }
    }
    for (let i = this.ambient.length - 1; i >= 0; i--) {
      const a = this.ambient[i]; a.wk.step(a.speed * dt);
      const tx = a.wk.tx, ty = w.settle(a.wk.tx, a.wk.ty), dd = Math.hypot(tx - a.x, ty - a.y) || 1, sp = Math.min(dd, (dd > 14 ? 80 : a.speed) * dt), dx = (tx - a.x) / dd, dy = (ty - a.y) / dd;
      a.x += dx * sp; a.y += dy * sp; this.draw(a, true, dt, dx, dy);
      if (a.par) a.par.setPosition(Math.round(a.x + 3), Math.round(a.y)).setDepth(a.y + 0.3);
      if (dist(a, p) > 600) { this.kill(a); this.ambient.splice(i, 1); }
    }
  }

  makeTankTop(x, y) {
    const sc = this.sc, w = this.w; y = w.settle(x, y);
    const t = this.person('tank', x, y); this.draw(t, false, 0, 0, 0); let st = 0;
    sc.solids.add({ x, y, r: 5 });
    sc.actors.add({ update: (dt) => { st += dt; if (st > 1.1) { st = 0; sc.particle('drip', x - 5 + Math.random() * 10, y - 22, { vy: 10, g: 50, life: 0.5, fade: 0.2, depth: TOP - 30 }); if (Math.random() < 0.25 && dist(t, sc.player) < 120) sc.say(t, this.line('tank_top', (Math.random() * 9) | 0, '?'), 2); } } });
    sc.interactables.add({ x, y, r: 18, h: 32, label: 'Talk', use: () => { const t = sc.quest.byId.get('wat-traimit'); if (!(t && sc.quest.open(t))) sc.bump('tank_top', x, y); } });   // the gate scene is his now; the old bump only if the scene is not on offer
  }

  // a staged corner for screenshots and for tuning: one of everything near the player (?demo=1)
  demo() {
    const p = this.sc.player, n = this.nearNode(p.x + 60, p.y, (n) => n.e.length > 0), v = this.nearNode(p.x, p.y, (n) => n.e.some((e) => e.veh));
    this.spawnZombie(n); this.spawnZombie(this.nearNode(p.x - 80, p.y + 40)); if (v) { this.spawnVehicle('tuktuk', v); this.spawnVehicle('rider', v); }
    this.makeGroup(this.nearNode(p.x - 40, p.y - 60, (n) => n.e.some((e) => e.c >= 2)));
  }

  update(dt) {
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnT = 0.5;
      if (this.vehicles.length < 10) { const n = (k) => this.vehicles.filter((v) => v.kind === k).length;   // Bangkok traffic: a mix, not a road full of tuk-tuks
        this.spawnVehicle(n('tuktuk') < 3 ? 'tuktuk' : n('taxi0') < 2 ? 'taxi0' : n('taxi1') < 2 ? 'taxi1' : 'rider'); }
      if (this.zombies.length < 9) this.spawnZombie();
    }
    this.updateVehicles(dt); this.updateZombies(dt); this.updateGroups(dt); this.updateInfluencers(dt); this.updateSeller(dt); this.updateAmbient(dt);
  }
}
