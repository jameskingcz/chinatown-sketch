// Where the shopfronts stand. One list, used twice: the ground painter draws each bay as a single sheared quad along
// its street segment (straight lines at any angle), and the props hang the matching signs on the same bays.
// Streets that run across the screen get south-facing fronts ('f'); streets that run up it get side-on fronts ('s').
import { CLS, FACADE, STREET } from './mapdata.js';
import { hash2 } from './pix.js';
import { THAI, CHINESE } from './signs.js';

export const BAY = 26, RISE = 16, FRONT = RISE + FACADE, SIDE = 10;
const T = (t) => THAI.findIndex((x) => x.t === t), C = (t) => CHINESE.findIndex((x) => x.t === t);
// A shop's trade: its Thai board and the Chinese blade that says the same thing (or none). Both from the checked list.
export const TRADES = [['ก๋วยเตี๋ยว', '麵'], ['บะหมี่', '雲吞麵'], ['โจ๊ก', '粥'], ['เป็ดย่าง', '燒鴨'], ['ติ่มซำ', '點心'], ['กาแฟโบราณ', '咖啡'], ['ร้านขายยา', '藥房'], ['ซาลาเปา', '包子'],
  ['ข้าวมันไก่', null], ['ผลไม้', null], ['หอยทอด', null], ['ซ่อมพัดลม', null], [null, '茶'], [null, '涼茶'], [null, '魚丸'], [null, '栗子'], [null, '油條'], [null, '酒樓']].map(([a, b]) => [a ? T(a) : -1, b ? C(b) : -1]);
const GOLD = [T('ร้านทอง'), C('金行')], PARTS = [T('อะไหล่รถ'), -1], NOPARK = [T('ห้ามจอด'), -1];

export function frontsNear(world, X0, Y0, X1, Y1) {
  const at = world.at, out = [], m0 = 70;
  const wall = (x, y) => at(Math.round(x), Math.round(y)) === CLS.WALL, block = (x, y) => at(Math.round(x), Math.round(y)) === CLS.BLOCK, walk = (x, y) => world.walkable(Math.round(x), Math.round(y));
  world.map.streets.forEach((s, si) => {
    const b = s.box; if (b && (b[2] < X0 - m0 || b[0] > X1 + m0 || b[3] < Y0 - m0 || b[1] > Y1 + m0)) return;
    const hw = STREET[s.c].w / 2, name = s.n === undefined ? '' : world.map.names[s.n];
    for (let i = 0; i + 3 < s.p.length; i += 2) {
      const ax = s.p[i], ay = s.p[i + 1], bx = s.p[i + 2], by = s.p[i + 3], dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy); if (len < 12) continue;
      if (Math.max(ax, bx) < X0 - m0 || Math.min(ax, bx) > X1 + m0 || Math.max(ay, by) < Y0 - m0 || Math.min(ay, by) > Y1 + m0) continue;
      const pick = (j, side) => { // what kind of front, and what it sells
        const h = hash2(si * 131 + i, j * 7 + side, 31), k = (hash2(si * 131 + i, j * 7 + side, 17) * 24) | 0, cx = (ax + bx) / 2, cy = (ay + by) / 2;
        let type = h < 0.74 ? 'shop' : 'house';
        if (/Yaowarat Road/.test(name)) type = h < 0.34 ? 'gold' : h < 0.93 ? 'shop' : 'house';
        else if (/Song Wat/.test(name)) type = h < 0.42 ? 'ware' : h < 0.86 ? 'shop' : 'house';
        else if (cx > 1750 && cx < 2560 && cy > 2000 && cy < 2800) type = h < 0.4 ? 'work' : h < 0.78 ? 'shop' : 'house';   // Talad Noi
        else if (STREET[s.c].id === 'foot') type = h < 0.42 ? 'shop' : 'house';
        const h2 = hash2(si * 131 + i, j * 7 + side, 53);
        const trade = type === 'gold' ? GOLD : type === 'work' ? (h2 < 0.75 ? PARTS : [-1, -1]) : type === 'ware' ? (h2 < 0.3 ? NOPARK : [-1, -1]) : type === 'shop' ? (h2 < 0.82 ? TRADES[(h2 / 0.82 * TRADES.length) | 0] : [-1, -1]) : [-1, -1];
        return { type, k, thai: trade[0], blade: trade[1], spirit: type === 'house' && h2 < 0.05 };
      };
      if (Math.abs(dx) / len >= 0.5) { // runs across the screen: fronts along its upper edge
        const s1 = dx > 0 ? 1 : -1, nx = s1 * dy / len, ny = -s1 * dx / len;
        let ex0 = ax + nx * hw, ey0 = ay + ny * hw, ex1 = bx + nx * hw, ey1 = by + ny * hw; if (ex0 > ex1) { [ex0, ex1] = [ex1, ex0]; [ey0, ey1] = [ey1, ey0]; }
        const span = ex1 - ex0, m = (ey1 - ey0) / span; if (span < BAY * 0.7) continue;
        const n = Math.max(1, Math.round(span / BAY)), bw = span / n;
        for (let j = 0; j < n; j++) {
          const x0 = ex0 + j * bw, cx = x0 + bw / 2, yt = ey0 + m * (cx - ex0);
          if (cx < X0 - m0 || cx > X1 + m0 || yt < Y0 - m0 || yt > Y1 + m0) continue;
          if (!wall(cx, yt + 8) || !block(cx, yt - 4)) continue;
          out.push({ kind: 'f', x0, y0: ey0 + m * (x0 - ex0), bw, m, cx, cy: yt, whole: wall(x0 + 3, ey0 + m * (x0 + 3 - ex0) + 8) && wall(x0 + bw - 3, ey0 + m * (x0 + bw - 3 - ex0) + 8), ...pick(j, 0) });
        }
      } else { // runs up the screen: a side-on front on each side
        for (const sd of [1, -1]) {
          const nx = sd * Math.abs(dy) / len, ny = -sd * Math.sign(dy) * dx / len;   // normal with x pointing to side sd
          let ex0 = ax + nx * hw, ey0 = ay + ny * hw, ex1 = bx + nx * hw, ey1 = by + ny * hw; if (ey0 > ey1) { [ex0, ex1] = [ex1, ex0]; [ey0, ey1] = [ey1, ey0]; }
          const span = ey1 - ey0, mx = (ex1 - ex0) / span; if (span < BAY * 0.7) continue;
          const n = Math.max(1, Math.round(span / BAY)), bh = span / n;
          for (let j = 0; j < n; j++) {
            const y0 = ey0 + j * bh, cy = y0 + bh / 2, cx = ex0 + mx * (cy - ey0);
            if (cx < X0 - m0 || cx > X1 + m0 || cy < Y0 - m0 || cy > Y1 + m0) continue;
            if (!block(cx + sd * 4, cy) || !walk(cx - sd * 5, cy) || !block(cx + sd * 4, y0 + 3) || !block(cx + sd * 4, y0 + bh - 3)) continue;
            out.push({ kind: 's', x0: ex0 + mx * (y0 - ey0), y0, bh, mx, sd, cx, cy, ...pick(j, sd + 2) });
          }
        }
      }
    }
  });
  return out;
}
