// The four new drawings of the taxi scene, in the game's style (frame C: flat shapes, a thick ink line, the street palette).
// Ours, not copied. Each fills a V(200, 150) canvas. Rules kept (games/bangkok-day/THAI-LOOK.md and the content file):
// nothing on the dashboard but the meter; the driver is an ordinary man at work; no brand names or logos; the meter
// shows nothing, or a figure handed in from the numbers block. The only words drawn are TAXI (as on the game's taxi) and HOTEL.
import { INK, PAL, UI_FONT } from './vec.js';
import { kerbRoad, W, H, LW } from './kerb.js';
import { taxiEnd } from './taxi.js';

const G = PAL.taxiGreen, Y = PAL.taxiYellow, CABIN = '#2b2540', TRIM = '#3a3046', SEAT = '#6b5f80', SEAT_HI = '#7b6f92', GLASS = '#6f83ad';
// The driver: a plain shirt, no hat, nothing exaggerated.
export const DRIVER = { skin: '#dba678', hair: '#2b2028', shirt: '#dfe9f5', collar: '#ffffff' };
const path = (c, p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); };
const ring = (c, x, y, rx, ry, col, w) => { for (const [k, lw] of [[INK, w + 2.2], [col, w]]) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.strokeStyle = k; c.lineWidth = lw; c.stroke(); } };

// The meter: a small box with a screen. Dark, or lit green with the figure. Nothing else is ever on the dashboard.
function meter(v, x, y, w, st) {
  const h = w * 0.56, lit = st.meter != null;
  if (lit) v.alpha(0.28).rr(x - w * 0.12, y - h * 0.2, w * 1.24, h * 1.4, h * 0.3, '#7ff0a0', 0).alpha(1);
  v.rr(x, y, w, h, w * 0.09, '#4a4058', Math.max(1, w * 0.035));
  v.rr(x + w * 0.1, y + h * 0.14, w * 0.8, h * 0.5, w * 0.04, lit ? '#1f3d2b' : '#14111d', Math.max(0.7, w * 0.025));
  if (lit) v.text(String(st.meter), x + w / 2, y + h * 0.56, h * 0.44, '#7ff0a0', UI_FONT, 'center', 800);
  for (let i = 0; i < 3; i++) v.rr(x + w * (0.12 + i * 0.28), y + h * 0.74, w * 0.2, h * 0.13, 0.6, lit && i === 0 ? PAL.neonRed : '#8a8f98', 0);
}

// The taxi has stopped and you have opened the back door. Close up, from the pavement: the driver at the wheel, seen
// through the front window, turned towards you; the meter on the dashboard; the back seat through the open door.
// Traffic keeps left, so the car points left and the driver sits on the far side.
export function taxiDoor(v, st, driverFace) {
  const c = v.x;
  kerbRoad(v, true);
  v.rr(-4, 64, W + 8, 82, 0, PAL.asphalt, LW); v.rr(-4, 145, W + 8, 9, 0, '#c9bfae', LW);   // the road right up to the kerb stone at your feet
  // body: green over yellow, running off both edges of the picture
  v.rr(-16, 88, 240, 46, 8, Y, 0); c.save(); c.beginPath(); c.rect(-16, 88, 240, 20); c.clip(); v.rr(-16, 88, 240, 46, 8, G, 0); c.restore(); v.rr(-16, 88, 240, 46, 8, null, LW);
  v.el(6, 132, 15, 15, '#2a2430', LW); v.el(6, 132, 6, 6, PAL.steel, 0);
  // cabin, roof and the lit sign
  v.poly([22, 89, 48, 18, 214, 18, 214, 89], G, LW);
  v.alpha(0.3).rr(80, 1, 48, 19, 6, '#fff3b0', 0).alpha(1); v.rr(84, 4, 40, 13, 2.5, '#fff3b0', LW); v.text('TAXI', 104, 14.2, 9.5, INK, UI_FONT, 'center', 700);
  // front window, and what you see through it
  const win = [32, 86, 53, 25, 118, 25, 118, 86];
  v.poly(win, GLASS, 0);
  c.save(); path(c, win); c.clip();
  v.rr(16, 71, 52, 20, 4, TRIM, 1.3);                           // the dashboard: only the meter stands on it
  meter(v, 43, 57.4, 24, st);
  c.drawImage(driverFace(st.face || 'plain'), 60, 26, 62, 62);
  ring(c, 66, 76, 4, 13, '#4a4058', 2.2);                       // the steering wheel, edge on
  c.restore();
  v.poly(win, null, 1.5);
  v.rr(19, 77, 15, 10, 4, G, LW);                               // wing mirror
  v.rr(94, 95, 15, 4.4, 2, '#ffffff', 1.1); v.ln(118, 89, 118, 133, INK, 1.2);
  // the back door stands open: the dark cabin and the back seat
  v.rr(126, 25, 96, 112, 3, CABIN, LW);
  v.rr(166, 46, 52, 56, 8, SEAT, 1.5); v.rr(150, 98, 70, 17, 6, SEAT_HI, 1.5); v.rr(126, 115, 96, 22, 0, '#1f1a2c', 0); v.ln(126, 115, 222, 115, INK, 1.2);
  // the door itself, swung out towards you: you see its inner side
  const door = [126, 24, 158, 12, 158, 147, 126, 133];
  v.poly(door, '#5a5470', LW);
  v.poly([130.5, 30, 153.5, 21, 153.5, 82, 130.5, 84], '#8fa3c4', 1.3);
  v.rr(134, 99, 16, 5, 2.4, TRIM, 1.1); v.rr(132, 112, 20, 3, 1.5, '#4a4458', 0);
  v.poly([158, 12, 164, 13.6, 164, 148, 158, 147], G, LW); c.save(); path(c, [158, 108, 164, 108, 164, 148, 158, 147]); c.clip(); v.poly([158, 12, 164, 13.6, 164, 148, 158, 147], Y, 0); c.restore(); v.poly([158, 12, 164, 13.6, 164, 148, 158, 147], null, LW);
}

// From the back seat, looking forward: the windscreen and the night street, the dashboard with the meter and nothing
// else on it, the two front seats, and the driver from behind (he sits on the right).
export function backSeat(v, st) {
  const c = v.x;
  v.rr(-4, -4, W + 8, H + 8, 0, CABIN, 0);
  const screen = [12, 68, 26, 9, 174, 9, 188, 68];
  v.poly(screen, '#2a2450', 0);
  c.save(); path(c, screen); c.clip();
  for (const [x, y] of [[40, 14], [92, 12], [150, 15], [120, 20]]) v.el(x, y, 0.8, 0.8, '#fff7c2', 0);
  // shophouses either side, running away down the street
  v.poly([0, 68, 0, 16, 40, 22, 78, 40, 78, 68], '#4a4468', 1.3); v.poly([200, 68, 200, 14, 158, 22, 122, 40, 122, 68], '#514a70', 1.3);
  for (const [x, y, w, h] of [[20, 28, 7, 9], [34, 31, 6, 8], [47, 35, 5, 7], [58, 39, 4, 6], [176, 27, 7, 9], [162, 30, 6, 8], [150, 34, 5, 7], [139, 38, 4, 6]]) v.rr(x, y, w, h, 1, '#ffd98a', 0.8);
  for (const [x, y, col] of [[28, 47, PAL.neonRed], [50, 50, '#7ff0d0'], [168, 46, PAL.taxiYellow], [146, 50, PAL.neonRed]]) v.rr(x, y, 9, 4, 1.5, col, 0.8);
  v.poly([78, 68, 96, 40, 104, 40, 122, 68], PAL.asphalt, 1.3);
  for (const [y, w] of [[44, 1], [50, 1.6], [58, 2.4]]) v.rr(100 - w / 2, y, w, 4, 0.5, PAL.tukGold, 0);
  c.restore();
  v.poly(screen, null, LW);
  v.rr(86, 11, 28, 8, 3, TRIM, 1.3);                                     // rear-view mirror
  v.rr(-4, 68, W + 8, 30, 0, TRIM, LW); v.ln(-4, 74, W + 4, 74, '#4a4058', 1.2);     // the dashboard
  ring(c, 150, 78, 21, 19, '#4a4058', 4);                                // steering wheel
  meter(v, 72, 40, 56, st);
  // the driver from behind: shoulders, neck, the back of his head
  v.rr(112, 88, 78, 44, 14, DRIVER.shirt, LW);
  v.el(135.5, 62, 3, 4.6, '#c9966a', 1.3); v.el(166.5, 62, 3, 4.6, '#c9966a', 1.3);
  v.rr(144, 72, 14, 14, 3, '#c9966a', 1.3); v.el(151, 59, 15.4, 17, DRIVER.hair, LW);
  // the front seats
  for (const x of [20, 120]) { v.rr(x, 90, 62, 76, 14, SEAT, LW); v.rr(x + 15, 72, 32, 22, 9, SEAT_HI, LW); v.ln(x + 10, 112, x + 52, 112, '#5a4f6e', 1.3); }
}

// The hotel entrance at night: a lit doorway under a canopy, and the taxi at the kerb, seen from behind.
// A generic hotel: the board says HOTEL and nothing else.
export function hotel(v, st) {
  const c = v.x;
  v.rr(-4, -4, W + 8, H + 8, 0, '#2a2450', 0);
  for (const [x, y] of [[6, 8], [194, 12], [4, 40]]) v.el(x, y, 0.8, 0.8, '#fff7c2', 0);
  v.rr(14, -6, 172, 127, 2, '#cfc3b0', LW);
  for (let i = 0; i < 4; i++) { const x = 26 + i * 41; v.rr(x, 6, 24, 23, 2, i === 1 || i === 2 ? '#ffd98a' : '#4a5578', 1.3); v.ln(x + 12, 6, x + 12, 29, INK, 0.8); v.rr(x - 2, 29, 28, 3.4, 1, '#a99d8a', 1.1); }
  v.rr(64, 37, 72, 14, 3, '#1f1a24', LW); v.text('HOTEL', 100, 47.6, 9.5, '#ffd98a', UI_FONT, 'center', 700);
  v.poly([50, 56, 150, 56, 160, 66, 40, 66], '#1f9e8f', LW); v.rr(40, 66, 120, 3.6, 1, '#ffffff', 1.1);
  v.alpha(0.22).el(100, 122, 70, 13, '#ffd98a', 0).alpha(1);
  v.rr(62, 69.6, 76, 49, 2, '#ffe7ac', LW);                                  // the lit lobby behind glass doors
  v.rr(108, 99, 22, 13, 1.5, '#b08968', 1.1); v.el(119, 93, 2.6, 2.6, '#fff7c2', 0.9);
  v.ln(100, 69.6, 100, 118.6, INK, 1.4); v.rr(95.4, 90, 2, 11, 1, INK, 0); v.rr(102.6, 90, 2, 11, 1, INK, 0);
  for (const x of [52, 148]) { v.alpha(0.3).el(x, 79, 8.5, 8.5, '#fff3b0', 0).alpha(1); v.rr(x - 2.6, 75, 5.2, 8.4, 2, '#fff3b0', 1.3); }
  for (const x of [43, 146]) { v.rr(x, 105, 11, 14, 2, '#b5523a', LW); v.el(x + 5.5, 99, 9, 8, '#2f7d4f', LW); v.el(x + 2.4, 94, 5, 5.4, '#4f9a5a', 1.3); }
  v.rr(56, 117, 88, 5, 1, '#e7ddd4', 1.3);
  v.rr(-4, 121.6, W + 8, 14, 0, '#c9bfae', LW); for (let k = -10; k < W + 20; k += 24) v.ln(k, 122.6, k - 5, 135, '#b3a892', 1);
  for (let k = -4; k < W + 8; k += 16) v.rr(k, 135, 16, 5, 0, (k / 16) % 2 ? '#d9d2dc' : '#a8453f', 1.1);
  v.rr(-4, 140, W + 8, 14, 0, PAL.asphalt, LW);
  if (!(st && st.byApp)) c.drawImage(taxiEnd(G, Y, true, 12).c, -3, 96.4, 50, 54.2);   // the taxi you came in, from behind (no taxi if you came by app)
}
