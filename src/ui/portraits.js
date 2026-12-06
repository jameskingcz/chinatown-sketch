// Big pixel faces for the cards (style B: a bit of acting). 64 x 64, drawn in code, shown at 3x or 4x.
// portrait(key) takes the keys listed in data/content/extras.json; anything not drawn yet gets a plain stand-in.
import { Pix, INK, CORAL, GOLD, CREAM, shade } from '../world/pix.js';
import { V, shadeHex } from '../world/vec.js';

// Faces are frame C: flat colour, thick ink line, big readable expression. 64 x 64 units drawn at 4x.
function face(o) {
  const v = new V(64, 64, 4), sk = o.skin, sd = shadeHex(sk, 0.86), PI = Math.PI, X = new Set(o.x || []);
  if (X.has('ring')) { v.el(52, 13, 9, 9, '#fffbe0', 1.6); v.el(52, 13, 5, 5, o.bg, 1.2); }
  if (X.has('flag')) { v.ln(55, 4, 55, 64, '#7f8a91', 2); v.poly([54, 5, 38, 10, 54, 17], '#ff8a2a', 1.6); }
  if (X.has('straps')) { v.rr(5, 46, 9, 20, 3, '#1f9e8f', 1.6); v.rr(50, 46, 9, 20, 3, '#1f9e8f', 1.6); }
  v.rr(8, 49, 48, 20, 9, o.shirt, 1.8);
  if (o.vest) { v.rr(8, 51, 11, 16, 5, sk, 1.6); v.rr(45, 51, 11, 16, 5, sk, 1.6); }
  v.rr(26, 42, 12, 10, 3, sd, 1.6);
  if (o.collar) { v.poly([24, 49, 32, 56, 27, 60], o.collar, 1.4); v.poly([40, 49, 32, 56, 37, 60], o.collar, 1.4); }
  if (o.style === 'long') v.rr(11, 14, 42, 40, 12, o.hair, 1.8);
  v.el(13.5, 30, 3.4, 4.6, sd, 1.6); v.el(50.5, 30, 3.4, 4.6, sd, 1.6);
  v.rr(15, 10, 34, 36, 14, sk, 1.8);
  if (o.burn) { v.alpha(0.55).rr(16.5, 22, 31, 12, 6, o.burn, 0).alpha(1); }
  const h = o.hair;
  if (o.style === 'bald') { v.rr(13.6, 22, 4, 8, 2, h, 1.2); v.rr(46.4, 22, 4, 8, 2, h, 1.2); }
  else { const c = v.x; c.beginPath(); c.moveTo(15, 24); c.quadraticCurveTo(14, 8, 32, 8); c.quadraticCurveTo(50, 8, 49, 24); c.quadraticCurveTo(44, 15, 32, 16); c.quadraticCurveTo(20, 15, 15, 24); c.closePath(); v._fs(h, 1.8); }
  if (o.style === 'bun') v.el(32, 6, 6, 5, h, 1.8);
  if (o.hat === 'sun') { v.rr(5, 11, 54, 6, 3, '#ffffff', 1.8); v.arc(32, 12, 15, PI, 2 * PI, '#ffffff', 1.8); v.ln(18, 11, 46, 11, '#e5322d', 2.6); }
  if (o.hat === 'bucket') { v.rr(9, 12, 46, 6, 3, GOLD, 1.8); v.arc(32, 13, 15, PI, 2 * PI, GOLD, 1.8); v.ln(18, 12, 46, 12, CORAL, 2.2); }
  if (o.hat === 'cap') { v.arc(32, 15, 17, PI, 2 * PI, '#ffffff', 1.8); v.rr(17, 13, 34, 5, 2.5, '#ffffff', 1.8); }
  if (o.hat === 'chef') v.rr(17, 4, 30, 11, 4, '#ffffff', 1.8);
  const ey = o.eyeY || 28;
  if (o.eyes === 'shades') { v.rr(17, ey - 4, 13, 9, 3, INK, 0); v.rr(34, ey - 4, 13, 9, 3, INK, 0); v.ln(30, ey - 1, 34, ey - 1, INK, 1.8); v.ln(20, ey - 1.5, 23, ey - 1.5, '#8ecae6', 1.4); v.ln(37, ey - 1.5, 40, ey - 1.5, '#8ecae6', 1.4); }
  else if (o.eyes === 'wide') { v.el(24, ey, 4.6, 4.6, '#ffffff', 1.4); v.el(40, ey, 4.6, 4.6, '#ffffff', 1.4); v.el(24, ey + 0.6, 1.9, 1.9, INK, 0); v.el(40, ey + 0.6, 1.9, 1.9, INK, 0); }
  else if (o.eyes === 'down') { v.el(24, ey + 1, 4.2, 3.4, '#ffffff', 1.4); v.el(40, ey + 1, 4.2, 3.4, '#ffffff', 1.4); v.el(24, ey + 2.6, 1.7, 1.5, INK, 0); v.el(40, ey + 2.6, 1.7, 1.5, INK, 0); v.ln(19.5, ey - 1, 28.5, ey - 1, INK, 1.6); v.ln(35.5, ey - 1, 44.5, ey - 1, INK, 1.6); }
  else if (o.eyes === 'happy') { v.arc(24, ey + 1.5, 3.4, PI, 2 * PI, null, 1.8, false); v.arc(40, ey + 1.5, 3.4, PI, 2 * PI, null, 1.8, false); }
  else if (o.eyes === 'closed') { v.ln(20.5, ey, 27.5, ey, INK, 1.8); v.ln(36.5, ey, 43.5, ey, INK, 1.8); }
  else { v.el(24, ey, 2, 2.6, INK, 0); v.el(40, ey, 2, 2.6, INK, 0); }
  if (o.brows) { const d = o.brows === 'sad' ? 1 : -1; v.ln(19.5, ey - 7 + d, 27, ey - 7 - d, INK, 1.6); v.ln(44.5, ey - 7 + d, 37, ey - 7 - d, INK, 1.6); }
  if (o.specs) { v.el(24, ey, 6, 6, null, 1.4); v.el(40, ey, 6, 6, null, 1.4); v.ln(30, ey, 34, ey, INK, 1.4); }
  const my = 38;
  if (o.mouth === 'grin') { v.rr(23, my - 3, 18, 8, 4, '#ffffff', 1.6); v.ln(23.6, my + 1, 40.4, my + 1, INK, 1); }
  else if (o.mouth === 'o') v.el(32, my, 3.4, 4, '#7a2e22', 1.6);
  else if (o.mouth === 'flat') v.ln(26, my, 38, my, INK, 1.8);
  else if (o.mouth === 'frown') v.arc(32, my + 4, 6, PI * 1.2, PI * 1.8, null, 1.8, false);
  else if (o.mouth === 'talk') { v.arc(32, my - 2, 7, 0, PI, '#7a2e22', 1.6); v.ln(26, my - 1.2, 38, my - 1.2, '#ffffff', 1.6); }
  else v.arc(32, my - 3, 6.5, PI * 0.15, PI * 0.85, null, 1.8, false);
  if (o.tache) v.rr(24, my - 6, 16, 4, 2, shadeHex(h, 0.85), 1.2);
  if (o.blush) { v.alpha(0.6).el(19.5, 35, 3, 2, '#ff8fa3', 0).el(44.5, 35, 3, 2, '#ff8fa3', 0).alpha(1); }
  if (X.has('sweat')) for (const [x, y] of [[9, 22], [55, 26], [52, 9]]) v.el(x, y, 1.8, 2.8, '#7cc4ea', 1.2);
  if (X.has('phone')) { v.rr(22, 50, 20, 16, 3, INK, 0); v.rr(24, 52, 16, 14, 2, '#bfe6f2', 0); v.ln(27, 56, 36, 56, '#ffffff', 1.6); }
  if (X.has('steam')) for (const [x, y] of [[8, 14], [13, 7], [6, 4]]) v.alpha(0.8).el(x, y, 4, 2.6, '#ffffff', 1).alpha(1);
  if (X.has('trousers')) { v.rr(1, 42, 13, 24, 3, '#3d5a80', 1.6); for (const [x, y] of [[5, 47], [10, 52], [5, 57]]) v.el(x, y, 1.2, 1.2, GOLD, 0); }
  if (X.has('card')) { v.rr(44, 34, 14, 22, 2, INK, 0); v.rr(46, 36, 10, 16, 1, '#8ecae6', 0); }
  if (X.has('noodles')) for (let i = 0; i < 4; i++) { const c = v.x; c.beginPath(); c.moveTo(4, 50 + i * 2.4); c.quadraticCurveTo(32, 60 + i * 3, 60, 50 + i * 2.4); c.strokeStyle = '#f3e3b0'; c.lineWidth = 1.6; c.stroke(); }
  return v;
}
const PEOPLE = {
  influencer: { bg: '#ffd6e8', skin: '#f3c9a8', hair: '#e9c46a', style: 'long', hat: 'sun', eyes: 'shades', mouth: 'grin', shirt: '#ff7eb6', blush: true, x: ['ring'] },
  tank_top: { bg: '#cfe8f7', skin: '#f08f7a', burn: '#ff6b5a', hair: '#c9a26b', eyes: 'wide', mouth: 'o', shirt: '#ffffff', vest: true, brows: 'sad', x: ['sweat'] },
  phone_zombie: { bg: '#d9d4ee', skin: '#e8b48c', hair: '#3a2a2a', eyes: 'down', eyeY: 29, mouth: 'flat', shirt: '#7b6fd0', x: ['phone'] },
  tour_flag: { bg: '#fdebc2', skin: '#e8b48c', hair: '#3a2a2a', hat: 'bucket', eyes: 'happy', mouth: 'talk', shirt: '#e5322d', x: ['flag'] },
  twenty_years: { bg: '#e7ddd4', skin: '#e8ae8c', hair: '#e7e2db', style: 'bald', eyes: 'closed', mouth: 'talk', shirt: '#74a36b', tache: true, collar: '#8fbf86', brows: 'up' },
  big_man: { bg: '#ffe2b8', skin: '#e8a47c', hair: '#6b4226', eyes: 'shades', mouth: 'grin', shirt: '#3aa6b9', x: ['card'] },
  ironed_shirt: { bg: '#e6f0e0', skin: '#dba678', hair: '#2b2028', eyes: 'happy', mouth: 'smile', shirt: '#ffffff', collar: '#eef3f6' },
  tuk_tuk_driver: { bg: '#cfe0ff', skin: '#dba678', hair: '#2b2028', hat: 'cap', eyes: 'happy', mouth: 'grin', shirt: '#2f6fd0' },
  auntie_wok: { bg: '#ffe9d0', skin: '#dba678', hair: '#2b2028', style: 'bun', eyes: 'dot', mouth: 'smile', shirt: '#1f9e8f', x: ['steam'] },
  trouser_seller: { bg: '#e9e0f7', skin: '#b98562', hair: '#2b2028', eyes: 'happy', mouth: 'grin', shirt: '#7a4fa0', x: ['trousers'] },
  solo_woman: { bg: '#fde2d8', skin: '#e8b48c', hair: '#6b4226', style: 'long', eyes: 'dot', mouth: 'smile', shirt: CORAL },
  backpacker: { bg: '#dff0e4', skin: '#f6cfa8', hair: '#c9a26b', eyes: 'happy', mouth: 'smile', shirt: '#74a36b', hat: 'cap', x: ['straps'] },
  retired_couple: { bg: '#f3ead8', skin: '#f6cfa8', hair: '#e7e2db', eyes: 'happy', mouth: 'smile', shirt: '#8ecae6', specs: true },
  small_person: { bg: '#fff3c4', skin: '#f3c9a8', hair: '#6b4226', eyes: 'wide', mouth: 'frown', shirt: GOLD, brows: 'up' },
  shopkeeper: { bg: '#f0e4f4', skin: '#dba678', hair: '#2b2028', style: 'long', eyes: 'dot', mouth: 'smile', shirt: '#b5179e', blush: true },
  noodle_puller: { bg: '#fdf1d6', skin: '#dba678', hair: '#2b2028', hat: 'chef', eyes: 'dot', mouth: 'flat', shirt: '#ffffff', x: ['noodles'] },
  you_melting: { bg: '#ffd9a0', skin: '#f6cfa8', hair: '#6b4226', hat: 'cap', eyes: 'closed', mouth: 'frown', shirt: CORAL, brows: 'sad', x: ['sweat'] },
  you_pink: { bg: '#ffd9c8', skin: '#f29a86', burn: '#ff6b5a', hair: '#6b4226', hat: 'cap', eyes: 'wide', mouth: 'flat', shirt: CORAL },
  you_phone: { bg: '#d9d4ee', skin: '#f6cfa8', hair: '#6b4226', hat: 'cap', eyes: 'down', eyeY: 29, mouth: 'flat', shirt: CORAL, x: ['phone'] },
  you_urgent: { bg: '#fff0b8', skin: '#f6cfa8', hair: '#6b4226', hat: 'cap', eyes: 'wide', mouth: 'o', shirt: CORAL, brows: 'sad', x: ['sweat'] },
  you: { bg: '#ffe9d0', skin: '#f6cfa8', hair: '#6b4226', hat: 'cap', eyes: 'dot', mouth: 'smile', shirt: CORAL },
  you_happy: { bg: '#fff0b8', skin: '#f6cfa8', hair: '#6b4226', hat: 'cap', eyes: 'happy', mouth: 'grin', shirt: CORAL, blush: true },
  food_tour: { bg: '#e2f2ea', skin: '#e8b48c', hair: '#3a2a2a', eyes: 'happy', mouth: 'talk', shirt: '#2d6a4f' },
};
function catPortrait() {
  const g = new Pix(64, 64), c = '#e8964a', l = '#f0a860';
  g.r(8, 30, 48, 30, c); g.r(14, 18, 36, 26, l); g.r(14, 10, 8, 10, c); g.r(42, 10, 8, 10, c); g.r(16, 13, 4, 5, '#f7a8c8'); g.r(44, 13, 4, 5, '#f7a8c8');
  g.r(20, 30, 8, 2, INK); g.r(36, 30, 8, 2, INK); g.r(30, 35, 4, 3, '#f7a8c8'); g.r(28, 39, 3, 2, INK); g.r(33, 39, 3, 2, INK); for (const y of [34, 38]) { g.r(6, y, 8, 1, '#fff'); g.r(50, y, 8, 1, '#fff'); }
  for (let i = 0; i < 4; i++) g.r(18 + i * 8, 46, 4, 10, shade(c, 0.8));
  g.outline(INK); g.text('Z', 50, 4, '#fff', { shadow: INK }); g.text('Z', 56, 12, '#fff', { shadow: INK });
  return g;
}
export const MISSING = new Set();   // keys asked for and not drawn (for the debugger and the full-day run)
function standIn(key) { MISSING.add(key); // not drawn yet: a framed question card with the key, so nothing is ever blank
  const g = new Pix(64, 64); g.r(6, 6, 52, 52, CREAM); g.r(6, 6, 52, 4, CORAL); g.text('?', 32, 20, CORAL, { s: 3, align: 'c' });
  g.outline(INK); return g;
}

// Things rather than people: small scenes, same 64 x 64 frame.
const R_ = (g, x, y, w, h, c, a) => g.r(x, y, w, h, c, a);
const SCENES = {
  goose_tray: ['#ffe9d0', (g) => { g.ell(32, 46, 26, 8, '#cfd8dc'); g.ell(32, 44, 24, 7, '#eef1f4'); for (let i = 0; i < 5; i++) { g.r(14 + i * 8, 32, 6, 12, '#a0522d'); g.r(14 + i * 8, 32, 6, 3, '#c97a50'); } g.r(40, 20, 12, 10, '#f3e9d8'); g.r(48, 12, 5, 10, '#f3e9d8'); g.r(52, 12, 5, 3, '#f4a22b'); g.p(50, 14, INK); for (const x of [20, 30, 42]) g.r(x, 22, 2, 6, '#fff', 0.7); }],
  shutters: ['#e7ddd4', (g) => { g.r(8, 8, 48, 50, '#8a8f98'); for (let y = 10; y < 56; y += 4) g.r(8, y, 48, 1, '#6b6f78'); g.r(8, 8, 48, 3, '#4a4450'); g.r(28, 50, 8, 5, '#33293a'); g.r(22, 26, 20, 12, CREAM); g.r(24, 29, 16, 2, CORAL); g.r(24, 33, 11, 2, '#8a8480'); }],
  two_stalls: ['#fdebc2', (g) => { for (const [x, c] of [[4, '#d62828'], [34, '#2a9d8f']]) { g.r(x, 34, 26, 16, '#aab4ba'); g.r(x, 34, 26, 3, '#e3e6e8'); for (let i = 0; i < 26; i++) g.r(x + i, 16, 1, 8, (i >> 2) & 1 ? c : CREAM); g.r(x + 12, 24, 2, 10, '#7f8a91'); g.r(x + 3, 50, 3, 6, INK); g.r(x + 20, 50, 3, 6, INK); } g.r(8, 28, 4, 6, '#e9c46a'); g.r(16, 29, 6, 5, '#a0522d'); for (let i = 0; i < 7; i++) g.r(36 + i * 3, 28, 2, 6, i % 2 ? '#f3d9b1' : '#d8553f'); }],
  taxi_meter: ['#dff0e4', (g) => { g.r(10, 14, 44, 34, '#33293a'); g.r(14, 18, 36, 14, '#1f3d2b'); g.text('35', 20, 21, '#7ff0a0', { s: 1 }); g.text('ZZZ', 34, 21, '#7ff0a0'); g.r(16, 36, 8, 6, '#d62828'); g.r(28, 36, 8, 6, '#8a8f98'); g.r(40, 36, 8, 6, '#8a8f98'); g.r(26, 48, 12, 8, '#4a4450'); }],
  rain_cloud: ['#b9c9d8', (g) => { g.ell(24, 22, 14, 9, '#eef1f4'); g.ell(40, 20, 14, 10, '#dfe6e9'); g.ell(32, 26, 20, 7, '#cfd8dc'); for (let i = 0; i < 9; i++) { const x = 12 + i * 5, y = 36 + (i % 3) * 6; g.r(x, y, 2, 6, '#5b8fd0'); } }],
  puddle_neon: ['#2a2450', (g) => { g.ell(32, 44, 24, 9, '#3d5a80'); g.r(18, 40, 10, 2, '#ff7eb6'); g.r(30, 44, 14, 2, '#7ff0d0'); g.r(22, 48, 12, 2, GOLD); g.r(40, 8, 8, 24, '#c22d2d'); g.r(40, 8, 8, 2, GOLD); g.r(14, 10, 8, 20, '#1f5f5b'); g.r(14, 10, 8, 2, '#7ff0d0'); }],
  museum_door: ['#e6f0e0', (g) => { g.r(12, 10, 40, 48, CREAM); g.r(10, 8, 44, 4, '#8a8480'); g.r(22, 22, 20, 36, '#22577a'); g.r(31, 22, 2, 36, '#1a3f5a'); g.r(16, 14, 32, 5, '#33293a'); g.r(19, 16, 26, 1, GOLD); g.p(28, 40, GOLD); g.p(35, 40, GOLD); }],
  temple_gate: ['#fdf1d6', (g) => { g.r(4, 18, 56, 4, '#2f7d4f'); g.r(10, 12, 44, 6, '#d9722e'); g.r(20, 7, 24, 5, '#d9722e'); g.r(31, 2, 2, 6, GOLD); g.r(4, 22, 56, 2, GOLD); g.r(10, 24, 8, 34, '#b9302a'); g.r(46, 24, 8, 34, '#b9302a'); g.r(18, 24, 28, 6, CREAM); g.r(24, 40, 16, 18, '#7a4a3a'); g.r(31, 40, 2, 18, '#5a3528'); }],
  locked_door: ['#e7ddd4', (g) => { g.r(14, 8, 36, 50, '#7a4a3a'); g.r(16, 10, 14, 20, '#8a5a44'); g.r(34, 10, 14, 20, '#8a5a44'); g.r(16, 34, 14, 22, '#8a5a44'); g.r(34, 34, 14, 22, '#8a5a44'); g.r(27, 30, 10, 9, GOLD); g.ring(32, 28, 4, '#8a8f98'); g.r(31, 33, 2, 3, INK); }],
  gold_shop: ['#7a1f1f', (g) => { g.r(6, 10, 52, 8, GOLD); for (let i = 0; i < 5; i++) g.r(10 + i * 10, 12, 5, 4, '#7a1f1f'); g.r(6, 22, 52, 34, '#5a1414'); for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) { g.r(10 + x * 8, 26 + y * 10, 5, 2, GOLD); g.p(12 + x * 8, 29 + y * 10, '#fff3b0'); } }],
  neon_signs: ['#2a2450', (g) => { [['#ff7eb6', 6], ['#7ff0d0', 22], [GOLD, 38], ['#8ecae6', 52]].forEach(([c, x], i) => { g.r(x - 1, 6 + i * 3, 10, 40, c, 0.25); g.r(x, 7 + i * 3, 8, 38, '#33293a'); g.r(x, 7 + i * 3, 8, 1, c); g.r(x, 44 + i * 3, 8, 1, c); for (let k = 0; k < 4; k++) { g.r(x + 2, 11 + i * 3 + k * 8, 4, 1, c); g.r(x + 3, 12 + i * 3 + k * 8, 2, 4, c); } }); }],
  tiny_cafe: ['#f3ead8', (g) => { g.r(14, 30, 36, 6, '#b08968'); g.r(18, 36, 3, 20, '#8a6a48'); g.r(43, 36, 3, 20, '#8a6a48'); g.r(24, 18, 14, 12, CREAM); g.r(38, 21, 4, 6, CREAM); g.r(26, 20, 10, 3, '#7a4a3a'); g.r(28, 8, 2, 7, '#fff', 0.8); g.r(33, 6, 2, 9, '#fff', 0.8); }],
  mrt_gate: ['#cfe0f0', (g) => { g.r(6, 8, 52, 12, '#22577a'); g.text('M', 32, 10, '#fff', { align: 'c' }); g.r(12, 28, 10, 28, '#8a8f98'); g.r(42, 28, 10, 28, '#8a8f98'); g.r(22, 36, 20, 4, CORAL); g.r(14, 30, 6, 4, '#7ff0a0'); g.r(44, 30, 6, 4, '#7ff0a0'); }],
  empty_pier: ['#bfe0e6', (g) => { g.r(0, 34, 64, 30, '#6d9c98'); for (let i = 0; i < 6; i++) g.r(4 + i * 11, 40 + (i % 2) * 8, 7, 1, '#9cc4bd'); g.r(18, 26, 30, 6, '#b08968'); for (let x = 18; x < 48; x += 5) g.r(x, 26, 1, 6, '#93714f'); g.r(20, 32, 3, 14, '#93714f'); g.r(43, 32, 3, 14, '#93714f'); g.r(44, 8, 2, 18, '#7f8a91'); g.r(36, 8, 9, 6, '#f4722b'); }],
  pile_of_shoes: ['#fdf1d6', (g) => { [['#d8553f', 10, 44], ['#3d5a80', 24, 46], ['#74a36b', 38, 43], ['#e9c46a', 18, 36], ['#7a4fa0', 32, 35], ['#fff', 26, 26]].forEach(([c, x, y]) => { g.r(x, y, 14, 5, c); g.r(x + 8, y - 3, 6, 4, c); g.r(x, y + 5, 14, 1, shade(c, 0.6)); }); }],
  granita: ['#e9d6f2', (g) => { g.r(22, 22, 20, 30, '#eef1f4', 0.9); g.r(24, 24, 16, 26, '#7b2d5b'); g.r(24, 24, 16, 6, '#b05a8a'); g.ell(32, 22, 9, 4, '#c97aa5'); g.r(36, 6, 2, 22, CORAL); g.r(26, 52, 12, 3, '#cfd8dc'); for (const [x, y] of [[27, 32], [35, 38], [29, 44]]) g.p(x, y, '#fff'); }],
  old_door: ['#e9e0c8', (g) => { g.r(12, 8, 40, 50, '#2f6f5f'); g.r(14, 10, 17, 46, '#3a8a76'); g.r(33, 10, 17, 46, '#3a8a76'); g.ring(27, 34, 2, GOLD); g.ring(36, 34, 2, GOLD); g.r(10, 6, 44, 3, '#b9302a'); g.r(18, 14, 9, 12, '#256b5b'); g.r(37, 14, 9, 12, '#256b5b'); }],
  plastic_stool: ['#fdebc2', (g) => { g.r(18, 22, 28, 8, CORAL); g.r(18, 22, 28, 2, '#ff9f92'); g.r(20, 30, 4, 24, '#b8392b'); g.r(40, 30, 4, 24, '#b8392b'); g.r(24, 38, 16, 3, '#b8392b'); g.ell(32, 16, 8, 3, CREAM); g.r(30, 8, 1, 5, '#fff', 0.8); g.r(34, 6, 1, 7, '#fff', 0.8); }],
  grey_pudding: ['#e7e2db', (g) => { g.ell(32, 44, 22, 7, '#fff'); g.ell(32, 40, 18, 8, '#6b6660'); g.ell(32, 37, 15, 5, '#8a8480'); g.r(26, 35, 4, 2, '#cfc8c2'); g.r(46, 26, 3, 16, '#cfd8dc'); g.ell(47, 24, 3, 3, '#cfd8dc'); }],
  crocodile: ['#cfe8d8', (g) => { g.r(0, 44, 64, 20, '#6d9c98'); g.r(8, 36, 44, 10, '#4f7a4a'); g.r(44, 34, 16, 8, '#4f7a4a'); g.r(52, 42, 8, 2, '#fff'); for (let x = 12; x < 44; x += 6) g.r(x, 33, 3, 3, '#3d5f39'); g.r(48, 31, 4, 4, '#4f7a4a'); g.p(50, 32, INK); g.r(2, 38, 8, 4, '#4f7a4a'); }],
};
function scene(key) { const g = new Pix(64, 64); SCENES[key][1](g); g.outline(INK); return g; }

// look = { skin, hair } overrides who is drawn (the influencer's look comes from the seed).
export function portrait(key, look) {
  if (key === 'monitor_lizard') return lizardPortrait();
  const o = PEOPLE[key] ? { ...PEOPLE[key], ...(look || {}) } : null, sc = SCENES[key];
  const bg = o ? o.bg : sc ? sc[0] : key === 'sleeping_cat' ? '#ffe6c2' : '#eef1f4';
  if (o) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 256, 256); x.drawImage(face(o).c, 0, 0); c.dataset.drawn = 'yes'; return c; }
  const out = new Pix(64, 64); out.r(0, 0, 64, 64, bg);
  out.blit(sc ? scene(key) : key === 'sleeping_cat' ? catPortrait() : standIn(key), 0, 0);
  out.c.dataset.drawn = sc || key === 'sleeping_cat' ? 'yes' : 'stand-in'; out.c.style.imageRendering = 'pixelated';   // the object scenes are still the pixel drawings
  return out.c;
}
// The water monitor (frame C, vectors): long, olive, yellow-spotted, minding its own business. puffed: the throat is up, which means go away.
export function lizardCanvas(puffed) {
  const v = new V(150, 62, 4), c = v.x, G = '#7c8a45', D = '#5c6a32', Y = '#e9d36a';
  c.beginPath(); c.moveTo(52, 40); c.bezierCurveTo(30, 44, 14, 30, 5, 44); c.bezierCurveTo(1, 51, 8, 56, 14, 50); c.strokeStyle = INK; c.lineWidth = 9.4; c.stroke(); c.strokeStyle = G; c.lineWidth = 6.4; c.stroke();   // the tail, curled
  for (const [x, y, a] of [[58, 48, 0.5], [92, 48, -0.4]]) { c.save(); c.translate(x, y); c.rotate(a); v.rr(-4, 0, 8, 12, 3.5, D, 1.6); v.rr(-7, 9, 14, 5, 2.5, D, 1.6); c.restore(); }   // far legs
  v.el(76, 38, 30, 11, G, 1.8);
  if (puffed) v.el(113, 41, 9, 8, Y, 1.8);
  c.beginPath(); c.moveTo(98, 30); c.bezierCurveTo(110, 24, 124, 25, 139, 31); c.bezierCurveTo(146, 34, 144, 40, 138, 40); c.bezierCurveTo(124, 42, 110, 46, 98, 45); c.closePath(); v._fs(G, 1.8);   // neck and head
  for (const [x, y] of [[60, 34], [70, 31], [82, 31], [93, 34], [66, 41], [78, 42], [90, 41], [104, 33], [112, 32]]) v.el(x, y, 1.7, 1.3, Y, 0);
  for (const [x, y, a] of [[64, 44, 0.9], [98, 44, -0.2]]) { c.save(); c.translate(x, y); c.rotate(a); v.rr(-4.4, 0, 8.8, 13, 3.6, G, 1.8); v.rr(-8, 10, 16, 5.6, 2.6, G, 1.8); c.restore(); }   // near legs
  v.el(131, 31.6, 2.6, 2.6, '#fff7c2', 1.2); v.el(131.6, 31.8, 1.1, 1.3, INK, 0); v.ln(127, 28.4, 134.6, 29, INK, 1.4); v.ln(138, 38.4, 143.4, 37.6, INK, 1);
  c.beginPath(); c.moveTo(143, 36); c.lineTo(148, 34.4); c.moveTo(143, 36); c.lineTo(148.4, 37.4); c.strokeStyle = '#d6407a'; c.lineWidth = 1.3; c.stroke();   // the tongue, tasting the air
  return v.c;
}
function lizardPortrait() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#bfe0e6'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#6d9c98'; x.fillRect(0, 0, 256, 92); x.fillStyle = '#d9d2c4'; x.fillRect(0, 92, 256, 164);
  x.strokeStyle = INK; x.lineWidth = 6; x.beginPath(); x.moveTo(0, 92); x.lineTo(256, 92); x.stroke();
  x.strokeStyle = '#9cc4bd'; x.lineWidth = 5; x.lineCap = 'round'; for (const [a, b] of [[24, 30], [120, 54], [190, 26], [70, 70]]) { x.beginPath(); x.moveTo(a, b); x.lineTo(a + 34, b); x.stroke(); }
  const l = lizardCanvas(false); x.drawImage(l, 0, 0, l.width, l.height, 6, 96, 244, 244 * l.height / l.width); c.dataset.drawn = 'yes'; return c;
}
// A person without the coloured square behind them, for standing in a close-up scene. null if the key is not a person.
export function bust(key, look) { return PEOPLE[key] ? face({ ...PEOPLE[key], ...(look || {}) }).c : null; }
export const isPerson = (key) => !!PEOPLE[key];
export const DRAWN = [...Object.keys(PEOPLE), ...Object.keys(SCENES), 'sleeping_cat', 'monitor_lizard'];
