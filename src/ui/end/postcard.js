// The postcard: the day as one picture, 1080 by 1920 (9:16, for Stories and Threads), drawn on a canvas in the browser.
// Frame C look (James and Tereza's choice): chunky flat shapes with thick ink outlines, the street palette from THAI-LOOK.md,
// her Playfair Display and Jost for the words. Nothing here says "sketch": the title screen carries that.
// Nothing is uploaded; share.js hands the finished PNG to the phone.
import { drawIcon, pen, INK, C } from './icons.js';

export const W = 1080; export const H = 1920;
const CORAL = '#E85C4D'; const MUTED = '#4A4643'; const PAPER = '#FFFFFF';
const SERIF = '"Playfair Display", Georgia, serif'; const SANS = 'Jost, system-ui, sans-serif';
const THAI = '"Noto Sans Thai"'; const TC = '"Noto Sans TC"';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// A credit line in the footer band. Empty until Tereza has seen the game and says how she wants to be named.
export const CREDIT = '';
// Real Thai and Chinese, only from the checked list in THAI-LOOK.md, each used where the list says it belongs. Never invented, never altered.
export const WORDS = {
  delicious: { text: 'อร่อย', meaning: 'delicious', where: 'a sticker beside what you ate (the list: "better as a little sales pitch beside food")' },
  goldShop: { text: 'ร้านทอง', meaning: 'gold shop', where: 'the fascia of the gold shop in the drawn street' },
  goldShopTc: { text: '金行', meaning: 'gold shop', where: 'the blade sign of the same gold shop, read top to bottom' },
  noodles: { text: 'ก๋วยเตี๋ยว', meaning: 'noodles', where: 'the sign on the noodle cart in the drawn street' },
};

const PREFER = { hidden_gem_hunter: ['influencer'], elephant_trouser_convert: ['trousers'], phone_zombie: ['zombie'], human_lobster: ['nap'], bingo_shark: ['neon', 'goose'], sensible_one: ['neon', 'cat'] };
export function pickCapture(captures, tourist) {
  const list = (captures || []).filter((c) => c && c.image);
  if (!list.length) return null;
  const want = PREFER[tourist && tourist.id] || [];
  for (const kind of want) { const hit = list.filter((c) => c.kind === kind).pop(); if (hit) return hit; }
  const funny = ['influencer', 'trousers', 'tour_group', 'zombie', 'nap', 'tuk_tuk', 'crocodile', 'goose', 'neon', 'cat'];
  for (const kind of funny) { const hit = list.filter((c) => c.kind === kind).pop(); if (hit) return hit; }
  return list[list.length - 1];
}

// A daily run is played on the real weekday of its date, so the two can be printed together. A free run has no date.
export function dateLine(result) {
  if (!result.date) return 'A free run';
  const [y, m, d] = result.date.split('-').map(Number);
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return `The daily challenge, ${names[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]} ${y}`;
}

// Greedy word wrap. Returns lines. measure(text) gives a width.
export function wrap(text, maxWidth, measure) {
  const words = String(text).split(/\s+/).filter(Boolean); const lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (line && measure(t) > maxWidth) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line);
  return lines;
}
function fit(ctx, text, font, size, min, maxWidth, maxLines) {
  for (let s = size; s >= min; s -= 2) { ctx.font = font(s); const lines = wrap(text, maxWidth, (t) => ctx.measureText(t).width); if (lines.length <= maxLines) return { size: s, lines }; }
  ctx.font = font(min); return { size: min, lines: wrap(text, maxWidth, (t) => ctx.measureText(t).width).slice(0, maxLines) };
}
function label(ctx, text, x, y, colour = CORAL) {
  ctx.font = `600 26px ${SANS}`; ctx.fillStyle = colour; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  let cx = x; for (const ch of text.toUpperCase()) { ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + 3.6; }
  return cx - x;
}
// chunky lettering: ink underneath, colour on top
function chunky(ctx, text, x, y, font, fill, outline = 12) {
  ctx.font = font; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = outline; ctx.strokeText(text, x, y); ctx.fillStyle = fill; ctx.fillText(text, x, y);
}
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// When there is no captured frame: a small frame C street, drawn fresh. Not a real place.
// fonts: { thai, tc } say whether the sign fonts loaded; without them the signs are left blank rather than faked.
export function drawStreet(ctx, w, h, seed = 1, fonts = { thai: false, tc: false }) {
  const r = rng(seed * 7919 + 13); const p = pen(ctx, 6);
  ctx.fillStyle = C.sky; ctx.fillRect(0, 0, w, h);
  p.el(w - 120, 84, 44, 44, C.gold);
  for (const [cx, cy] of [[150, 70], [470, 46]]) { p.rr(cx - 60, cy - 6, 120, 34, 17, C.white, 0); p.el(cx - 24, cy - 6, 30, 24, C.white, 0); p.el(cx + 22, cy - 2, 26, 20, C.white, 0); }
  const base = Math.round(h * 0.68);
  const walls = [C.wallCream, C.goldRed, C.mint, C.pink, '#ffe08a', C.wallCream, C.mint];
  const awn = [C.teal, C.gold, C.coral, C.tukBlue, C.teal, C.coral, C.gold];
  let x = -30; let i = Math.floor(r() * 3);
  const bays = [];
  while (x < w + 20) { const bw = 168 + Math.floor(r() * 40); const bh = 250 + Math.floor(r() * 70); bays.push({ x, bw, bh, k: i % walls.length }); x += bw - 4; i++; }
  // exactly one gold shop, on the right-hand side, clear of the cart, the pole and the picture's edge, so its signs are never half hidden
  for (const b of bays) if (b.k === 1) b.k = 0;
  const whole = bays.filter((b) => b.x > w * 0.5 && b.x + b.bw < w - 16);
  (whole.sort((a, b) => Math.abs(a.x + a.bw / 2 - w * 0.72) - Math.abs(b.x + b.bw / 2 - w * 0.72))[0] || bays[bays.length - 2]).k = 1;
  let blade = null; // the blade sign is drawn after the cables, so no cable crosses a character
  for (const b of bays) {
    const top = base - b.bh; const gold = b.k === 1;
    p.rr(b.x, top, b.bw, b.bh, 4, walls[b.k]);
    p.rr(b.x - 6, top - 14, b.bw + 12, 22, 6, gold ? C.gold : C.white);
    const n = b.bw > 190 ? 3 : 2; const ww = 38; const gap = (b.bw - n * ww) / (n + 1);
    for (let k = 0; k < n; k++) { const wx = b.x + gap + k * (ww + gap); const wy = top + 34; ctx.beginPath(); ctx.moveTo(wx, wy + 70); ctx.lineTo(wx, wy + 19); ctx.arc(wx + ww / 2, wy + 19, ww / 2, Math.PI, 0); ctx.lineTo(wx + ww, wy + 70); ctx.closePath(); ctx.fillStyle = gold ? C.gold : C.teal; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(); p.ln(wx + ww / 2, wy + 2, wx + ww / 2, wy + 70, INK, 4).ln(wx, wy + 38, wx + ww, wy + 38, INK, 4); }
    // shop mouth in shade, fascia, awning
    p.rr(b.x + 10, base - 92, b.bw - 20, 92, 4, '#3a3046');
    for (let k = 0; k < 4; k++) p.dot(b.x + 34 + k * ((b.bw - 68) / 3), base - 24, 10, gold ? C.gold : [C.gold, C.coral, C.taxiGreen, C.vest][k]);
    const fy = base - 150;
    if (gold) p.rr(b.x + 8, fy, b.bw - 16, 40, 6, C.gold); else p.ln(b.x + 4, fy + 30, b.x + b.bw - 4, fy + 30, INK, 5);   // only the gold shop has a written fascia: no blank or made-up signs
    if (gold && fonts.thai) { ctx.font = `700 28px ${THAI}`; ctx.textAlign = 'center'; ctx.fillStyle = C.goldRed; ctx.fillText(WORDS.goldShop.text, b.x + b.bw / 2, fy + 30); ctx.textAlign = 'left'; }
    if (gold) blade = () => { const sx = b.x + b.bw - 46; p.rr(sx, top + 26, 40, 92, 6, INK); if (fonts.tc) { ctx.font = `900 30px ${TC}`; ctx.textAlign = 'center'; ctx.fillStyle = C.gold; [...WORDS.goldShopTc.text].forEach((ch, k) => ctx.fillText(ch, sx + 20, top + 62 + k * 40)); ctx.textAlign = 'left'; } };
    const ay = base - 108; const ah = 34; const sw = (b.bw + 8) / 8;
    ctx.save(); ctx.beginPath(); ctx.rect(b.x - 4, ay, b.bw + 8, ah); ctx.clip(); for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? C.white : (gold ? C.goldRed : awn[b.k]); ctx.fillRect(b.x - 4 + k * sw, ay, sw + 1, ah); } ctx.restore();
    p.rr(b.x - 4, ay, b.bw + 8, ah, 6, null);
  }
  // a pole and cables at roofline height
  const px0 = Math.round(w * 0.36); p.ln(px0, base - 300, px0, base, INK, 10).ln(px0 - 26, base - 284, px0 + 26, base - 284, INK, 8);
  p.curve(-10, base - 250, px0 / 2, base - 222, px0, base - 284, INK, 4).curve(px0, base - 284, (px0 + w) / 2, base - 232, w + 10, base - 262, INK, 4).curve(px0, base - 276, (px0 + w) / 2, base - 210, w + 10, base - 240, INK, 3);
  if (blade) blade();
  // pavement, kerb, road
  ctx.fillStyle = C.pave; ctx.fillRect(0, base, w, 62); for (let k = 0; k < w; k += 64) p.ln(k, base + 2, k - 12, base + 60, C.paveLine, 3);
  p.ln(0, base, w, base, INK, 6);
  ctx.fillStyle = C.asphalt; ctx.fillRect(0, base + 62, w, h - base - 62); p.ln(0, base + 62, w, base + 62, INK, 6);
  for (let k = 30; k < w; k += 150) p.ln(k, base + 122, k + 70, base + 122, C.gold, 8);
  // the noodle cart: steel body, glass case, striped umbrella, a low stool
  const cx = Math.round(w * 0.2); const cy = base + 44;
  p.ln(cx + 40, cy - 150, cx + 40, cy - 40, INK, 6);
  ctx.save(); ctx.beginPath(); ctx.moveTo(cx - 50, cy - 138); ctx.quadraticCurveTo(cx + 40, cy - 210, cx + 130, cy - 138); ctx.closePath(); ctx.clip(); for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? C.white : C.neonRed; ctx.fillRect(cx - 50 + k * 30, cy - 210, 30, 80); } ctx.restore();
  ctx.beginPath(); ctx.moveTo(cx - 50, cy - 138); ctx.quadraticCurveTo(cx + 40, cy - 210, cx + 130, cy - 138); ctx.closePath(); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
  p.rr(cx - 30, cy - 62, 140, 56, 6, C.steel).rr(cx - 22, cy - 100, 70, 40, 4, C.ice).rr(cx - 30, cy - 34, 140, 26, 4, C.white).el(cx + 84, cy - 70, 20, 10, C.steel).dot(cx - 6, cy + 2, 11).dot(cx + 86, cy + 2, 11);
  if (fonts.thai) { ctx.font = `700 19px ${THAI}`; ctx.textAlign = 'center'; ctx.fillStyle = C.neonRed; ctx.fillText(WORDS.noodles.text, cx + 40, cy - 14); ctx.textAlign = 'left'; }
  p.curve(cx + 84, cy - 84, cx + 74, cy - 100, cx + 86, cy - 114, C.white, 5);
  p.rr(cx + 132, cy - 22, 30, 8, 4, C.neonRed).ln(cx + 137, cy - 14, cx + 137, cy, INK, 4).ln(cx + 157, cy - 14, cx + 157, cy, INK, 4);
  // a pink taxi going left
  const tx = Math.round(w * 0.62); const ty = base + 150;
  p.rr(tx + 44, ty - 66, 110, 40, 12, C.taxiPink).rr(tx, ty - 36, 200, 48, 14, C.taxiPink).rr(tx + 56, ty - 58, 40, 24, 5, C.ice, 4).rr(tx + 102, ty - 58, 40, 24, 5, C.ice, 4).rr(tx + 78, ty - 82, 44, 16, 5, C.taxiYellow, 4)
    .el(tx + 46, ty + 10, 17, 17, INK).el(tx + 154, ty + 10, 17, 17, INK).dot(tx + 46, ty + 10, 6, C.steel).dot(tx + 154, ty + 10, 6, C.steel).dot(tx + 6, ty - 14, 5, C.taxiYellow);
  // you, on the pavement, with something on a stick
  const ux = Math.round(w * 0.47); const uy = base + 50;
  p.rr(ux - 14, uy - 26, 12, 28, 5, C.plate).rr(ux + 2, uy - 26, 12, 28, 5, C.plate).rr(ux - 22, uy - 74, 44, 54, 14, C.coral).el(ux, uy - 96, 22, 22, '#f2c9a0')
    .arc(ux, uy - 100, 23, Math.PI, 0, C.white).rr(ux - 2, uy - 104, 34, 8, 4, C.white).dot(ux - 7, uy - 94, 3).dot(ux + 8, uy - 94, 3).curve(ux - 6, uy - 86, ux, uy - 80, ux + 7, uy - 86, INK, 3)
    .ln(ux + 22, uy - 54, ux + 40, uy - 82, INK, 4).dot(ux + 34, uy - 72, 7, '#e9a15b').dot(ux + 40, uy - 82, 7, '#e9a15b');
}

async function toDrawable(image) {
  if (typeof image !== 'string') return image;
  return new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = () => reject(new Error('capture did not load')); im.src = image; });
}
async function fontsReady() {
  const none = { thai: false, tc: false };
  if (typeof document === 'undefined' || !document.fonts || !document.fonts.load) return none;
  const all = Object.values(WORDS);
  const thaiText = all.filter((x) => /[\u0E00-\u0E7F]/.test(x.text)).map((x) => x.text).join(''); const tcText = WORDS.goldShopTc.text;
  try {
    await Promise.all([document.fonts.load(`600 60px ${SERIF}`), document.fonts.load(`italic 500 40px ${SERIF}`), document.fonts.load(`400 30px ${SANS}`), document.fonts.load(`600 30px ${SANS}`),
      document.fonts.load(`700 30px ${THAI}`, thaiText), document.fonts.load(`900 30px ${TC}`, tcText)]);
  } catch { /* fall back to system fonts for the Latin text */ }
  // Thai and Chinese are only drawn if the bundled sign fonts really loaded: a system fallback could drop a tone mark.
  const loaded = (family) => { try { return [...document.fonts].some((f) => f.family.replace(/["']/g, '') === family && f.status === 'loaded'); } catch { return false; } };
  return { thai: loaded('Noto Sans Thai'), tc: loaded('Noto Sans TC') };
}

export async function drawPostcard({ result, captures = [], canvas = null }) {
  const fonts = await fontsReady();
  const cv = canvas || document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'); const p = pen(ctx, 8);
  const M = 72;
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);

  // header: flat coral, the title in chunky outlined Playfair
  ctx.fillStyle = CORAL; ctx.fillRect(0, 0, W, 318); p.ln(0, 318, W, 318, INK, 8);
  const title = result.title || 'One Day in Chinatown';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  let tsz = 96; ctx.font = `600 ${tsz}px ${SERIF}`; while (ctx.measureText(title).width > W - 2 * M && tsz > 40) { tsz -= 2; ctx.font = `600 ${tsz}px ${SERIF}`; }
  chunky(ctx, title, W / 2, 122, `600 ${tsz}px ${SERIF}`, '#FFFFFF', 10);
  ctx.font = `600 28px ${SANS}`; ctx.fillStyle = '#FFFFFF'; ctx.fillText(dateLine(result).toUpperCase().split('').join(' '), W / 2, 178);
  ctx.textAlign = 'left';

  // the picture: a captured frame, or a drawn street. Rounded, thick ink outline, flat shadow.
  const PX = 60; const PY = 212; const PW = 960; const PH = 540; const R = 30;
  p.rr(PX + 12, PY + 14, PW, PH, R, INK, 0); p.rr(PX, PY, PW, PH, R, '#FFFFFF', 0);
  const ix = PX + 14; const iy = PY + 14; const iw = PW - 28; const ih = PH - 28;
  ctx.save(); ctx.beginPath(); const rr = R - 10; ctx.moveTo(ix + rr, iy); ctx.arcTo(ix + iw, iy, ix + iw, iy + ih, rr); ctx.arcTo(ix + iw, iy + ih, ix, iy + ih, rr); ctx.arcTo(ix, iy + ih, ix, iy, rr); ctx.arcTo(ix, iy, ix + iw, iy, rr); ctx.closePath(); ctx.clip();
  const cap = pickCapture(captures, result.tourist); let drawn = false;
  if (cap) {
    try {
      const im = await toDrawable(cap.image);
      const sw = im.width || im.naturalWidth; const sh = im.height || im.naturalHeight;
      const ratio = iw / ih; let cw = sw; let ch = Math.round(sw / ratio); if (ch > sh) { ch = sh; cw = Math.round(sh * ratio); }
      ctx.imageSmoothingEnabled = sw >= iw / 2; ctx.imageSmoothingQuality = 'high'; // a frame C capture is smooth vector art; a tiny one is kept crisp
      ctx.drawImage(im, Math.round((sw - cw) / 2), Math.round((sh - ch) / 2), cw, ch, ix, iy, iw, ih);
      drawn = true;
    } catch { drawn = false; }
  }
  if (!drawn) { ctx.translate(ix, iy); drawStreet(ctx, iw, ih, (result.memories || 1) + (result.stars || 0) * 31, fonts); ctx.setTransform(1, 0, 0, 1, 0, 0); }
  ctx.restore();
  p.rr(PX, PY, PW, PH, R, null, 8);
  if (drawn && cap.minute) { // the time it happened, on a HUD-style pill
    const t = String(Math.floor(cap.minute / 60)).padStart(2, '0') + ':' + String(Math.floor(cap.minute % 60)).padStart(2, '0');
    ctx.font = `600 34px ${SANS}`; const tw = ctx.measureText(t).width;
    p.rr(PX + 30, PY + 30, tw + 44, 58, 29, '#FFFFFF', 6); ctx.fillStyle = INK; ctx.fillText(t, PX + 52, PY + 71);
  }

  // How the day ended (the content's headline) on a tilted ribbon across the foot of the picture, and what you came home with as stickers beside it.
  if (result.headline) {
    const hf2 = fit(ctx, result.headline, (s) => `600 ${s}px ${SERIF}`, 50, 30, PW - 120 - Math.min(4, (result.souvenirs || []).length) * 92, 1); const hw = ctx.measureText(hf2.lines[0] || '').width + 56;
    ctx.save(); ctx.translate(PX - 8, PY + PH - 96); ctx.rotate(-0.025);
    p.rr(8, 10, hw, 76, 14, INK, 0); p.rr(0, 0, hw, 76, 14, result.outcome === 'won' ? C.gold : '#FFFFFF', 8);
    ctx.fillStyle = INK; ctx.font = `600 ${hf2.size}px ${SERIF}`; ctx.textAlign = 'left'; ctx.fillText(hf2.lines[0] || '', 28, 38 + hf2.size * 0.34); ctx.restore();
  }
  (result.souvenirs || []).slice(0, 4).forEach((sv, i) => { const sx = PX + PW - 96 - i * 92, sy = PY + PH - 104; ctx.save(); ctx.translate(sx + 42, sy + 42); ctx.rotate((i % 2 ? 1 : -1) * 0.08); p.el(4, 6, 44, 44, INK, 0); p.el(0, 0, 44, 44, C.cream, 7); drawIcon(ctx, sv.id, -29, -29, 58); ctx.restore(); });

  // Everything under the picture is measured first, then spread evenly down the card so no day leaves a hole.
  const tname = result.tourist ? result.tourist.name : ''; const tx = M + 190;
  const nf = fit(ctx, tname, (s) => `600 ${s}px ${SERIF}`, 78, 44, W - M - tx, 1);
  const vf = fit(ctx, result.tourist ? result.tourist.verdict : '', (s) => `400 ${s}px ${SANS}`, 40, 30, W - 2 * M, 3);
  const plate = (result.postcard && result.postcard.plate) || [];
  const ff = fit(ctx, (result.postcard && result.postcard.funniest) || '', (s) => `500 ${s}px ${SANS}`, 44, 30, W - 2 * M, 3);
  const home = (result.postcard && result.postcard.home) || { from: '', place: '', text: '' };
  const hf = fit(ctx, home.text, (s) => `italic 500 ${s}px ${SERIF}`, 38, 24, W - 2 * M - 176, 2);
  const card = (result.bingo && result.bingo.card) || [];
  const blocks = [
    { h: 116, draw(y) { // stars, memories, and the bingo card as nine squares
      for (let i = 0; i < 3; i++) drawIcon(ctx, 'star', M - 6 + i * 118, y - 4, 118, { off: i >= result.stars });
      ctx.font = `600 104px ${SERIF}`; ctx.fillStyle = INK; const mem = String(result.memories); ctx.fillText(mem, M + 372, y + 92);
      const mw = ctx.measureText(mem).width; label(ctx, 'memories', M + 386 + mw, y + 90, MUTED);
      const cell = 30; const gx = W - M - cell * 3 - 20; const gy = y;
      p.rr(gx - 12, gy - 6, cell * 3 + 36, cell * 3 + 36, 12, '#FFFFFF', 6);
      card.forEach((q, i) => p.rr(gx + (i % 3) * (cell + 6), gy + 6 + Math.floor(i / 3) * (cell + 6), cell, cell, 7, q.filled ? CORAL : C.cream, 3));
    } },
    { h: 184 + vf.lines.length * (vf.size + 10), draw(y) { // which tourist were you
      p.rr(M + 8, y + 10, 156, 156, 26, INK, 0); p.rr(M, y, 156, 156, 26, C.cream, 8);
      drawIcon(ctx, result.tourist ? result.tourist.icon : 'feet', M + 24, y + 24, 108);
      label(ctx, 'Today I was', tx, y + 36);
      ctx.fillStyle = INK; ctx.font = `600 ${nf.size}px ${SERIF}`; ctx.fillText(nf.lines[0] || '', tx, y + 118);
      ctx.fillStyle = MUTED; ctx.font = `400 ${vf.size}px ${SANS}`; vf.lines.forEach((l, i) => ctx.fillText(l, M, y + 184 + vf.size + i * (vf.size + 10) - 8));
    } },
    { h: 150, draw(y) { // what I ate, as little pictures, with one word of Thai from the checked list
      p.ln(M, y, W - M, y, INK, 4);
      const lw = label(ctx, 'What I ate', M, y + 50);
      if (!plate.length) { ctx.fillStyle = MUTED; ctx.font = `400 36px ${SANS}`; ctx.fillText('Nothing at all. In Chinatown. A record.', M, y + 116); return; }
      if (fonts.thai) { // a little sticker: "delicious", as a stall would say it
        ctx.save(); ctx.translate(M + lw + 26, y + 16); ctx.rotate(-0.05);
        ctx.font = `700 30px ${THAI}`; const sw = ctx.measureText(WORDS.delicious.text).width;
        p.rr(0, 0, sw + 36, 48, 10, C.neonRed, 5); ctx.fillStyle = C.taxiYellow; ctx.fillText(WORDS.delicious.text, 18, 35); ctx.restore();
      }
      const max = 10; const show = plate.length > max ? plate.slice(0, max - 1) : plate; const step = Math.floor((W - 2 * M) / max);
      show.forEach((k, i) => drawIcon(ctx, k, M + i * step, y + 72, 78));
      if (plate.length > max) { ctx.font = `600 52px ${SERIF}`; ctx.fillStyle = CORAL; ctx.fillText('+' + (plate.length - show.length), M + show.length * step + 6, y + 132); }
    } },
    { h: 40 + ff.lines.length * (ff.size + 10), draw(y) { // the funniest thing
      label(ctx, 'The funniest thing that happened', M, y + 22);
      ctx.fillStyle = INK; ctx.font = `500 ${ff.size}px ${SANS}`; ff.lines.forEach((l, i) => ctx.fillText(l, M, y + 40 + ff.size + i * (ff.size + 10) - 6));
    } },
    { h: 172, draw(y) { // a word from home, where it is raining: a speech bubble
      p.rr(M + 8, y + 10, W - 2 * M, 160, 28, INK, 0); p.rr(M, y, W - 2 * M, 160, 28, '#FFFFFF', 8);
      drawIcon(ctx, 'cloud', M + 28, y + 30, 104);
      label(ctx, `${home.from}, ${home.place}`, M + 152, y + 52);
      const top = hf.lines.length === 1 ? y + 112 : y + 96;
      ctx.fillStyle = INK; ctx.font = `italic 500 ${hf.size}px ${SERIF}`; hf.lines.forEach((l, i) => ctx.fillText(l, M + 152, top + i * (hf.size + 8)));
    } },
  ];
  const top = PY + PH + 14; const bottom = H - 84;
  const gap = Math.max(12, Math.floor((bottom - top - blocks.reduce((a, b) => a + b.h, 0)) / (blocks.length + 1)));
  let y = top + gap;
  for (const b of blocks) { b.draw(y); y += b.h + gap; }

  // footer: the working name
  ctx.fillStyle = INK; ctx.fillRect(0, H - 76, W, 76);
  ctx.font = `600 34px ${SERIF}`; ctx.textAlign = 'center'; ctx.fillStyle = '#FFFFFF'; const fw = ctx.measureText(title).width; ctx.fillText(title, W / 2 + 22, H - 26);
  drawIcon(ctx, 'star', W / 2 - fw / 2 - 30, H - 60, 40);
  ctx.textAlign = 'left';
  if (CREDIT) { ctx.font = `400 22px ${SANS}`; ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'right'; ctx.fillText(CREDIT, W - M, H - 28); ctx.textAlign = 'left'; }
  return cv;
}
