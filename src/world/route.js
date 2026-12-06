// Finding a way on foot: a grid search over the walkable ground, with the carriageway made expensive so a route
// keeps to the pavement and crosses a road straight over. No Phaser in here. (Moved out of devtools.js for the quest loop.)
import { CLS, STREET } from './mapdata.js';

const S = 4;                                   // grid cell, world pixels
const PAVE = 2, QUIET = 3, TRAFFIC = 26;       // cost of a step on pavement, on a quiet lane's asphalt, on a road with traffic
const DIRS = [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 3], [1, -1, 3], [-1, 1, 3], [-1, -1, 3]];   // dx, dy, length in half-cells

export function makeRouter(w) {
  const gw = Math.ceil(w.W / S), gh = Math.ceil(w.H / S), N = gw * gh;
  let cost = null, kind = null;                // kind: 0 not ground, 1 pavement or lane, 2 quiet asphalt, 3 traffic asphalt, 4 main-road asphalt
  const g = new Float32Array(N), prev = new Int32Array(N), stamp = new Uint32Array(N); let gen = 0;
  const ok = (x, y) => w.walkable(x, y) && w.walkable(x - 4, y) && w.walkable(x + 4, y) && w.walkable(x, y - 3) && w.walkable(x, y + 3);

  function build() {
    cost = new Uint8Array(N); kind = new Uint8Array(N);
    for (let cy = 0; cy < gh; cy++) for (let cx = 0; cx < gw; cx++) {
      const x = cx * S + 2, y = cy * S + 2, i = cy * gw + cx;
      if (!ok(x, y)) continue;
      if (w.at(x, y) !== CLS.ROAD) { cost[i] = PAVE; kind[i] = 1; continue; }
      const st = w.nearestStreet(x, y, 3), c = st ? STREET[st.c] : null;
      if (c && c.v) { cost[i] = TRAFFIC; kind[i] = st.c === 0 ? 4 : 3; } else { cost[i] = QUIET; kind[i] = 2; }
    }
  }
  const cell = (x, y) => Math.max(0, Math.min(gh - 1, Math.floor(y / S))) * gw + Math.max(0, Math.min(gw - 1, Math.floor(x / S)));
  function nearestOpen(x, y, avoidRoad) { // the nearest cell a person can stand in (off the asphalt if asked)
    const cx = Math.floor(x / S), cy = Math.floor(y / S); let best = -1, bd = 1e9;
    for (let r = 0; r <= 14 && best < 0; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
      const i = ny * gw + nx; if (!cost[i] || (avoidRoad && kind[i] > 1)) continue;
      const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  // A* from (sx, sy) to (tx, ty). Returns null, or { pts: [[x, y], ...], kinds: [1..4], length } with a point every cell.
  function find(sx, sy, tx, ty) {
    if (!cost) build();
    const st = nearestOpen(sx, sy, false); let en = nearestOpen(tx, ty, true); if (en < 0) en = nearestOpen(tx, ty, false);
    if (st < 0 || en < 0) return null;
    gen++; const ex = en % gw, ey = (en / gw) | 0;
    const hf = [], hi = [];                      // a binary heap: f values and cell indices
    const push = (f, i) => { let k = hf.length; hf.push(f); hi.push(i); while (k > 0) { const p = (k - 1) >> 1; if (hf[p] <= f) break; hf[k] = hf[p]; hi[k] = hi[p]; k = p; } hf[k] = f; hi[k] = i; };
    const pop = () => { const top = hi[0], f = hf.pop(), i = hi.pop(), n = hf.length; if (n) { let k = 0; for (;;) { let c = k * 2 + 1; if (c >= n) break; if (c + 1 < n && hf[c + 1] < hf[c]) c++; if (hf[c] >= f) break; hf[k] = hf[c]; hi[k] = hi[c]; k = c; } hf[k] = f; hi[k] = i; } return top; };
    const h = (x, y) => { const dx = Math.abs(x - ex), dy = Math.abs(y - ey); return (Math.max(dx, dy) * 2 + Math.min(dx, dy)) * PAVE * 0.5; };
    g[st] = 0; prev[st] = st; stamp[st] = gen; push(h(st % gw, (st / gw) | 0), st);
    let found = false, steps = 0;
    while (hf.length) {
      const i = pop(); if (i === en) { found = true; break; }
      if (++steps > 400000) break;
      const x = i % gw, y = (i / gw) | 0, gi = g[i];
      for (const [dx, dy, len] of DIRS) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= gw || ny >= gh) continue;
        const j = ny * gw + nx, c = cost[j]; if (!c) continue;
        if (dx && dy && (!cost[y * gw + nx] || !cost[ny * gw + x])) continue;      // no cutting corners
        const ng = gi + c * len * 0.5;
        if (stamp[j] === gen && g[j] <= ng) continue;
        g[j] = ng; prev[j] = i; stamp[j] = gen; push(ng + h(nx, ny), j);
      }
    }
    if (!found) return null;
    const pts = [], kinds = []; let i = en;
    while (i !== st) { pts.push([(i % gw) * S + 2, ((i / gw) | 0) * S + 2]); kinds.push(kind[i]); i = prev[i]; }
    pts.push([(st % gw) * S + 2, ((st / gw) | 0) * S + 2]); kinds.push(kind[st]);
    pts.reverse(); kinds.reverse();
    let length = 0; for (let k = 1; k < pts.length; k++) length += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    return { pts, kinds, length };
  }
  const kindAt = (x, y) => { if (!cost) build(); return kind[cell(x, y)]; };
  // Standing on the pavement with a main road's asphalt a step away: the kerb.
  function atMainKerb(x, y) {
    if (!cost) build(); if (kind[cell(x, y)] !== 1) return false;
    for (const [dx, dy] of DIRS) if (kind[cell(x + dx * 7, y + dy * 7)] === 4) return true;
    return false;
  }
  const snap = (x, y) => { if (!cost) build(); let i = nearestOpen(x, y, true); if (i < 0) i = nearestOpen(x, y, false); return i < 0 ? null : [(i % gw) * S + 2, ((i / gw) | 0) * S + 2]; };
  return { find, kindAt, atMainKerb, snap, build: () => { if (!cost) build(); }, S };
}

// ---------- the planned walk (route loop): pure helpers, tested in node (tests/routeloop.test.mjs) ----------
// kinds as in makeRouter: 0 not ground, 1 pavement or lane, 2 quiet asphalt, 3 traffic asphalt, 4 main-road asphalt.
export const TRAFFIC_KIND = 3;
// May a foot go from one cell to the next? Pavement to the asphalt of a road with vehicles only with a pass (the Cross
// prompt, half a second of pushing against the kerb, or the blocked pavement's "Walk round in the road").
export function stepAllowed(fromKind, toKind, pass) { return pass || !(fromKind < TRAFFIC_KIND && toKind >= TRAFFIC_KIND); }
// Where a walk along a path must pause for the kerb: every index standing on pavement whose next point is traffic asphalt.
export function kerbStops(kinds) { const out = []; for (let i = 0; i + 1 < kinds.length; i++) if (kinds[i] < TRAFFIC_KIND && kinds[i + 1] >= TRAFFIC_KIND) out.push(i); return out; }
// The point a fraction (0 to 1) of the way along a path, by length.
export function pointAt(pts, frac) {
  if (!pts.length) return null; let total = 0; const seg = [];
  for (let k = 1; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); seg.push(d); total += d; }
  let want = Math.max(0, Math.min(1, frac)) * total;
  for (let k = 0; k < seg.length; k++) { if (want <= seg[k]) { const f = seg[k] ? want / seg[k] : 0; return { i: k, x: pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, y: pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f }; } want -= seg[k]; }
  const last = pts[pts.length - 1]; return { i: pts.length - 1, x: last[0], y: last[1] };
}
// The nearest point of a path to (x, y): { i, d }.
export function nearestOnPath(pts, x, y) { let i = -1, d = Infinity; for (let k = 0; k < pts.length; k++) { const q = Math.hypot(pts[k][0] - x, pts[k][1] - y); if (q < d) { d = q; i = k; } } return { i, d }; }
// Length of a path in world pixels, from index a (default the start).
export function pathLength(pts, a = 0) { let n = 0; for (let k = Math.max(1, a + 1); k < pts.length; k++) n += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); return n; }
// One tap walks one leg: from index i to the next decision. Returns the index where the walk ends: the next kerb, the next
// authored point (extra: indices, such as the blocked pavement), or the end of the path (the stop), whichever comes first.
export function nextPause(kinds, i, extra = []) {
  const last = kinds.length - 1; let end = last;
  for (const k of kerbStops(kinds)) if (k > i && k < end) end = k;
  for (const k of extra) if (k > i && k < end) end = k;
  return end;
}
// How many taps the whole walk takes: one per leg end (kerbs, authored points, the stop) over every leg.
export function tapsFor(legs) { let n = 0; for (const l of legs) { let i = 0; const last = l.kinds.length - 1; for (;;) { n++; const e = nextPause(l.kinds, i, l.extra || []); if (e >= last) break; i = e; } } return n; }
// Chain the route finder through the route's points once: the line is the plan and does not move when the player wanders.
export function findVia(router, points) { const legs = []; for (let k = 1; k < points.length; k++) { const r = router.find(points[k - 1][0], points[k - 1][1], points[k][0], points[k][1]); if (!r) return null; legs.push(r); } return legs; }
// Has a walk along a path arrived at its door? Within 16 px of the door, or 26 px once near the end of the path, or at the
// path's last point: but only ever standing off traffic asphalt (v6 review: at the goose the walker stopped in the middle
// of Song Wat Road, 16 px from the door, and was left there). kind: the ground under the feet.
export function arrivedAt({ dDoor, i, last, dLast, kind }) {
  if (kind >= TRAFFIC_KIND) return false;
  return dDoor < 16 || (i >= last - 2 && dDoor < 26) || (i >= last && dLast < 7);
}
// Where a walk along this path counts as arrived (a walker stepping point by point): { i, x, y, kind }.
export function arrivalPoint(pts, kinds, door) {
  const last = pts.length - 1;
  for (let i = 0; i <= last; i++) { const q = pts[i];
    if (arrivedAt({ dDoor: Math.hypot(q[0] - door[0], q[1] - door[1]), i, last, dLast: Math.hypot(q[0] - pts[last][0], q[1] - pts[last][1]), kind: kinds[i] })) return { i, x: q[0], y: q[1], kind: kinds[i] }; }
  return { i: last, x: pts[last][0], y: pts[last][1], kind: kinds[last] };
}
