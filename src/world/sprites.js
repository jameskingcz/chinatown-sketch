// Every sprite in the world, drawn in code in the frame C style (chunky, flat colour, thick ink outline) and packed
// into one atlas at S texture pixels per world pixel. People are about 20 x 28 world pixels; the origin is at the feet.
import { V, S, INK, CORAL, GOLD, CREAM, TEAL, PAL, THAI_FONT, TC_FONT, UI_FONT, shadeHex } from './vec.js';
import { rng } from './pix.js';
import { THAI, CHINESE } from './signs.js';

const SK = ['#f6cfa8', '#dba678', '#f3c9a8', '#b98562', '#e8b48c', '#8d5a3c'];
const frames = [];
const add = (name, v, ox, oy) => { frames.push({ name, v, ox: ox === undefined ? v.w / 2 : ox, oy: oy === undefined ? v.h : oy }); return v; };
const PI = Math.PI;

// ---------- people ----------
// face: 'f' front, 'b' back, 's' side (facing right). pose: 0 stand, 1 and 2 the two walk frames.
function person(o, face, pose) {
  const v = new V(22, 30), sk = o.skin, sh = o.shirt, pa = o.pants, lg = o.legs || pa, shoe = o.shoe || '#3a3340', b = pose === 1 ? 0.8 : 0, cx = 11;
  if (o.pre && face !== 'b') o.pre(v, face, b);
  if (face === 's') { const sp = pose === 1 ? 2.6 : pose === 2 ? 0.4 : 1; v.rr(cx - 1.6 - sp, 20.5, 3.2, 6, 1.3, lg); v.rr(cx - 1.6 + sp, 20.5, 3.2, 6, 1.3, lg); v.rr(cx - 1.4 - sp, 25.6, 4.4, 2.2, 1, shoe); v.rr(cx - 1.4 + sp, 25.6, 4.4, 2.2, 1, shoe); }
  else { const l = pose === 1 ? 1.5 : 0, r = pose === 2 ? 1.5 : 0; v.rr(cx - 4.2, 20.5, 3.4, 6 - l, 1.3, lg); v.rr(cx + 0.8, 20.5, 3.4, 6 - r, 1.3, lg); v.rr(cx - 4.6, 25.6 - l, 4.2, 2.2, 1, shoe); v.rr(cx + 0.4, 25.6 - r, 4.2, 2.2, 1, shoe); }
  if (face === 's') { v.rr(cx - 4.2, 12.5 + b, 8.4, 10 - b, 3, sh); v.rr(cx - 1, 14 + b, 2.8, 6.5, 1.4, o.arm || shadeHex(sh, 0.9)); v.el(cx + (pose === 1 ? 1.6 : 0.4), 20.6 + b, 1.3, 1.3, sk, 0.7); }
  else { v.rr(cx - 6.9, 13.5 + b, 3, 6.5 - (pose === 1 ? 1 : 0), 1.5, o.arm || sh); v.rr(cx + 3.9, 13.5 + b, 3, 6.5 - (pose === 2 ? 1 : 0), 1.5, o.arm || sh); v.rr(cx - 4.8, 12.5 + b, 9.6, 10 - b, 3, sh); }
  if (o.mid) o.mid(v, face, b);
  v.el(cx, 7.6 + b, 5.9, 5.6, sk);
  const h = o.hair;
  if (face === 'b') { v.el(cx, 7.2 + b, 5.9, 5.3, h); if (o.long) v.rr(cx - 5.9, 6 + b, 11.8, 9, 3, h); }
  else if (face === 's') { v.arc(cx, 7.4 + b, 5.9, PI * 0.95, PI * 1.9, h); v.rr(cx - 5.9, 5 + b, 3.6, o.long ? 9.5 : 5.5, 1.6, h); v.el(cx + 3.2, 8 + b, 0.75, 0.9, INK, 0); v.ln(cx + 3.6, 10.8 + b, cx + 5, 10.6 + b, INK, 0.6); }
  else { v.arc(cx, 7.4 + b, 5.9, PI * 1.02, PI * 1.98, h); if (o.long) { v.rr(cx - 6.4, 5.5 + b, 2.6, 9.5, 1.3, h); v.rr(cx + 3.8, 5.5 + b, 2.6, 9.5, 1.3, h); }
    if (!o.noFace) { v.el(cx - 2.2, 8.4 + b, 0.75, 0.9, INK, 0); v.el(cx + 2.2, 8.4 + b, 0.75, 0.9, INK, 0); v.arc(cx, 10 + b, 1.5, 0.15 * PI, 0.85 * PI, null, 0.6, false); } }
  if (o.post) o.post(v, face, b, pose);
  return v;
}
function addPerson(name, o, halo) {
  for (const face of ['f', 'b', 's']) for (const pose of [0, 1, 2]) {
    let v = person(o, face, pose);
    if (halo) { const g = new V(22, 30), x = g.x; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); for (let a = 0; a < 16; a++) x.drawImage(v.c, Math.cos(a / 16 * 2 * PI) * 1.3 * S, Math.sin(a / 16 * 2 * PI) * 1.3 * S); x.globalCompositeOperation = 'source-in'; x.fillStyle = halo; x.fillRect(0, 0, g.c.width, g.c.height); x.globalCompositeOperation = 'source-over'; x.drawImage(v.c, 0, 0); x.restore(); v = g; }
    add(`${name}_${face}${pose}`, v, 11, 28);
  }
}
const cap = (col, peak) => (v, f, b) => { v.arc(11, 6.6 + b, 6.1, PI, 2 * PI, col); if (f === 'f') v.rr(6, 5.6 + b, 10, 2, 1, peak || col); else if (f === 's') v.rr(11, 5.4 + b, 8, 2, 1, peak || col); };
const bucket = (col, band) => (v, f, b) => { v.rr(3.6, 4.6 + b, 14.8, 2.6, 1.3, col); v.arc(11, 5.2 + b, 5.4, PI, 2 * PI, col); v.ln(6, 4.4 + b, 16, 4.4 + b, band, 1.1); };
const both = (...fs) => (v, f, b, p) => fs.forEach((fn) => fn && fn(v, f, b, p));

const PEOPLE = {
  player: { skin: '#f6cfa8', hair: '#6b4226', shirt: CORAL, pants: '#3d5a80', shoe: '#ffffff',
    pre: (v, f, b) => { if (f === 'f') v.rr(4.2, 12 + b, 13.6, 9, 3, TEAL); },
    mid: (v, f, b) => { if (f === 'f') { v.ln(8.2, 13 + b, 8.2, 19, '#157a6e', 1.2); v.ln(13.8, 13 + b, 13.8, 19, '#157a6e', 1.2); } else if (f === 'b') { v.rr(5.4, 12.4 + b, 11.2, 9.4, 3, TEAL); v.rr(8, 15 + b, 6, 4, 1.2, '#157a6e', 0.6); } else v.rr(4, 12.6 + b, 4.6, 8.6, 2, TEAL); },
    post: cap('#ffffff', '#ffffff') },
  influencer: { skin: '#f3c9a8', hair: '#e9c46a', long: true, shirt: '#ff7eb6', pants: '#ff7eb6', legs: '#f3c9a8', shoe: '#ffffff', noFace: true,
    post: (v, f, b) => { v.rr(2.6, 3.6 + b, 16.8, 2.4, 1.2, '#ffffff'); v.arc(11, 4.4 + b, 5.2, PI, 2 * PI, '#ffffff'); v.ln(6.2, 3.6 + b, 15.8, 3.6 + b, PAL.neonRed, 1.1);
      if (f === 'f') { v.rr(6.6, 7 + b, 8.8, 2.6, 1.2, INK, 0); v.rr(8.6, 10.2 + b, 4.8, 1.8, 0.9, '#ffffff', 0.5); v.rr(16.6, 6 + b, 2.6, 4.6, 0.8, '#8ecae6', 0.7); } else if (f === 's') v.rr(12.5, 7 + b, 4, 2.4, 1, INK, 0); } },
  friend: { skin: '#b98562', hair: '#2b2028', shirt: '#4a4450', pants: '#33293a', post: (v, f, b) => { if (f !== 'b') v.el(3.4, 15 + b, 3.6, 5, '#f4f6f8'); } },
  tank: { skin: '#f08f7a', hair: '#c9a26b', shirt: '#ffffff', arm: '#f08f7a', pants: '#588157', legs: '#f08f7a', shoe: GOLD, noFace: true,
    post: (v, f, b) => { if (f === 'f') { v.el(8.8, 8.3 + b, 1.3, 1.3, '#fff', 0.5); v.el(13.2, 8.3 + b, 1.3, 1.3, '#fff', 0.5); v.el(8.8, 8.5 + b, 0.5, 0.5, INK, 0); v.el(13.2, 8.5 + b, 0.5, 0.5, INK, 0); v.el(11, 10.9 + b, 0.9, 1, INK, 0); v.rr(4.6, 15, 12.8, 7, 1, '#ffffff'); v.ln(6.5, 17, 9.5, 19.5, TEAL, 0.8); v.ln(12, 19.6, 15.5, 16.6, CORAL, 0.8); } v.arc(11, 6.4 + b, 6, PI, 2 * PI, '#7fb7e6'); v.rr(4, 5.6 + b, 14, 1.8, 0.9, '#7fb7e6'); } },
  vendor: { skin: '#dba678', hair: '#2b2028', shirt: '#ffffff', pants: '#3d6f9e', mid: (v, f, b) => { if (f !== 'b') v.rr(7, 14 + b, 8, 8, 1.5, TEAL, 0.7); }, post: (v, f, b) => v.rr(6, 1.6 + b, 10, 3.4, 1.5, '#ffffff') },
  porter: { skin: '#dba678', hair: '#2b2028', shirt: '#6a994e', pants: '#4a4450', post: (v, f, b) => { if (f !== 'b') v.rr(3.5, 12 + b, 15, 7.5, 1, '#d9b88a'); v.rr(4.5, -0.2 + b, 13, 6, 1, '#d9b88a'); v.ln(11, 0 + b, 11, 5.6 + b, '#b08968', 0.8); } },
  leader: { skin: '#e8b48c', hair: '#3a2a2a', shirt: PAL.neonRed, pants: '#4a4450', post: bucket(GOLD, CORAL) },
  seller: { skin: '#b98562', hair: '#2b2028', shirt: '#7a4fa0', pants: '#4a4450', post: (v, f, b) => { if (f !== 'b') { v.rr(0.8, 12 + b, 5.6, 10, 1.5, '#3d5a80'); v.rr(15.6, 12 + b, 5.6, 10, 1.5, TEAL); for (const [x, y] of [[2.5, 14], [4.5, 17], [2.5, 20], [17.3, 14], [19.3, 17], [17.3, 20]]) v.el(x, y + b, 0.6, 0.6, GOLD, 0); } } },
  oldman: { skin: '#e8ae8c', hair: '#e7e2db', shirt: '#74a36b', pants: '#c9b79c', post: (v, f, b) => { if (f === 'f') { v.el(11, 5 + b, 4.4, 2.6, '#e8ae8c', 0); v.rr(8.4, 9.6 + b, 5.2, 1.6, 0.8, '#e7e2db', 0.5); } } },
  auntie: { skin: '#dba678', hair: '#2b2028', shirt: '#b5179e', pants: '#2a2030', post: (v, f, b) => { if (f !== 'b') v.rr(0.6, 16 + b, 4.4, 5.6, 1, '#ffffff'); for (const [x, y] of [[8.5, 15], [12.5, 16.5], [10, 19]]) v.el(x, y + b, 0.6, 0.6, '#fde2f3', 0); } },
  local0: { skin: '#dba678', hair: '#2b2028', shirt: '#eef1f4', pants: '#3d5a80' },
  local1: { skin: '#b98562', hair: '#2b2028', shirt: GOLD, pants: '#4a4450', long: true },
  local2: { skin: '#e8b48c', hair: '#8a8f98', shirt: '#8ecae6', pants: '#8a5a44' },
  winman: { skin: '#dba678', hair: '#2b2028', shirt: PAL.vest, pants: '#33293a', mid: (v, f, b) => { if (f === 'b') v.text('7', 11, 20 + b, 5.5, '#fff', UI_FONT); else v.ln(11, 13 + b, 11, 22, '#fff', 0.9); } },   // motorbike-taxi rider: the orange vest is the uniform
};
function follower(i) {
  const R = rng(900 + i), pick = (a) => a[(R() * a.length) | 0];
  return { skin: pick(SK), hair: pick(['#3a2a2a', '#c9a26b', '#8a8f98', '#6b4226', '#d9d2c0']), shirt: pick(['#8ecae6', '#ffffff', '#7fc8a0', '#5b8fd0', '#c9a0e0', '#49c3b4']), pants: pick(['#4a4450', '#3d5a80', '#8a5a44', '#588157']),
    mid: (v, f, b) => { if (f === 'f') v.rr(9, 15 + b, 4, 3, 0.8, '#33293a', 0.6); if (f === 'b') v.rr(6.6, 13 + b, 8.8, 7.6, 2.4, '#5a5562', 0.8); }, post: bucket(GOLD, CORAL) };
}
function zombie(i) {
  const R = rng(500 + i), pick = (a) => a[(R() * a.length) | 0], sk = pick(SK);
  return { skin: sk, hair: pick(['#3a2a2a', '#c9a26b', '#6b4226', '#a8544a', '#2b2028']), shirt: pick(['#7b6fd0', '#3aa6b9', '#f4a22b', '#74a36b', '#c05a8a']), pants: pick(['#4a4450', '#3d5a80', '#d9d2c0']), long: R() < 0.4, noFace: true,
    post: (v, f, b) => { if (f === 'f') { v.ln(8, 9.6 + b, 9.6, 9.6 + b, INK, 0.8); v.ln(12.4, 9.6 + b, 14, 9.6 + b, INK, 0.8); v.rr(8.2, 14.5 + b, 5.6, 5, 1, INK, 0); v.rr(9, 15.3 + b, 4, 3.4, 0.6, '#bfe6f2', 0); } else if (f === 's') { v.rr(14.4, 14 + b, 3.4, 5, 0.8, INK, 0); v.rr(15, 14.7 + b, 2.2, 3.4, 0.5, '#bfe6f2', 0); } } };
}

// ---------- vehicles ----------
const wheel = (v, x, y, r) => { v.el(x, y, r, r, '#2a2430'); v.el(x, y, r * 0.4, r * 0.4, '#cfd8dc', 0); };
function tuktukSide() {
  const v = new V(48, 30), B = PAL.tukBlue, Y = PAL.tukGold;
  wheel(v, 8, 24, 3.4); wheel(v, 36, 24, 4);
  v.rr(3, 14, 40, 8.5, 3, B); v.ln(6, 19, 40, 19, Y, 1.4); v.el(3.4, 17.5, 1.6, 1.6, '#fff3b0');
  v.ln(9, 6, 9, 14); v.ln(22, 6, 22, 14); v.ln(42, 6, 42, 14);
  v.rr(11, 7.5, 6, 6, 2, '#dba678'); v.arc(14, 9, 3.2, PI, 2 * PI, '#2b2028'); v.rr(10, 12, 8, 4, 1.5, '#ffffff');
  v.rr(25, 9.5, 15, 5, 1.5, PAL.neonRed); v.el(31, 8, 3.2, 3.2, '#f3c9a8'); v.arc(31, 7.4, 3.3, PI, 2 * PI, GOLD); v.el(30, 8.6, 0.5, 0.5, INK, 0); v.el(32.2, 8.6, 0.5, 0.5, INK, 0); v.arc(31.1, 9.4, 1.1, 0.1 * PI, 0.9 * PI, null, 0.5, false);
  v.rr(5, 2, 40, 4.6, 2.2, Y); for (let x = 8; x < 44; x += 4) v.el(x, 7.2, 0.7, 0.7, PAL.neonRed, 0);
  return v;
}
function tuktukEnd(back) {
  const v = new V(28, 30), B = PAL.tukBlue, Y = PAL.tukGold;
  wheel(v, 5, 24, 2.6); wheel(v, 23, 24, 2.6); if (!back) wheel(v, 14, 25, 2.4);
  v.rr(3, 13, 22, 10, 3, B); v.ln(4.5, 18.5, 23.5, 18.5, Y, 1.4); v.ln(4.5, 6, 4.5, 13); v.ln(23.5, 6, 23.5, 13);
  if (back) { v.rr(6, 9, 16, 5, 1.5, PAL.neonRed); v.el(10.5, 7.6, 3, 3, GOLD); v.el(17.5, 7.6, 3, 3, '#3a2a2a'); v.rr(10, 16, 8, 3.4, 0.8, '#ffffff', 0.6); v.el(5.6, 15.4, 1.2, 1.2, PAL.neonRed, 0.5); v.el(22.4, 15.4, 1.2, 1.2, PAL.neonRed, 0.5); }
  else { v.rr(6, 7, 16, 6.5, 1.5, '#bfe6f2'); v.el(14, 9.6, 3, 3, '#dba678'); v.arc(14, 9, 3.1, PI, 2 * PI, '#2b2028'); v.el(14, 16, 2, 2, '#fff3b0'); }
  v.rr(3, 2, 22, 4.6, 2.2, Y);
  return v;
}
function taxiSide(a, b2) { // Bangkok taxis: all pink, or green over yellow
  const v = new V(46, 24);
  wheel(v, 10, 19.5, 3.4); wheel(v, 35, 19.5, 3.4);
  v.rr(2, 10, 42, 9, 3.5, b2 || a); v.rr(2, 10, 42, 4.8, 3, a, 0); v.rr(2, 10, 42, 9, 3.5, null);
  v.poly([11, 10, 15, 4, 31, 4, 36, 10], a); v.poly([14, 9.6, 16.6, 5.2, 22.4, 5.2, 22.4, 9.6], '#bfe6f2', 0.7); v.poly([24, 9.6, 24, 5.2, 30, 5.2, 33.4, 9.6], '#bfe6f2', 0.7);
  v.rr(19, 1.4, 8, 2.8, 1, '#ffffff', 0.7); v.text('TAXI', 23, 3.6, 2.2, INK, UI_FONT); v.el(3, 13.4, 1.2, 1.2, '#fff3b0', 0.5); v.el(43.2, 13.4, 1, 1.2, PAL.neonRed, 0.5);
  return v;
}
function taxiEnd(a, b2, back) {
  const v = new V(24, 26);
  wheel(v, 5, 21.5, 2.4); wheel(v, 19, 21.5, 2.4);
  v.rr(2.5, 11, 19, 10, 3, b2 || a); v.rr(2.5, 11, 19, 5, 3, a, 0); v.rr(2.5, 11, 19, 10, 3, null);
  v.poly([5, 11, 7, 4.6, 17, 4.6, 19, 11], a); v.poly([6.8, 10.4, 8.2, 5.8, 15.8, 5.8, 17.2, 10.4], back ? '#9fc4d2' : '#bfe6f2', 0.7);
  v.rr(8.5, 1.6, 7, 2.8, 1, '#ffffff', 0.7); const c = back ? PAL.neonRed : '#fff3b0'; v.el(5, 14.6, 1.3, 1.3, c, 0.5); v.el(19, 14.6, 1.3, 1.3, c, 0.5); v.rr(9, 16, 6, 2.6, 0.6, '#ffffff', 0.5);
  return v;
}
function riderSide() { // motorbike taxi: orange vest
  const v = new V(32, 30);
  wheel(v, 6, 24.5, 3.4); wheel(v, 26, 24.5, 3.4);
  v.rr(6, 17, 18, 5, 2.4, '#3aa6b9'); v.ln(25, 12, 26, 20, INK, 1.6); v.ln(23, 11.6, 27.5, 11.6, INK, 1.4); v.el(27.6, 15, 1.2, 1.2, '#fff3b0', 0.5);
  v.rr(11, 15, 5, 7, 2, '#33293a'); v.rr(10.5, 8.5, 8, 9, 3, PAL.vest); v.ln(16, 11.5, 23, 12.5, PAL.vest, 2.6); v.ln(16, 11.5, 23, 12.5, INK, 0); 
  v.el(14.5, 5.6, 4.2, 4, '#dba678'); v.arc(14.5, 5.2, 4.5, PI * 0.95, PI * 2.05, '#f4f6f8'); v.el(16.6, 6.4, 0.6, 0.7, INK, 0);
  return v;
}
function riderEnd(back) {
  const v = new V(18, 30);
  wheel(v, 9, 25, 2.6); v.rr(5.5, 16, 7, 7, 2, '#3aa6b9'); v.ln(2.5, 12.5, 15.5, 12.5, INK, 1.4);
  v.rr(4.5, 8.5, 9, 9.5, 3, PAL.vest); if (back) v.text('7', 9, 16, 5.5, '#fff', UI_FONT);
  v.el(9, 5.4, 4.2, 4, back ? '#f4f6f8' : '#dba678'); v.arc(9, 5, 4.5, PI, 2 * PI, '#f4f6f8'); if (!back) { v.el(7.4, 6.4, 0.6, 0.7, INK, 0); v.el(10.6, 6.4, 0.6, 0.7, INK, 0); v.el(9, 17.5, 1.4, 1.4, '#fff3b0', 0.5); }
  return v;
}

// ---------- street kit ----------
function cart(label) { // steel body, glass case, pot, clipped-on menu in Thai
  const v = new V(42, 30);
  wheel(v, 8, 26.5, 2.4); wheel(v, 33, 26.5, 2.4);
  v.rr(3, 13, 36, 12, 2, PAL.steel); v.ln(3.6, 17, 38.4, 17, '#9aa7ad', 0.7);
  v.rr(5, 4.5, 15, 8.5, 1.5, '#dff3f8'); for (let i = 0; i < 4; i++) v.rr(6.6 + i * 3.3, 7.5, 2.2, 4.6, 0.8, ['#e9c46a', CORAL, '#f3d9b1', '#a0522d'][i], 0.5);
  v.el(29, 11.4, 6, 2.6, '#4a4450'); v.el(29, 10.4, 4.6, 1.6, '#f3d9b1', 0.5);
  v.rr(6, 18, 30, 6, 1, '#ffffff', 0.7); v.text(label, 21, 23, 4.6, PAL.neonRed, THAI_FONT);
  return v;
}
function umbrella(a, b) { const v = new V(32, 26); v.ln(16, 9, 16, 26, '#7f8a91', 1.2); const c = v.x; c.save(); c.beginPath(); c.ellipse(16, 8, 14.5, 6.5, 0, 0, 2 * PI); c.clip(); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? b : a; c.fillRect(1.5 + i * 3.7, 0, 3.8, 16); } c.restore(); v.el(16, 8, 14.5, 6.5, null); v.el(16, 8, 0.9, 0.9, INK, 0); return v; }
const stool = (c) => { const v = new V(7, 7); v.ln(1.6, 3, 1.2, 6.4, shadeHex(c, 0.7), 1.2); v.ln(5.4, 3, 5.8, 6.4, shadeHex(c, 0.7), 1.2); v.rr(0.6, 0.8, 5.8, 3, 1.2, c, 0.8); return v; };
const table = () => { const v = new V(14, 10); v.ln(2, 4, 2, 9.4, '#7f8a91', 1.1); v.ln(12, 4, 12, 9.4, '#7f8a91', 1.1); v.rr(0.6, 1.2, 12.8, 3.2, 1, '#eef1f4', 0.8); v.el(5, 2.4, 1.6, 0.8, CORAL, 0.4); return v; };
const plant = (k) => { const v = new V(12, 15); v.poly([2.5, 9, 9.5, 9, 8.6, 14.4, 3.4, 14.4], '#c9744c'); v.el(6, 5.6, 5, 4.4, '#3f9a5b'); v.el(4.2, 4.2, 1, 1, k ? PAL.taxiPink : GOLD, 0); v.el(7.6, 6.4, 1, 1, k ? PAL.taxiPink : GOLD, 0); return v; };
const crate = (col) => { const v = new V(14, 10); v.rr(0.8, 3.6, 12.4, 5.8, 1, '#d9b88a'); for (let i = 0; i < 4; i++) v.el(3 + i * 2.7, 3.4, 1.7, 1.7, col, 0.6); return v; };
const cone = () => { const v = new V(8, 11); v.poly([4, 0.8, 6.4, 8.6, 1.6, 8.6], '#ff7a1a'); v.ln(2.8, 5, 5.2, 5, '#fff', 1.2); v.rr(0.6, 8.4, 6.8, 1.8, 0.8, '#ff7a1a', 0.8); return v; };
function board(thai) { const v = new V(20, 20); v.ln(3, 15, 2, 19.4, INK, 1.2); v.ln(17, 15, 18, 19.4, INK, 1.2); v.rr(1, 1, 18, 15, 1.6, '#2f4a3c'); v.text(thai, 10, 10.6, thai.length > 5 ? 3.9 : 5.2, '#ffffff', THAI_FONT); return v; }
const dog = () => { const v = new V(20, 10); v.el(9, 6.6, 7, 3, '#d9b88a'); v.el(15.4, 5.6, 3, 2.6, '#c9a26b'); v.poly([14, 3.6, 15.4, 1.6, 16.2, 4], '#a8845c', 0.7); v.ln(15.4, 5.8, 17, 5.8, INK, 0.6); v.el(18.2, 6.4, 0.6, 0.5, INK, 0); return v; };
function pole() { // concrete pole, bundled black cables at roofline height
  const v = new V(26, 70), R = rng(77); v.rr(11.6, 4, 2.8, 65.4, 1, '#bdb6ad'); v.ln(5, 9, 21, 9, INK, 1.4); v.ln(6.5, 14, 19.5, 14, INK, 1.2); v.rr(14.6, 16, 5.4, 7.6, 1, '#8f9aa0');
  for (let i = 0; i < 9; i++) { const y = 8 + R() * 6; v.x.beginPath(); v.x.moveTo(0, y + R() * 3); v.x.quadraticCurveTo(13, y + 4 + R() * 4, 26, y + R() * 3); v.x.lineWidth = 0.6; v.x.strokeStyle = INK; v.x.stroke(); }
  v.el(13, 11.5, 3.2, 2.6, INK, 0);
  return v;
}
function scooter(col) { const v = new V(30, 20); wheel(v, 6, 15.6, 3.2); wheel(v, 24, 15.6, 3.2); v.rr(6, 9.6, 18, 4.6, 2.2, col); v.rr(3, 6, 5.6, 7, 2, col); v.ln(5, 2.6, 5.4, 7, INK, 1.4); v.ln(2.4, 2.6, 7.6, 2.6, INK, 1.3); v.rr(11, 7.4, 11, 2.6, 1.2, '#2a2430'); v.rr(21.6, 5.4, 4.6, 3.2, 1, PAL.neonRed, 0.7); return v; }
function cat(up, col) { const v = new V(15, 11), l = shadeHex(col, 1.25);
  if (up) { v.rr(2.5, 5.6, 8.5, 4.4, 2, col); v.ln(2.6, 6.5, 1.2, 3, col, 1.6); v.ln(2.6, 6.5, 1.2, 3, INK, 0); v.el(10.4, 3.6, 3, 2.7, l); v.poly([8, 2, 8.6, 0.2, 10, 1.6], col, 0.6); v.poly([11, 1.4, 12.6, 0.2, 13, 2.2], col, 0.6); v.el(9.6, 3.6, 0.45, 0.6, INK, 0); v.el(11.6, 3.6, 0.45, 0.6, INK, 0); }
  else { v.rr(2, 5.6, 10, 4.2, 2.1, col); v.el(10.6, 6, 2.8, 2.5, l); v.poly([8.6, 4.6, 9, 2.8, 10.4, 4], col, 0.6); v.poly([11.2, 3.9, 12.6, 2.8, 12.8, 4.8], col, 0.6); v.ln(9.8, 6.4, 10.8, 6.4, INK, 0.5); v.ln(11.6, 6.4, 12.4, 6.4, INK, 0.5); }
  return v; }
function pigeon(fly, f2) { const v = new V(14, 12); if (fly) v.el(7, f2 ? 3 : 9, 4.6, 2.2, '#c5cad8', 0.7); v.el(8, 6.6, 4, 2.9, '#8d93a5'); v.el(3.6, 4.6, 2.3, 2.2, '#a9afc0'); v.poly([1.4, 4.4, 0, 5.2, 1.6, 5.6], '#f0a030', 0.4); v.el(3.2, 4.2, 0.45, 0.45, INK, 0); if (!fly) { v.ln(7 + (f2 ? 0.8 : 0), 9.4, 7 + (f2 ? 0.8 : 0), 11.2, CORAL, 0.8); v.ln(9, 9.4, 9, 11.2, CORAL, 0.8); } return v; }
function fan(f2) { const v = new V(13, 22); v.ln(6.5, 11, 6.5, 20, INK, 1.3); v.rr(3, 19.4, 7, 2, 1, '#4a4450', 0.7); v.el(6.5, 6.5, 5.6, 5.6, '#eef1f4'); const a = f2 ? PI / 4 : 0; for (let i = 0; i < 4; i++) v.ln(6.5, 6.5, 6.5 + Math.cos(a + i * PI / 2) * 4.2, 6.5 + Math.sin(a + i * PI / 2) * 4.2, '#5fb7e6', 1.5); v.el(6.5, 6.5, 1, 1, INK, 0); return v; }
function ringLight(on) { const v = new V(16, 32); v.ln(8, 13, 8, 29, INK, 1.2); v.ln(8, 29, 4, 31, INK, 1.2); v.ln(8, 29, 12, 31, INK, 1.2); v.el(8, 7, 6, 6, on ? '#fffbe0' : '#e3e6e8'); v.el(8, 7, 3.4, 3.4, '#cfe0f0', 0.8); v.rr(6.4, 5, 3.2, 4, 0.6, '#8ecae6', 0.6); return v; }
const receipt = () => { const v = new V(7, 9); v.rr(0.8, 0.8, 5.4, 7.4, 0.6, '#ffffff', 0.7); v.ln(2, 3, 5, 3, '#999', 0.5); v.ln(2, 5, 4.2, 5, '#999', 0.5); return v; };
const acUnit = () => { const v = new V(11, 8); v.rr(0.7, 0.7, 9.6, 6.4, 1, '#eef1f4', 0.8); v.el(5.5, 3.9, 2.2, 2.2, '#aab4ba', 0.5); return v; };
const flag = () => { const v = new V(14, 30); v.ln(2, 1, 2, 29.4, '#7f8a91', 1.2); v.poly([2.4, 2, 13, 5, 2.4, 9], '#ff8a2a', 0.8); return v; };
const lantern = () => { const v = new V(8, 10); v.ln(4, 0, 4, 2, INK, 0.6); v.el(4, 5.2, 3.2, 3.6, PAL.neonRed, 0.8); v.rr(2.6, 1.4, 2.8, 1.2, 0.4, GOLD, 0.4); v.rr(2.6, 8, 2.8, 1.2, 0.4, GOLD, 0.4); return v; };
function blade(text, bg, fg, lit) { // vertical projecting sign, traditional Chinese, read top to bottom
  const n = [...text].length, h = 4 + n * 7.4, v = new V(lit ? 15 : 11, h + (lit ? 4 : 0)), o = lit ? 2 : 0;
  if (lit) { v.alpha(0.28).rr(0, 0, 15, h + 4, 3, fg, 0).alpha(1); }
  v.rr(o + 0.7, o + 0.7, 9.6, h - 1.4, 1.4, lit ? shadeHex(bg, 1.15) : bg); [...text].forEach((ch, i) => v.text(ch, o + 5.5, o + 8.6 + i * 7.4, 6.6, lit ? '#ffffff' : fg, TC_FONT, 'center', 900));
  return v;
}
function fascia(thai, bg, fg) { // the shop's name board: real Thai from the checked list
  const p = new V(1, 1), w = Math.max(20, p.tw(thai, 6.4, THAI_FONT) + 6), v = new V(w, 11.5);
  v.rr(0.6, 0.6, w - 1.2, 10.3, 1.6, bg); v.text(thai, w / 2, 8.3, 6.4, fg, THAI_FONT);
  return v;
}
function martDoor() { const v = new V(30, 18); v.rr(0.6, 0.6, 28.8, 6.4, 1.4, TEAL); v.text('24', 15, 5.8, 5, '#fff', UI_FONT); v.rr(0.6, 7, 28.8, 10.4, 1, '#dff3f8'); v.ln(15, 7, 15, 17.4, INK, 0.8); v.rr(4, 10, 3, 4.6, 0.6, '#8ecae6', 0.4); v.rr(20, 11, 5, 2.4, 0.6, GOLD, 0.4); return v; }
function spiritHouse() { // san phra phum: a small house on a post with garlands. Background only: nobody can touch or bump it.
  const v = new V(16, 28); v.rr(6.8, 14, 2.4, 13.4, 0.8, '#eadfca'); v.rr(2.2, 12.6, 11.6, 2.2, 0.8, '#eadfca');
  v.rr(4, 7, 8, 5.8, 0.8, '#fff6e4'); v.rr(6.8, 8.6, 2.4, 4.2, 0.4, '#7a2e22', 0.5); v.poly([2, 7.4, 8, 1.4, 14, 7.4], '#c8402e'); v.ln(8, 1.4, 8, 0.2, GOLD, 0.9);
  v.x.beginPath(); v.x.moveTo(4.2, 12.4); v.x.quadraticCurveTo(8, 16.4, 11.8, 12.4); v.x.lineWidth = 1.1; v.x.strokeStyle = GOLD; v.x.stroke(); v.el(8, 14.6, 0.8, 0.8, '#ffffff', 0.3);
  return v;
}
function handcart() { const v = new V(30, 26); wheel(v, 8, 22.5, 2.8); wheel(v, 22, 22.5, 2.8); v.rr(2, 17, 26, 3.4, 1, '#8a6a48'); v.ln(27.6, 18, 29.4, 8, INK, 1.4); for (const [x, y, c] of [[4, 10, '#d9b88a'], [13, 10, '#e3c79c'], [8.5, 3.4, '#d9b88a']]) v.rr(x, y, 9, 7, 1, c); return v; }
function gears() { const v = new V(22, 18); for (const [x, y, r, c] of [[6, 12, 5, '#8f9aa0'], [15.6, 12.6, 4.4, '#7b858b'], [10.6, 5.6, 4.4, '#a3adb2']]) { for (let i = 0; i < 8; i++) v.ln(x, y, x + Math.cos(i * PI / 4) * (r + 0.8), y + Math.sin(i * PI / 4) * (r + 0.8), INK, 1.8); v.el(x, y, r, r, c); v.el(x, y, r * 0.38, r * 0.38, '#4a4450', 0.6); } return v; }
function goldCase() { const v = new V(26, 16); v.rr(0.7, 0.7, 24.6, 14.6, 1.6, PAL.goldRed); v.rr(2.6, 2.6, 20.8, 7.6, 1, '#fff3c4', 0.7); for (let i = 0; i < 6; i++) { v.el(5 + i * 3.3, 5, 1, 1, GOLD, 0.4); v.el(5 + i * 3.3, 8, 1, 0.7, '#e0a800', 0.4); } v.ln(3, 12.6, 23, 12.6, GOLD, 1); return v; }
const sacks = () => { const v = new V(20, 14); v.el(6, 10, 5, 3.4, '#e3d3b0'); v.el(14, 10, 5, 3.4, '#d8c59c'); v.el(10, 5.6, 5, 3.4, '#eadcbc'); return v; };
const ICON = {
  food: (v) => { v.arc(8, 8.6, 4.4, 0, PI, CREAM, 0.7); v.ln(6.4, 4.6, 6.4, 6.6, '#fff', 0.9); v.ln(9.4, 3.8, 9.4, 6.6, '#fff', 0.9); },
  cafe: (v) => { v.rr(4.6, 6, 5.6, 5, 1.2, CREAM, 0.7); v.arc(10.6, 8.2, 1.5, -PI / 2, PI / 2, null, 0.8, false); },
  drink: (v) => { v.poly([5, 5.4, 11, 5.4, 10, 12, 6, 12], '#ffb43f', 0.7); v.ln(9, 2.8, 8.4, 8, '#fff', 0.9); },
  sweet: (v) => { v.el(8, 6.6, 3.2, 2.6, '#ffc2dc', 0.7); v.poly([5.4, 8, 10.6, 8, 8, 12.6], '#f1c27a', 0.7); },
  photo: (v) => { v.rr(3.6, 5.4, 8.8, 6.2, 1.2, CREAM, 0.7); v.el(8, 8.6, 1.9, 1.9, '#4a4450', 0.5); },
  temple: (v) => { v.poly([3, 8, 8, 3.4, 13, 8], '#ff9a3c', 0.7); v.rr(4.6, 8, 6.8, 4.4, 0.6, CREAM, 0.7); },
  shrine: (v) => { v.poly([3, 8, 8, 3.4, 13, 8], PAL.neonRed, 0.7); v.rr(4.6, 8, 6.8, 4.4, 0.6, GOLD, 0.7); },
  art: (v) => { v.rr(3.6, 4.2, 8.8, 7.8, 0.8, CREAM, 0.7); v.poly([4.4, 11, 7, 7.4, 9, 9.4, 10.4, 8, 11.6, 11], '#74a36b', 0); },
  shop: (v) => { v.rr(4.2, 6.4, 7.6, 5.8, 1, CREAM, 0.7); v.arc(8, 6.4, 2, PI, 2 * PI, null, 0.8, false); },
  gate: (v) => { v.rr(3, 4.6, 10, 2, 0.8, '#2f7d4f', 0.6); v.ln(5, 6.6, 5, 12, PAL.neonRed, 1.6); v.ln(11, 6.6, 11, 12, PAL.neonRed, 1.6); },
  mrt: (v) => v.text('M', 8, 11.2, 8.6, '#fff', UI_FONT), pier: (v) => { v.poly([3.4, 9, 12.6, 9, 11, 12, 5, 12], CREAM, 0.7); v.ln(8, 3.4, 8, 9, '#fff', 0.9); v.poly([8.4, 4, 11.6, 6.4, 8.4, 7.6], CORAL, 0.5); },
  q: (v) => v.text('?', 8, 11.2, 8.6, '#fff', UI_FONT),
};
function placeSign(kind) { const v = new V(16, 34), bg = kind === 'mrt' ? PAL.plate : kind === 'pier' ? TEAL : kind === 'q' ? '#8a8480' : CORAL; v.ln(8, 15, 8, 33.4, INK, 1.4); v.el(8, 8, 7.2, 7.2, bg); ICON[kind](v); return v; }
const arrow = (col) => { const v = new V(11, 8); v.poly([1, 1, 10, 1, 5.5, 7], col); return v; };
function robot(col) { const v = new V(20, 34), d = shadeHex(col, 0.8); v.rr(2, 30.4, 16, 3, 1, '#9a948c'); v.rr(5.6, 19, 3.6, 12, 1, d); v.rr(10.8, 19, 3.6, 12, 1, d); v.rr(1, 8, 3.6, 11, 1.4, d); v.rr(15.4, 8, 3.6, 11, 1.4, d); v.rr(4.4, 7.4, 11.2, 12.4, 2, col); v.rr(6.6, 10, 6.8, 5, 1, d, 0.6); v.rr(6.4, 0.8, 7.2, 6.4, 1.6, col); v.el(8.6, 3.8, 0.8, 0.8, '#8ecae6', 0.3); v.el(11.4, 3.8, 0.8, 0.8, '#8ecae6', 0.3); return v; }
function gate() { // the Chinatown Gate at Odeon Circle: red columns, layered green and gold roof. No writing: its real inscription is not on the checked list.
  const v = new V(54, 46), R = PAL.goldRed; v.rr(9, 22, 6, 23.4, 1, R); v.rr(39, 22, 6, 23.4, 1, R); v.rr(2, 16, 5, 16, 1, R); v.rr(47, 16, 5, 16, 1, R);
  v.rr(9, 15, 36, 7.4, 1, R); v.rr(17, 16.4, 20, 4.6, 1, GOLD, 0.7);
  v.poly([0.6, 15, 4, 10.6, 50, 10.6, 53.4, 15], '#2f8f55'); v.poly([8, 10.6, 11, 6.4, 43, 6.4, 46, 10.6], '#2f8f55'); v.poly([16, 6.4, 18.6, 2.8, 35.4, 2.8, 38, 6.4], GOLD); v.ln(0.6, 15, 53.4, 15, GOLD, 1.2);
  return v; }
function bike() { const v = scooter('#4a4450'); return v; }
function grate() { const v = new V(10, 6); v.rr(0.6, 0.6, 8.8, 4.8, 0.8, '#6b6470', 0.7); for (let i = 0; i < 4; i++) v.ln(2.2 + i * 1.9, 1.4, 2.2 + i * 1.9, 4.6, INK, 0.6); return v; }

export const CAT_COLOURS = ['#f29a4a', '#9aa0aa', '#fff1dc', '#4a4450'];
export const SCOOTER_COLOURS = ['#3aa6b9', CORAL, GOLD, '#74a36b', '#7b6fd0'];
const HAIRS = ['#e9c46a', '#3a2a2a', '#6b4226', '#a8544a', '#2b2028', '#c9a26b'];
export function looksFor(seed) { const R = rng((seed | 0) + 4711), pick = (a) => a[(R() * a.length) | 0]; return [0, 1, 2].map(() => ({ star: { skin: pick(SK), hair: pick(HAIRS) }, friend: { skin: pick(SK), hair: pick(HAIRS) } })); }
// What the props may hang where. Indices into THAI and CHINESE (src/world/signs.js).
const FASCIA_STYLES = [[PAL.neonRed, '#fff3c4'], ['#1f5f5b', '#ffffff'], [GOLD, '#7a1f1f'], ['#22577a', '#ffffff'], ['#ffffff', PAL.neonRed], ['#2d6a4f', '#fff3c4']];
const BLADE_STYLES = [[PAL.goldRed, GOLD], ['#1f5f5b', '#aef5e0'], ['#22577a', '#cfe9ff'], [GOLD, '#7a1f1f'], ['#7a1f5f', '#ffc2e6']];
const tIdx = (t) => THAI.findIndex((x) => x.t === t), cIdx = (t) => CHINESE.findIndex((x) => x.t === t);
export const SIGNSETS = {
  fascia: ['ก๋วยเตี๋ยว', 'ข้าวมันไก่', 'กาแฟโบราณ', 'ผลไม้', 'หอยทอด', 'เป็ดย่าง', 'ติ่มซำ', 'โจ๊ก', 'ร้านขายยา', 'ซ่อมพัดลม', 'ซาลาเปา', 'บะหมี่'].map(tIdx),
  gold: tIdx('ร้านทอง'), parts: tIdx('อะไหล่รถ'), noPark: tIdx('ห้ามจอด'), win: tIdx('วินมอเตอร์ไซค์'),
  cart: ['ก๋วยเตี๋ยว', 'ข้าวมันไก่', 'ชาเย็น', 'น้ำแข็งใส', 'ผลไม้', 'น้ำส้มคั้น', 'หอยทอด', 'โจ๊ก', 'ขนมเบื้อง', 'ลูกชิ้นปิ้ง', 'เกาลัดคั่ว', 'น้ำเก๊กฮวย', 'ปาท่องโก๋', 'ซาลาเปา'].map(tIdx),
  board: ['ชาเย็น', 'กาแฟโบราณ', 'เปิด', 'อร่อย', 'น้ำเก๊กฮวย'].map(tIdx),
  blade: ['茶', '麵', '粥', '藥房', '魚丸', '燒鴨', '點心', '咖啡', '酒樓', '栗子', '涼茶', '油條', '包子', '雲吞麵'].map(cIdx), bladeGold: cIdx('金行'),
};

export function buildAtlas(scene, seed) {
  frames.length = 0;
  addPerson('player', PEOPLE.player, '#ffffff');
  looksFor(seed).forEach((l, i) => { addPerson('influencer' + i, { ...PEOPLE.influencer, ...l.star }); addPerson('friend' + i, { ...PEOPLE.friend, ...l.friend }); });
  for (const k of ['tank', 'vendor', 'porter', 'leader', 'seller', 'oldman', 'auntie', 'local0', 'local1', 'local2', 'winman']) addPerson(k, PEOPLE[k]);
  for (let i = 0; i < 4; i++) { addPerson('tour' + i, follower(i)); addPerson('zombie' + i, zombie(i)); }
  add('tuktuk_s', tuktukSide(), 24, 29); add('tuktuk_f', tuktukEnd(false), 14, 29); add('tuktuk_b', tuktukEnd(true), 14, 29);
  add('rider_s', riderSide(), 16, 29); add('rider_f', riderEnd(false), 9, 29); add('rider_b', riderEnd(true), 9, 29);
  [[PAL.taxiPink, null], [PAL.taxiGreen, PAL.taxiYellow]].forEach((c, i) => { add(`taxi${i}_s`, taxiSide(c[0], c[1]), 23, 23.5); add(`taxi${i}_f`, taxiEnd(c[0], c[1], false), 12, 25); add(`taxi${i}_b`, taxiEnd(c[0], c[1], true), 12, 25); });
  SIGNSETS.cart.forEach((ti) => add('cart' + ti, cart(THAI[ti].t), 21, 30));
  [[PAL.neonRed, '#ffffff'], [TEAL, '#ffffff'], [GOLD, CORAL], ['#3d6f9e', '#ffffff']].forEach((c, i) => add('umbrella' + i, umbrella(c[0], c[1]), 16, 26));
  [CORAL, '#3d8fd1', '#74a36b'].forEach((c, i) => add('stool' + i, stool(c))); add('table', table());
  add('plant0', plant(0)); add('plant1', plant(1)); ['#ffb43f', '#8a3d7a', '#f1e04a', '#74b36b'].forEach((c, i) => add('crate' + i, crate(c))); add('cone', cone());
  SIGNSETS.board.forEach((ti, i) => add('board' + i, board(THAI[ti].t))); add('dog', dog()); add('pole', pole(), 13, 70);
  SCOOTER_COLOURS.forEach((c, i) => add('scooter' + i, scooter(c), 15, 19.5)); add('bike', bike(), 15, 19.5);
  CAT_COLOURS.forEach((c, i) => { add(`cat${i}_sleep`, cat(false, c)); add(`cat${i}_up`, cat(true, c)); });
  add('pigeon_a', pigeon(false, false)); add('pigeon_b', pigeon(false, true)); add('pigeon_f1', pigeon(true, false)); add('pigeon_f2', pigeon(true, true));
  add('fan_a', fan(false), 6.5, 22); add('fan_b', fan(true), 6.5, 22); add('ring_off', ringLight(false), 8, 31); add('ring_on', ringLight(true), 8, 31);
  add('receipt', receipt(), 3.5, 4.5); add('ac', acUnit()); add('flag', flag(), 2, 30); add('lantern', lantern(), 4, 0);
  CHINESE.forEach((c, i) => { const st = c.t === '金行' ? BLADE_STYLES[0] : BLADE_STYLES[i % BLADE_STYLES.length]; const a = blade(c.t, st[0], st[1], false), b = blade(c.t, st[0], st[1], true); add('vsign' + i, a, 5.5, a.h); add('neon' + i, b, 7.5, b.h - 2); });
  THAI.forEach((t, i) => { const st = t.t === 'ร้านทอง' ? [PAL.goldRed, GOLD] : t.t === 'อะไหล่รถ' ? ['#3a4a5a', '#ffffff'] : t.t === 'ห้ามจอด' ? ['#ffffff', PAL.neonRed] : t.t === 'วินมอเตอร์ไซค์' ? [PAL.vest, '#ffffff'] : FASCIA_STYLES[i % FASCIA_STYLES.length]; const f = fascia(t.t, st[0], st[1]); FASCIA[i] = f; add('fascia' + i, f, f.w / 2, 11.5); });
  add('mart', martDoor(), 15, 18); for (const k of Object.keys(ICON)) add('sign_' + k, placeSign(k), 8, 34);
  add('arrow', arrow(CORAL), 5.5, 8); add('arrow_gold', arrow(GOLD), 5.5, 8);
  add('parasol', (() => { const v = new V(22, 10); v.el(11, 5, 10, 4, TEAL); v.el(11, 5, 0.8, 0.8, INK, 0); return v; })(), 11, 38);
  add('robot0', robot('#f1c232')); add('robot1', robot('#e0483a')); add('gate', gate());
  add('rail', (() => { const v = new V(30, 22); v.ln(1, 2, 29, 2, INK, 1.2); v.ln(2, 2, 2, 21.4, INK, 1.2); v.ln(28, 2, 28, 21.4, INK, 1.2); ['#3d5a80', '#7a4fa0', TEAL, '#b5523a', '#22577a'].forEach((c, i) => v.rr(4 + i * 4.6, 3, 4.2, 14, 1, c, 0.7)); return v; })());
  add('spirit', spiritHouse()); add('handcart', handcart()); add('gears', gears()); add('goldcase', goldCase()); add('sacks', sacks()); add('grate', grate(), 5, 3);
  // small effects
  const fx = (w, h, f) => { const v = new V(w, h); f(v); return v; };
  add('shadow', fx(18, 7, (v) => v.alpha(0.25).el(9, 3.5, 8.5, 3, INK, 0)), 9, 3.5); add('shadow_big', fx(46, 10, (v) => v.alpha(0.25).el(23, 5, 22, 4.4, INK, 0)), 23, 5);
  add('puff', fx(10, 8, (v) => v.alpha(0.8).el(5, 4, 4.4, 3.4, '#ffffff', 0.5)), 5, 4); add('cold', fx(7, 5, (v) => v.alpha(0.8).el(3.5, 2.5, 3, 2, '#cfefff', 0)), 3.5, 2.5);
  add('drip', fx(3, 5, (v) => v.el(1.5, 3, 1.1, 1.6, '#7cc4ea', 0.4)), 1.5, 5); add('splash', fx(10, 5, (v) => { v.ln(1, 3.6, 2.6, 1.4, '#7cc4ea', 1); v.ln(9, 3.6, 7.4, 1.4, '#7cc4ea', 1); v.ln(3.6, 4, 6.4, 4, '#7cc4ea', 1); }), 5, 5);
  add('puddle', fx(20, 8, (v) => { v.alpha(0.85).el(10, 4, 9, 3.2, '#6f8fb5', 0.7).alpha(1); v.ln(6, 3, 11, 3, '#cfe0f0', 0.8); }), 10, 4);
  add('heart', fx(10, 9, (v) => { const c = v.x; c.beginPath(); c.moveTo(5, 8); c.bezierCurveTo(-1, 4, 2, 0, 5, 3); c.bezierCurveTo(8, 0, 11, 4, 5, 8); c.closePath(); v._fs('#ff5c8a', 0.8); }), 5, 6);
  add('star', fx(10, 10, (v) => { const p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? 2 : 4.4, a = -PI / 2 + i * PI / 5; p.push(5 + Math.cos(a) * r, 5 + Math.sin(a) * r); } v.poly(p, GOLD, 0.8); }), 5, 5);
  add('spark', fx(6, 6, (v) => { v.ln(3, 0.6, 3, 5.4, '#fff7c2', 1); v.ln(0.6, 3, 5.4, 3, '#fff7c2', 1); }), 3, 3);
  add('zed', fx(7, 8, (v) => v.text('z', 3.5, 6.4, 7, '#ffffff', UI_FONT)), 3.5, 8); add('wind', fx(10, 2, (v) => v.ln(1, 1, 9, 1, '#ffffff', 0.9)), 5, 1);
  add('ringzone', fx(46, 24, (v) => { v.x.setLineDash([2.4, 2.4]); v.el(23, 12, 21.5, 10.5, null, 1); }), 23, 12);

  const W = 2048, pad = 2; let x = pad, y = pad, rowH = 0;
  frames.sort((a, b) => b.v.c.height - a.v.c.height);
  for (const f of frames) { if (x + f.v.c.width + pad > W) { x = pad; y += rowH + pad; rowH = 0; } f.x = x; f.y = y; x += f.v.c.width + pad; rowH = Math.max(rowH, f.v.c.height); }
  const H = y + rowH + pad, tex = scene.textures.createCanvas('atlas', W, H), origins = {};
  for (const f of frames) { tex.context.drawImage(f.v.c, f.x, f.y); tex.add(f.name, 0, f.x, f.y, f.v.c.width, f.v.c.height); origins[f.name] = [f.ox / f.v.w, f.oy / f.v.h]; }
  tex.refresh();
  return { origins, size: [W, H], count: frames.length };
}

// A shop's board, sheared by the slope of its front so it sits flat on the wall. Cached per board and slope.
const FASCIA = [];
export function fasciaTexture(scene, i, m) {
  const q = Math.max(-1.8, Math.min(1.8, Math.round(m * 20) / 20)), key = 'f:' + i + ':' + q; if (scene.textures.exists(key)) return key;
  const src = FASCIA[i].c, c = document.createElement('canvas'); c.width = src.width; c.height = Math.ceil(src.height + Math.abs(q) * src.width); const x = c.getContext('2d');
  x.setTransform(1, q, 0, 1, 0, q < 0 ? -q * src.width : 0); x.drawImage(src, 0, 0); scene.textures.addCanvas(key, c); return key;
}

// Speech bubbles, labels, score pops and street-name plates: small textures made on demand, cached by text.
export function bubbleTexture(scene, text, style, extra) {
  const key = 'b:' + (style || '') + ':' + text + (extra || ''); if (scene.textures.exists(key)) return key;
  const p = new V(1, 1); let v;
  if (style === 'label') { const w = p.tw(text, 5.2) + 8; v = new V(w, 10); v.rr(0.6, 0.6, w - 1.2, 8.8, 4.4, INK, 0); v.text(text, w / 2, 7.2, 5.2, '#ffffff'); }
  else if (style === 'name') { const w = p.tw(text, 4.6) + 7; v = new V(w, 9); v.rr(0.6, 0.6, w - 1.2, 7.8, 3.9, '#ffffff', 0.8); v.text(text, w / 2, 6.3, 4.6, INK); }
  else if (style === 'pop' || style === 'good' || style === 'bad') { const col = style === 'good' ? '#ffe066' : style === 'bad' ? '#ff8f80' : '#ffffff', w = p.tw(text, 7, UI_FONT, 800) + 5; v = new V(w, 11); const c = v.x; c.font = `800 7px ${UI_FONT}`; c.textAlign = 'center'; c.lineWidth = 2.2; c.strokeStyle = INK; c.strokeText(text, w / 2, 8.4); c.fillStyle = col; c.fillText(text, w / 2, 8.4); }
  else if (style === 'plate') { // blue Bangkok street-name plate: Thai (the OSM name:th tag, verbatim) over the romanised name
    const w = Math.max(p.tw(text, 5.4, THAI_FONT), p.tw(extra || '', 3.4)) + 7; v = new V(w, 30); v.ln(w / 2, 14, w / 2, 29.4, '#8f9aa0', 1.4); v.rr(0.6, 0.6, w - 1.2, 14.4, 1.4, PAL.plate); v.rr(1.5, 1.5, w - 3, 12.6, 0.9, null, 0); v.x.strokeStyle = '#ffffff'; v.x.lineWidth = 0.5; v.x.stroke(); v.text(text, w / 2, 8.2, 5.4, '#ffffff', THAI_FONT); v.text(extra || '', w / 2, 12.8, 3.4, '#ffffff', UI_FONT, 'center', 600); }
  else { const w = p.tw(text, 5.6) + 10; v = new V(w, 16); v.poly([w / 2 - 2.4, 10.6, w / 2 + 2.4, 10.6, w / 2, 15.2], '#ffffff'); v.rr(0.7, 0.7, w - 1.4, 10.6, 5.3, '#ffffff'); v.ln(w / 2 - 1.8, 11.2, w / 2 + 1.8, 11.2, '#ffffff', 1.2); v.text(text, w / 2, 8.2, 5.6, style === 'coral' ? CORAL : INK); }
  scene.textures.addCanvas(key, v.c);
  return key;
}
