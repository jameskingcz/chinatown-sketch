// A plain ride app on a phone in your hand, in the game's drawing style. Ours, not copied.
// It is no app in particular: no brand name, no logo, no brand colour, and no words or figures at all. The price is
// shown as a dark bar, because the lesson gives no figure for an app ride.
import { INK, CORAL, PAL } from './vec.js';
import { kerbRoad, W, H, LW } from './kerb.js';

export function rideApp(v) {
  const c = v.x, BLUE = PAL.plate, PAPER = '#eef1f4', BAR = '#c3cad1';
  kerbRoad(v, true);
  v.alpha(0.55).rr(-4, -4, W + 8, H + 8, 0, '#1a1530', 0).alpha(1);            // the street falls back; the phone is what you look at
  v.el(151, 128, 13, 30, '#f6cfa8', LW);                                       // your fingers behind the phone
  v.rr(56, 6, 88, 156, 11, '#1f1a24', LW);
  v.rr(61, 12, 78, 146, 7, PAPER, 0);
  // the map: blocks, streets, the route from where you stand to the hotel
  c.save(); c.beginPath(); c.rect(61, 12, 78, 74); c.clip();
  v.rr(61, 12, 78, 74, 0, '#dfe6ea', 0);
  for (const [x, y, w, h] of [[64, 16, 20, 15], [88, 16, 26, 15], [118, 16, 18, 15], [64, 36, 20, 20], [88, 36, 26, 20], [118, 36, 18, 20], [64, 61, 20, 22], [88, 61, 26, 22], [118, 61, 18, 22]]) v.rr(x, y, w, h, 1.5, '#f7f9fa', 0);
  v.rr(96, 40, 10, 12, 1, '#cfe8d6', 0);
  for (const [col, w] of [[INK, 4.2], ['#3d6f9e', 2.4]]) { c.beginPath(); c.moveTo(74, 74); c.lineTo(74, 58.5); c.lineTo(116, 58.5); c.lineTo(116, 33.5); c.lineTo(128, 33.5); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
  v.el(74, 74, 3.6, 3.6, '#ffffff', 1.4); v.el(74, 74, 1.4, 1.4, INK, 0);
  v.poly([128, 34, 123.6, 25, 132.4, 25], CORAL, 1.3); v.el(128, 24, 4.6, 4.6, CORAL, 1.3); v.el(128, 24, 1.6, 1.6, '#ffffff', 0);
  v.rr(92, 55, 11, 7, 2.4, '#ffffff', 1.3); v.el(94.6, 62.2, 1.5, 1.5, INK, 0); v.el(100.4, 62.2, 1.5, 1.5, INK, 0);     // the car on its way
  c.restore();
  // the sheet: a car, two lines of grey, and the price as a dark bar. Then one button.
  v.rr(61, 84, 78, 74, 6, '#ffffff', 1.3);
  v.rr(94, 87.4, 12, 2, 1, BAR, 0);
  v.rr(65, 93, 70, 19, 3, '#f1f6fb', 1.2);
  v.rr(69, 99, 13, 7, 2.6, '#ffffff', 1.2); v.el(72, 106.4, 1.6, 1.6, INK, 0); v.el(79, 106.4, 1.6, 1.6, INK, 0);
  v.rr(87, 97.6, 22, 3.4, 1.5, '#8a929b', 0); v.rr(87, 104, 14, 2.8, 1.4, BAR, 0);
  v.rr(116, 98.6, 15, 6.4, 2, INK, 0);
  v.rr(69, 118.6, 13, 6, 2.6, '#ffffff', 1); v.rr(87, 117.6, 18, 3, 1.5, BAR, 0); v.rr(87, 123, 12, 2.6, 1.3, '#dde2e7', 0); v.rr(118, 118.6, 13, 5.4, 2, BAR, 0);
  v.rr(66, 133, 68, 14, 3, BLUE, 1.3); v.rr(88, 138.4, 24, 3.2, 1.6, '#ffffff', 0);
  v.el(57, 122, 7, 13, '#f6cfa8', LW);                                         // your thumb
}
