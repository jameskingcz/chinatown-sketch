// The goal on screen (version 7, phone first): the mission chip and the itinerary it opens, a marker over every place with a
// scene, the one pointer at the screen edge, and the prompt under the right thumb. Plain DOM over the game. No rules in here.
const PINS = {
  bowl: '<svg viewBox="0 0 24 24"><path d="M3 12h18c0 5-4 8.500-9 8.500S3 17 3 12z" fill="#fff"/><path d="M8.500 9c0-2 1.800-2 1.800-4.200M13.600 9c0-2 1.800-2 1.800-4.200" fill="none"/></svg>',
  look: '<svg viewBox="0 0 24 24"><path d="M12 3l2.300 6.700L21 12l-6.700 2.300L12 21l-2.300-6.700L3 12l6.700-2.300z" fill="#fff"/></svg>',
  shut: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2" fill="#dfe3e6"/><path d="M4 8.500h16M4 12h16M4 15.500h16" fill="none"/></svg>',
  shop: '<svg viewBox="0 0 24 24"><path d="M3.500 9.500h17L19 4.500H5z" fill="#fff"/><path d="M5 9.500V20h14V9.500M10 20v-6h4v6" fill="none"/></svg>',
  lizard: '<svg viewBox="0 0 24 24"><path d="M3 15c2-4 5-1 8-3 2-1.500 4-3 8-2.500 2 .3 2 2.500 0 2.800-3 .4-4 2.200-7 3.200-3 1-5-1.500-9-.5z" fill="#9fb35a"/><path d="M9 12.500l-2-3M14 14.500l1 3" fill="none"/></svg>',
};
import { stripModel, chipText, purseText, underRow, itinMayShut, ITIN_GRACE_MS, moreBelow, MISSED_WORD } from './strip.js';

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
// Where the one pointer sits (version 7): on the edge of the play area, in the direction of the way on, seen from the walker.
// area: { l, t, r, b } the play area (under the top row, above the prompt and the message band, inside the insets);
// from: [x, y] the walker's middle; aim: [x, y] where the way on is (may be far off screen); aw, ah: the pointer's size;
// keep: boxes it must not touch (the prompt's buttons), me: the walker's box. Returns [x, y] of the pointer's centre.
export function pointerPlace(area, from, aim, aw, ah, keep = [], me = null) {
  const minX = area.l + aw / 2, maxX = Math.max(minX, area.r - aw / 2), minY = area.t + ah / 2, maxY = Math.max(minY, area.b - ah / 2);
  const dx = aim[0] - from[0], dy = aim[1] - from[1]; let k = Infinity;
  if (dx > 0) k = Math.min(k, (maxX - from[0]) / dx); if (dx < 0) k = Math.min(k, (minX - from[0]) / dx);
  if (dy > 0) k = Math.min(k, (maxY - from[1]) / dy); if (dy < 0) k = Math.min(k, (minY - from[1]) / dy);
  if (!isFinite(k) || k < 0) k = 0;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)); let ax = cl(from[0] + dx * k, minX, maxX), ay = cl(from[1] + dy * k, minY, maxY);
  // candidates, nearest the edge point first: the first one that touches neither the walker nor a button wins
  const all = [...keep, ...(me ? [me] : [])], hit = (x, y) => all.some((r) => x + aw / 2 > r.l - 6 && x - aw / 2 < r.r + 6 && y + ah / 2 > r.t - 6 && y - ah / 2 < r.b + 6);
  if (!hit(ax, ay)) return [ax, ay];
  const c = [];
  for (const r of all) { c.push([ax, r.t - 6 - ah / 2], [r.l - 6 - aw / 2, ay], [r.r + 6 + aw / 2, ay], [ax, r.b + 6 + ah / 2]); }
  for (const r of all) for (const q of all) c.push([q.l - 6 - aw / 2, r.t - 6 - ah / 2], [q.r + 6 + aw / 2, r.t - 6 - ah / 2]);
  c.push([minX, ay], [maxX, ay], [minX, minY], [maxX, minY], [minX, maxY]);
  let best = null, bd = Infinity;
  for (const [x, y] of c) { if (x < minX - 0.01 || x > maxX + 0.01 || y < minY - 0.01 || y > maxY + 0.01 || hit(x, y)) continue; const d = Math.hypot(x - ax, y - ay); if (d < bd) { bd = d; best = [x, y]; } }
  if (best) [ax, ay] = best;
  return [ax, ay];
}

export function createQuestHud(root, { el, esc, clock, onGo, onPrompt, onAlt, onTry, onPromptChange, topRow, money }) {
  const chip = el('button', 'chip'), itin = el('div', 'itin'), layer = el('div', 'markers'), arrow = el('button', 'ptr'), prompt = el('button', 'act'), alt = el('button', 'act-alt');
  for (const b of [chip, arrow, prompt, alt]) b.type = 'button';
  arrow.style.display = 'none'; chip.setAttribute('aria-expanded', 'false'); itin.setAttribute('role', 'dialog');
  root.append(layer, arrow, prompt, alt, itin);
  // The settle rule (v6 review must-fix 1): a prompt takes no tap until it has finished appearing and about 400 ms have passed,
  // counted again whenever its words change. Dash is never where Cross sits (ui.css: above it) and waits the same.
  const SETTLE = 400; let promptAt = 0, altAt = 0;
  alt.addEventListener('click', (e) => { e.stopPropagation(); alt.blur(); if (performance.now() < altAt) { if (onTry) onTry(); return; } if (onAlt) onAlt(); });
  arrow.addEventListener('click', (e) => { e.stopPropagation(); arrow.blur(); if (arrow.dataset.id) onGo(arrow.dataset.id); });
  prompt.addEventListener('click', (e) => { e.stopPropagation(); prompt.blur(); if (performance.now() < promptAt) { if (onTry) onTry(); return; } onPrompt(); });

  // ---- the mission chip and the itinerary it opens (what stripModel, strip.js, says) ----
  // One line, top left: "0/3 · Slurp something". A tap opens the itinerary (the stops with their ticks, the optional goose and
  // whether it can still be had, the purse); a second tap, or a tap anywhere else, closes it. A tap on a stop walks the next leg.
  let sKey = '', itinOn = false, shutAt = -1e9, autoT = 0, itinTouchAt = -1e9, itinDown = false;
  const openItin = (auto) => { clearTimeout(autoT); if (!itinOn) { itinOn = true; itin.classList.add('on'); chip.classList.add('open'); chip.setAttribute('aria-expanded', 'true'); markMore(); } if (auto) autoT = setTimeout(autoShut, auto); };
  // where the itinerary scrolls, a cue at its foot says so while there is more below (session 68; strip.js moreBelow)
  function markMore() { itin.classList.toggle('more', itinOn && moreBelow(itin)); }
  itin.addEventListener('scroll', markMore, { passive: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(markMore).observe(itin);
  // shutting by itself waits while a finger is on the itinerary or has just been (cold review: the row tap must not land on the street)
  function autoShut() { if (!itinOn) return; if (itinMayShut({ now: performance.now(), touchedAt: itinTouchAt, down: itinDown })) closeItin(); else autoT = setTimeout(autoShut, ITIN_GRACE_MS); }
  itin.addEventListener('pointerdown', () => { itinDown = true; itinTouchAt = performance.now(); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) itin.addEventListener(t, () => { itinDown = false; itinTouchAt = performance.now(); });
  function closeItin() { clearTimeout(autoT); if (!itinOn) return; itinOn = false; shutAt = performance.now(); itin.classList.remove('on'); chip.classList.remove('open'); chip.setAttribute('aria-expanded', 'false'); }
  chip.addEventListener('click', (e) => { e.stopPropagation(); chip.blur(); if (onTry) onTry(); if (itinOn) closeItin(); else openItin(); });
  if (typeof document !== 'undefined') document.addEventListener('pointerdown', (e) => { if (itinOn && !(e.target.closest && e.target.closest('.itin, .chip'))) closeItin(); }, true);
  itin.addEventListener('click', (e) => { e.stopPropagation(); const li = e.target.closest('[data-go]'); if (!li) return; closeItin(); onGo(li.dataset.go); });
  function setView(v) {
    const m = stripModel(v); if (!m) return;
    const purse = purseText(money ? money() : v.money), key = JSON.stringify(m) + purse;
    if (key === sKey) return; sKey = key;
    chip.innerHTML = `<b>${m.done}/${m.of}</b><span>${esc(chipText(m))}</span><i class="chev" aria-hidden="true"></i>`;
    chip.classList.toggle('won', m.won);
    itin.innerHTML = `<b class="it-name">${esc(m.title)}</b><ol>${m.rows.map((r) => `<li data-sq="${r.n}" data-go="${esc(r.id)}" class="${r.done ? 'done' : ''}${r.missed ? ' missed' : ''}${r.next ? ' next' : ''}"><i class="box">${r.done ? '' : r.n}</i><span>${esc(r.text)}</span>${r.missed ? `<em>${esc(MISSED_WORD)}</em>` : r.from ? `<em>${esc(r.from)}</em>` : ''}</li>`).join('')}</ol>${m.detour ? `<button type="button" class="it-det${m.detour.gone ? ' gone' : ''}" data-go="${esc(m.detour.id)}"><b>Optional</b> ${esc(m.detour.note)}${m.detour.word ? ` <i>${esc(m.detour.word)}</i>` : ''}</button>` : ''}<p class="it-purse">${purse ? `<span>Purse</span> <b>${esc(purse)}</b> left` : ''}${m.late ? '<em class="late on">Supper at risk</em>' : ''}</p>${m.note ? `<small class="it-note">${esc(m.note)}</small>` : ''}`;
    markMore();
  }
  // A box has been ticked: the chip jumps (called when nothing is covering it).
  function stampBox() { chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); }

  // ---- markers: one DOM button per target, moved every frame ----
  const mk = new Map(); let list = [];
  // hint: { id, short, word, wait } for the next stop (the whole quest, not only the first), or null.
  function setTargets(targets, sel, hint) {
    list = targets; const seen = new Set();
    for (const t of targets) {
      if (t.hidden) continue; seen.add(t.id); let m = mk.get(t.id);
      if (!m) { m = { el: el('button', 'mk'), sig: '' }; m.el.type = 'button'; m.el.dataset.id = t.id; m.el.setAttribute('aria-label', t.name); m.el.addEventListener('click', (e) => { e.stopPropagation(); m.el.blur(); onGo(t.id); }); layer.append(m.el); mk.set(t.id, m); }
      const gold = t.kind === 'quest', closed = t.kind === 'closed', isSel = sel === t.id, isHint = !!hint && hint.id === t.id;
      // one sign per place, small: the stop's number and what it is; no second gold "Next" sign (version 7: the pointer is the pointer)
      const tag = t.stop ? `${t.stop} · ${esc(isHint ? hint.short : t.tag || t.name)}${isHint && hint.wait && hint.word ? ` <b>· ${esc(hint.word)}</b>` : ''}` : t.detour ? `Optional${t.word ? ` <b>· ${esc(t.word)}</b>` : ''}` : isSel ? esc(t.name) : gold ? esc(t.tag || '') : closed && t.opensAt == null ? '' : closed ? esc(clock(t.opensAt)) + (t.quest && t.tag ? ` · ${esc(t.tag)}` : '') : '';
      const sig = [t.kind, t.quest, t.icon, tag, isSel, isHint].join('|');
      if (sig !== m.sig) { m.sig = sig; m.hh = 0; m.el.className = 'mk mk-' + t.kind + (t.quest ? ' q' : '') + (isSel ? ' sel' : '') + (isHint ? ' hint' : '') + (isHint && hint.wait ? ' wait' : '') + (t.icon === 'shop' ? ' shop' : '') + (t.icon === 'lizard' ? ' liz' : '') + (t.detour ? ' det' : '') + (t.stop ? ' stop' : '');
        m.el.innerHTML = `<span class="mk-in">${tag ? `<span class="mk-tag">${tag}</span>` : ''}<span class="mk-pin">${PINS[closed ? 'shut' : t.icon] || PINS.look}</span></span>`; }
    }
    for (const [id, m] of mk) if (!seen.has(id)) { m.el.remove(); mk.delete(id); }
  }
  // project(x, y) -> [sx, sy] in CSS pixels. pointer: { id, text, sub, back, aim: [x, y] world } the way on, or null.
  // The pointer shows whenever the place it leads to is not plainly in view (its pin and tag clear of the top row, the open
  // itinerary and the prompt); off the route it always shows, and leads back to the line. me: the walker's box on screen.
  let rects = { top: null, keep: [], foot: 60 }, rectT = 0, last = null, wasShown = false;
  const box = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
  function measure(vh) { const now = performance.now(); if (now - rectT > 250) { rectT = now; const t = topRow ? box(topRow()) : null, pb = prompt.classList.contains('on') ? box(prompt) : null, ab = alt.classList.contains('on') ? box(alt) : null;
    rects = { top: t || { l: 8, t: 0, r: innerWidth - 8, b: 40 }, keep: [pb, ab, itinOn ? box(itin) : null].filter(Boolean), foot: vh - (parseFloat(getComputedStyle(prompt).bottom) || 60) + 2 }; } return rects; }
  function frame(project, vw, vh, pointer, hide, me) {
    layer.style.display = hide ? 'none' : '';
    let shown = false; const R = measure(vh);
    if (!hide) for (const t of list) {
      const m = mk.get(t.id); if (!m) continue; const [sx, sy] = project(t.x, t.y - (t.h || 26));
      const on = sx > -60 && sx < vw + 60 && sy > -10 && sy < vh + 70;
      if (on !== m.on) { m.on = on; m.el.style.display = on ? '' : 'none'; }
      if (on) { m.el.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px)`;
        // never under the top row (cold review): the tag hides while it would reach up to the row, the whole marker while its pin would
        if (!m.hh && m.el.firstChild) { m.hh = m.el.firstChild.offsetHeight; const pin = m.el.querySelector('.mk-pin'); m.ph = pin ? pin.offsetHeight + 7 : 37; }
        const ut = underRow(sy - m.hh + 4, R.top.b), up = underRow(sy - m.ph, R.top.b);
        if (ut !== !!m.ut) { m.ut = ut; m.el.classList.toggle('under', ut); } if (up !== !!m.up) { m.up = up; m.el.classList.toggle('under-all', up); } }
      if (pointer && !pointer.back && t.id === pointer.id) {
        const top = sy - 60, under = top < R.top.b || R.keep.some((r) => sx + 20 > r.l && sx - 20 < r.r && sy > r.t && top < r.b);
        const m2 = wasShown ? 20 : 0;   // a little stickiness: at the edge of the view the pointer and the sign's tag do not swap places every frame
        if (!(sx > R.top.l + 20 + m2 && sx < R.top.r - 20 - m2 && sy < vh - 24 - m2 && !under)) shown = true;   // its sign is in view: the sign is enough, no pointer beside it
      }
    }
    if (pointer && pointer.back && !hide) shown = true;
    wasShown = shown && !!pointer && !pointer.back;
    for (const [id, m] of mk) { const q = shown && !!pointer && !pointer.back && id === pointer.id; if (q !== !!m.quiet) { m.quiet = q; m.el.classList.toggle('quiet', q); m.hh = 0; } }   // while the pointer names the place, the place's own tag keeps quiet: one label, not two
    if (shown) {
      const sig = pointer.id + '|' + pointer.text + '|' + pointer.sub + '|' + !!pointer.back;
      if (arrow.dataset.sig !== sig) { arrow.dataset.sig = sig; arrow.dataset.id = pointer.id; arrow.className = 'ptr' + (pointer.back ? ' back' : ''); arrow.setAttribute('aria-label', pointer.text + (pointer.sub ? '. ' + pointer.sub : '')); arrow.innerHTML = `<i class="ar"><svg viewBox="0 0 24 24"><path d="M4 12h12M11 5l7 7-7 7" fill="none"/></svg></i><span><b>${esc(pointer.text)}</b>${pointer.sub ? ` · ${esc(pointer.sub)}` : ''}</span>`; last = null; }
      if (arrow.style.display === 'none') { arrow.style.display = ''; last = null; }
      const aw = arrow.offsetWidth || 160, ah = arrow.offsetHeight || 34, aim = project(pointer.aim[0], pointer.aim[1]);
      const from = me ? [me.x, (me.t + me.b) / 2] : [vw / 2, vh / 2];
      let [ax, ay] = pointerPlace({ l: R.top.l, t: R.top.b + 6, r: R.top.r, b: R.foot - 6 }, from, aim, aw, ah, R.keep, me);
      if (last && Math.hypot(ax - last[0], ay - last[1]) < 90) { ax = last[0] + (ax - last[0]) * 0.25; ay = last[1] + (ay - last[1]) * 0.25; }   // eased: it does not twitch as the walker turns
      const touches = (r) => ax + aw / 2 > r.l - 4 && ax - aw / 2 < r.r + 4 && ay + ah / 2 > r.t - 4 && ay - ah / 2 < r.b + 4;
      if ((me && touches(me)) || R.keep.some(touches)) [ax, ay] = pointerPlace({ l: R.top.l, t: R.top.b + 6, r: R.top.r, b: R.foot - 6 }, from, aim, aw, ah, R.keep, me);   // easing never carries it over the walker or the prompt
      last = [ax, ay];
      arrow.style.transform = `translate(${Math.round(ax)}px, ${Math.round(ay)}px) translate(-50%, -50%)`; arrow.firstChild.style.transform = `rotate(${Math.round(Math.atan2(aim[1] - from[1], aim[0] - from[0]) * 180 / Math.PI)}deg)`;   // the way to walk from where you stand (not from where the pointer sits)
    } else if (arrow.style.display !== 'none') arrow.style.display = 'none';
  }
  // The one prompt, under the right thumb: "Go in" at a place, or the next step of a walk. null hides it.
  // p.alt: a second button (the kerb's risky Dash while traffic is coming): it sits above the safe one, never in its place.
  let pKey = '', pLabel = '', aLabel = '';
  function setPrompt(p) { const a = p && p.alt, key = p ? p.label + '|' + (p.sub || '') + '|' + (p.cls || '') + '|' + (a ? a.label + a.sub : '') : ''; if (key === pKey) return; const was = !!pKey; pKey = key; rectT = 0;
    const now = performance.now(), pl = p ? p.label : '', al = a ? a.label : '';
    if (pl && pl !== pLabel) promptAt = now + 150 + SETTLE; if (al && al !== aLabel) altAt = now + 100 + SETTLE; pLabel = pl; aLabel = al;   // 150 ms: the prompt's own slide in
    prompt.className = 'act' + (p ? ' on ' + (p.cls || '') + (a ? ' pair' : '') : ''); if (p) prompt.innerHTML = `<b>${esc(p.label)}</b>${p.sub ? `<small>${esc(p.sub)}</small>` : ''}<kbd>Space</kbd>`;
    alt.className = 'act-alt' + (a ? ' on ' + (a.cls || '') : ''); if (a) alt.innerHTML = `<b>${esc(a.label)}</b>${a.sub ? `<small>${esc(a.sub)}</small>` : ''}`;
    if (onPromptChange && was !== !!pKey) onPromptChange(!!pKey); }

  return { setView, stampBox, setTargets, frame, setPrompt, chip, itin, alt, openItin, closeItin, itinOpen: () => itinOn, justShut: () => performance.now() - shutAt < 450, promptOn: () => !!pKey };
}
