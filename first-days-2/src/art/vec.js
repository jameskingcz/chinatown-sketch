// Copied unchanged from games/bangkok-day/src/world/vec.js at commit 1a66093.
// Frame C drawing: chunky flat shapes with a thick ink outline, drawn as vectors at S texture pixels per world pixel.
// World units are unchanged from the pixel build (2 px = 1 m); only the drawing layer is new.
export const S = 4;                       // texture pixels per world pixel for sprites
export const INK = '#1f1a24', CORAL = '#E85C4D', GOLD = '#f6c443', CREAM = '#fff6e4', TEAL = '#1f9e8f', LW = 1;
// Palette from the street itself (THAI-LOOK.md)
export const PAL = { taxiPink: '#ff5fa2', taxiGreen: '#2e9e5b', taxiYellow: '#ffd23f', tukBlue: '#2f6fd0', tukGold: '#f6c443', neonRed: '#e5322d', goldRed: '#c8201c', vest: '#ff7a1a',
  cream: '#f6ead0', mint: '#bfe3d0', pink: '#f6c6c0', plate: '#1d4f91', asphalt: '#474056', pave: '#fdf1d8', paveLine: '#ecd9b4', steel: '#cfd8dc' };
export const THAI_FONT = '"Noto Sans Thai", sans-serif', TC_FONT = '"Noto Sans TC", sans-serif', UI_FONT = '"Jost", sans-serif';

export class V {
  constructor(w, h, s = S) {
    this.w = w; this.h = h; this.s = s; this.c = document.createElement('canvas'); this.c.width = Math.ceil(w * s); this.c.height = Math.ceil(h * s);
    const x = this.x = this.c.getContext('2d'); x.scale(s, s); x.lineJoin = 'round'; x.lineCap = 'round'; x.strokeStyle = INK;
  }
  _fs(fill, lw) { const x = this.x; if (fill) { x.fillStyle = fill; x.fill(); } if (lw === undefined) lw = LW; if (lw > 0) { x.lineWidth = lw; x.strokeStyle = INK; x.stroke(); } return this; }
  rr(x, y, w, h, r, fill, lw) { const c = this.x; r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); return this._fs(fill, lw); }
  el(cx, cy, rx, ry, fill, lw) { const c = this.x; c.beginPath(); c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); return this._fs(fill, lw); }
  arc(cx, cy, r, a0, a1, fill, lw, close = true) { const c = this.x; c.beginPath(); c.arc(cx, cy, r, a0, a1); if (close) c.closePath(); return this._fs(fill, lw); }
  poly(p, fill, lw, open) { const c = this.x; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); if (!open) c.closePath(); return this._fs(fill, lw); }
  ln(x0, y0, x1, y1, col, lw) { const c = this.x; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = col || INK; c.lineWidth = lw === undefined ? LW : lw; c.stroke(); return this; }
  text(str, x, y, size, col, font, align, weight) { const c = this.x; c.font = `${weight || 700} ${size}px ${font || UI_FONT}`; c.textAlign = align || 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = col || INK; c.fillText(str, x, y); return this; }
  tw(str, size, font, weight) { const c = this.x; c.font = `${weight || 700} ${size}px ${font || UI_FONT}`; return c.measureText(str).width; }
  stripes(x, y, w, h, a, b, n) { const c = this.x; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const sw = w / n; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? b : a; c.fillRect(x + i * sw, y, sw + 0.1, h); } c.restore(); return this; }
  alpha(a) { this.x.globalAlpha = a; return this; }
}
export function shadeHex(hex, f) { const n = parseInt(hex.slice(1), 16), ch = (v) => Math.max(0, Math.min(255, Math.round(f <= 1 ? v * f : v + (255 - v) * (f - 1)))); return '#' + ((1 << 24) | (ch(n >> 16) << 16) | (ch((n >> 8) & 255) << 8) | ch(n & 255)).toString(16).slice(1); }
