// Draws the ground in 256 px chunks in the frame C style: flat colour, ink outlines, straight from the map's
// vectors (streets as thick strokes at their true angles, buildings as roofs). Shopfronts are drawn from the
// same wall mask the collisions use, one column at a time from a small set of shophouse "bays", so a front
// follows its street at any angle. Chunks are made when the camera comes near and dropped when it leaves.
import { CLS, FACADE, STREET, WALKABLE as WALKABLE_ } from './mapdata.js';
import { hash2 } from './pix.js';
import { INK, PAL, GOLD, CORAL, shadeHex } from './vec.js';

export const CHUNK = 256;
// Should this queued chunk get its shadow painted? Not if it has been dropped. A chunk dropped and made again (walk away and
// back, or a ride there and back, before the queue empties) has the same key but is a new object: the old one's texture is
// gone, and painting it threw "reading 'createImageData' of null". So the test is identity, not the key.
export function needsShade(live, ch, sunKey) { return !!ch && live.get(ch.key) === ch && ch.sunKey !== sunKey && !!(ch.stex && ch.stex.context); }
import { BAY, RISE, FRONT, SIDE, frontsNear } from './fronts.js';
export { BAY };
const R = 2;                                                // texture pixels per world pixel for the ground
const WALLC = (type, k) => (type === 'gold' ? PAL.goldRed : type === 'ware' ? '#e6dcc6' : type === 'work' ? '#d8d2c6' : WALLS[k % WALLS.length]);
const SHADE = [38, 28, 62];
const ROOFS = ['#cfa48c', '#c99a84', '#d6b09a', '#b9c2b0', '#aebba8', '#c2c6c8', '#b8bec2', '#d4bfa4', '#c8ad94', '#bfc9bb'];   // faded terracotta, faded green, tin: warm, but quieter than the street
const WALLS = [PAL.cream, PAL.mint, PAL.pink, '#f3dfa8', '#cfe0ee', '#f1e6d6', '#d9e8c4', '#f4d2b8'];
const SHUT = ['#3f8f7a', '#c9783f', '#6d597a', '#3d6f9e', '#8a5a44', '#4f9a8a'];
const STRIPE = [CORAL, '#1f9e8f', GOLD, '#2d6a4f', '#22577a', '#e0569a', '#e07a3f'];

// ---------- shophouse bays (drawn once each, cached) ----------
const bays = new Map();
function bay(type, k) {
  const key = type + k; if (bays.has(key)) return bays.get(key);
  const c = document.createElement('canvas'); c.width = BAY * R; c.height = FRONT * R; const x = c.getContext('2d'); x.scale(R, R); x.lineJoin = 'round';
  const rect = (a, b, w, h, f, lw) => { if (f) { x.fillStyle = f; x.fillRect(a, b, w, h); } if (lw) { x.lineWidth = lw; x.strokeStyle = INK; x.strokeRect(a, b, w, h); } };
  const wall = type === 'gold' ? PAL.goldRed : type === 'ware' ? '#e6dcc6' : type === 'work' ? '#d8d2c6' : type === 'temple' ? '#fff6e4' : WALLS[k % WALLS.length], sh = SHUT[(k * 3 + 1) % SHUT.length], st = STRIPE[(k * 5 + 2) % STRIPE.length];
  rect(0, 0, BAY, FRONT, wall);
  rect(0, 0, BAY, 1.6, shadeHex(wall, 1.12)); x.fillStyle = INK; x.fillRect(0, 1.6, BAY, 0.5);
  const windows = (y, h, n, arch) => { const w = (BAY - 4) / n - 2; for (let i = 0; i < n; i++) { const a = 3 + i * (w + 2); x.fillStyle = type === 'gold' ? GOLD : sh; x.beginPath(); if (arch) { x.moveTo(a, y + h); x.lineTo(a, y + w / 2); x.arc(a + w / 2, y + w / 2, w / 2, Math.PI, 0); x.lineTo(a + w, y + h); } else x.rect(a, y, w, h); x.closePath(); x.fill(); x.lineWidth = 0.7; x.strokeStyle = INK; x.stroke(); x.beginPath(); x.moveTo(a + w / 2, y + (arch ? 1 : 0)); x.lineTo(a + w / 2, y + h); x.stroke(); } };
  if (type === 'temple') { rect(0, FRONT - 6, BAY, 6, '#b9302a'); rect(0, FRONT - 6.4, BAY, 0.8, GOLD); }
  else if (type === 'ware') { // Song Wat: river-trade warehouse, broad loading doors
    windows(4, 4, 3, false); rect(2.5, 13, BAY - 5, FRONT - 13, '#9a6a44', 0.8); for (let i = 1; i < 6; i++) { x.fillStyle = '#7d5335'; x.fillRect(2.5 + i * (BAY - 5) / 6, 13, 0.5, FRONT - 13); } rect(BAY / 2 - 0.4, 13, 0.8, FRONT - 13, INK); rect(2.5, 20, BAY - 5, 0.7, '#7d5335');
  } else if (type === 'work') { // Talad Noi: spare-parts workshop, shutter half up, parts in the dark
    windows(4, 5, 2, false); rect(2, 12.5, BAY - 4, FRONT - 12.5, '#3a3340', 0.8); rect(2, 12.5, BAY - 4, 5, '#aab4ba', 0.6); for (let i = 0; i < 3; i++) { x.fillStyle = '#8a949a'; x.fillRect(2, 13.8 + i * 1.3, BAY - 4, 0.4); }
    for (const [a, b, r] of [[7, 26, 2.6], [13, 27, 2], [19, 25.4, 3], [10, 22.4, 1.8]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fillStyle = '#8f9aa0'; x.fill(); x.lineWidth = 0.6; x.strokeStyle = INK; x.stroke(); x.beginPath(); x.arc(a, b, r * 0.35, 0, 7); x.fillStyle = '#3a3340'; x.fill(); }
  } else if (type === 'house') { windows(4, 6, 2, k % 2 === 0); if (k % 3 === 0) { rect(1.5, 11.4, BAY - 3, 0.7, INK); for (let i = 0; i < 8; i++) rect(2.5 + i * 3, 11.4, 0.5, 3, INK); rect(1.5, 14.2, BAY - 3, 0.7, INK); } rect(4, 19, 7, FRONT - 19, sh, 0.7); rect(14, 20, 8, 5.5, '#bfe6f2', 0.7);
  } else { // a shop (and the gold shop): windows above, a board for the fascia sign, striped awning, open shopfront
    windows(3.4, 6.4, 2, k % 2 === 1); if (k % 4 === 0) { rect(1.5, 10.6, BAY - 3, 0.6, INK); for (let i = 0; i < 8; i++) rect(2.5 + i * 3, 10.6, 0.5, 2.4, INK); }
    rect(1.2, 13.2, BAY - 2.4, 6.6, type === 'gold' ? '#8f1512' : shadeHex(wall, 0.72), 0.6);
    const a = type === 'gold' ? GOLD : st, b2 = type === 'gold' ? PAL.goldRed : '#fff6e4';
    rect(0.8, 24.6, BAY - 1.6, FRONT - 24.6, type === 'gold' ? '#fff0b0' : '#3a3340');
    if (type === 'gold') { for (let i = 0; i < 6; i++) { x.fillStyle = GOLD; x.fillRect(3 + i * 3.6, 26.4, 2.2, 0.9); x.fillRect(3.6 + i * 3.6, 28.2, 1.1, 1.1); } }
    else for (let i = 0; i < 5; i++) { x.fillStyle = ['#e9c46a', CORAL, '#fff6e4', '#8ecae6', '#74a36b'][(i + k) % 5]; x.beginPath(); x.arc(4.5 + i * 4.3, 28.4, 1.2, 0, 7); x.fill(); }
    for (let i = 0; i < 6; i++) { const w = (BAY - 1) / 6; x.fillStyle = i % 2 ? b2 : a; x.beginPath(); x.rect(0.5 + i * w, 20.2, w + 0.05, 4.4); x.arc(0.5 + i * w + w / 2, 24.6, w / 2, 0, Math.PI); x.fill(); }
    x.lineWidth = 0.7; x.strokeStyle = INK; x.strokeRect(0.5, 20.2, BAY - 1, 4.4);
  }
  x.fillStyle = INK; x.fillRect(0, 0, 0.6, FRONT); x.fillRect(0, 0, BAY, 0.7); x.fillRect(0, FRONT - 0.6, BAY, 0.6);
  bays.set(key, c); return c;
}

export class Chunks {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.live = new Map();
    this.onAdd = null; this.onRemove = null; this.sunKey = -1; this.sun = null; this.shadeQueue = [];
    for (const s of world.map.streets) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < s.p.length; i += 2) { x0 = Math.min(x0, s.p[i]); x1 = Math.max(x1, s.p[i]); y0 = Math.min(y0, s.p[i + 1]); y1 = Math.max(y1, s.p[i + 1]); } s.box = [x0, y0, x1, y1]; }
  }

  // What kind of front stands at world column x whose roof edge is at yt, and which column of its bay this is.
  // The props use the same answer to hang the right sign on the right shop.
  bayAt(x, yt) {
    const row = yt >> 6, off = (hash2(row, 3, 9) * BAY) | 0, bi = Math.floor((x + off) / BAY), u = (x + off) - bi * BAY, h = hash2(bi, row, 31), k = (hash2(bi, row, 17) * 24) | 0;
    const st = this.world.nearestStreet(bi * BAY - off + BAY / 2, yt + FACADE + 6, 46), name = st ? st.name : '';
    let type = h < 0.74 ? 'shop' : 'house';
    if (/Yaowarat Road/.test(name)) type = h < 0.34 ? 'gold' : h < 0.92 ? 'shop' : 'house';
    else if (/Song Wat/.test(name)) type = h < 0.42 ? 'ware' : h < 0.86 ? 'shop' : 'house';
    else if (x > 1750 && x < 2560 && yt > 2000 && yt < 2800) type = h < 0.4 ? 'work' : h < 0.78 ? 'shop' : 'house';   // Talad Noi
    else if (!st || STREET[st.c].id === 'foot') type = h < 0.4 ? 'shop' : 'house';
    return { bi, u, type, k, centre: bi * BAY - off + BAY / 2 };
  }

  paint(cx, cy, ctx) {
    const w = this.world, map = w.map, at = w.at, X0 = cx * CHUNK, Y0 = cy * CHUNK, X1 = X0 + CHUNK, Y1 = Y0 + CHUNK, m = 60;
    ctx.setTransform(R, 0, 0, R, -X0 * R, -Y0 * R); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const path = (p, close) => { ctx.beginPath(); ctx.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]); if (close) ctx.closePath(); };
    const near = (b) => !(b[2] < X0 - m || b[0] > X1 + m || b[3] < Y0 - m || b[1] > Y1 + m);
    const box = (p) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); } return [x0, y0, x1, y1]; };
    ctx.fillStyle = '#c2b6a8'; ctx.fillRect(X0, Y0, CHUNK, CHUNK);
    for (const a of map.areas) { if (!near(a.box || (a.box = box(a.p)))) continue; path(a.p, true); ctx.fillStyle = a.k === 'g' ? '#a9d48f' : '#f4e8cc'; ctx.fill(); }
    // roofs: calm, flat, a thin ink edge. Temples: layered orange tiles, green border, gold ridge.
    for (const i of w.buildingsNear(cx, cy)) {
      const b = map.buildings[i]; if (!near(b.box)) continue; path(b.p, true);
      if (b.t === 1) { ctx.fillStyle = '#f08a3c'; ctx.fill(); ctx.save(); ctx.clip(); ctx.strokeStyle = '#d96a24'; ctx.lineWidth = 0.7; for (let y = b.box[1]; y < b.box[3]; y += 3.2) { ctx.beginPath(); ctx.moveTo(b.box[0], y); ctx.lineTo(b.box[2], y); ctx.stroke(); } path(b.p, true); ctx.strokeStyle = '#2f8f55'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6; ctx.stroke(); ctx.restore(); path(b.p, true); }
      else { const ri = (hash2(i, 3, 5) * ROOFS.length) | 0; ctx.fillStyle = b.t === 2 ? '#d6d0c6' : b.t === 3 ? '#b4bcc0' : ROOFS[ri]; ctx.fill();
        const bw = b.box[2] - b.box[0], bh = b.box[3] - b.box[1], hx = (b.box[0] + b.box[2]) / 2, hy = (b.box[1] + b.box[3]) / 2, hr = hash2(i, 9, 2);
        if (b.t !== 2 && ri >= 5 && ri <= 6 && bw > 14) { ctx.save(); path(b.p, true); ctx.clip(); ctx.strokeStyle = 'rgba(31,26,36,.16)'; ctx.lineWidth = 0.6; for (let x = b.box[0]; x < b.box[2]; x += 3) { ctx.beginPath(); ctx.moveTo(x, b.box[1]); ctx.lineTo(x, b.box[3]); ctx.stroke(); } ctx.restore(); path(b.p, true); }   // corrugated tin
        if (bw > 34 && bh > 34 && hr < 0.5) { ctx.save(); if (hr < 0.2) { ctx.beginPath(); ctx.arc(hx, hy, 5, 0, 7); ctx.fillStyle = '#7fa8c9'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke(); }   // water tank
          else if (hr < 0.35) { ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(hx - 9, hy); ctx.lineTo(hx + 9, hy); ctx.stroke(); ['#fff', CORAL, '#7cc4ea', GOLD].forEach((c, q) => { ctx.fillStyle = c; ctx.fillRect(hx - 8 + q * 4.2, hy, 3, 4); }); }   // washing line
          else { for (let q = 0; q < 3; q++) { ctx.beginPath(); ctx.arc(hx - 6 + q * 6, hy, 2.4, 0, 7); ctx.fillStyle = '#3f9a5b'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 0.6; ctx.stroke(); } }                                   // plant pots
          ctx.restore(); path(b.p, true); } }
      ctx.strokeStyle = INK; ctx.lineWidth = 0.8; ctx.stroke();
      if (b.t === 1) { ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4; for (const [fx, fy, sx] of [[b.box[0], b.box[1], -1], [b.box[2], b.box[1], 1], [b.box[0], b.box[3], -1], [b.box[2], b.box[3], 1]]) { ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + sx * 5, fy - 1, fx + sx * 6, fy - 6); ctx.stroke(); } }   // curled finials at the roof corners
    }
    for (const a of map.water) { if (!near(a.box || (a.box = box(a.p)))) continue; if (a.l) { path(a.p); ctx.strokeStyle = INK; ctx.lineWidth = a.l + 1.6; ctx.stroke(); ctx.strokeStyle = '#7ccbd9'; ctx.lineWidth = a.l; ctx.stroke(); } else { path(a.p, true); ctx.fillStyle = '#7ccbd9'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke(); } }
    for (let y = Y0 - (Y0 % 18); y < Y1; y += 18) for (let x = X0 - (X0 % 34); x < X1; x += 34) { const xx = x + ((y / 18) % 2) * 17; if (at(xx, y) === CLS.WATER && at(xx + 9, y) === CLS.WATER) { ctx.strokeStyle = '#b5e6ee'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx + 9, y); ctx.stroke(); } }
    for (const a of map.piers) { if (!near(a.box || (a.box = box(a.p)))) continue; if (a.l) { path(a.p); ctx.strokeStyle = INK; ctx.lineWidth = a.l + 1.6; ctx.stroke(); ctx.strokeStyle = '#c99a6a'; ctx.lineWidth = a.l; ctx.stroke(); } else { path(a.p, true); ctx.fillStyle = '#c99a6a'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke(); } }
    // streets: ink edge, cream paving, then the carriageway
    const ss = map.streets.filter((s) => near(s.box));
    const stroke = (s, width, col, dash) => { path(s.p); ctx.strokeStyle = col; ctx.lineWidth = width; ctx.setLineDash(dash || []); ctx.stroke(); };
    for (const s of ss) stroke(s, STREET[s.c].w + 2, INK);
    for (const s of ss) if (!STREET[s.c].a) stroke(s, STREET[s.c].w, '#f7e9cb');
    for (const s of ss) if (STREET[s.c].a) stroke(s, STREET[s.c].w, PAL.pave);
    for (const s of ss) if (STREET[s.c].a) stroke(s, STREET[s.c].a + 1.8, INK);
    for (const s of ss) if (STREET[s.c].a) stroke(s, STREET[s.c].a, PAL.asphalt);
    for (const s of ss) if (STREET[s.c].v) stroke(s, 1.4, s.c === 0 ? '#f6c443' : '#e9e4ee', [8, 10]);
    ctx.setLineDash([]);
    // shopfronts, a column at a time from the wall mask
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    const memo = new Map();
    for (let x = X0; x < X1; x++) {
      for (let y = Y0 - FACADE; y < Y1 + RISE + 1; y++) {
        if (at(x, y) !== CLS.WALL || at(x, y - 1) !== CLS.BLOCK) continue;
        let len = 1; while (len < FACADE && at(x, y + len) === CLS.WALL) len++;
        const row = y >> 6, off = (hash2(row, 3, 9) * BAY) | 0, bi = Math.floor((x + off) / BAY), mk = bi + ':' + row;
        let b = memo.get(mk); if (!b) { b = { k: (hash2(bi, row, 17) * 24) | 0 }; memo.set(mk, b); }
        const u = (x + off) - bi * BAY, h = RISE + len;
        ctx.drawImage(bay('house', b.k), u * R, 0, R, h * R, (x - X0) * R, (y - RISE - Y0) * R, R, h * R);   // the fallback where no straight front fits (corners, courtyards)
        if (len < FACADE) { ctx.fillStyle = INK; ctx.fillRect((x - X0) * R, (y + len - Y0) * R - 1, R, 1); }
        y += len;
      }
    }
    // the fronts proper: each bay one sheared quad along its street, on its own layer, trimmed by the street mask
    const fronts = frontsNear(w, X0, Y0, X1, Y1), L = this.layer || (this.layer = document.createElement('canvas')); L.width = L.height = CHUNK * R; const lx = L.getContext('2d');
    for (const f of fronts) {
      if (f.kind === 'f') { const sx = f.bw / BAY; lx.setTransform(R * sx, R * f.m * sx, 0, R, (f.x0 - X0) * R, (f.y0 - RISE - Y0) * R); lx.imageSmoothingEnabled = true; lx.drawImage(bay(f.type, f.k), 0, 0, BAY, FRONT); }
      else { // side-on: a slim wall face on the building side, with a door
        lx.setTransform(R, 0, 0, R, -X0 * R, -Y0 * R); const x1 = f.x0 + f.mx * f.bh, y1 = f.y0 + f.bh, o = f.sd * SIDE, col = WALLC(f.type, f.k);
        const quad = (a, b2, fill) => { const xa = f.x0 + f.mx * a * f.bh, ya = f.y0 + a * f.bh, xb = f.x0 + f.mx * b2 * f.bh, yb = f.y0 + b2 * f.bh; lx.beginPath(); lx.moveTo(xa, ya); lx.lineTo(xb, yb); lx.lineTo(xb + o, yb - 6); lx.lineTo(xa + o, ya - 6); lx.closePath(); lx.fillStyle = fill; lx.fill(); lx.strokeStyle = INK; lx.lineWidth = 0.7; lx.stroke(); };
        quad(0, 1, col); if (f.type === 'house') { quad(0.38, 0.62, SHUT[f.k % SHUT.length]); } else { quad(0.14, 0.86, f.type === 'gold' ? '#fff0b0' : f.type === 'ware' ? '#9a6a44' : '#3a3340'); if (f.type !== 'ware') quad(0.14, 0.86, 'rgba(0,0,0,0)'); }
        lx.beginPath(); lx.moveTo(f.x0 + o, f.y0 - 6); lx.lineTo(x1 + o, y1 - 6); lx.strokeStyle = INK; lx.lineWidth = 1; lx.stroke();
      }
    }
    // trim: nothing of a front may lie on ground people walk on (junction mouths, the far side of thin blocks)
    lx.setTransform(1, 0, 0, 1, 0, 0); lx.globalCompositeOperation = 'destination-out'; lx.fillStyle = '#000';
    for (let y = Y0; y < Y1; y++) { let run = -1; for (let x = X0; x <= X1; x++) { const open = x < X1 && WALKABLE_[at(x, y)] && at(x, y - 2) !== CLS.WALL && at(x, y - 2) !== CLS.BLOCK && at(x, y - 1) !== CLS.WALL; if (open && run < 0) run = x; else if (!open && run >= 0) { lx.fillRect((run - X0) * R, (y - Y0) * R, (x - run) * R, R); run = -1; } } }
    lx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true; ctx.drawImage(L, 0, 0);
    // streets that run up the screen: striped awnings seen from above along the building line
    ctx.setTransform(R, 0, 0, R, -X0 * R, -Y0 * R);
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) {
      const c = at(x, y); if (c !== CLS.PAVE && c !== CLS.ALLEY) continue;
      const e = at(x + 1, y) === CLS.BLOCK ? 1 : at(x - 1, y) === CLS.BLOCK ? -1 : 0; if (!e) continue;
      const cell = Math.floor(y / 22), hh = hash2(cell, e + 5, x >> 7); if (hh > 0.5 || (y % 22) < 2) continue;
      const col = ((y % 22) >> 2) % 2 ? '#fff6e4' : STRIPE[(hh * 40 | 0) % STRIPE.length], d = 6;
      let ok = true; for (let k = 1; k <= d; k++) { const cc = at(x - e * k, y); if (cc !== CLS.PAVE && cc !== CLS.ALLEY) { ok = false; break; } } if (!ok) continue;
      ctx.fillStyle = col; ctx.fillRect(e > 0 ? x - d + 1 : x, y, d, 1); ctx.fillStyle = INK; ctx.fillRect(e > 0 ? x - d : x + d, y, 0.9, 1);
      if ((y % 22) === 2 || (y % 22) === 21) ctx.fillRect(e > 0 ? x - d : x, y, d + 1, 0.8);
    }
  }

  paintShade(cx, cy, img, sun) {
    const w = this.world, at = w.at, d = img.data, X0 = cx * CHUNK, Y0 = cy * CHUNK;
    d.fill(0);
    if (!sun.up) return;
    for (let py = 0; py < CHUNK; py++) for (let px = 0; px < CHUNK; px++) {
      const x = X0 + px, y = Y0 + py, c = at(x, y);
      if (c === CLS.BLOCK || c === CLS.WALL || c === CLS.WATER) continue;
      let sh = false;
      for (let k = 1; k <= sun.len; k++) if (at(x + sun.dx * k, y + sun.dy * k) === CLS.BLOCK) { sh = true; break; }
      if (sh) { const i = (py * CHUNK + px) * 4; d[i] = SHADE[0]; d[i + 1] = SHADE[1]; d[i + 2] = SHADE[2]; d[i + 3] = 84; }
    }
  }

  make(cx, cy) {
    const sc = this.scene, key = `g${cx}_${cy}`;
    const tex = sc.textures.createCanvas(key, CHUNK * R, CHUNK * R);
    this.paint(cx, cy, tex.context); tex.refresh();
    const stex = sc.textures.createCanvas('s' + key, CHUNK, CHUNK);
    const ch = { cx, cy, key, tex, stex, sunKey: -1,
      image: sc.add.image(cx * CHUNK, cy * CHUNK, key).setOrigin(0).setScale(1 / R).setDepth(-100000),
      shade: sc.add.image(cx * CHUNK, cy * CHUNK, 's' + key).setOrigin(0).setDepth(-90000) };
    this.live.set(key, ch); this.shadeQueue.push(ch);
    if (this.onAdd) this.onAdd(ch);
    return ch;
  }

  drop(ch) {
    if (this.onRemove) this.onRemove(ch);
    ch.image.destroy(); ch.shade.destroy(); this.scene.textures.remove(ch.key); this.scene.textures.remove('s' + ch.key);
    this.live.delete(ch.key); ch.stex = null;
    const q = this.shadeQueue.indexOf(ch); if (q >= 0) this.shadeQueue.splice(q, 1);
  }

  setSun(sun, key) { this.sun = sun; if (key !== this.sunKey) { this.sunKey = key; this.shadeQueue = [...this.live.values()]; } }

  update(view, all) {
    const pad = 96, w = this.world;
    const x0 = Math.max(0, (view.x - pad) >> 8), x1 = Math.min(w.chunksX - 1, (view.x + view.width + pad) >> 8);
    const y0 = Math.max(0, (view.y - pad) >> 8), y1 = Math.min(w.chunksY - 1, (view.y + view.height + pad) >> 8);
    let made = 0;
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      if (this.live.has(`g${cx}_${cy}`)) continue;
      if (all || made < 1) { this.make(cx, cy); made++; }
    }
    const far = pad + 90, fx0 = (view.x - far) >> 8, fx1 = (view.x + view.width + far) >> 8, fy0 = (view.y - far) >> 8, fy1 = (view.y + view.height + far) >> 8;
    for (const ch of [...this.live.values()]) if (ch.cx < fx0 || ch.cx > fx1 || ch.cy < fy0 || ch.cy > fy1) this.drop(ch);
    let n = all ? 99 : (made ? 0 : 1);
    while (n-- > 0 && this.shadeQueue.length && this.sun) {
      const ch = this.shadeQueue.shift(); if (!needsShade(this.live, ch, this.sunKey)) continue;
      const img = ch.stex.context.createImageData(CHUNK, CHUNK);
      this.paintShade(ch.cx, ch.cy, img, this.sun); ch.stex.context.putImageData(img, 0, 0); ch.stex.refresh(); ch.sunKey = this.sunKey;
    }
  }
}
