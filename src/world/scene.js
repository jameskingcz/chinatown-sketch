// The Phaser scene: camera, player, input, the tick that feeds the rules. No rules live here.
import { Chunks } from './chunks.js';
import { buildAtlas, bubbleTexture } from './sprites.js';
import { CLS, STREET } from './mapdata.js';
import { S as TEX } from './vec.js';
const K = 1 / TEX;   // sprites are drawn at TEX texture pixels per world pixel
import { api, makeFacts, sunForWorld } from './adapter.js';
import { Props } from './props.js';
import { Life } from './life.js';
import { Quest } from './quest.js';
import { stepAllowed } from './route.js';
import { walkerParts, signOver, fadeTo, easeAlpha } from './cover.js';
const Phaser = window.Phaser;

export const SPEED = 66;             // world pixels a second (33 real-map metres): slow enough that a leg of the walk feels like a walk (route loop; was 112)
export const KERB_PUSH = 0.5;        // seconds of pushing against a kerb with the stick or keys before the foot steps off it
const DEPTH_TOP = 400000;

export class WorldScene extends Phaser.Scene {
  constructor() { super('world'); }
  init(data) { this.world = data.world; this.ui = data.ui; this.opts = data.opts || {}; }

  create() {
    const w = this.world;
    this.K = K; this.atlas = buildAtlas(this, this.opts.seedNum);
    this.facts = makeFacts(w);
    this.chunks = new Chunks(this, w);
    this.actors = new Set();          // anything with update(dt)
    this.interactables = new Set();   // { x, y, r, label, use() }
    this.solids = new Set();          // { x, y, r } things the player cannot walk through
    this.fxList = [];
    this.signs = new Set();           // the street's own signs (plates, blades, boards, place signs, name labels): they fade while they stand over the walker (cover.js)
    this.neon = false; this.rain = false; this.veh = { near: false, hit: false, by: null }; this.snaps = []; this.carrying = 0; this.paused = true; this.acc = { t: 0, moved: 0 }; this.streetName = '';
    this.player = this.makePlayer(this.opts.x || w.map.start[0], this.opts.y || w.map.start[1]);
    this.props = new Props(this);
    this.life = new Life(this);
    this.kerbPass = 0; this.quest = new Quest(this); this.baseZoom = this.opts.zoom || 4; this.zoomK = 1; this.focus = null; this.lost = null;
    const cam = this.cameras.main; cam.setBounds(0, 0, w.W, w.H); cam.setZoom(this.opts.zoom || 4); this.K = K;
    this.camPos = { x: this.player.x, y: this.player.y };
    this.dusk = this.add.rectangle(0, 0, 4000, 4000, 0x2a1650).setOrigin(0).setScrollFactor(0).setDepth(DEPTH_TOP).setAlpha(0);
    this.rainTint = this.add.rectangle(0, 0, 4000, 4000, 0x24415e).setOrigin(0).setScrollFactor(0).setDepth(DEPTH_TOP + 1).setAlpha(0);
    this.prompt = this.add.image(0, 0, 'atlas', 'arrow').setDepth(DEPTH_TOP + 50).setVisible(false);
    this.keys = this.input.keyboard.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,E,ENTER,M,B,ESC', false);   // no capture: buttons on cards keep their own Enter and Space
    this.input.keyboard.on('keydown', (e) => {
      if (e.repeat) return;
      if (this.paused || this.ui.blocking()) return;   // the UI listens for its own keys
      if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') this.interact();
    });
    this.portrait = matchMedia('(orientation: portrait) and (pointer: coarse)');
    addEventListener('blur', () => this.input.keyboard.resetKeys());
    this.applyView(api.view(), true);
    this.follow(1, true);
    this.chunks.update(this.viewRect(), true);
  }

  spr(frame, x, y, depth) {
    const im = this.add.image(x, y, 'atlas', frame), o = this.atlas.origins[frame] || [0.5, 1];
    im.setOrigin(o[0], o[1]).setScale(K).setDepth(depth === undefined ? y : depth); return im;
  }
  // ---------- nothing covers the walker: the street's signs step back (cover.js) ----------
  sign(im, kind) { im.signKind = kind; this.signs.add(im); return im; }
  signBox(im) { const l = im.x - im.displayWidth * im.originX, t = im.y - im.displayHeight * im.originY; return { l, t, r: l + im.displayWidth, b: t + im.displayHeight, depth: im.depth }; }
  fadeSigns(dt) {
    const p = this.player, me = walkerParts(Math.round(p.x), Math.round(p.y)), off = !!this.opts.noFade;
    for (const im of this.signs) {
      if (!im.scene) { this.signs.delete(im); continue; }                    // its chunk has gone
      const to = off || !im.visible || Math.abs(im.x - p.x) > 160 || Math.abs(im.y - p.y) > 160 ? 1 : fadeTo(this.signBox(im), me, im.signKind);
      if (im.alpha !== to) im.setAlpha(im.visible ? easeAlpha(im.alpha, to, dt) : to);
    }
  }
  // For the scripted player's watcher: every sign drawn over the walker's body or marker right now, and how solid it is.
  signsOver() {
    const p = this.player, me = walkerParts(Math.round(p.x), Math.round(p.y)), out = [];
    for (const im of this.signs) { if (!im.scene || !im.visible) continue; const part = signOver(this.signBox(im), me); if (part) out.push({ kind: im.signKind, part, alpha: Math.round(im.alpha * 100) / 100 }); }
    return out;
  }
  setFrame(im, frame) { if (im.frame.name !== frame) { im.setFrame(frame); const o = this.atlas.origins[frame] || [0.5, 1]; im.setOrigin(o[0], o[1]); } }
  viewRect() { const c = this.cameras.main, w = c.width / c.zoom, h = c.height / c.zoom; return { x: this.camPos.x - w / 2, y: this.camPos.y - h / 2, width: w, height: h }; }
  setZoom(z) { this.baseZoom = z; this.cameras.main.setZoom(z * this.zoomK); }

  // ---------- small effects ----------
  pop(text, x, y, style) { // words that float up and fade
    const im = this.add.image(Math.round(x), Math.round(y), bubbleTexture(this, text, style || 'pop')).setOrigin(0.5, 1).setScale(K).setDepth(DEPTH_TOP + 20);
    this.fxList.push({ im, vx: 0, vy: -16, g: 0, life: 1.3, t: 0, fade: 0.5, pop: true });
  }
  say(owner, text, secs, style) { // a speech bubble that follows something with x and y
    if (owner.bubble) owner.bubble.im.destroy();
    const im = this.add.image(0, 0, bubbleTexture(this, text, style)).setOrigin(0.5, 1).setScale(K).setDepth(DEPTH_TOP + 10);
    owner.bubble = { im, t: secs || 1.6, dy: owner.bubbleDy || -26 }; this.bubbles = this.bubbles || new Set(); this.bubbles.add(owner);
  }
  particle(frame, x, y, o) {
    const im = this.spr(frame, x, y, o.depth === undefined ? y + 2 : o.depth);
    this.fxList.push({ im, vx: o.vx || 0, vy: o.vy || 0, g: o.g || 0, life: o.life || 0.6, t: 0, fade: o.fade === undefined ? 0.3 : o.fade, grow: o.grow, floor: o.floor, onEnd: o.onEnd });
    return im;
  }
  burst(frame, x, y, n, sp) { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2; this.particle(frame, x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.6 - sp * 0.5, g: sp * 2, life: 0.5 + Math.random() * 0.3, depth: DEPTH_TOP - 10 }); } }
  updateFx(dt) {
    for (let i = this.fxList.length - 1; i >= 0; i--) {
      const f = this.fxList[i]; f.t += dt; f.vy += f.g * dt; f.im.x += f.vx * dt; f.im.y += f.vy * dt;
      if (f.floor !== undefined && f.im.y >= f.floor) { f.t = f.life; }
      const left = f.life - f.t; if (f.fade && left < f.fade) f.im.setAlpha(Math.max(0, left / f.fade));
      if (f.grow) f.im.setScale(K * (1 + f.t * f.grow));
      if (f.pop) f.im.setScale(K * (f.t < 0.12 ? 0.6 + f.t * 6 : f.t < 0.22 ? 1.32 - (f.t - 0.12) * 3.2 : 1));   // score pops land with a bounce
      if (f.t >= f.life) { if (f.onEnd) f.onEnd(f.im.x, f.im.y); f.im.destroy(); this.fxList.splice(i, 1); }
    }
    if (this.bubbles) for (const o of [...this.bubbles]) {
      const b = o.bubble; if (!b) { this.bubbles.delete(o); continue; }
      b.t -= dt; b.im.setPosition(Math.round(o.x), Math.round(o.y + b.dy));
      if (b.t <= 0 || o.dead) { b.im.destroy(); o.bubble = null; this.bubbles.delete(o); }
    }
  }

  // ---------- the player ----------
  makePlayer(x, y) {
    const p = { x, y, face: 'f', flip: false, walkT: 0, stun: 0, kx: 0, ky: 0, slow: 1, slowT: 0, moving: false, bubbleDy: -30, zombie: false };
    p.shadow = this.spr('shadow', x, y, 0); p.im = this.spr('player_f0', x, y);
    p.ghost = this.spr('player_f0', x, y, DEPTH_TOP - 8).setAlpha(0.45);   /* the same picture again above everything: whatever stands in front, the player shows through */
    p.arrow = this.spr('arrow', x, y - 30, DEPTH_TOP - 5);
    return p;
  }
  walkSpeed() { return SPEED * ((this.view && this.view.speedFactor) || 1) * this.player.slow; }
  // The kerb hold: from the pavement, the asphalt of a road with vehicles is closed unless the player has asked for it (the Cross
  // prompt, half a second of pushing against the kerb, or "Walk round in the road"). Once on the road you move freely, and the traffic is real.
  kerbOpen() { const wk = this.quest && this.quest.walk; return this.kerbPass > 0 || !!(wk && wk.active && wk.cross); }
  canStep(x, y) { const r = this.quest.router, p = this.player; return stepAllowed(r.kindAt(p.x, p.y), r.kindAt(x, y), this.kerbOpen()); }
  canStand(x, y) {
    const w = this.world;
    if (!(w.walkable(x - 3, y) && w.walkable(x + 3, y) && w.walkable(x, y - 2) && w.walkable(x, y + 1))) return false;
    for (const s of this.solids) { const dx = x - s.x, dy = (y - s.y) * 1.4; if (dx * dx + dy * dy < s.r * s.r) return false; }
    return true;
  }
  movePlayer(dx, dy) {
    const p = this.player; if (!dx && !dy) return 0;
    const tryMove = (mx, my) => { if (this.canStand(p.x + mx, p.y + my) && this.canStep(p.x + mx, p.y + my)) { p.x += mx; p.y += my; return true; } return false; };
    if (tryMove(dx, dy)) return Math.hypot(dx, dy);
    // slide: along either axis, then along angled walls
    const len = Math.hypot(dx, dy);
    for (const a of [0.5, -0.5, 1.0, -1.0, 1.35, -1.35]) {
      const c = Math.cos(a), s = Math.sin(a), k = Math.cos(a) * 0.9 + 0.1, mx = (dx * c - dy * s) * k, my = (dx * s + dy * c) * k;
      if (tryMove(mx, my)) return len * k;
    }
    if (dx && tryMove(dx, 0)) return Math.abs(dx);
    if (dy && tryMove(0, dy)) return Math.abs(dy);
    return 0;
  }
  knock(nx, ny, power, stun) { const p = this.player; p.kx = nx * power; p.ky = ny * power; p.stun = Math.max(p.stun, stun || 0); }
  slowDown(factor, secs) { const p = this.player; p.slow = Math.min(p.slow, factor); p.slowT = Math.max(p.slowT, secs); }
  unstick() { // if something has left the player inside a wall or a solid, put them back on the street
    const p = this.player; if (this.canStand(p.x, p.y)) return;
    for (let r = 2; r < 60; r += 2) for (let a = 0; a < 8; a++) { const x = p.x + Math.cos(a * Math.PI / 4) * r, y = p.y + Math.sin(a * Math.PI / 4) * r; if (this.canStand(x, y)) { p.x = x; p.y = y; return; } }
  }
  teleport(x, y) { const p = this.player; p.x = x; p.y = y; this.unstick(); this.camPos.x = p.x; this.camPos.y = p.y; this.follow(1, true); this.chunks.update(this.viewRect(), true); }

  updatePlayer(dt, inp) {
    const p = this.player, v = this.view || {};
    if (p.slowT > 0) { p.slowT -= dt; if (p.slowT <= 0) p.slow = 1; }
    let ix = inp.x, iy = inp.y;
    if (p.stun > 0) { p.stun -= dt; ix = iy = 0; }
    const sp = SPEED * (v.speedFactor || 1) * p.slow;
    // the stick or the keys against a kerb: nothing for half a second, then the foot steps off (a stray push never does)
    if (this.kerbPass > 0) this.kerbPass -= dt;
    if (inp.hand && (ix || iy)) { const r = this.quest.router, d = Math.hypot(ix, iy) || 1; let push = false;
      if (r.kindAt(p.x, p.y) < 3) for (const k of [5, 9]) if (r.kindAt(p.x + ix / d * k, p.y + iy / d * k) >= 3 && this.canStand(p.x + ix / d * k, p.y + iy / d * k)) push = true;
      this.pushT = push ? (this.pushT || 0) + dt : 0; if (this.pushT >= KERB_PUSH) this.kerbPass = Math.max(this.kerbPass || 0, 0.4); } else this.pushT = 0;
    const moved = this.movePlayer((ix * sp + p.kx) * dt, (iy * sp + p.ky) * dt);
    const decay = Math.exp(-dt * 7); p.kx *= decay; p.ky *= decay; if (Math.abs(p.kx) + Math.abs(p.ky) < 4) p.kx = p.ky = 0;
    p.moving = (ix || iy) && moved > 0.01;
    if (ix || iy) { if (Math.abs(ix) > Math.abs(iy) * 1.1) { p.face = 's'; p.flip = ix < 0; } else p.face = iy < 0 ? 'b' : 'f'; }
    if (p.moving) { p.walkT += dt * (0.6 + 0.4 * Math.hypot(ix, iy)); this.acc.moved += moved; } else p.walkT = 0;
    const pose = p.moving ? 1 + (Math.floor(p.walkT * 7.5) % 2) : 0;
    const X = Math.round(p.x), Y = Math.round(p.y);
    this.setFrame(p.im, `player_${p.face}${pose}`); if (p.hop > 0) p.hop -= dt; const hop = p.hop > 0 ? Math.sin((0.3 - p.hop) / 0.3 * Math.PI) * 5 : 0;   // a little jump for a pick-up
    p.im.setFlipX(p.face === 's' && p.flip).setPosition(X, Y - hop).setDepth(Y);
    if (p.stun > 0) p.im.setAngle(p.stun * 720); else p.im.setAngle(0);                                   // a clipped player spins
    const sq = p.moving ? Math.sin(p.walkT * 15) * 0.06 : 0; p.im.setScale(K * (1 - sq) * (p.flipK || 1), K * (1 + sq));   // a little squash and bounce
    this.setFrame(p.ghost, p.im.frame.name); p.ghost.setFlipX(p.im.flipX).setPosition(p.im.x, p.im.y).setScale(p.im.scaleX, p.im.scaleY).setAngle(p.im.angle);
    p.shadow.setPosition(X, Y).setDepth(Y - 0.5);
    p.arrow.setPosition(X, Y - 29 + Math.round(Math.sin(this.time.now / 160) * 1.5));
  }

  // Version 7: the camera stays at street level on the walker, who stands a little behind the middle of the screen so more
  // pavement shows ahead in the direction of travel (an eighth of the half-width; less up and down, where a phone has little room). The lead eases in, so a corner does not jerk.
  follow(k, snap) {
    const cam = this.cameras.main, p = this.player, inp = this.lastInput || { x: 0, y: 0 };
    const vw = cam.width / cam.zoom / 2, vh = cam.height / cam.zoom / 2, W = this.world.W, H = this.world.H;
    const L = this.lead || (this.lead = { x: 0, y: 0 }), il = Math.hypot(inp.x, inp.y), e = snap ? 1 : Math.min(1, k * 0.35);
    if (il > 0.05) { L.x += (inp.x / il * vw * 0.12 - L.x) * e; L.y += (inp.y / il * vh * 0.08 - L.y) * e; }   // standing still keeps the last look ahead
    const f = this.focus, tx = f ? f.x : p.x + L.x, ty = f ? f.y : p.y - 16 + L.y;   // the walker stands a little below the middle: the top row is taller than the message band is often there   // a close-up scene (or the opening look at the first marker) holds the camera
    if (f && f.snap && !f.done) { f.done = true; snap = true; }
    this.camPos.x += (tx - this.camPos.x) * (snap ? 1 : k); this.camPos.y += (ty - this.camPos.y) * (snap ? 1 : k);
    this.camPos.x = Math.max(vw, Math.min(W - vw, this.camPos.x)); this.camPos.y = Math.max(vh, Math.min(H - vh, this.camPos.y));
    cam.centerOn(this.camPos.x, this.camPos.y);
  }
  // Where the walker is on screen, in CSS pixels: { l, t, r, b } (the body and the little arrow over the head). The screen keeps
  // every message, chip and prompt clear of this box (questhud.js), and the scripted player measures it.
  playerBox() {
    const cam = this.cameras.main, k = this.game.scale.zoom || 1, z = cam.zoom * k, p = this.player, sx = (p.x - this.camPos.x) * z + cam.width * k / 2, sy = (p.y - this.camPos.y) * z + cam.height * k / 2;
    return { l: sx - 11 * z, t: sy - 36 * z, r: sx + 11 * z, b: sy + 2 * z, x: sx, y: sy, z };   // the sprite is 22 by 30 world pixels, feet at the bottom; the arrow floats 6 above
  }

  interact() {
    if (this.paused || this.ui.blocking()) return;
    if (this.ui.hideTeach) this.ui.hideTeach();   // pressing the prompt: the teach line has done its job
    if (this.quest.interact()) return;   // look closer where you stand, or take the next hop of a walk
    const it = this.nearest; if (it) it.use(); else this.ui.signal({ type: 'gesture' });
  }
  dash() { if (this.paused || this.ui.blocking()) return; if (this.ui.hideTeach) this.ui.hideTeach(); this.quest.dash(); }
  findNearest() {
    const p = this.player; let best = null, bd = 1e9;
    for (const it of this.interactables) { if (it.placeId && (this.quest.byId.has(it.placeId) || this.quest.owned.has(it.placeId))) continue;   // a place with dishes or a scene is the quest's to open (no old "Eat here?" once you have eaten there)
      const d = Math.hypot(it.x - p.x, (it.y - p.y)); if (d < (it.r || 20) && d < bd) { bd = d; best = it; } }
    if (best !== this.nearest) {
      this.nearest = best;
      if (best && !this.quest.at) { this.prompt.setTexture(bubbleTexture(this, best.label, 'label')).setOrigin(0.5, 1).setScale(K).setVisible(true); } else this.prompt.setVisible(false);
    }
    if (this.hidePrompt > 0 || this.quest.at) { this.hidePrompt -= 1 / 60; this.prompt.setVisible(false); } else if (best) this.prompt.setVisible(true);
    if (best) this.prompt.setPosition(Math.round(best.x), Math.round(best.y - (best.h || 22) + Math.sin(this.time.now / 200)));
  }

  rainFall(dt) { // the downpour: streaks across the whole view
    const c = this.viewRect(); this.rainT = (this.rainT || 0) + dt;
    while (this.rainT > 0.012) { this.rainT -= 0.012; const x = c.x + Math.random() * (c.width + 40), y = c.y - 6 + Math.random() * c.height; this.particle('drip', x, y, { vx: -40, vy: 260, life: 0.22, fade: 0.08, depth: DEPTH_TOP + 2 }); }
  }
  // A picture of a funny moment for the end postcard (see src/ui/end/SEAM.md): the world canvas at its native size,
  // no HUD (the HUD is DOM), taken one frame after the event so the reaction is in it. At most six, one per kind.
  capture(kind) {
    this.time.delayedCall(60, () => {
      const cam = this.cameras.main;
      this.game.renderer.snapshotArea(0, 0, cam.width, cam.height, (img) => {
        const c = document.createElement('canvas'); c.width = 480; c.height = Math.round(480 * cam.height / cam.width);
        try { const x = c.getContext('2d'); x.drawImage(img, 0, 0, c.width, c.height); } catch (e) { return; }
        const i = this.snaps.findIndex((q) => q.kind === kind); if (i >= 0) this.snaps.splice(i, 1);
        this.snaps.push({ image: c, kind, minute: this.view ? this.view.minute : 0 }); while (this.snaps.length > 6) this.snaps.shift();
      });
    });
  }

  // ---------- rules: what the world reports and what it is told ----------
  applyView(v, force) {
    this.view = v;
    const sun = sunForWorld(v.sun), key = Math.floor(v.minute / 8);
    this.sun = sun; this.chunks.setSun(sun, sun.up ? key : -5);
    const d = Math.max(0, Math.min(1, (v.minute - 16.6 * 60) / 75)); this.dusk.setAlpha(d * 0.46);
    if (v.neon !== this.neon || force) { this.neon = !!v.neon; this.props.setNeon(this.neon); }
    this.rain = v.weather === 'rain'; this.rainTint.setAlpha(this.rain ? 0.2 : 0);
    if (v.music) this.ui.signal({ type: 'mood', music: v.music });
    this.ui.setView(v, { street: this.streetName });
  }
  handle(h) {
    if (h.type === 'card') { try { this.ui.showCard(h.card); } catch (err) { console.warn('card failed to show:', err); api.closeCard(); } }
    else if (h.type === 'toast') { this.ui.toast(h.text); if (h.sfx) this.ui.signal({ type: 'sfx', sfx: h.sfx }); }
    else if (h.type === 'blocked') { this.capture('zombie'); this.ui.toast(h.text); this.ui.signal({ type: 'sfx', sfx: h.sfx || 'bump' }); this.player.stun = 0.5; this.burst('star', this.player.x, this.player.y - 20, 4, 40); }
    else if (h.type === 'nap') { this.capture('nap'); this.ui.nap(h); this.ui.signal({ type: 'sfx', sfx: 'nope' }); }
    else if (h.type === 'end') { this.endDay(); }
    else if (h.type === 'stamp') this.ui.stamped(h);                                   // the strip (or, for a side order, the old bingo stamp)
    else if (h.type === 'win') this.ui.showWin(h, () => this.endDay());                // send the postcard now, or keep eating
    else if (h.type === 'health') { this.whyKey = h.why; this.ui.health(h); if (h.change < 0) this.ui.teach('health'); if (h.why === 'knock' && h.change < 0) { this.cameras.main.shake(160, 0.007); this.ui.signal({ type: 'sfx', sfx: 'bump' }); this.burst('star', this.player.x, this.player.y - 20, 4, 40); } else if (h.change >= 5) this.burst('heart', this.player.x, this.player.y - 20, 3, 30); }
    else if (h.type === 'score') this.ui.scored(h.change, this.whyKey || (h.change < 0 ? this.drainWhy : 'shade'));   // the number moves: the change floats beside it with its reason. A point lost with no news of its own is the bar's share of the score: the sun, or thirst (version 7)
    else if (h.type === 'warning') { if (!(this.hitLineAt && this.time.now - this.hitLineAt < 6000)) this.ui.toast(h.text, null, true); this.ui.signal({ type: 'sfx', sfx: h.sfx || 'beep' }); this.quest.horn(); }   // a horn just after a hit beeps but keeps the hit's line up   // the horn's line: always before a hit can count. After a dash the walker stops in the road: back, or on?
    else if (h.type === 'hit') { this.whyKey = 'hit'; this.vehicleHit(h); }
    else if (h.type === 'five' || h.type === 'late') { this.whyKey = h.type; this.ui.toast(h.text); this.ui.signal({ type: 'sfx', sfx: h.type === 'five' ? 'star' : 'uhoh' }); }
    else if (h.type === 'lose') this.lost = h;                                         // the end follows in the same list
    else if (h.type === 'scene') this.quest.show(h.scene, this.player.x, this.player.y - 12);   // the rules opened the kerb scene
    else if (h.type === 'weather') { this.rain = h.weather === 'rain'; this.ui.signal({ type: 'sfx', sfx: 'splash' }); }
    else if (h.type === 'neon') { this.ui.signal(h); this.capture('neon'); }
    else if (h.type === 'mood') this.ui.signal(h);
  }
  endDay() { // the day is over (18:30, the postcard sent early, or lost): wait for any panel to close, then the end screen
    if (this.ending) return; this.ending = true; const lost = this.lost;
    const go = () => { this.paused = true; this.ui.end(api.finish()); };
    if (lost) this.ui.loseBeat(lost.why, () => lost.text || api.finish().headline || '', go); else this.ui.after(go);   // the ending line with the sticker (finish() gives the same summary when asked twice)
  }
  popFx(e, x, y) { // score pop-ups: what a moment gave or cost, floating up from the player
    if (!e) return; const p = this.player; x = x === undefined ? p.x : x; y = y === undefined ? p.y - 30 : y;
    if (e.memories > 0 || e.health > 0) { this.burst('star', x, y + 8, 4, 36); p.hop = 0.3; }   // the numbers are the score's now (the float by the score pill); the street only hops
  }
  vehicleHit(h) { // the rules say a vehicle reached you after its horn: show it (a day-ending one is followed by lose and end in the same list)
    const p = this.player, v = this.veh.by; this.capture('tuk_tuk');
    if (v && v.wk) { const dx = p.x - v.x, dy = p.y - v.y, s = (dx * v.wk.dy - dy * v.wk.dx) > 0 ? 1 : -1; this.knock(v.wk.dy * s + v.wk.dx * 0.5, -v.wk.dx * s + v.wk.dy * 0.5, 230, 0.55); }
    this.burst('star', p.x, p.y - 18, 5, 46); this.cameras.main.shake(160, 0.007); this.ui.signal({ type: 'sfx', sfx: 'bump' });
    if (h.text) { this.ui.toast(h.text, null, true); this.hitLineAt = this.time.now; }
  }
  bump(type, x, y, look) { // tell the rules; show what comes back
    if (this.quest.at && type !== 'cat' && type !== 'tank_top') return null;   // at a place with "Look closer" up, the street leaves you be: no card over the prompt
    const r = api.bump(type); if (!r) return null;
    this.popFx(r.effects);
    const CAP = { influencer: 'influencer', tour_group: 'tour_group', tuk_tuk: 'tuk_tuk', cat: 'cat', trouser_seller: 'trousers' };
    if (CAP[type] && (type !== 'trouser_seller' || (r.effects && r.effects.money_baht < 0))) this.capture(CAP[type]);
    if (r.text) this.ui.toast(r.text);
    if (r.score) this.ui.scored(r.score, type);   // a cat, a tour group: the number moves with its reason (v6 review)
    if (r.sfx && !r.card) this.ui.signal({ type: 'sfx', sfx: r.sfx });
    // r.speed is not applied here: the rules already fold a bump's slow-down into view().speedFactor
    if (r.card) this.ui.showCard(r.card, look);
    return r;
  }
  tickRules(dt) {
    const a = this.acc; a.t += dt; if (a.t < 0.1) return;
    const p = this.player, w = this.world, ll = this.facts.latLon(p.x, p.y), c = w.at(p.x, p.y), st = w.nearestStreet(p.x, p.y, 4);
    this.streetName = st ? st.name : '';
    let near = null, nd = 50; for (const pl of this.props.places) { const d = Math.hypot(pl.door[0] - p.x, pl.door[1] - p.y); if (d < nd) { nd = d; near = pl.id; } }
    const kind = this.quest.router.kindAt(p.x, p.y), veh = this.veh;
    const facts = { moved: this.facts.metres(a.moved), mps: this.facts.metres(SPEED * ((this.view && this.view.speedFactor) || 1)), lat: ll.lat, lon: ll.lon,
      onRoad: kind >= 3, vehicleNear: veh.near, vehicleHit: veh.hit,   // the kerb incident: the horn first, and a hit only counts 1.5 s or more after it (the rules keep the time)
 inSun: this.sun.up && !this.rain && !w.inShade(p.x, p.y, this.sun) && !this.props.inCool(p.x, p.y), indoors: this.ui.indoors(),
      airCon: this.props.inCool(p.x, p.y), mapOpen: this.ui.mapOpen(), nearPlace: this.quest.nearPlace() || near, carryingFood: this.carrying > 0,
      offRoute: !!this.quest.offLine,   // more than OFF_LINE from the drawn line, even while being walked back: the rules' OFF_ROUTE_SUN (0.5, option B)
      atMarker: !!this.quest.at,   // standing where "Look closer" is offered: the rules hold their street cards
      paused: !!(this.ui.teaching && this.ui.teaching()),   // a teach line is up: the clock and the bar wait while you read it (fix pass 2)
      waiting: !!this.quest.act, kerbHeld: !!(this.quest.walk && this.quest.walk.wait === 'gap'), walkingAcross: !!(this.quest.walk && this.quest.walk.active && this.quest.walk.crossing),   // Wait pressed and the game is holding you at the kerb: never a cost (v6 review)
        // a prompt is waiting for you (Cross, Wait, Walk on, Go in): standing there does not drain, for a while (the rules' PROMPT_HOLD_SECONDS)
      atMainRoadKerb: this.kerbTest ? (this.kerbFlip = !this.kerbFlip) : this.quest.router.atMainKerb(p.x, p.y) };   // at the kerb of a main road, about to cross: the rules react to arriving (kerbTest: a debug switch for the scripted checks)
    this.lastFacts = facts; veh.near = false; veh.hit = false; this.drainWhy = facts.inSun ? 'sun' : 'thirst';
    const r = api.tick(a.t, facts); a.t = 0; a.moved = 0;
    this.whyKey = ''; for (const h of (r && r.happenings) || []) this.handle(h);
    this.applyView(api.view());
  }
  tickScene(dt) { // a close-up is open: the clock is paused, but news queued by a choice still comes out of tick (the stamp, hearts, the win)
    const a = this.acc; a.t += dt; if (a.t < 0.1) return; a.t = 0; a.moved = 0;
    const r = api.tick(0.1, { ...(this.lastFacts || {}), moved: 0, atMainRoadKerb: false, vehicleNear: false, vehicleHit: false });
    for (const h of (r && r.happenings) || []) this.handle(h);
    this.applyView(api.view());
  }

  update(time, ms) {
    const dt = Math.min(0.05, ms / 1000);
    const k = this.keys, ui = this.ui;
    let x = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0), y = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
    if (x && y) { x *= 0.7071; y *= 0.7071; }
    const st = ui.stick(); if (st) { x = st.x; y = st.y; }
    const turned = this.portrait && this.portrait.matches;                       // the turn-your-phone screen is up: the clock waits
    if (document.hidden || turned) { this.lastInput = { x: 0, y: 0 }; return; }
    // watchdog: the rules say a card is open but nothing is on screen. Show it again; if that fails, close it so the day cannot lock.
    if (this.view && this.view.phase === 'card' && !ui.blocking()) { this.stuckT = (this.stuckT || 0) + dt; if (this.stuckT > 1.5) { this.stuckT = 0; try { ui.showCard(api.view().card); } catch (e) { /* fall through */ } if (!ui.blocking()) { api.closeCard(); this.applyView(api.view()); } } } else this.stuckT = 0;
    const frozen = this.paused || ui.blocking();
    let hand = !!(x || y);
    const teaching = !!(ui.teaching && ui.teaching()); if (teaching && hand && !frozen) ui.hideTeach();   // moving by hand: you have read it
    const held = teaching && !(this.quest.walk && this.quest.walk.crossing);   // a teach line holds the walk too, as it holds the clock and the bar (v6 review); never mid-crossing
    if (!frozen) { if (hand) this.quest.manual(); else if (!ui.mapOpen() && !held) { const a = this.quest.steer(dt); if (a) { x = a.x; y = a.y; } } }   // keys and the stick take over at once; otherwise the tapped route walks itself, hop by hop. It waits while the map is up: the game never walks you into a lamp post
    const inp = frozen ? { x: 0, y: 0 } : { x, y, hand }; this.lastInput = inp;
    if (this.view && this.view.phase === 'scene' && !ui.blocking()) { this.sceneStuck = (this.sceneStuck || 0) + dt; if (this.sceneStuck > 1.5) { this.sceneStuck = 0; this.quest.closed(null); } } else this.sceneStuck = 0;   // a scene with no panel must not lock the day
    { const cam = this.cameras.main, zt = this.baseZoom * this.zoomK; if (Math.abs(cam.zoom - zt) > 0.001) cam.setZoom(cam.zoom + (zt - cam.zoom) * (1 - Math.exp(-dt * 11))); }
    if (!frozen) {
      if (this.carrying > 0) this.carrying -= dt;
      this.updatePlayer(dt, inp);
      for (const a of this.actors) a.update(dt);
      this.life.update(dt);
      this.unstick();
      this.tickRules(dt);
      this.quest.sync(this.view, dt); this.quest.update(dt);
      this.findNearest();
    } else if (!this.paused && ui.blocking() === 'scene') this.tickScene(dt);
    else if (!this.paused && this.ui.blocking() === 'card') this.applyView(api.view());   // no ticks while a card or a menu is open; the HUD still follows the card's effects
    if (this.rain && !this.paused) this.rainFall(dt);
    this.updateFx(dt);
    this.fadeSigns(dt);
    this.follow(1 - Math.exp(-dt * (this.focus ? 6 : 9)));
    this.chunks.update(this.viewRect());
    this.quest.frame();
  }
}
