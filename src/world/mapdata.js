// The map in memory: ground classes, street graph, lookups, sun and shade. No Phaser in here.
import { buildGrid, CLS, WALKABLE, STREET, FACADE } from './raster.js';
export { CLS, WALKABLE, STREET, FACADE };

export const DAY_START = 9 * 60, DAY_END = 18 * 60 + 30;

export async function loadMap(url) {
  const map = await (await fetch(url)).json();
  const g = buildGrid(map);
  const W = g.W, H = g.H, cls = g.cls;

  // ---- building buckets, for chunk drawing ----
  const B = 256, bw = Math.ceil(W / B), bh = Math.ceil(H / B), bBuckets = Array.from({ length: bw * bh }, () => []);
  map.buildings.forEach((b, i) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let k = 0; k < b.p.length; k += 2) { x0 = Math.min(x0, b.p[k]); x1 = Math.max(x1, b.p[k]); y0 = Math.min(y0, b.p[k + 1]); y1 = Math.max(y1, b.p[k + 1]); }
    b.box = [x0, y0, x1, y1];
    for (let cy = Math.max(0, (y0 - 20) >> 8); cy <= Math.min(bh - 1, (y1 + 20) >> 8); cy++)
      for (let cx = Math.max(0, (x0 - 20) >> 8); cx <= Math.min(bw - 1, (x1 + 20) >> 8); cx++) bBuckets[cy * bw + cx].push(i);
  });

  // ---- street segments in buckets, and the walking graph ----
  const S = 128, sw = Math.ceil(W / S), sh = Math.ceil(H / S), sBuckets = Array.from({ length: sw * sh }, () => []);
  const segs = [], nodes = new Map();
  const node = (x, y) => { const k = x + ',' + y; let n = nodes.get(k); if (!n) { n = { x, y, e: [] }; nodes.set(k, n); } return n; };
  map.streets.forEach((s, si) => {
    const c = STREET[s.c], name = s.n === undefined ? '' : map.names[s.n], th = s.n === undefined ? '' : ((map.namesTh || [])[s.n] || '');
    for (let i = 0; i + 3 < s.p.length; i += 2) {
      const x0 = s.p[i], y0 = s.p[i + 1], x1 = s.p[i + 2], y1 = s.p[i + 3], len = Math.hypot(x1 - x0, y1 - y0);
      if (len < 0.5) continue;
      const sg = { x0, y0, x1, y1, len, c: s.c, name, si, u: s.u };
      const id = segs.push(sg) - 1, r = c.w / 2;
      for (let by = Math.max(0, Math.floor((Math.min(y0, y1) - r) / S)); by <= Math.min(sh - 1, Math.floor((Math.max(y0, y1) + r) / S)); by++)
        for (let bx = Math.max(0, Math.floor((Math.min(x0, x1) - r) / S)); bx <= Math.min(sw - 1, Math.floor((Math.max(x0, x1) + r) / S)); bx++) sBuckets[by * sw + bx].push(id);
      if (s.u) continue;
      const inside = (x, y) => x > 8 && y > 8 && x < W - 8 && y < H - 8;
      if (!inside(x0, y0) || !inside(x1, y1)) continue; // the graph stops at the edge of the box
      const a = node(x0, y0), b = node(x1, y1);
      a.e.push({ to: b, len, c: s.c, veh: c.v, fwd: true, name, th });
      b.e.push({ to: a, len, c: s.c, veh: c.v && !s.o, fwd: !s.o, name, th });
    }
  });
  const nodeList = [...nodes.values()];
  const vehNodes = nodeList.filter((n) => n.e.some((e) => e.veh));

  const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? CLS.BLOCK : cls[(y | 0) * W + (x | 0)];
  const walkable = (x, y) => WALKABLE[at(x, y)] === 1;

  function nearestStreet(x, y, maxD) {
    const bx = Math.min(sw - 1, Math.max(0, Math.floor(x / S))), by = Math.min(sh - 1, Math.max(0, Math.floor(y / S)));
    let best = null, bd = maxD === undefined ? 60 : maxD;
    for (const id of sBuckets[by * sw + bx]) {
      const s = segs[id], dx = s.x1 - s.x0, dy = s.y1 - s.y0;
      let t = ((x - s.x0) * dx + (y - s.y0) * dy) / (s.len * s.len); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - s.x0 - t * dx, y - s.y0 - t * dy) - STREET[s.c].w / 2; // distance beyond the street's edge
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  // ---- sun and shade ----
  // minutes = minutes since midnight. Bangkok in the cool season: the sun stays in the southern sky all day.
  function sun(minutes) {
    const t = Math.max(0, Math.min(1, (minutes - 6.5 * 60) / (11.3 * 60)));      // sunrise about 06:30, sunset about 17:50
    const elev = Math.sin(t * Math.PI) * 53;                                       // degrees
    const az = (112 + t * 136) * Math.PI / 180;                                    // south-east to south-west
    const up = elev > 1.5;
    const len = up ? Math.min(30, 9 / Math.tan(elev * Math.PI / 180)) : 0;         // shadow length in pixels
    return { up, elev, dx: Math.sin(az), dy: -Math.cos(az), len, heat: up ? Math.max(0, Math.sin(elev * Math.PI / 180) / Math.sin(53 * Math.PI / 180)) : 0 };
  }
  function inShade(x, y, s) { // s = sun(minutes). True when a building stands between this spot and the sun.
    if (!s.up) return true;
    for (let k = 2; k <= s.len; k += 2) if (at(x + s.dx * k, y + s.dy * k) === CLS.BLOCK) return true;
    return false;
  }

  function settle(x, y) { // nudge a point off a wall or roof on to the nearest ground, for people who follow street centre lines
    if (walkable(x, y)) return y;
    for (let d = 1; d <= FACADE + 4; d++) { if (walkable(x, y + d)) return y + d; if (walkable(x, y - d)) return y - d; }
    return y;
  }

  return { map, W, H, cls, at, walkable, nearestStreet, sun, inShade, settle, segs, nodes: nodeList, vehNodes, buildingsNear: (cx, cy) => bBuckets[cy * bw + cx] || [], chunksX: bw, chunksY: bh };
}

export function clockText(minutes) { const m = Math.max(0, Math.floor(minutes)); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); }
