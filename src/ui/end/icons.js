// Little pictures for the end screen and the postcard, in the frame C look: chunky flat shapes, thick ink outlines.
// Drawn in code as vectors on a 100 by 100 grid. No image files. Colours are the street palette in THAI-LOOK.md
// (the same values as src/world/vec.js, copied so this folder does not depend on the world's files).
export const INK = '#1f1a24';
export const C = { coral: '#E85C4D', gold: '#f6c443', cream: '#fff6e4', teal: '#1f9e8f', taxiPink: '#ff5fa2', taxiGreen: '#2e9e5b', taxiYellow: '#ffd23f', tukBlue: '#2f6fd0',
  neonRed: '#e5322d', goldRed: '#c8201c', vest: '#ff7a1a', wallCream: '#f6ead0', mint: '#bfe3d0', pink: '#f6c6c0', plate: '#1d4f91', asphalt: '#474056', pave: '#fdf1d8', paveLine: '#ecd9b4',
  steel: '#cfd8dc', sky: '#8fd3f4', brown: '#c8743a', white: '#ffffff', purple: '#7b4fc9', blush: '#ff9bb0', ice: '#9fdcf5' };

// A tiny pen: every shape is filled flat, then outlined in ink with round joins.
export function pen(ctx, lw = 7) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const fs = (fill, w = lw, stroke = INK) => { if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (w > 0) { ctx.lineWidth = w; ctx.strokeStyle = stroke; ctx.stroke(); } };
  const p = {
    rr(x, y, w, h, r, fill, lwid) { r = Math.min(r, w / 2, h / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); fs(fill, lwid); return p; },
    el(cx, cy, rx, ry, fill, lwid, rot = 0) { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); fs(fill, lwid); return p; },
    poly(pts, fill, lwid, open) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); if (!open) ctx.closePath(); fs(open ? null : fill, lwid); return p; },
    arc(cx, cy, r, a0, a1, fill, lwid, close = true) { ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); if (close) ctx.closePath(); fs(close ? fill : null, lwid); return p; },
    ln(x0, y0, x1, y1, col = INK, w = lw) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); return p; },
    // a fat line with an ink edge: ink underneath, colour on top
    fat(pts, col, w) { for (const [c2, w2] of [[INK, w + lw * 2], [col, w]]) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.lineWidth = w2; ctx.strokeStyle = c2; ctx.stroke(); } return p; },
    curve(x0, y0, cx, cy, x1, y1, col = INK, w = lw) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(); return p; },
    dot(cx, cy, r, col = INK) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); return p; },
  };
  return p;
}
const steam = (p, x) => p.curve(x, 30, x - 8, 22, x, 14, INK, 5).curve(x, 14, x + 8, 6, x, 0, INK, 5);
const starPts = (cx, cy, R, r) => { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const q = i % 2 ? r : R; pts.push(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } return pts; };

// Each picture draws inside 0..100. o: options (for example { off: true } for an empty star).
export const ICONS = {
  noodles(p) { p.ln(60, 44, 86, 8, C.brown, 7).ln(70, 46, 96, 14, C.brown, 7).ln(60, 44, 86, 8, INK, 2).arc(50, 48, 40, 0, Math.PI, C.coral).el(50, 48, 40, 9, C.cream).curve(22, 48, 34, 38, 46, 48, C.gold, 6).curve(42, 48, 54, 38, 66, 48, C.gold, 6).rr(34, 86, 32, 8, 4, C.coral); },
  goose(p) { p.fat([58, 58, 82, 84], C.cream, 9).el(84, 80, 7, 7, C.cream).el(78, 88, 7, 7, C.cream).el(42, 40, 30, 25, C.brown, undefined, -0.6).curve(28, 30, 38, 20, 52, 22, C.gold, 6); },
  seafood(p) { p.poly([70, 78, 92, 70, 88, 92], C.blush).fat([30, 30, 56, 24, 74, 42, 70, 66], C.blush, 22).curve(46, 20, 54, 34, 50, 40, INK, 4).curve(64, 30, 62, 44, 54, 50, INK, 4).dot(30, 26, 4).curve(24, 22, 10, 14, 6, 26, INK, 4).curve(26, 30, 10, 30, 8, 42, INK, 4); },
  coffee(p) { steam(p, 36); steam(p, 56); p.arc(74, 62, 13, -Math.PI / 2, Math.PI / 2, null, 7, false).rr(18, 40, 58, 46, 12, C.white).el(47, 48, 22, 6, '#7a4a2a', 5).rr(10, 88, 74, 8, 4, C.cream); },
  cold(p) { p.poly([30, 48, 70, 48, 50, 96], C.gold).ln(40, 60, 58, 76, INK, 3).ln(60, 60, 44, 78, INK, 3).el(50, 34, 27, 25, C.taxiPink).curve(34, 26, 40, 14, 52, 14, C.white, 6); },
  sweet(p) { p.arc(50, 62, 40, Math.PI, 0, C.gold).el(50, 58, 26, 12, C.white).ln(36, 54, 46, 60, C.vest, 5).ln(48, 52, 56, 60, C.vest, 5).ln(58, 54, 66, 58, C.vest, 5).ln(8, 62, 92, 62, INK, 7); },
  sitdown(p) { steam(p, 40); steam(p, 60); p.arc(50, 46, 40, 0, Math.PI, C.tukBlue).el(50, 46, 40, 9, C.cream).el(38, 46, 9, 5, C.white, 4).el(60, 46, 9, 5, C.white, 4).rr(34, 84, 32, 8, 4, C.tukBlue); },
  pizza(p) { p.poly([16, 26, 84, 26, 50, 94], C.gold).rr(10, 12, 80, 18, 9, C.brown).dot(42, 46, 7, C.neonRed).dot(60, 50, 6, C.neonRed).dot(50, 68, 6, C.neonRed); },
  drink(p) { p.ln(56, 30, 70, 4, C.neonRed, 7).poly([24, 30, 76, 30, 68, 92, 32, 92], C.mint).rr(20, 24, 60, 12, 6, C.white).ln(34, 56, 66, 56, INK, 4); },   // any drink: no colour or ice is claimed for a real shop's cup
  snow(p) { for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; p.fat([50 - Math.cos(a) * 40, 50 - Math.sin(a) * 40, 50 + Math.cos(a) * 40, 50 + Math.sin(a) * 40], C.ice, 8); } p.dot(50, 50, 9, C.white); },
  snack(p) { p.ln(12, 90, 90, 12, C.brown, 8).ln(12, 90, 90, 12, INK, 2).el(36, 66, 13, 13, '#e9a15b').el(52, 50, 13, 13, '#e9a15b').el(68, 34, 13, 13, '#e9a15b'); },
  star(p, o = {}) { p.poly(starPts(50, 54, 46, 20), o.off ? C.white : C.gold, 8); if (!o.off) p.curve(30, 44, 36, 34, 46, 30, C.white, 6); },
  cloud(p) { p.ln(26, 72, 20, 88, C.tukBlue, 6).ln(46, 72, 40, 88, C.tukBlue, 6).ln(66, 72, 60, 88, C.tukBlue, 6).ln(84, 72, 78, 88, C.tukBlue, 6).el(30, 44, 20, 18, C.white).el(70, 46, 20, 16, C.white).el(50, 34, 24, 22, C.white).rr(12, 40, 76, 24, 12, C.white, 0).ln(18, 64, 82, 64, INK, 7); },
  // which tourist were you
  ring(p) { p.el(50, 64, 28, 28, C.gold).el(50, 64, 14, 14, C.cream).poly([50, 8, 68, 24, 50, 42, 32, 24], C.taxiGreen).ln(40, 24, 60, 24, INK, 3); },
  lobster(p) { p.ln(38, 46, 24, 30, INK, 7).ln(62, 46, 76, 30, INK, 7).ln(34, 62, 14, 60, INK, 6).ln(66, 62, 86, 60, INK, 6).ln(34, 74, 16, 80, INK, 6).ln(66, 74, 84, 80, INK, 6).el(20, 22, 14, 12, C.neonRed).el(80, 22, 14, 12, C.neonRed).poly([12, 14, 20, 22, 26, 12], C.cream, 4).poly([74, 12, 80, 22, 88, 14], C.cream, 4).el(50, 64, 20, 28, C.neonRed).ln(34, 60, 66, 60, INK, 4).ln(36, 74, 64, 74, INK, 4).dot(43, 44, 4).dot(57, 44, 4); },
  phone(p) { p.rr(28, 6, 44, 88, 10, C.white).rr(35, 16, 30, 58, 4, C.mint, 4).dot(50, 46, 7, C.tukBlue).curve(40, 62, 46, 40, 60, 30, C.tukBlue, 3).dot(50, 84, 4); },
  gem(p) { p.poly([18, 38, 36, 16, 64, 16, 82, 38, 50, 90], C.ice).ln(18, 38, 82, 38, INK, 5).ln(36, 16, 44, 38, INK, 4).ln(64, 16, 56, 38, INK, 4).ln(44, 38, 50, 90, INK, 4).ln(56, 38, 50, 90, INK, 4).ln(84, 8, 84, 20, C.gold, 5).ln(78, 14, 90, 14, C.gold, 5); },
  trousers(p) { p.poly([26, 10, 74, 10, 84, 92, 58, 92, 50, 46, 42, 92, 16, 92], C.purple).rr(24, 6, 52, 12, 5, C.gold).dot(36, 40, 5, C.white).dot(64, 40, 5, C.white).dot(32, 66, 5, C.white).dot(68, 66, 5, C.white).dot(50, 30, 4, C.white); },
  plate(p) { p.el(50, 58, 46, 32, C.white).el(50, 58, 32, 21, C.cream, 4).el(50, 50, 24, 16, C.gold).el(44, 44, 12, 8, C.vest, 4).ln(84, 14, 84, 34, C.steel, 6).ln(84, 14, 84, 34, INK, 2); },
  shutter(p) { p.rr(12, 22, 76, 68, 6, C.steel).ln(14, 40, 86, 40, INK, 4).ln(14, 54, 86, 54, INK, 4).ln(14, 68, 86, 68, INK, 4).rr(8, 8, 84, 18, 6, C.coral).ln(30, 10, 30, 24, C.white, 8).ln(52, 10, 52, 24, C.white, 8).ln(74, 10, 74, 24, C.white, 8).rr(8, 8, 84, 18, 6, null).dot(50, 80, 4); },
  bingo(p) { p.rr(6, 6, 88, 88, 10, C.white); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) p.rr(15 + c * 25, 15 + r * 25, 20, 20, 4, r === 1 && c === 1 ? C.gold : C.coral, 3); },
  tick(p) { p.fat([16, 54, 40, 78, 86, 22], C.taxiGreen, 14); },
  // souvenirs: what a choice left you holding (keys from scenes.json)
  flip_flop(p) { // a sole with a toe end, a waist and a heel (it used to be a plain oval and read as an egg), a darker heel print, and a V strap with an ink edge
    const rot = 0.25, cs = Math.cos(rot), sn = Math.sin(rot), at = (x, y) => [50 + x * cs - y * sn, 50 + x * sn + y * cs], sole = [];
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, y = -Math.cos(a) * 43, w = (y < 0 ? 25 : 25 - 8 * y / 43) - 3.5 * Math.exp(-(((y - 6) / 13) ** 2)); sole.push(...at(Math.sin(a) * w, y)); }
    p.poly(sole, C.taxiYellow); p.el(...at(0, 27), 9, 11, '#f0b92e', 0, rot);
    const post = at(-1, -24), l = at(-21, 6), r = at(20, 4), lm = at(-15, -12), rm = at(14, -13);
    p.fat([...post, ...lm, ...l], C.coral, 6).fat([...post, ...rm, ...r], C.coral, 6).dot(post[0], post[1], 7, INK).dot(post[0], post[1], 4, C.coral); },
  cat_hair(p) { p.poly([20, 14, 34, 22, 50, 14, 66, 22, 80, 14, 92, 34, 78, 40, 76, 90, 24, 90, 22, 40, 8, 34], C.plate); for (const [x, y, a] of [[36, 46, 0.5], [58, 40, -0.4], [48, 62, 0.9], [64, 70, 0.2], [34, 74, -0.6], [52, 82, 0.4]]) p.ln(x, y, x + Math.cos(a) * 12, y + Math.sin(a) * 12, C.vest, 4); },
  wet_socks(p) { for (const dx of [0, 40]) { p.poly([14 + dx, 8, 40 + dx, 8, 40 + dx, 56, 52 + dx, 74, 44 + dx, 88, 20 + dx, 84, 12 + dx, 64], C.white).ln(14 + dx, 20, 40 + dx, 20, C.coral, 6); } p.el(30, 96, 5, 3, C.ice, 3).el(72, 96, 5, 3, C.ice, 3).el(50, 60, 4, 6, C.ice, 3); },
  tour_hat(p) { p.el(50, 70, 44, 14, C.taxiYellow).arc(50, 66, 28, Math.PI, 0, C.taxiYellow).ln(22, 66, 78, 66, INK, 7).rr(36, 40, 28, 20, 5, C.white, 4); p.ln(45, 44, 45, 57, INK, 3).poly([45, 44, 58, 47.5, 45, 51], C.vest, 3); },
  umbrella(p) { p.arc(50, 50, 42, Math.PI, 0, C.tukBlue).ln(50, 10, 50, 2, INK, 6).curve(8, 50, 22, 38, 36, 50, INK, 5).curve(36, 50, 50, 38, 64, 50, INK, 5).curve(64, 50, 78, 38, 92, 50, INK, 5).ln(50, 50, 50, 84, INK, 6).curve(50, 84, 50, 96, 38, 92, INK, 6); },
  lizard_photo(p) { p.rr(8, 12, 84, 78, 6, C.white).rr(16, 20, 68, 50, 3, C.mint, 4).fat([24, 56, 40, 46, 60, 48, 76, 40], '#7c8a45', 9).dot(74, 38, 3).ln(40, 52, 36, 62, INK, 4).ln(58, 52, 62, 62, INK, 4); },
  soup_trousers(p) { p.poly([26, 10, 74, 10, 84, 92, 58, 92, 50, 46, 42, 92, 16, 92], C.cream).rr(24, 6, 52, 12, 5, C.brown).el(40, 42, 12, 9, C.vest, 4).el(60, 60, 8, 6, C.vest, 4).dot(34, 62, 4, C.vest).dot(50, 30, 3, C.vest); },
  blurry_neon(p) { p.rr(8, 12, 84, 78, 6, C.white).rr(16, 20, 68, 50, 3, '#2a2450', 4).ln(26, 30, 34, 56, C.taxiPink, 7).ln(44, 28, 48, 60, C.gold, 7).ln(58, 30, 54, 58, '#7ff0d0', 7).el(70, 56, 16, 12, '#f2c9a0', 4); },
  feet(p) { p.el(32, 62, 13, 20, C.teal, undefined, -0.2).el(26, 34, 6, 6, C.teal, 5).el(38, 30, 5, 5, C.teal, 5).el(68, 46, 13, 20, C.teal, undefined, 0.2).el(62, 18, 5, 5, C.teal, 5).el(74, 20, 6, 6, C.teal, 5); },
};

export function drawIcon(ctx, name, x, y, size, opts) {
  const fn = ICONS[name] || ICONS.snack;
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 100, size / 100);
  fn(pen(ctx), opts); ctx.restore();
}
// An icon on its own canvas, for the DOM (drawn at twice the shown size so it stays crisp).
export function iconCanvas(name, px = 48, opts) {
  const c = document.createElement('canvas'); c.width = px * 2 + 16; c.height = px * 2 + 16;
  drawIcon(c.getContext('2d'), name, 8, 8, px * 2, opts); c.className = 'ico'; c.style.width = (px + 8) + 'px'; c.style.height = (px + 8) + 'px';
  return c;
}
