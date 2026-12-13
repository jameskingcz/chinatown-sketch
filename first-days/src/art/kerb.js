// The night kerb, copied from games/bangkok-day/src/ui/backdrops.js at commit 738a172: the helpers awning, cables, sky and dusk (lines 18, 25, 27, 30)
// and the road variant of kerb() (lines 140 to 148), unchanged. Left out: the two Chinese blade signs (that font is not bundled here).
import { INK, CORAL, GOLD, TEAL, PAL } from './vec.js';

export const W = 200, H = 150, LW = 1.7;
const PI = Math.PI;
function awning(v, x, y, w, h, a, b, n) { v.stripes(x, y, w, h, a, b, n || 9); v.rr(x, y, w, h, 1.6, null, LW); for (let i = 0; i < (n || 9); i++) v.arc(x + (i + 0.5) * w / (n || 9), y + h, w / (n || 9) / 2, 0, PI, i % 2 ? b : a, LW * 0.8); }
function cables(v, y) { const c = v.x; for (const [a, b, d] of [[y, y + 6, 10], [y + 3, y + 1, 14], [y + 6, y + 9, 8]]) { c.beginPath(); c.moveTo(-4, a); c.quadraticCurveTo(W / 2, a + d, W + 4, b); c.strokeStyle = INK; c.lineWidth = 0.9; c.stroke(); } }
function sky(v, night) { v.rr(-4, -4, W + 8, H + 8, 0, night ? '#2a2450' : '#9ad8f5', 0); if (night) { for (const [x, y] of [[20, 8], [64, 5], [120, 10], [170, 6], [150, 16]]) v.el(x, y, 0.8, 0.8, '#fff7c2', 0); } else { v.el(176, 14, 9, 9, GOLD, LW); for (const [x, y] of [[36, 12], [104, 8]]) { v.alpha(0.9).el(x, y, 13, 4.6, '#ffffff', 0).el(x + 8, y - 3, 8, 4.4, '#ffffff', 0).alpha(1); } } }
function dusk(v, a) { v.alpha(a).rr(-4, -4, W + 8, H + 8, 0, '#2a1650', 0).alpha(1); }

// v: a V(200, 150) canvas. n: true for night.
export function kerbRoad(v, n) {
  const c = v.x;
  sky(v, n);
  let x = -8, i = 0; for (const [w, h, col, aw] of [[44, 38, PAL.cream, PAL.neonRed], [38, 46, PAL.mint, TEAL], [50, 34, PAL.pink, GOLD], [40, 44, '#ffe08a', '#3d6f9e'], [46, 40, PAL.cream, CORAL]]) {
    v.rr(x, 56 - h, w, h, 1, col, LW); v.rr(x - 1, 56 - h - 2.4, w + 2, 4, 1.4, '#ffffff', 1.3);
    const nw = w > 44 ? 3 : 2, gap = (w - nw * 8) / (nw + 1); for (let k = 0; k < nw; k++) { const wx = x + gap + k * (8 + gap), wy = 56 - h + 6; c.beginPath(); c.moveTo(wx, wy + 13); c.lineTo(wx, wy + 4); c.arc(wx + 4, wy + 4, 4, PI, 0); c.lineTo(wx + 8, wy + 13); c.closePath(); v._fs(n ? '#ffd98a' : ['#3f8f7f', '#c8743a', '#3d6f9e'][i % 3], 1.1); v.ln(wx + 4, wy, wx + 4, wy + 13, INK, 0.7); }
    v.rr(x + 3, 44, w - 6, 12, 1, '#3a3046', 1.2); awning(v, x + 1, 40, w - 2, 5, aw, '#ffffff', 6); x += w; i++; }
  v.rr(151, 4, 2.6, 52, 0.6, '#8a8f98', 1.1); v.ln(145, 9, 159, 9, INK, 1.6); cables(v, 8); v.rr(-4, 56, W + 8, 8, 0, PAL.pave, LW);
  v.rr(-4, 64, W + 8, 54, 0, PAL.asphalt, LW); for (let k = 4; k < W; k += 34) v.rr(k, 89, 18, 3, 1, GOLD, 0);
  for (let k = -4; k < W + 8; k += 16) v.rr(k, 118, 16, 7, 0, (k / 16) % 2 ? '#ffffff' : PAL.neonRed, 1.1);
  v.rr(-4, 125, W + 8, 30, 0, PAL.pave, 0); for (let k = -10; k < W + 20; k += 22) v.ln(k, 126, k - 7, H, PAL.paveLine, 1); v.ln(-4, 125, W + 4, 125, INK, 1.2);
  if (n) dusk(v, 0.26);
}
