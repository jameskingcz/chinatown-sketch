// The close-up drawings for a scene (frame C: chunky flat shapes, thick ink line, the street palette).
// Five backdrops by kind: stall, cafe, gate, seven_eleven, kerb (the kerb also serves the waterside and the parked scooter).
// Each leaves the lower right clear: that is where the character stands. No words are made up here: a board carries the
// place's own name; the one Thai word is "delicious" from the checked list (THAI-LOOK.md), used as a sticker beside food.
import { V, INK, CORAL, GOLD, CREAM, TEAL, PAL, THAI_FONT, TC_FONT, shadeHex } from '../world/vec.js';
import { bust, lizardCanvas, portrait, isPerson } from './portraits.js';

const W = 200, H = 150, LW = 1.7, PI = Math.PI;
const has = (font, text) => { try { return document.fonts.check(font, text); } catch { return false; } };
const DELICIOUS = 'อร่อย';   // "delicious": a little sales pitch beside food
const BLADES = ['麵', '茶', '粥'];           // noodles, tea, congee: blade signs, read top to bottom (checked list)

function board(v, x, y, w, h, text, bg, fg) { // a shop board with the place's own name, fitted
  v.rr(x, y, w, h, 2.4, bg, LW); if (!text) return;
  let s = h * 0.62; while (s > 3 && v.tw(text, s, undefined, 800) > w - 6) s -= 0.5;
  v.text(text, x + w / 2, y + h / 2 + s * 0.36, s, fg, undefined, 'center', 800);
}
function awning(v, x, y, w, h, a, b, n) { v.stripes(x, y, w, h, a, b, n || 9); v.rr(x, y, w, h, 1.6, null, LW); for (let i = 0; i < (n || 9); i++) v.arc(x + (i + 0.5) * w / (n || 9), y + h, w / (n || 9) / 2, 0, PI, i % 2 ? b : a, LW * 0.8); }
function house(v, x, w, top, base, wall, o = {}) { // one shophouse bay: wall, cornice, arched shuttered windows
  v.rr(x, top, w, base - top, 1.5, wall, LW); v.rr(x - 2, top - 4, w + 4, 6, 2, o.cap || '#ffffff', LW);
  const n = w > 60 ? 3 : 2, ww = 11, gap = (w - n * ww) / (n + 1);
  for (let i = 0; i < n; i++) { const wx = x + gap + i * (ww + gap), wy = top + 9; const c = v.x; c.beginPath(); c.moveTo(wx, wy + 22); c.lineTo(wx, wy + 6); c.arc(wx + ww / 2, wy + 6, ww / 2, PI, 0); c.lineTo(wx + ww, wy + 22); c.closePath(); v._fs(o.lit ? '#ffd98a' : (o.shutter || '#3f8f7f'), LW * 0.8); v.ln(wx + ww / 2, wy + 1, wx + ww / 2, wy + 22, INK, 0.8); }
}
function stool(v, x, y, col) { v.rr(x + 1.5, y + 3, 2.4, 11, 1, shadeHex(col, 0.8), 1.1); v.rr(x + 10, y + 3, 2.4, 11, 1, shadeHex(col, 0.8), 1.1); v.rr(x, y, 14, 4.6, 1.6, col, 1.3); }
function cables(v, y) { const c = v.x; for (const [a, b, d] of [[y, y + 6, 10], [y + 3, y + 1, 14], [y + 6, y + 9, 8]]) { c.beginPath(); c.moveTo(-4, a); c.quadraticCurveTo(W / 2, a + d, W + 4, b); c.strokeStyle = INK; c.lineWidth = 0.9; c.stroke(); } }
function pavement(v, y) { v.rr(-4, y, W + 8, H - y + 4, 0, PAL.pave, 0); for (let x = -10; x < W + 20; x += 22) v.ln(x, y + 1, x - 8, H, PAL.paveLine, 1); v.ln(-4, y, W + 4, y, INK, LW); }
function sky(v, night) { v.rr(-4, -4, W + 8, H + 8, 0, night ? '#2a2450' : '#9ad8f5', 0); if (night) { for (const [x, y] of [[20, 8], [64, 5], [120, 10], [170, 6], [150, 16]]) v.el(x, y, 0.8, 0.8, '#fff7c2', 0); } else { v.el(176, 14, 9, 9, GOLD, LW); for (const [x, y] of [[36, 12], [104, 8]]) { v.alpha(0.9).el(x, y, 13, 4.6, '#ffffff', 0).el(x + 8, y - 3, 8, 4.4, '#ffffff', 0).alpha(1); } } }
function sticker(v, x, y, rot) { if (!has(`700 12px ${THAI_FONT}`, DELICIOUS)) return; const c = v.x; c.save(); c.translate(x, y); c.rotate(rot || -0.08); const w = v.tw(DELICIOUS, 7, THAI_FONT) + 6; v.rr(0, 0, w, 11, 2.4, PAL.neonRed, 1.3); v.text(DELICIOUS, w / 2, 8.2, 7, PAL.taxiYellow, THAI_FONT); c.restore(); }
function blade(v, x, y, ch, bg, fg, glow) { if (!has(`900 12px ${TC_FONT}`, ch)) return; if (glow) { v.alpha(0.35).rr(x - 3, y - 3, 20, 30, 5, fg, 0).alpha(1); } v.rr(x, y, 14, 24, 2, bg, LW); v.text(ch, x + 7, y + 16.6, 11, fg, TC_FONT, 'center', 900); }
function dusk(v, a) { v.alpha(a).rr(-4, -4, W + 8, H + 8, 0, '#2a1650', 0).alpha(1); }

const DRAW = {
  // A street cart under its umbrella, shophouses behind, plastic stools on the pavement.
  stall(v, o) {
    const n = o.night; sky(v, n);
    house(v, -6, 66, 16, 100, n ? '#8d86a8' : PAL.cream, { lit: n }); house(v, 60, 74, 8, 100, n ? '#7f9c9c' : PAL.mint, { lit: n, shutter: '#c8743a' }); house(v, 134, 72, 20, 100, n ? '#a5868f' : PAL.pink, { lit: n });
    v.rr(-6, 70, 212, 30, 0, '#3a3046', LW); awning(v, -6, 62, 68, 9, PAL.neonRed, '#ffffff', 8); awning(v, 62, 62, 72, 9, TEAL, '#ffffff', 8); awning(v, 134, 62, 72, 9, GOLD, '#ffffff', 8);
    cables(v, 26); pavement(v, 100);
    if (n) { blade(v, 44, 22, BLADES[0], PAL.neonRed, '#fff7c2', true); blade(v, 122, 18, BLADES[1], '#1d4f91', '#7ff0d0', true); blade(v, 178, 26, BLADES[2], '#7a1f5a', '#ffd23f', true);
      for (let i = 0; i < 12; i++) { const x = 6 + i * 17, y = 56 + Math.sin(i * 1.3) * 2.4; v.el(x, y, 2, 2.6, [PAL.neonRed, GOLD, '#7ff0d0', PAL.taxiPink][i % 4], 0.8); } }
    // the cart: steel body, glass case, pot, the place's name on a board, a striped umbrella
    v.ln(66, 22, 66, 84, INK, 2.2);
    const c = v.x; c.save(); c.beginPath(); c.moveTo(6, 44); c.quadraticCurveTo(66, 2, 126, 44); c.closePath(); c.clip(); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : PAL.neonRed; c.fillRect(6 + i * 15, 0, 15.2, 48); } c.restore();
    c.beginPath(); c.moveTo(6, 44); c.quadraticCurveTo(66, 2, 126, 44); c.closePath(); c.lineWidth = LW; c.strokeStyle = INK; c.stroke();
    board(v, 18, 48, 96, 13, o.name, '#ffffff', PAL.goldRed);
    v.rr(22, 66, 40, 20, 2, '#cdeaf5', LW); for (const [x, col] of [[28, '#e9a15b'], [36, '#74a36b'], [44, '#f1e04a'], [52, '#d8553f']]) v.el(x, 80, 3.4, 3.4, col, 1);
    v.el(88, 80, 13, 5, PAL.steel, LW); v.rr(76, 80, 24, 9, 2, PAL.steel, LW);
    for (const [x, y] of [[84, 70], [92, 64], [86, 57]]) v.alpha(0.85).el(x, y, 5, 3.2, '#ffffff', 0.8).alpha(1);
    v.rr(14, 86, 104, 30, 2.5, PAL.steel, LW); v.rr(14, 86, 104, 6, 2, '#ffffff', LW); v.ln(48, 93, 48, 115, '#aab4ba', 1); v.ln(84, 93, 84, 115, '#aab4ba', 1);
    sticker(v, 22, 98); v.el(30, 120, 6.4, 6.4, INK, 0); v.el(30, 120, 2.4, 2.4, PAL.steel, 0); v.el(102, 120, 6.4, 6.4, INK, 0); v.el(102, 120, 2.4, 2.4, PAL.steel, 0);
    stool(v, 122, 118, CORAL); stool(v, 142, 126, '#3d8fd1'); v.rr(126, 108, 30, 4, 1.4, PAL.steel, 1.3); v.ln(130, 112, 130, 128, INK, 1.2); v.ln(152, 112, 152, 132, INK, 1.2);
    if (n) dusk(v, 0.16);
  },
  // A shopfront you have stepped up to: the name over the door, a counter, shelves, lamps.
  cafe(v, o) {
    v.rr(-4, -4, W + 8, H + 8, 0, PAL.cream, 0);
    board(v, 10, 5, 180, 20, o.name, INK, CREAM);
    awning(v, 2, 28, 196, 10, CORAL, '#ffffff', 14);
    v.rr(8, 44, 184, 80, 2.5, '#3a3046', LW);
    for (const y of [56, 74]) { v.rr(18, y + 9, 96, 2.6, 1, '#c8743a', 1.1); for (let i = 0; i < 9; i++) { const col = ['#e9c46a', TEAL, CORAL, '#8ecae6', '#74a36b', '#f6c6c0'][(i * 5 + y) % 6], hh = 6 + ((i * 7 + y) % 4); v.rr(21 + i * 10.4, y + 9 - hh, 6, hh, 1.2, col, 1); } }
    for (const x of [44, 100, 156]) { v.ln(x, 44, x, 52, INK, 1); v.poly([x - 6, 58, x + 6, 58, x + 3, 52, x - 3, 52], GOLD, 1.3); v.alpha(0.22).poly([x - 6, 58, x + 6, 58, x + 16, 92, x - 16, 92], '#fff7c2', 0).alpha(1); }
    v.rr(126, 50, 56, 34, 2, '#2f4a3f', LW); for (let i = 0; i < 4; i++) v.ln(132, 58 + i * 6, 132 + 30 + (i % 2) * 12, 58 + i * 6, '#e7f0e0', 1.1);   // a chalk board (no words: we do not invent a menu)
    v.rr(2, 96, 196, 9, 2, '#e0965a', LW); v.rr(6, 105, 188, 24, 1.5, '#c8743a', LW); for (let x = 30; x < 190; x += 32) v.ln(x, 106, x, 128, '#a85f2c', 1);
    v.rr(24, 84, 12, 12, 2, '#ffffff', 1.3); v.rr(27, 80, 2, 5, 1, CORAL, 0.8); v.el(58, 93, 9, 3, '#ffffff', 1.3); sticker(v, 14, 110);
    v.rr(-4, 129, W + 8, 26, 0, '#efe2c8', 0); for (let i = 0; i < 9; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) v.rr(i * 24 - 6, 129 + j * 11, 24, 11, 0, '#e3cfa6', 0); v.ln(-4, 129, W + 4, 129, INK, LW);
    v.rr(6, 118, 14, 14, 2, '#b5523a', LW); v.el(13, 110, 10, 9, '#4f9a5a', LW); v.el(8, 104, 5, 6, '#74b36b', LW);
    if (o.night) dusk(v, 0.14);
  },
  // A temple gate from the street: layered orange and green tiles, curled finials, red posts. Nothing of the inside.
  gate(v, o) {
    sky(v, o.night); for (const [x, y, r] of [[14, 70, 22], [186, 66, 26], [160, 78, 16], [44, 80, 14]]) v.el(x, y, r, r * 0.8, '#4f9a5a', LW);
    v.rr(-4, 88, 46, 40, 0, '#ffffff', LW); v.rr(-4, 118, 46, 10, 0, '#b9302a', LW); v.rr(158, 88, 46, 40, 0, '#ffffff', LW); v.rr(158, 118, 46, 10, 0, '#b9302a', LW);
    const roof = (y, half, h) => { v.poly([100 - half, y + h, 100 + half, y + h, 100 + half - 12, y, 100 - half + 12, y], '#e0762e', LW); v.poly([100 - half - 3, y + h + 4, 100 + half + 3, y + h + 4, 100 + half, y + h, 100 - half, y + h], '#2f7d4f', LW);
      for (let x = 100 - half + 12; x < 100 + half - 8; x += 9) v.ln(x, y + 2, x - 2.5, y + h - 1, '#c25f1f', 1);
      for (const s of [-1, 1]) { const c = v.x, ex = 100 + s * (half + 3), ey = y + h + 3; c.beginPath(); c.moveTo(ex - s * 4, ey); c.quadraticCurveTo(ex + s * 7, ey - 1, ex + s * 8, ey - 10); c.strokeStyle = INK; c.lineWidth = 4.4; c.stroke(); c.strokeStyle = GOLD; c.lineWidth = 2; c.stroke(); } };
    roof(14, 34, 12); roof(32, 52, 13); roof(52, 70, 14);
    v.rr(40, 70, 120, 9, 1.5, '#b9302a', LW); v.rr(44, 72, 112, 4, 1, GOLD, 1);
    v.rr(42, 79, 13, 52, 1.5, '#c8402e', LW); v.rr(145, 79, 13, 52, 1.5, '#c8402e', LW); v.rr(40, 79, 17, 5, 1.5, GOLD, 1.2); v.rr(143, 79, 17, 5, 1.5, GOLD, 1.2);
    v.rr(55, 84, 90, 46, 0, '#f3e6c4', 0); v.rr(72, 92, 56, 38, 2, '#6b3a2a', LW); v.ln(100, 92, 100, 130, INK, 1.2); v.el(95, 112, 1.6, 1.6, GOLD, 0.8); v.el(105, 112, 1.6, 1.6, GOLD, 0.8);
    for (let i = 0; i < 3; i++) v.rr(34 - i * 5, 128 + i * 5, 132 + i * 10, 6, 1, i % 2 ? '#e8dcc0' : '#f6ecd4', LW);
    v.rr(-4, 143, W + 8, 12, 0, PAL.pave, 0); v.ln(-4, 143, W + 4, 143, INK, LW);
    // the dress sign: pictures only (covered shoulders and knees, yes; a vest, no)
    v.ln(26, 112, 26, 142, INK, 2); v.rr(8, 86, 36, 28, 2.5, '#ffffff', LW);
    v.poly([13, 92, 17, 90, 21, 92, 25, 90, 29, 92, 27, 96, 25, 95, 25, 104, 17, 104, 17, 95, 15, 96], '#3d8fd1', 1); v.ln(31, 100, 34, 103, '#2e9e5b', 1.6); v.ln(34, 103, 39, 95, '#2e9e5b', 1.6);
    v.poly([15, 106, 19, 106, 19, 111, 15, 111], '#ffffff', 1); v.ln(12, 105, 22, 112, PAL.neonRed, 1.6); v.ln(22, 105, 12, 112, PAL.neonRed, 1.6);
    if (o.night) dusk(v, 0.2);
  },
  // A corner shop that never shuts: sliding doors, a fridge wall, cold air at your ankles. No brand.
  seven_eleven(v, o) {
    v.rr(-4, -4, W + 8, H + 8, 0, '#f4f1ea', 0);
    v.rr(-4, 6, W + 8, 22, 0, TEAL, LW); v.rr(-4, 28, W + 8, 5, 0, PAL.vest, LW); v.text('24', 100, 23.5, 17, '#ffffff', undefined, 'center', 800);
    v.rr(10, 38, 180, 92, 2, '#dff3f8', LW);
    v.rr(16, 44, 76, 80, 1.5, '#ffffff', LW); for (let r = 0; r < 4; r++) { v.ln(16, 62 + r * 18, 92, 62 + r * 18, INK, 1.1); for (let i = 0; i < 8; i++) v.rr(19.5 + i * 9, 49 + r * 18, 5.6, 12.4, 1.6, ['#8ecae6', '#74b36b', '#f1e04a', CORAL, '#ffffff', '#ff9f43'][(i + r * 2) % 6], 1); }
    v.alpha(0.35).rr(16, 44, 76, 80, 1.5, '#bfe6f2', 0).alpha(1); v.ln(54, 44, 54, 124, INK, 1.3);
    v.rr(100, 44, 4, 86, 0, '#9fb4bd', 1); v.rr(104, 44, 40, 86, 0, '#eaf8fc', LW); v.alpha(0.55).poly([110, 50, 122, 50, 112, 90, 106, 90], '#ffffff', 0).alpha(1);
    v.rr(146, 96, 44, 34, 2, '#ffffff', LW); v.rr(150, 84, 16, 12, 1.5, INK, 0); v.rr(152, 86, 12, 7, 1, '#7ff0a0', 0); v.rr(170, 88, 16, 8, 1.5, GOLD, 1.2);
    pavement(v, 130); v.rr(60, 131, 80, 8, 2, '#5a6a72', LW);
    for (const [x, y, r] of [[70, 126, 9], [92, 132, 11], [116, 127, 10], [134, 134, 8], [56, 136, 7]]) v.alpha(0.75).el(x, y, r, r * 0.5, '#e9f8ff', 0).alpha(1);
    if (o.night) dusk(v, 0.12);
  },
  // The kerb of a road with traffic, seen from the pavement. Also: the water's edge, and a parked scooter.
  kerb(v, o) {
    if (o.variant === 'water') { sky(v, o.night);
      for (const [x, w, h, col] of [[-6, 40, 20, '#c9b79c'], [34, 30, 28, PAL.mint], [64, 46, 16, PAL.pink], [110, 36, 24, PAL.cream], [146, 60, 18, '#c9b79c']]) v.rr(x, 44 - h, w, h, 1, col, LW);
      v.rr(-4, 44, W + 8, 64, 0, '#6da7a8', LW); for (const [x, y, w] of [[16, 54, 20], [80, 50, 14], [140, 58, 24], [50, 70, 26], [118, 78, 18], [170, 72, 16], [22, 90, 22], [92, 96, 20]]) v.ln(x, y, x + w, y, '#a9d4cf', 1.4);
      v.poly([112, 60, 176, 60, 170, 67, 120, 67], '#b5523a', LW); v.ln(176, 60, 186, 52, INK, 1.6); v.rr(134, 52, 22, 8, 1.5, GOLD, 1.3);
      v.rr(-4, 106, W + 8, 9, 0, '#b9b2a6', LW); for (const x of [30, 150]) { v.rr(x, 98, 8, 12, 2, '#5a6a72', LW); v.rr(x - 1.5, 97, 11, 4, 2, '#5a6a72', LW); }
      v.rr(-4, 115, W + 8, 40, 0, '#d9d2c4', 0); for (let x = -10; x < W + 20; x += 26) v.ln(x, 116, x - 10, H, '#c9c0ae', 1); v.ln(-4, 115, W + 4, 115, INK, 1.2);
      v.el(20, 124, 9, 5, '#4f9a5a', LW); v.el(12, 119, 5, 6, '#74b36b', LW);
    } else if (o.variant === 'scooter') { v.rr(-4, -4, W + 8, H + 8, 0, PAL.mint, 0);
      v.rr(14, 10, 104, 96, 2, '#8a8f98', LW); for (let y = 16; y < 104; y += 7) v.ln(14, y, 118, y, '#6b6f78', 1.1); v.rr(-4, 0, W + 8, 8, 0, '#ffffff', LW);
      awning(v, 6, 8, 120, 10, GOLD, '#ffffff', 10); v.rr(132, 22, 56, 84, 2, '#6b3a2a', LW); v.rr(138, 28, 20, 34, 1.5, '#8a5a44', 1.2); v.rr(162, 28, 20, 34, 1.5, '#8a5a44', 1.2); v.el(160, 70, 1.8, 1.8, GOLD, 0.8);
      pavement(v, 106); v.rr(150, 96, 16, 16, 2, '#b5523a', LW); v.el(158, 88, 11, 9, '#4f9a5a', LW);
    } else { sky(v, o.night);
      let x = -8; for (const [w, h, col, aw] of [[44, 38, PAL.cream, PAL.neonRed], [38, 46, PAL.mint, TEAL], [50, 34, PAL.pink, GOLD], [40, 44, '#ffe08a', '#3d6f9e'], [46, 40, PAL.cream, CORAL]]) { v.rr(x, 56 - h, w, h, 1, col, LW); v.rr(x + 3, 44, w - 6, 12, 1, '#3a3046', 1.2); awning(v, x + 1, 40, w - 2, 5, aw, '#ffffff', 6); x += w; }
      cables(v, 14); v.rr(-4, 56, W + 8, 8, 0, PAL.pave, LW);
      v.rr(-4, 64, W + 8, 54, 0, PAL.asphalt, LW); for (let k = 4; k < W; k += 34) v.rr(k, 89, 18, 3, 1, GOLD, 0);
      for (let k = -4; k < W + 8; k += 16) v.rr(k, 118, 16, 7, 0, (k / 16) % 2 ? '#ffffff' : PAL.neonRed, 1.1);
      v.rr(-4, 125, W + 8, 30, 0, PAL.pave, 0); for (let k = -10; k < W + 20; k += 22) v.ln(k, 126, k - 7, H, PAL.paveLine, 1); v.ln(-4, 125, W + 4, 125, INK, 1.2);
      if (o.night) dusk(v, 0.2);
    }
  },
};

// ---- the ones who are not people ----
function tukTuk() { // side on, heading left (traffic drives on the left: from your kerb it comes from the right)
  const v = new V(96, 66, 4), B = PAL.tukBlue;
  v.el(22, 54, 9, 9, INK, 0); v.el(22, 54, 3.4, 3.4, PAL.steel, 0); v.el(72, 54, 9, 9, INK, 0); v.el(72, 54, 3.4, 3.4, PAL.steel, 0);
  v.rr(40, 12, 50, 40, 5, B, 1.8); v.rr(8, 34, 84, 20, 6, B, 1.8); v.rr(6, 40, 14, 9, 3, GOLD, 1.5); v.el(9, 37, 3, 3, '#fff7c2', 1.2);
  v.rr(26, 4, 66, 9, 4, GOLD, 1.8); v.ln(30, 13, 26, 36, INK, 1.8); v.rr(46, 18, 38, 18, 3, '#bfe6f2', 1.5);
  v.el(38, 26, 6.4, 7, '#dba678', 1.5); v.arc(38, 23, 6.6, PI, 2 * PI, '#ffffff', 1.5); v.rr(29, 21.6, 12, 2.6, 1.2, '#ffffff', 1.2); v.el(35.4, 27, 0.9, 1.1, INK, 0); v.arc(36.4, 29.4, 2.4, 0.2, PI - 0.4, null, 1.1, false);
  v.rr(30, 33, 14, 10, 3, PAL.tukBlue, 1.5); v.ln(27, 36, 20, 30, INK, 1.6); v.rr(8, 50, 84, 3.4, 1.5, GOLD, 1.2);
  for (const x of [58, 68, 78]) v.el(x, 44, 1.6, 1.6, GOLD, 0);
  return v.c;
}
function catOnScooter() {
  const v = new V(120, 84, 4), C = '#3aa6b9', O = '#f29a4a';
  v.el(22, 68, 11, 11, INK, 0); v.el(22, 68, 4, 4, PAL.steel, 0); v.el(98, 68, 11, 11, INK, 0); v.el(98, 68, 4, 4, PAL.steel, 0);
  v.poly([30, 62, 86, 62, 100, 44, 74, 40, 44, 44, 26, 52], C, 1.8); v.rr(40, 36, 46, 9, 4, '#3a3046', 1.8); v.ln(96, 46, 104, 18, INK, 2.4); v.ln(98, 18, 110, 16, INK, 2.4); v.rr(100, 24, 9, 12, 3, C, 1.6); v.el(106, 28, 2.6, 3.2, '#fff7c2', 1.1);
  v.el(60, 29, 19, 9.4, O, 1.8); v.el(78, 24, 8.6, 7.6, O, 1.8); v.poly([72, 19, 74, 11, 78, 17], O, 1.6); v.poly([80, 17, 84, 10, 86, 18], O, 1.6);
  v.ln(74.6, 24.6, 78, 24.6, INK, 1.3); v.ln(81, 24.6, 84.4, 24.6, INK, 1.3); v.poly([78.6, 27, 80.6, 27, 79.6, 28.4], '#f7a8c8', 0.8);
  const c = v.x; c.beginPath(); c.moveTo(42, 32); c.quadraticCurveTo(30, 34, 34, 42); c.strokeStyle = INK; c.lineWidth = 6; c.stroke(); c.strokeStyle = O; c.lineWidth = 3.4; c.stroke();
  for (const x of [50, 58, 66]) v.ln(x, 21.6, x + 1.6, 26, shadeHex(O, 0.78), 1.4);
  v.text('z', 92, 12, 9, '#ffffff', undefined, 'center', 800); v.text('z', 100, 6, 6.4, '#ffffff', undefined, 'center', 800);
  return v.c;
}
function granitaGlass() {
  const v = new V(46, 70, 4);
  v.ln(30, 2, 24, 34, CORAL, 2.6); v.poly([8, 22, 38, 22, 33, 60, 13, 60], '#eef6f8', 1.8); v.poly([10.4, 30, 35.6, 30, 32, 58, 14, 58], '#8a3d7a', 0); v.el(23, 24, 14, 7, '#b05a8a', 1.8); v.el(18, 21, 5, 3.4, '#c97aa5', 0); v.el(27, 20, 5, 3, '#d99abb', 0);
  v.rr(12, 60, 22, 4, 2, '#cfd8dc', 1.5); for (const [x, y] of [[40, 36], [5, 44]]) v.el(x, y, 1.4, 2.2, '#7cc4ea', 0.8);
  return v.c;
}

// What stands in the scene. Returns { el, cls } where el can be moved about by the style sheet.
export function actorFor(key, look) {
  if (key === 'monitor_lizard') return { el: lizardCanvas(false), cls: 'a-lizard', alt: () => lizardCanvas(true) };
  if (key === 'tuk_tuk_driver') return { el: tukTuk(), cls: 'a-tuk' };
  if (key === 'sleeping_cat') return { el: catOnScooter(), cls: 'a-cat' };
  if (key === 'granita') return { el: granitaGlass(), cls: 'a-glass' };
  if (key === 'neon_signs' || !key) return { el: bust('you'), cls: 'a-bust', you: true };
  if (isPerson(key)) return { el: bust(key, look), cls: 'a-bust' };
  const c = portrait(key); return { el: c, cls: 'a-medal' };      // an object from the old cards: shown as a framed picture
}
export const youFace = (mood) => bust(mood === 'good' ? 'you_happy' : mood === 'bad' ? 'you_pink' : 'you');

// kind: one of the five; o: { name, portrait, night }
export function drawBackdrop(kind, o = {}) {
  const v = new V(W, H, 4), k = DRAW[kind] ? kind : 'kerb';
  const variant = k !== 'kerb' ? null : o.portrait === 'monitor_lizard' ? 'water' : o.portrait === 'sleeping_cat' ? 'scooter' : 'road';
  try { DRAW[k](v, { ...o, variant, name: (o.name || '').replace(/ \(.*\)$/, '').toUpperCase() }); } catch (e) { console.warn('backdrop failed:', e); }
  v.c.className = 'sp-bg'; return v.c;
}
