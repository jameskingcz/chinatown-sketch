// Pixel drawing helpers, carried over from the Plan 021 style frames (common.js).
// A low-resolution canvas, a code-defined bitmap font and procedural sprites. No Phaser in here.
export function rng(seed) { // mulberry32: the same seed always draws the same street
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shade(hex, f) { // f < 1 darkens, f > 1 lightens
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(f <= 1 ? v * f : v + (255 - v) * (f - 1))));
  const r = ch(n >> 16), g = ch((n >> 8) & 255), b = ch(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

// 5x7 proportional pixel font (capitals, digits, a few symbols). Rows split by '/'.
export const FONT5 = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#', B: '####./#...#/#...#/####./#...#/#...#/####.',
  C: '.###./#...#/#..../#..../#..../#...#/.###.', D: '####./#...#/#...#/#...#/#...#/#...#/####.',
  E: '#####/#..../#..../####./#..../#..../#####', F: '#####/#..../#..../####./#..../#..../#....',
  G: '.###./#...#/#..../#.###/#...#/#...#/.###.', H: '#...#/#...#/#...#/#####/#...#/#...#/#...#',
  I: '###/.#./.#./.#./.#./.#./###', J: '..###/...#./...#./...#./...#./#..#./.##..',
  K: '#...#/#..#./#.#../##.../#.#../#..#./#...#', L: '#..../#..../#..../#..../#..../#..../#####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#',
  O: '.###./#...#/#...#/#...#/#...#/#...#/.###.', P: '####./#...#/#...#/####./#..../#..../#....',
  Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.', T: '#####/..#../..#../..#../..#../..#../..#..',
  U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.', V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
  W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '#####/....#/...#./..#../.#.../#..../#####',
  0: '.###./#...#/#..##/#.#.#/##..#/#...#/.###.', 1: '.#./##./.#./.#./.#./.#./###',
  2: '.###./#...#/....#/...#./..#../.#.../#####', 3: '####./....#/....#/.###./....#/....#/####.',
  4: '...#./..##./.#.#./#..#./#####/...#./...#.', 5: '#####/#..../####./....#/....#/#...#/.###.',
  6: '.###./#..../#..../####./#...#/#...#/.###.', 7: '#####/....#/...#./..#../.#.../.#.../.#...',
  8: '.###./#...#/#...#/.###./#...#/#...#/.###.', 9: '.###./#...#/#...#/.####/....#/....#/.###.',
  '.': './././././#/#', ',': '../../../../.#/.#/#.',
  '!': '#/#/#/#/#/./#', '?': '.###./#...#/....#/...#./..#../...../..#..',
  "'": '#/#/././././.', ':': './#/#/./#/#/.', '-': '..../..../..../####/..../..../....',
  '+': '...../..#../..#../#####/..#../..#../.....', '/': '....#/....#/...#./..#../.#.../#..../#....',
  '(': '.#/#./#./#./#./#./.#', ')': '#./.#/.#/.#/.#/.#/#.',
  '฿': '..#../####./#.#.#/####./#.#.#/####./..#..', '*': '..#../..#../#####/.###./.#.#./#...#/.....',
  '^': '.#.#./#####/#####/#####/.###./..#../.....', '>': '#.../.#../..#./...#/..#./.#../#...',
};
// 3x5 tiny font for shop signs.
export const FONT3 = {
  A: '.#./#.#/###/#.#/#.#', B: '##./#.#/##./#.#/##.', C: '.##/#../#../#../.##', D: '##./#.#/#.#/#.#/##.',
  E: '###/#../##./#../###', F: '###/#../##./#../#..', G: '.##/#../#.#/#.#/.##', H: '#.#/#.#/###/#.#/#.#',
  I: '#/#/#/#/#', J: '..#/..#/..#/#.#/.#.', K: '#.#/#.#/##./#.#/#.#', L: '#../#../#../#../###',
  M: '#.#/###/###/#.#/#.#', N: '###/#.#/#.#/#.#/#.#', O: '.#./#.#/#.#/#.#/.#.', P: '##./#.#/##./#../#..',
  Q: '.#./#.#/#.#/###/.##', R: '##./#.#/##./#.#/#.#', S: '.##/#../.#./..#/##.', T: '###/.#./.#./.#./.#.',
  U: '#.#/#.#/#.#/#.#/###', V: '#.#/#.#/#.#/#.#/.#.', W: '#.#/#.#/###/###/#.#', X: '#.#/#.#/.#./#.#/#.#',
  Y: '#.#/#.#/.#./.#./.#.', Z: '###/..#/.#./#../###',
  0: '###/#.#/#.#/#.#/###', 1: '.#/##/.#/.#/.#', 2: '##./..#/.#./#../###', 3: '##./..#/.#./..#/##.',
  4: '#.#/#.#/###/..#/..#', 5: '###/#../##./..#/##.', 6: '.##/#../###/#.#/###', 7: '###/..#/.#./.#./.#.',
  8: '###/#.#/###/#.#/###', 9: '###/#.#/###/..#/##.',
  '.': '././././#', '!': '#/#/#/./#', '-': '../../##/../..', '+': '.../.#./###/.#./...', "'": '#/#/././.',
  '?': '##./..#/.#./.../.#.', ':': './#/./#/.',
};

export class Pix {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.c = document.createElement('canvas'); this.c.width = w; this.c.height = h;
    this.x = this.c.getContext('2d'); this.x.imageSmoothingEnabled = false;
  }
  r(x, y, w, h, col, a) { // filled rectangle on the pixel grid
    const c = this.x; c.globalAlpha = a === undefined ? 1 : a; c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); c.globalAlpha = 1;
  }
  p(x, y, col, a) { this.r(x, y, 1, 1, col, a); }
  line(x0, y0, x1, y1, col, a) { // Bresenham, 1 px
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) { this.p(x0, y0, col, a); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  ell(cx, cy, rx, ry, col, a) { // filled ellipse by scanline (no anti-aliasing)
    for (let y = -ry; y <= ry; y++) {
      const t = ry === 0 ? 0 : y / (ry + 0.35);
      const hw = Math.floor(rx * Math.sqrt(Math.max(0, 1 - t * t)) + 0.5);
      this.r(cx - hw, cy + y, hw * 2 + 1, 1, col, a);
    }
  }
  ring(cx, cy, rr, col) { // 1 px circle outline
    for (let i = 0; i < 64; i++) { const t = i / 64 * Math.PI * 2; this.p(cx + Math.round(Math.cos(t) * rr), cy + Math.round(Math.sin(t) * rr), col); }
  }
  sag(x0, y0, x1, y1, drop, col, a) { // a drooping cable
    let px = x0, py = y0; const n = Math.max(8, Math.abs(x1 - x0) / 4 | 0);
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * drop;
      this.line(px, py, x, y, col, a); px = x; py = y;
    }
  }
  glyph(font, ch, x, y, col, s) {
    const g = font[ch]; if (!g) return 0; const rows = g.split('/'); s = s || 1;
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < rows[j].length; i++) if (rows[j][i] === '#') this.r(x + i * s, y + j * s, s, s, col);
    return rows[0].length * s;
  }
  textW(str, font, s) { font = font || FONT5; s = s || 1; let w = 0; for (const ch of str) w += (ch === ' ' ? (font === FONT5 ? 3 : 2) * s : (font[ch] ? font[ch].split('/')[0].length * s : 0)) + s; return w - s; }
  text(str, x, y, col, o) { // o: {font, s, align:'c'|'r', shadow}
    o = o || {}; const font = o.font || FONT5, s = o.s || 1;
    if (o.align === 'c') x -= Math.round(this.textW(str, font, s) / 2); else if (o.align === 'r') x -= this.textW(str, font, s);
    if (o.shadow) this.text(str, x + s, y + s, o.shadow, { font, s });
    for (const ch of str) { if (ch === ' ') { x += (font === FONT5 ? 3 : 2) * s + s; continue; } x += this.glyph(font, ch, x, y, col, s) + s; }
    return x;
  }
  outline(col) { // classic sprite outline: paint every empty pixel that touches a filled one
    const d = this.x.getImageData(0, 0, this.w, this.h), a = d.data, w = this.w, h = this.h, hit = [];
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!op(x, y) && (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1))) hit.push([x, y]);
    for (const [x, y] of hit) this.p(x, y, col);
    return this;
  }
  blit(src, x, y, flip) {
    const c = this.x; x = Math.round(x); y = Math.round(y);
    if (flip) { c.save(); c.translate(x + src.w, y); c.scale(-1, 1); c.drawImage(src.c, 0, 0); c.restore(); } else c.drawImage(src.c, x, y);
  }
}


// extra glyphs the game needs
Object.assign(FONT5, {
  '/': '....#/....#/...#./..#../.#.../#..../#....', ',': '../../../../../.#/#.', '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#',
  '(': '.#/#./#./#./#./#./.#', ')': '#./.#/.#/.#/.#/.#/#.', '%': '##..#/##.#./...#./..#../.#.../.#.##/#..##',
  '<': '..#/.#./#../#../#../.#./..#', '=': '..../..../####/..../####/..../....', '"': '#.#/#.#/.../.../.../.../...', '_': '..../..../..../..../..../..../####',
});
export const INK = '#2a2030', CORAL = '#E85C4D', GOLD = '#f6c443', CREAM = '#f7f0df';
export function hash2(x, y, s) { // fast integer hash to 0..1, stable for a given seed
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 1, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function hex(c) { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
