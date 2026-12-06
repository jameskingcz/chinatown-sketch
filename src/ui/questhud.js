// The goal on screen: the itinerary strip (the three stops in order, the optional detour), a marker over every place with a scene,
// the arrow at the screen edge, and the one big prompt at your feet. Plain DOM over the game. No rules in here.
const PINS = {
  bowl: '<svg viewBox="0 0 24 24"><path d="M3 12h18c0 5-4 8.500-9 8.500S3 17 3 12z" fill="#fff"/><path d="M8.500 9c0-2 1.800-2 1.800-4.200M13.600 9c0-2 1.800-2 1.800-4.200" fill="none"/></svg>',
  look: '<svg viewBox="0 0 24 24"><path d="M12 3l2.300 6.700L21 12l-6.700 2.300L12 21l-2.300-6.700L3 12l6.700-2.300z" fill="#fff"/></svg>',
  shut: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2" fill="#dfe3e6"/><path d="M4 8.500h16M4 12h16M4 15.500h16" fill="none"/></svg>',
  shop: '<svg viewBox="0 0 24 24"><path d="M3.500 9.500h17L19 4.500H5z" fill="#fff"/><path d="M5 9.500V20h14V9.500M10 20v-6h4v6" fill="none"/></svg>',
  lizard: '<svg viewBox="0 0 24 24"><path d="M3 15c2-4 5-1 8-3 2-1.500 4-3 8-2.500 2 .3 2 2.500 0 2.800-3 .4-4 2.200-7 3.200-3 1-5-1.500-9-.5z" fill="#9fb35a"/><path d="M9 12.500l-2-3M14 14.500l1 3" fill="none"/></svg>',
};
import { stripModel } from './strip.js';

// Where the edge arrow may sit, top to bottom (centre y): under the strip and buttons, above the prompt band, and above a
// pop-up line if one is showing (floorTop: its top edge, or null). Never inside out.
export function arrowBand(vh, ah, hudBottom, floorTop) {
  const yMin = Math.min(vh / 2, hudBottom + ah / 2 + 6);
  let floor = vh - 72; if (floorTop != null && floorTop - 6 < floor) floor = floorTop - 6;
  return [yMin, Math.max(yMin, floor - ah / 2)];
}

// The arrow must not sit on the player. me: where they stand on screen ([x, y] of the feet), or null. If the arrow's box
// would cover them it slides sideways (towards the target if there is room, else the other way); if neither side has room
// (a narrow phone) it goes above them, else below, staying inside the band [yMin, yMax]. Returns [x, y] of its centre.
export function clearOfPlayer(ax, ay, aw, ah, me, vw, yMin, yMax, dirX) {
  if (!me) return [ax, ay];
  const px = me[0], py = me[1] - 24, hw = 24, hh = 34;                       // the player is about 48 by 58 on screen, feet at the bottom; this box has a little air
  if (Math.abs(ax - px) >= aw / 2 + hw || Math.abs(ay - py) >= ah / 2 + hh) return [ax, ay];
  const right = px + hw + aw / 2, left = px - hw - aw / 2, okR = right + aw / 2 <= vw - 8, okL = left - aw / 2 >= 8;
  if (dirX >= 0 ? okR : !okL && okR) return [right, ay];
  if (okL) return [left, ay];
  const above = py - hh - ah / 2, below = py + hh + ah / 2;
  if (above >= yMin) return [ax, Math.min(above, yMax)];
  if (below <= yMax) return [ax, below];
  return [ax, ay];
}

// The map: a tap goes to the pin whose centre is nearest the finger, within reach (screen px). Each pin has an invisible
// ring to make it easier to hit, and rings overlap neighbours' dots (Marine Department pier, Mother Roaster and Hon Wong
// Kung Shrine sit 7 to 27 px apart on a phone), so which button the tap landed on does not decide where you go.
// pins: [{ x, y, ... }] centres. Returns the nearest within reach, or null.
export function nearestPin(pins, x, y, reach = 30) {
  let best = null, bd = reach;
  for (const p of pins) { const d = Math.hypot(p.x - x, p.y - y); if (d <= bd) { bd = d; best = p; } }
  return best;
}
export function createQuestHud(root, { el, esc, clock, onGo, onPrompt, onAlt, onBack, onTry, avoid, floor, yieldTo }) {
  const strip = el('div', 'quest'), back = el('button', 'backbtn', 'Back to the route'), layer = el('div', 'markers'), arrow = el('button', 'edge'), prompt = el('button', 'prompt'), alt = el('button', 'prompt-alt');
  arrow.type = 'button'; prompt.type = 'button'; alt.type = 'button'; arrow.style.display = 'none';
  back.type = 'button'; root.append(layer, arrow, prompt, alt, strip, back);
  // The settle rule (v6 review must-fix 1): a prompt takes no tap until it has finished appearing and about 400 ms have passed,
  // counted again whenever its words change. Dash is never where Cross sits (ui.css) and waits the same.
  const SETTLE = 400; let promptAt = 0, altAt = 0;
  alt.addEventListener('click', (e) => { e.stopPropagation(); alt.blur(); if (performance.now() < altAt) { if (onTry) onTry(); return; } if (onAlt) onAlt(); });
  back.addEventListener('click', (e) => { e.stopPropagation(); back.blur(); if (onBack) onBack(); });
  // a tap on a stop in the strip walks one leg towards it (the same as its marker); the detour line is its own tap
  strip.addEventListener('click', (e) => { const li = e.target.closest('[data-go]'); if (!li) return; e.stopPropagation(); onGo(li.dataset.go); });
  arrow.addEventListener('click', (e) => { e.stopPropagation(); arrow.blur(); if (arrow.dataset.id) onGo(arrow.dataset.id); });
  prompt.addEventListener('click', (e) => { e.stopPropagation(); prompt.blur(); if (performance.now() < promptAt) { if (onTry) onTry(); return; } onPrompt(); });

  // ---- the strip: what stripModel (strip.js) says ----
  let sKey = '', due = [];
  function setView(v) {
    const m = stripModel(v); if (!m) return;
    const key = JSON.stringify(m);
    if (key === sKey) return; sKey = key;
    strip.innerHTML = `<b class="q-name"><span>${esc(m.title)}</span><em class="q-of">${m.done}/${m.of}</em></b><ol>${m.rows.map((r) => `<li data-sq="${r.n}" data-go="${esc(r.id)}" class="${r.done ? 'done' : ''}${r.next ? ' next' : ''}"><i class="box">${r.done ? '' : r.n}</i><span>${esc(r.text)}</span>${r.from ? `<em>${esc(r.from)}</em>` : ''}</li>`).join('')}</ol>${m.detour ? `<button type="button" class="q-det${m.detour.gone ? ' gone' : ''}" data-go="${esc(m.detour.id)}"><b>Optional</b> ${esc(m.detour.note)}${m.detour.word ? ` <i>${esc(m.detour.word)}</i>` : ''}</button>` : ''}${m.note ? `<small class="q-note">${esc(m.note)}</small>` : ''}`;
    strip.classList.toggle('won', m.won);
  }
  // A box has been ticked: the stamp lands on the strip (called when nothing is covering it).
  function stampBox() { const all = strip.querySelectorAll('li.done'), li = all[all.length - 1]; if (!li) return; li.classList.remove('thud'); void li.offsetWidth; li.classList.add('thud'); strip.classList.remove('bump'); void strip.offsetWidth; strip.classList.add('bump'); }
  function setBack(on) { if (back.classList.contains('on') !== !!on) back.classList.toggle('on', !!on); }

  // ---- markers: one DOM button per target, moved every frame ----
  const mk = new Map(); let list = [];
  // hint: { id, short, word, wait } for the next stop (the whole quest, not only the first), or null.
  function setTargets(targets, sel, hint) {
    list = targets; const seen = new Set();
    for (const t of targets) {
      if (t.hidden) continue; seen.add(t.id); let m = mk.get(t.id);
      if (!m) { m = { el: el('button', 'mk'), sig: '' }; m.el.type = 'button'; m.el.dataset.id = t.id; m.el.setAttribute('aria-label', t.name); m.el.addEventListener('click', (e) => { e.stopPropagation(); m.el.blur(); onGo(t.id); }); layer.append(m.el); mk.set(t.id, m); }
      const gold = t.kind === 'quest', closed = t.kind === 'closed', isSel = sel === t.id, isHint = !!hint && hint.id === t.id;
      const tag = isSel ? `${esc(t.name)}${t.minutes ? ` <b>${Math.max(1, Math.round(t.minutes))} min</b>` : ''}` : isHint ? `Next: ${esc(hint.short)}${hint.word ? ` <b>\u00b7 ${esc(hint.word)}</b>` : ''}` : t.detour ? `Optional${t.word ? ` <b>\u00b7 ${esc(t.word)}</b>` : ''}` : t.stop ? `${t.stop} \u00b7 ${esc(t.tag || t.name)}` : gold ? esc(t.tag || '') : closed && t.opensAt == null ? '' : closed ? esc(clock(t.opensAt)) + (t.quest && t.tag ? ` \u00b7 ${esc(t.tag)}` : '') : '';
      const sig = [t.kind, t.quest, t.icon, tag, isSel, isHint].join('|');
      if (sig !== m.sig) { m.sig = sig; m.el.className = 'mk mk-' + t.kind + (t.quest ? ' q' : '') + (isSel ? ' sel' : '') + (isHint ? ' hint' : '') + (isHint && hint.wait ? ' wait' : '') + (t.icon === 'shop' ? ' shop' : '') + (t.icon === 'lizard' ? ' liz' : '') + (t.detour ? ' det' : '') + (t.stop ? ' stop' : '');
        m.el.innerHTML = `<span class="mk-in">${tag ? `<span class="mk-tag">${tag}</span>` : ''}<span class="mk-pin">${PINS[closed ? 'shut' : t.icon] || PINS.look}</span></span>`; }
    }
    for (const [id, m] of mk) if (!seen.has(id)) { m.el.remove(); mk.delete(id); }
  }
  // project(x, y) -> [sx, sy] in CSS pixels. pointer: the target the edge arrow should lead to (or null).
  // A marker counts as on screen only if its pin and tag (about 75 px above its foot) are clear of the strip and the
  // buttons, which sit over it; otherwise the arrow points to it.
  let rects = [], rectT = 0;
  function blockers() { const now = performance.now(); if (now - rectT > 500) { rectT = now; rects = [strip, ...(avoid ? avoid() : [])].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0); } return rects; }
  function frame(project, vw, vh, pointer, hide, me) {
    layer.style.display = hide ? 'none' : '';
    let shown = false;
    if (!hide) for (const t of list) {
      const m = mk.get(t.id); if (!m) continue; const [sx, sy] = project(t.x, t.y - (t.h || 26));
      const on = sx > -60 && sx < vw + 60 && sy > -10 && sy < vh + 70;
      if (on !== m.on) { m.on = on; m.el.style.display = on ? '' : 'none'; }
      if (on) m.el.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px)`;
      if (pointer && t.id === pointer.id) {
        const top = sy - 75, rs = blockers(), under = rs.some((r) => sx + 20 > r.left && sx - 20 < r.right && sy > r.top && top < r.bottom);
        const visible = sx > 30 && sx < vw - 30 && top > 0 && sy < vh - 10 && !under;
        if (!visible) { shown = true;
          const sig = pointer.id + '|' + pointer.text + '|' + pointer.sub + '|' + pointer.gold + pointer.shut;
          if (arrow.dataset.sig !== sig) { arrow.dataset.sig = sig; arrow.dataset.id = pointer.id; arrow.className = 'edge' + (pointer.gold ? ' gold' : '') + (pointer.shut ? ' edge-shut' : ''); arrow.setAttribute('aria-label', pointer.text + '. ' + pointer.sub); arrow.innerHTML = `<i class="ar"><svg viewBox="0 0 24 24"><path d="M4 12h12M11 5l7 7-7 7" fill="none"/></svg></i>${pointer.shut ? '<i class="shut"></i>' : ''}<span><b>${esc(pointer.text)}</b><small>${esc(pointer.sub || '')}</small></span>`; }
          const aw = arrow.offsetWidth || 260, ah = arrow.offsetHeight || 48, hudBottom = Math.max(0, ...rs.map((r) => r.bottom));
          const [yMin, yMax] = arrowBand(vh, ah, hudBottom, floor ? floor() : null);   // below the strip, above the prompt band and any pop-up line
          const cx = vw / 2, cy = (yMin + yMax) / 2, dx = sx - cx, dy = (sy - 30) - cy, mx = Math.max(0, vw / 2 - aw / 2 - 10), my = Math.max(1, (yMax - yMin) / 2), k = Math.min(mx / Math.abs(dx || 1e-6), my / Math.abs(dy || 1e-6));
          const [ax, ay] = clearOfPlayer(cx + dx * k, Math.max(yMin, Math.min(yMax, cy + dy * k)), aw, ah, me ? project(me[0], me[1]) : null, vw, yMin, yMax, dx);   // never on top of the player
          arrow.style.transform = `translate(${Math.round(ax)}px, ${Math.round(ay)}px) translate(-50%, -50%)`; arrow.firstChild.style.transform = `rotate(${Math.round(Math.atan2(sy - 30 - ay, sx - ax) * 180 / Math.PI)}deg)`;
        }
      }
    }
    const disp = shown ? '' : 'none'; if (arrow.style.display !== disp) arrow.style.display = disp;
    // a marker's tag is how you find your way; the street name is only news. Where they meet, the street name steps aside
    const y = yieldTo ? yieldTo() : null, now = performance.now();
    if (y && now - (frame.yt || 0) > 40) { frame.yt = now; let hit = false;
      if (y.classList.contains('on') && !hide) { const r = y.getBoundingClientRect(); for (const m of mk.values()) { if (!m.on) continue; for (const tg of m.el.querySelectorAll('.mk-tag, .mk-pin')) { const q = tg.getBoundingClientRect(); if (q.width && q.right > r.left - 4 && q.left < r.right + 4 && q.bottom > r.top - 4 && q.top < r.bottom + 4) hit = true; } if (hit) break; } }
      y.classList.toggle('tucked', hit); }
  }
  // The one prompt: "Look closer" at a place, or the next step of a walk. null hides it.
  let pKey = '';
  // p.alt: a second button beside it (the kerb's risky Dash while traffic is coming): the two sit side by side, the safe one first.
  let pLabel = '', aLabel = '';
  function setPrompt(p) { const a = p && p.alt, key = p ? p.label + '|' + (p.sub || '') + '|' + (p.cls || '') + '|' + (a ? a.label + a.sub : '') : ''; if (key === pKey) return; pKey = key;
    const now = performance.now(), pl = p ? p.label : '', al = a ? a.label : '';
    if (pl && pl !== pLabel) promptAt = now + 150 + SETTLE; if (al && al !== aLabel) altAt = now + 100 + SETTLE; pLabel = pl; aLabel = al;   // 150 ms: the prompt's own slide in
    prompt.className = 'prompt' + (p ? ' on ' + (p.cls || '') + (a ? ' pair' : '') : ''); if (p) prompt.innerHTML = `<b>${esc(p.label)}</b>${p.sub ? `<small>${esc(p.sub)}</small>` : ''}<kbd>Space</kbd>`;
    alt.className = 'prompt-alt' + (a ? ' on ' + (a.cls || '') : ''); if (a) alt.innerHTML = `<b>${esc(a.label)}</b>${a.sub ? `<small>${esc(a.sub)}</small>` : ''}`; }

  return { setView, stampBox, setBack, setTargets, frame, setPrompt, strip, back, alt, queue: due };
}
