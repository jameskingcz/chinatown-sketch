// wheel, taxiSide and taxiEnd copied from games/bangkok-day/src/world/sprites.js (lines 76, 96 to 111) at commit 2ac29f1.
// One change: each takes a scale argument s (texture pixels per unit), so the taxi can be drawn large and stay sharp.
import { V, INK, PAL, UI_FONT } from './vec.js';

const wheel = (v, x, y, r) => { v.el(x, y, r, r, '#2a2430'); v.el(x, y, r * 0.4, r * 0.4, '#cfd8dc', 0); };
export function taxiSide(a, b2, s) { // Bangkok taxis: all pink, or green over yellow
  const v = new V(46, 24, s);
  wheel(v, 10, 19.5, 3.4); wheel(v, 35, 19.5, 3.4);
  v.rr(2, 10, 42, 9, 3.5, b2 || a); v.rr(2, 10, 42, 4.8, 3, a, 0); v.rr(2, 10, 42, 9, 3.5, null);
  v.poly([11, 10, 15, 4, 31, 4, 36, 10], a); v.poly([14, 9.6, 16.6, 5.2, 22.4, 5.2, 22.4, 9.6], '#bfe6f2', 0.7); v.poly([24, 9.6, 24, 5.2, 30, 5.2, 33.4, 9.6], '#bfe6f2', 0.7);
  v.rr(19, 1.4, 8, 2.8, 1, '#ffffff', 0.7); v.text('TAXI', 23, 3.6, 2.2, INK, UI_FONT); v.el(3, 13.4, 1.2, 1.2, '#fff3b0', 0.5); v.el(43.2, 13.4, 1, 1.2, PAL.neonRed, 0.5);
  return v;
}
export function taxiEnd(a, b2, back, s) {
  const v = new V(24, 26, s);
  wheel(v, 5, 21.5, 2.4); wheel(v, 19, 21.5, 2.4);
  v.rr(2.5, 11, 19, 10, 3, b2 || a); v.rr(2.5, 11, 19, 5, 3, a, 0); v.rr(2.5, 11, 19, 10, 3, null);
  v.poly([5, 11, 7, 4.6, 17, 4.6, 19, 11], a); v.poly([6.8, 10.4, 8.2, 5.8, 15.8, 5.8, 17.2, 10.4], back ? '#9fc4d2' : '#bfe6f2', 0.7);
  v.rr(8.5, 1.6, 7, 2.8, 1, '#ffffff', 0.7); const c = back ? PAL.neonRed : '#fff3b0'; v.el(5, 14.6, 1.3, 1.3, c, 0.5); v.el(19, 14.6, 1.3, 1.3, c, 0.5); v.rr(9, 16, 6, 2.6, 0.6, '#ffffff', 0.5);
  return v;
}
