// Pure rasteriser shared by the game and by tools/map/build-map.mjs (no Phaser, no DOM).
// Turns the vector map into one byte per world pixel: what kind of ground is here.
export const CLS = { BLOCK: 0, PAVE: 1, ROAD: 2, ALLEY: 3, WATER: 4, GREEN: 5, COURT: 6, PIER: 7, WALL: 8 };
export const WALKABLE = [0, 1, 1, 1, 0, 1, 1, 1, 0];
// Buildings are drawn as a roof with a south-facing wall hanging FACADE pixels down over the street.
// Those wall pixels are not ground: nobody walks on them.
export const FACADE = 16;

// Street classes. w = full walkable width in world pixels (2 px = 1 m, widened so alleys can be walked),
// a = asphalt width inside it (0 = paved lane, no carriageway), v = vehicles use it.
export const STREET = [
  { id: 'major', w: 80, a: 36, v: 1 },   // primary, secondary
  { id: 'mid', w: 66, a: 28, v: 1 },     // tertiary and links
  { id: 'soi', w: 52, a: 18, v: 0 },     // residential, unclassified
  { id: 'lane', w: 46, a: 0, v: 0 },     // service alleys, pedestrian streets
  { id: 'foot', w: 42, a: 0, v: 0 },     // footways, paths, steps
];

export function fillPoly(cls, W, H, pts, value, onlyOver) {
  // even-odd scanline fill, sampling at pixel centres. pts is flat [x0,y0,x1,y1,...] (ring, not repeated).
  const n = pts.length >> 1; if (n < 3) return;
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) { const y = pts[i * 2 + 1]; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const y0 = Math.max(0, Math.floor(minY)), y1 = Math.min(H - 1, Math.ceil(maxY));
  const xs = [];
  for (let y = y0; y <= y1; y++) {
    const cy = y + 0.5; xs.length = 0;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const ay = pts[i * 2 + 1], by = pts[j * 2 + 1];
      if ((ay <= cy) !== (by <= cy)) { const ax = pts[i * 2], bx = pts[j * 2]; xs.push(ax + (cy - ay) / (by - ay) * (bx - ax)); }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.ceil(xs[k] - 0.5)), xb = Math.min(W - 1, Math.floor(xs[k + 1] - 0.5));
      const row = y * W;
      if (onlyOver) { for (let x = xa; x <= xb; x++) if (onlyOver[cls[row + x]]) cls[row + x] = value; }
      else for (let x = xa; x <= xb; x++) cls[row + x] = value;
    }
  }
}

export function capsule(cls, W, H, x0, y0, x1, y1, r, value) {
  // a thick line with round ends
  const minX = Math.max(0, Math.floor(Math.min(x0, x1) - r)), maxX = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + r));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1) - r)), maxY = Math.min(H - 1, Math.ceil(Math.max(y0, y1) + r));
  const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy || 1, r2 = r * r;
  for (let y = minY; y <= maxY; y++) {
    const py = y + 0.5 - y0, row = y * W;
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5 - x0;
      let t = (px * dx + py * dy) / len2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - t * dx, ey = py - t * dy;
      if (ex * ex + ey * ey <= r2) cls[row + x] = value;
    }
  }
}

function line(cls, W, H, p, r, value) { for (let i = 0; i + 3 < p.length; i += 2) capsule(cls, W, H, p[i], p[i + 1], p[i + 2], p[i + 3], r, value); }

export function buildGrid(map) {
  const W = map.w, H = map.h, cls = new Uint8Array(W * H); // all BLOCK
  for (const a of map.areas) fillPoly(cls, W, H, a.p, a.k === 'g' ? CLS.GREEN : CLS.COURT);
  const soft = [0, 0, 0, 0, 0, 1, 1, 0];
  for (const b of map.buildings) fillPoly(cls, W, H, b.p, CLS.BLOCK, soft);
  for (const w of map.water) { if (w.l) line(cls, W, H, w.p, w.l / 2, CLS.WATER); else fillPoly(cls, W, H, w.p, CLS.WATER); }
  for (const p of map.piers) { if (p.l) line(cls, W, H, p.p, p.l / 2, CLS.PIER); else fillPoly(cls, W, H, p.p, CLS.PIER); }
  for (const s of map.streets) { const c = STREET[s.c]; if (!c.a) line(cls, W, H, s.p, c.w / 2, CLS.ALLEY); }
  for (const s of map.streets) { const c = STREET[s.c]; if (c.a) line(cls, W, H, s.p, c.w / 2, CLS.PAVE); }
  for (const s of map.streets) { const c = STREET[s.c]; if (c.a) line(cls, W, H, s.p, c.a / 2, CLS.ROAD); }
  // south-facing walls: any walkable pixel with a block pixel within FACADE pixels to its north
  for (let x = 0; x < W; x++) {
    let since = FACADE + 1;
    for (let y = 0, i = x; y < H; y++, i += W) {
      const c = cls[i];
      if (c === CLS.BLOCK) since = 0;
      else { since++; if (since <= FACADE && WALKABLE[c]) cls[i] = CLS.WALL; else if (c === CLS.WATER) since = FACADE + 1; }
    }
  }
  return { W, H, cls };
}
