// face() copied unchanged from games/bangkok-day/src/ui/portraits.js (lines 6 to 53) at commit b6015ff. Only the imports and the export are ours.
import { V, shadeHex, INK, CORAL, GOLD } from './vec.js';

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
export { face };
