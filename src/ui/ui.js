// Everything the player reads or presses: HUD, toasts, the floating stick, the event card, the place card,
// the title, the bingo card and the map. DOM over the game canvas, so text is crisp and buttons are real buttons.
// Data shapes follow src/logic/API.md; nothing in here knows the rules.
import { INK, CORAL, GOLD, hex } from '../world/pix.js';
import { CLS } from '../world/raster.js';
import { portrait } from './portraits.js';
import { createQuestHud, nearestPin } from './questhud.js';
import { buildScene } from './scenepanel.js';
import { iconCanvas } from './end/icons.js';

const OWN_SITES = /^https:\/\/(www\.)?(thailandwithtereza\.com|misstravelfairy\.com)\//;   // links go to her own pages and nowhere else
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const link = (url, text) => OWN_SITES.test(url || '') ? ` <a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : '';

export function createUI(root, stage, h) { // h = handlers from main.js
  let view = null, street = '', streetT = 0, mute = false, open = null, mapOn = false, indoors = false, toastT = 0;
  const hud = el('div', 'hud'), right = el('div', 'hud-r'), streetC = el('div', 'pill street'), toast = el('div', 'toast'), stickEl = el('div', 'stick', '<i></i>');
  const veil = el('div', 'veil'), mapBox = el('div', 'mapbox'), fade = el('div', 'fade'), stamp = el('div', 'bingo-stamp');
  const rotate = el('div', 'rotate', '<b>Turn your phone sideways to play.</b><small>If nothing happens, switch off rotation lock.</small>');
  hud.innerHTML = `<div class="pill clock"><i class="sun"></i><b data-k="clock">09:00</b></div>
    <div class="pill"><span>Tummy</span><div class="bars tum" data-k="stomach">${'<i></i>'.repeat(5)}</div></div>
    <div class="pill"><b>\u0e3f <span data-k="money" class="num">0</span></b></div>
    <div class="pill"><b><i class="star">\u2605</i> <span data-k="memories" class="num">0</span></b></div>`;
  const K = {}; hud.querySelectorAll('[data-k]').forEach((e) => { K[e.dataset.k] = e; });
  const btns = [['bingo', '<i class="grid">' + '<u></u>'.repeat(9) + '</i>'], ['map', 'Map'], ['mute', '\u266a']].map(([k, html]) => { const b = el('button', 'pill rbtn rbtn-' + k, html); b.setAttribute('aria-label', k); b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); if (k === 'bingo') api.toggleBingo(); else if (k === 'map') api.toggleMap(); else { mute = !mute; b.classList.toggle('off', mute); h.signal({ type: 'mute', on: mute }); } }); right.append(b); return b; });
  root.append(mapBox, hud, right, streetC, toast, stickEl, stamp, veil, fade, rotate);
  const clockOf = (m) => (m == null ? '' : String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0'));
  // the quest strip, hearts, markers, edge arrow and the prompt (questhud.js). The strip sits first, top left: it is the point of the day.
  const qh = createQuestHud(root, { el, esc, clock: clockOf, onGo: (id) => { if (!open) h.goTo(id); }, onPrompt: () => h.interact(), avoid: () => [right, hud], floor: () => (toast.classList.contains('on') ? toast.getBoundingClientRect().top : null) });
  hud.insertBefore(qh.hearts, hud.children[1]);
  const later = [];   // things that wait until nothing covers the street (a stamp on the strip, the quest-done card, the end)
  const flush = () => { while (later.length && !open) later.shift()(); };
  const after = (fn) => { later.push(fn); flush(); };

  // ---------- HUD (frame C: rounded white pills) ----------
  let lastKey = '', lastFilled = null;
  const bump = (e) => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
  function setView(v, extra) {
    view = v;
    const sq = (v.bingo && v.bingo.squares) || [], filled = sq.map((q) => (q.filled ? 1 : 0)).join('');
    qh.setView(v);
    const key = [v.clock, Math.round(v.stomach / 20), v.money, v.memories, filled, v.minute >= 17 * 60 + 50].join('|');
    if (key !== lastKey) {
      lastKey = key; K.clock.textContent = v.clock; hud.querySelector('.sun').classList.toggle('moon', v.minute >= 17 * 60 + 50);
      const t = Math.round(v.stomach / 100 * 5); [...K.stomach.children].forEach((b, i) => { b.className = i < t ? (t >= 5 ? 'low' : 'on') : ''; });
      if (K.money.textContent !== String(v.money)) { K.money.textContent = v.money; bump(K.money.closest('.pill')); }
      if (K.memories.textContent !== String(v.memories)) { K.memories.textContent = v.memories; bump(K.memories.closest('.pill')); }
      btns[0].querySelectorAll('u').forEach((u, i) => u.classList.toggle('on', !!(sq[i] && sq[i].filled)));
      lastFilled = filled;
    }
    btns[1].classList.toggle('active', mapOn);
    const name = extra && extra.street;
    if (name && name !== street) { street = name; streetC.innerHTML = `<span>Chinatown</span> ${esc(name)}`; streetC.classList.add('on'); clearTimeout(streetT); streetT = setTimeout(() => streetC.classList.remove('on'), 2800); }
  }

  // ---------- toast ----------
  // a line that arrives while a card or a close-up is up waits, and is shown in full when the panel shuts
  function showToast(text) { if (!text) return; if (open && open !== 'title') { after(() => showToast(text)); return; } toast.textContent = text; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), Math.min(6000, 1800 + text.length * 45)); }

  // ---------- cards ----------
  let armed = 0;   // a card that opens under a finger must not take that same tap as a button press
  const unhook = () => { for (const n of veil.children) if (n._dispose) n._dispose(); };
  function show(node, kind) { unhook(); veil.replaceChildren(node); veil.classList.add('on'); open = kind; armed = performance.now() + 380; if (kind !== 'title' && toast.classList.contains('on')) { const t = toast.textContent; toast.classList.remove('on'); clearTimeout(toastT); after(() => showToast(t)); } if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
  function close() { unhook(); veil.classList.remove('on', 'scene'); veil.replaceChildren(); open = null; indoors = false; flush(); }
  // ---------- the close-up scene (scenepanel.js) ----------
  function showScene(sv, origin) {
    if (!sv) return; if (mapOn) toggleMap(false);
    const panel = buildScene(sv, { el, esc, link, quoteBox, tipBox, button, origin, clock: clockOf, armed: () => { if (performance.now() < armed) return false; armed = performance.now() + 250; return true; },
      choose: (i, o) => h.sceneChoose(i, o), scene: () => h.sceneNow(), view: () => view, signal: (x) => h.signal(x), close: (r) => { close(); h.sceneClosed(r); } });
    panel.node._dispose = panel.dispose; show(panel.node, 'scene'); veil.classList.add('scene');
  }
  // A square was stamped. A quest box lands on the strip once the street is in view again; a side order gets the old bingo stamp.
  function stamped(hp) {
    after(() => { if (hp.quest) { qh.stampBox(hp.square); h.signal({ type: 'sfx', sfx: 'star' }); stamp.innerHTML = `<b>\u2713 ${esc(hp.short || '')}</b><span>${hp.done} of ${hp.of}</span>`; }
      else stamp.innerHTML = `<b>Bingo square!</b><span>${esc(hp.short || '')}</span>`;
      stamp.classList.toggle('gold', !!hp.quest); stamp.classList.remove('go'); void stamp.offsetWidth; stamp.classList.add('go'); bump(btns[0]); });
  }
  // The third box: send the postcard now, or keep eating. The words are the rules' own.
  function showWin(hp, onSend) {
    after(() => { const c = el('div', 'card win'), q = (view && view.quest) || {}, body = el('div', 'body', `<div class="eyebrow">${esc(q.name || '')}</div><div class="win-boxes">${(q.objectives || []).map((o) => `<span><i class="box"></i>${esc(o.short)}</span>`).join('')}</div><p>${esc(hp.text || '')}</p>`);
      const row = el('div', 'btns'); row.append(button('Send my postcard now', '', () => { close(); onSend(); }), button('Keep eating', 'line', close)); body.append(row); c.append(body); show(c, 'win'); h.signal({ type: 'sfx', sfx: 'star' }); });
  }
  // A short funny beat before a lost day's postcard: a flip-flop spinning off, stars, a splash. Never gory.
  function loseBeat(why, text, done) {
    after(() => { if (typeof text === 'function') text = text();   // the ending line, asked for only now (nothing is open any more)
      const b = el('div', 'losebeat ' + why), ico = why === 'tuk_tuk' ? 'flip_flop' : why === 'lizard' ? 'wet_socks' : null;
      if (ico) { const f = el('div', 'lb-ico'); f.append(iconCanvas(ico, 110)); b.append(f); }
      for (let i = 0; i < 7; i++) { const st = el('i', why === 'lizard' ? 'lb-drop' : 'lb-star'); st.style.setProperty('--a', (i * 51) + 'deg'); st.style.setProperty('--d', (i * 0.09) + 's'); b.append(st); }
      if (text) b.append(el('p', '', esc(text)));
      root.append(b); h.signal({ type: 'sfx', sfx: why === 'lizard' ? 'splash' : 'uhoh' }); setTimeout(() => { b.classList.add('out'); setTimeout(() => { b.remove(); done(); }, 350); }, ico ? 3300 : text ? 2400 : 1500); });   // long enough to read the line and see the sticker at rest
  }
  const TONE = { good_surprise: 'A good surprise', choice: 'Your call', hazard: 'Watch out' };
  const fxRow = (e) => {
    if (!e) return ''; const out = [];
    if (e.time_min) out.push(`<span>${e.time_min > 0 ? '+' : ''}${e.time_min} min</span>`);
    if (e.energy) out.push(`<span class="${e.energy > 0 ? 'good' : 'bad'}">${e.energy > 0 ? '+' : ''}${e.energy} energy</span>`);
    if (e.money_baht) out.push(`<span class="${e.money_baht > 0 ? 'good' : 'bad'}">${e.money_baht > 0 ? '+' : '−'}฿${Math.abs(e.money_baht)}</span>`);
    if (e.memories) out.push(`<span class="good">+${e.memories} ${e.memories === 1 ? 'memory' : 'memories'}</span>`);
    return out.length ? `<div class="fx">${out.join('')}</div>` : '';
  };
  const tipBox = (t) => !t ? '' : `<div class="tip"><b>➞ ${t.by === 'tereza' ? 'Tereza’s tip' : 'Tip'}:</b> ${esc(t.text)}${link(t.url, 'Read her guide')}${t.also ? `<br>${esc(t.also.text || '')}${link(t.also.url, 'More')}` : ''}</div>`;
  const quoteBox = (q) => !q || !q.text ? '' : `<blockquote class="quote">“${esc(q.text)}”<cite>${q.by === 'tereza' ? 'Tereza, Thailand with Tereza.' : ''}${link(q.url, 'Read her guide')}</cite></blockquote>`;
  function frame(key, look, bodyHtml) {
    const c = el('div', 'card'), pic = el('div', 'pic'); pic.append(portrait(key, look)); const body = el('div', 'body', bodyHtml); c.append(pic, body); return { c, body };
  }
  function button(label, cls, fn, sub) { const b = el('button', 'btn ' + (cls || ''), esc(label) + (sub ? `<small>${esc(sub)}</small>` : '')); b.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() < armed) return; armed = performance.now() + 250; fn(); }); return b; }
  function carryOn(body, after) { const row = el('div', 'btns'); row.append(button('Carry on', 'coral', () => { close(); if (after) after(); })); body.append(row); }

  function showCard(card, look) { // an event card from the deck: choices first, then the punchline and the tip
    if (!card) return; if (open === 'scene') { after(() => showCard(card, look)); return; }   // never on top of a close-up: it waits until the panel shuts
    if (mapOn) toggleMap(false);   // a card never sits on top of an open map (the map stayed up underneath and the walk waited for it)
    h.signal({ type: 'mood', music: card.mood, card: true });
    const { c, body } = frame(card.portrait, look, `<div class="eyebrow">${esc(TONE[card.tone] || '')}</div><h2>${esc(card.title)}</h2><p>${esc(card.text)}</p>`);
    const row = el('div', 'btns');
    (card.choices || []).forEach((ch, i) => { const b = button(ch.label, i === 0 ? '' : 'line', () => {
      const r = h.choose(i) || {}; if (r.sfx) h.signal({ type: 'sfx', sfx: r.sfx });
      body.innerHTML = `<div class="eyebrow">${esc(TONE[card.tone] || '')}</div><h2>${esc(card.title)}</h2><p>${esc(r.text || '')}</p>${fxRow(r.effects)}${tipBox(r.tip)}`;
      carryOn(body, () => h.closeCard(r));
    }, ch.disabled ? ch.why : null); if (ch.disabled) b.disabled = true; row.append(b); });
    if (!(card.choices || []).length) row.append(button('Carry on', 'coral', () => { close(); h.closeCard({}); }));
    body.append(row); show(c, 'card');
  }

  function showVisit(r, pl) { // what game.visit(placeId) returned
    if (!r) return; if (r.kind === 'card') return showCard(r.card);
    indoors = r.kind === 'menu' || r.kind === 'look';
    const place = { ...(r.place || {}), name: pl.renamed || !r.place ? pl.name : r.place.name }, approx = pl && pl.approx ? '<p class="small">We have not pinned this one on the map yet. It is somewhere near here.</p>' : '';
    const key = r.kind === 'closed' ? 'shutters' : r.kind === 'menu' ? (pl.kind === 'cafe' || pl.kind === 'drink' ? 'tiny_cafe' : 'auntie_wok') : pl.kind === 'temple' || pl.kind === 'shrine' ? 'temple_gate' : pl.kind === 'art' ? 'museum_door' : 'old_door';
    if (r.kind === 'menu') {
      const { c, body } = frame(key, null, `<div class="eyebrow">Eat here?</div><h2>${esc(place.name)}</h2>${quoteBox(place.quote)}${approx}`);
      const row = el('div', 'btns');
      for (const d of r.dishes || []) {
        const why = !d.canAfford ? 'Not enough baht' : !d.fits ? (d.fitsShared ? 'Too full: share it' : 'Too full') : d.line;
        const b = el('button', 'btn dish', `<b>${esc(d.name)}<small>${esc(why || '')}</small></b><i>${d.priceIsReal ? '\u2713 ' : ''}฿${d.price}<small>${esc(d.priceLabel || (d.priceIsReal ? '' : 'game money'))}</small></i>`);   // an invented price must never read as a real one
        if (!d.canAfford || (!d.fits && !d.fitsShared)) b.disabled = true;
        b.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() < armed) return; armed = performance.now() + 250; const res = h.eat(pl.id, d.id, { share: !d.fits && d.fitsShared }) || {}; h.signal({ type: 'sfx', sfx: res.sfx || (res.ok ? 'eat' : 'nope') });
          body.innerHTML = `<div class="eyebrow">${res.ok ? 'Eaten' : 'Not this time'}</div><h2>${esc(d.name)}</h2><p>${esc(res.text || '')}</p>${fxRow(res.effects)}`;
          carryOn(body, () => { h.fx(res.effects); if (res.card) showCard(res.card); }); });
        row.append(b);
      }
      const pn = r.priceNote || ((r.dishes || []).some((d) => !d.priceIsReal) ? 'Game prices, not real ones.' : ''); if (pn) body.append(el('p', 'small', esc(pn)));
      if (r.hoursNote) body.append(el('p', 'small', esc(r.hoursNote)));
      row.append(button('Not now', 'line', close)); body.append(row); show(c, 'place');
    } else {
      const head = r.kind === 'closed' ? 'Closed' : r.kind === 'done' ? 'Been here' : 'Have a look';
      const note = r.kind === 'closed' && r.hoursFlag ? `<p class="small">Opening hours: ${esc(r.hoursFlag)}. Check before you go.</p>` : '';
      const { c, body } = frame(key, null, `<div class="eyebrow">${head}</div><h2>${esc(place.name)}</h2>${quoteBox(place.quote)}<p>${esc(r.text || '')}</p>${fxRow(r.effects)}${note}${approx}`);
      carryOn(body); show(c, 'place');
    }
  }

  function showTitle(onStart) {
    const c = el('div', 'card title'), lg = el('div', 'logo', '<small>One day in</small>Chinatown<em>\u0e16\u0e19\u0e19\u0e40\u0e22\u0e32\u0e27\u0e23\u0e32\u0e0a</em>');   // the Thai line is "Yaowarat Road", from the checked list
    const body = el('div', 'body', `<div><span class="stamp">SKETCH</span></div>
      <p>This is a sketch, not a finished game: a first rough playable, drawn in code, to see whether the idea is fun. Everything in it can change.</p>
      <p class="small">Three things to eat before half past six. Tap a gold marker and you walk there. Or steer yourself: arrow keys, or drag on a phone.</p>`);
    body.style.alignItems = 'center';
    const row = el('div', 'btns'); row.style.width = '100%'; row.append(button('Start the day', 'coral', () => { close(); onStart(); })); body.append(row);
    body.append(el('div', 'credit', 'Map data © OpenStreetMap contributors. Places and tips from Thailand with Tereza.'));
    c.append(lg, body); show(c, 'title'); armed = 0;
  }

  function showBingo() {
    const sq = (view && view.bingo && view.bingo.squares) || [];
    const c = el('div', 'card'), body = el('div', 'body', `<div class="eyebrow">Foodie bingo</div><h2>Eat your way to a line</h2><div class="bingo">${sq.map((s) => `<div class="${s.filled ? 'done' : ''}" title="${esc(s.hint || '')}">${esc(s.label)}</div>`).join('')}</div>`);
    carryOn(body); c.append(body); c.style.width = 'min(560px, 100%)'; show(c, 'bingo');
  }

  // ---------- the map (stage 1: a plain overview with you on it; hops come in stage 2) ----------
  let mapCanvas = null, mapScale = 4, mapTimer = 0;
  function buildMap() {
    const w = h.world(), S = mapScale, mw = Math.ceil(w.W / S), mh = Math.ceil(w.H / S), c = el('canvas'); c.width = mw; c.height = mh;
    const x = c.getContext('2d'), img = x.createImageData(mw, mh), COL = ['#c9b79c', '#efe6d2', '#8a8594', '#efe6d2', '#7fb0ad', '#9cc77f', '#f3ecd8', '#b08968', '#c9b79c'].map(hex);
    for (let my = 0; my < mh; my++) for (let mx = 0; mx < mw; mx++) {
      const cnt = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (let j = 0; j < S; j += 2) for (let i = 0; i < S; i += 2) cnt[w.at(mx * S + i, my * S + j)]++;
      let k = cnt[CLS.ROAD] ? CLS.ROAD : 0, best = -1; if (!k) for (let q = 0; q < 9; q++) if (cnt[q] > best) { best = cnt[q]; k = q; }
      const col = COL[k], o = (my * mw + mx) * 4; img.data[o] = col[0]; img.data[o + 1] = col[1]; img.data[o + 2] = col[2]; img.data[o + 3] = 255;
    }
    x.putImageData(img, 0, 0); return c;
  }
  // Full screen, opened centred on you, big markers; drag it to see the rest (every pin can be brought clear of the
  // strip and the caption). Keys still walk you with the map up (unwisely). At a station or a pier, or on a main road, markers offer a hop.
  let mapInner = null, mapMe = null, mapCap = null, mapSize = [0, 0], mapFrom = null, mapPins = null, pinSig = null, mapPan = null;
  const HOP = { mrt: ['mrt', 'Take the MRT here'], pier: ['boat', 'Take the boat here'] };
  function buildMapDom() {
    const w = h.world(), base = mapCanvas || (mapCanvas = buildMap());
    mapInner = el('div', 'map-inner'); base.className = 'map-base'; mapInner.append(base);
    mapPins = el('div', 'map-pins'); mapInner.append(mapPins);
    mapMe = el('div', 'me'); mapInner.append(mapMe);
    let drag = null;   // a finger or a mouse on the map pans it; a press on a pin is the pin's
    mapInner.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; e.stopPropagation(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pan: mapPan ? [...mapPan] : [0, 0] }; try { mapInner.setPointerCapture(e.pointerId); } catch {} });
    mapInner.addEventListener('pointermove', (e) => { if (!drag || e.pointerId !== drag.id) return; mapPan = [drag.pan[0] + e.clientX - drag.x, drag.pan[1] + e.clientY - drag.y]; drawMap(); });
    const end = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
    mapInner.addEventListener('pointerup', end); mapInner.addEventListener('pointercancel', end); mapInner.addEventListener('lostpointercapture', end);
    mapCap = el('div', 'map-cap');
    mapBox.append(mapInner, mapCap, el('div', 'credit', '© OpenStreetMap contributors'));
  }
  // Pins are rebuilt from what is tappable now: transport, and every place with a marker (gold for an open quest box, a shutter for closed).
  function syncPins() {
    const w = h.world(), sig = h.targets().map((t) => t.id + t.kind + (t.quest ? 'q' : '')).join(); if (sig === pinSig) return; pinSig = sig;
    mapPins.replaceChildren();
    const add = (cls, html, x, y, name, fn) => { const b = el('button', 'pin ' + cls, html); b.style.left = (x / w.W * 100) + '%'; b.style.top = (y / w.H * 100) + '%'; b.setAttribute('aria-label', name); b._go = fn; b.addEventListener('click', (e) => { e.stopPropagation(); (e.detail ? tapPin(e.clientX, e.clientY) || b : b)._go(); }); mapPins.append(b); };   // a key press (detail 0) is the focused pin's
    for (const p of h.places()) if (p.kind === 'mrt' || p.kind === 'pier') add('pin-t', p.kind === 'mrt' ? 'M' : '\u2693', p.door[0], p.door[1], p.name, () => pick(p));
    for (const t of h.targets()) { if (t.icon === 'shop') continue; add(t.kind === 'quest' ? 'pin-q' : t.kind === 'closed' ? 'pin-c' + (t.quest ? ' q' : '') : 'pin-s', t.kind === 'closed' ? `<small>${esc(clockOf(t.opensAt))}</small>` : '', t.x, t.y, t.name, () => { toggleMap(false); h.goTo(t.id); }); }   // choosing a place puts the map away and sets you walking
  }
  // a finger on the map goes to the pin whose centre is nearest it (rings overlap neighbours' dots; see nearestPin)
  function tapPin(x, y) { const ps = [...mapPins.children].map((b) => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, b }; }); const hit = nearestPin(ps, x, y, 30); return hit ? hit.b : null; }
  function pick(p) {
    const me = h.player(), places = h.places(), near = (k) => places.find((q) => q.kind === k && Math.hypot(q.door[0] - me.x, q.door[1] - me.y) < 70);
    mapCap.replaceChildren(el('b', '', esc(p.name) + (p.approx ? ' (somewhere near here)' : '')), button('Close map', 'line', () => toggleMap(false)));
    let mode = null, label = '';
    if (HOP[p.kind] && near(p.kind) && near(p.kind).id !== p.id) [mode, label] = HOP[p.kind];
    else if (h.onMainRoad() && Math.hypot(p.door[0] - me.x, p.door[1] - me.y) > 300 && (p.kind === 'mrt' || p.kind === 'pier' || p.kind === 'gate' || p.kind === 'temple')) { mode = 'tuk_tuk'; label = 'Flag a tuk-tuk to here'; }
    if (mode) mapCap.append(button(label, 'coral', () => {
      const r = h.hop(mode, p.id); if (!r) return;
      if (r.ok) { toggleMap(false); h.teleportTo(r.to || p.id); h.signal({ type: 'sfx', sfx: 'coin' }); }
      if (r.text) showToast(r.text); if (r.card) showCard(r.card);
    }));
    else if (HOP[p.kind]) mapCap.append(el('span', 'small', p.kind === 'mrt' ? ' Stand at a station to ride to another.' : ' Stand at a pier to take the boat to another.'));
  }
  function drawMap() {
    if (!mapOn || !mapInner) return; syncPins(); const w = h.world(), me = h.player(), vw = innerWidth, vh = innerHeight;
    const k = Math.max(vh * 1.5 / w.H, Math.min(vw / w.W, vh / w.H)), mw = w.W * k, mh = w.H * k;   // never smaller than one and a half screens tall: markers stay thumb-sized
    if (mapSize[0] !== mw) { mapSize = [mw, mh]; mapInner.style.width = mw + 'px'; mapInner.style.height = mh + 'px'; }
    // where it may sit: every edge can come clear of the strip (top left), the buttons and the caption (bottom)
    const top = Math.round(Math.max(48, qh.strip.getBoundingClientRect().bottom + 6)), bot = Math.round(Math.max(56, vh - mapCap.getBoundingClientRect().top + 6));
    if (!mapPan) mapPan = [vw / 2 - me.x * k, vh / 2 - me.y * k];
    const tx = mw <= vw - 16 ? (vw - mw) / 2 : Math.max(vw - mw - 8, Math.min(8, mapPan[0])), ty = mh <= vh - top - bot ? top + (vh - top - bot - mh) / 2 : Math.max(vh - bot - mh, Math.min(top, mapPan[1]));
    mapPan = [tx, ty];
    mapInner.style.transform = `translate(${Math.round(tx)}px, ${Math.round(ty)}px)`;
    mapMe.style.left = (me.x / w.W * 100) + '%'; mapMe.style.top = (me.y / w.H * 100) + '%';
  }
  function toggleMap(force, from) {
    if (open && open !== 'title' && force !== false) return;
    mapOn = force === undefined ? !mapOn : force; mapFrom = from || null; if (mapOn) mapPan = null;
    if (mapOn && !mapInner) buildMapDom();
    if (mapOn) { mapCap.replaceChildren(el('span', '', from ? esc(from.name) + '. Tap another ' + (from.kind === 'mrt' ? 'station' : 'pier') + ' to travel.' : 'You are the coral dot. Tap a place to walk there. Drag the map to see more.')); }
    if (mapOn) mapCap.append(button('Close map', 'line', () => toggleMap(false)));
    mapBox.classList.toggle('on', mapOn); clearInterval(mapTimer); if (mapOn) { drawMap(); mapTimer = setInterval(drawMap, 120); } if (view) setView(view, {});
  }

  // ---------- touch: a floating stick anywhere, a tap to interact ----------
  let st = null;
  const R = 44;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, .veil, .end')) return; if (open) return;
    if (st) drop();   // a new finger always wins over a touch that may have been lost
    st = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0, t: performance.now(), far: 0, seen: performance.now() }; try { stage.setPointerCapture(e.pointerId); } catch {}
    h.firstTouch();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return; st.seen = performance.now();
    let dx = e.clientX - st.x0, dy = e.clientY - st.y0; const d = Math.hypot(dx, dy); st.far = Math.max(st.far, d);
    if (d > R) { st.x0 += dx * (1 - R / d); st.y0 += dy * (1 - R / d); dx *= R / d; dy *= R / d; }   // the stick follows a long drag, so the thumb never runs out of room
    const m = Math.min(1, d / R), dead = 0.2;
    if (m < dead) { st.x = st.y = 0; } else { const k = (0.45 + 0.55 * (m - dead) / (1 - dead)) / (d > R ? R : d); st.x = dx * k; st.y = dy * k; }
    if (st.far > 10) { stickEl.style.display = 'block'; stickEl.style.left = st.x0 + 'px'; stickEl.style.top = st.y0 + 'px'; stickEl.firstChild.style.transform = `translate(${dx}px, ${dy}px)`; }
  });
  const up = (e) => {
    if (!st || e.pointerId !== st.id) return;
    const tap = st.far < 10 && performance.now() - st.t < 350; st = null; stickEl.style.display = 'none'; if (tap) h.interact();
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('lostpointercapture', up);
  const drop = () => { st = null; stickEl.style.display = 'none'; };   // a finger-up that never arrives must not leave the player walking
  addEventListener('blur', drop); addEventListener('pagehide', drop); document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); }); addEventListener('touchcancel', drop, true);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  const api = {
    setView, toast: showToast, showCard, showVisit, showTitle, toggleMap, showScene, stamped, showWin, loseBeat, after, quest: qh, toggleBingo: () => (open === 'bingo' ? close() : open ? null : showBingo()),
    resize() { lastKey = ''; if (view) setView(view, {}); },
    stick: () => (st && (st.x || st.y) ? { x: st.x, y: st.y } : null),
    blocking: () => open, mapOpen: () => mapOn, indoors: () => indoors,
    onKey(code) { // keys while a card is up: number keys press buttons, Enter or space the obvious one
      if (code === 'KeyM' && open !== 'title') { toggleMap(); return true; }
      if (code === 'Escape' && mapOn) { toggleMap(false); return true; }
      if (!open) return false;
      const bs = [...veil.querySelectorAll('button:not([disabled]):not(.sp-more)')];   // "More below" only scrolls: never a numbered button
      const mains = open === 'scene' ? [...veil.querySelectorAll('.ch-row > .ch:first-child')] : [];   // the badges number only the main choice of each row
      if (/^(Digit|Numpad)[1-9]$/.test(code) && mains.length) { const b = mains[+code.slice(-1) - 1]; if (b && !b.disabled) b.click(); }
      else if (/^(Digit|Numpad)[1-9]$/.test(code) && bs[+code.slice(-1) - 1]) bs[+code.slice(-1) - 1].click();
      else if ((code === 'Enter' || code === 'Space') && bs.length) (veil.querySelector('button.coral:not([disabled])') || (bs.length === 1 ? bs[0] : null))?.click();   // only an unambiguous button
      else if (code === 'Escape') (bs.find((b) => b.textContent === 'Not now' || b.textContent === 'Keep eating') || (open === 'bingo' ? bs[0] : null))?.click();
      return true;
    },
    openPlace(pl) { if (pl.kind === 'mrt' || pl.kind === 'pier') return toggleMap(true, pl); const r = h.visit(pl); if (r) { h.signal({ type: 'sfx', sfx: r.kind === 'closed' ? 'nope' : 'card' }); showVisit(r, pl); } },
    showPlainEnd(r) { const c = el('div', 'card'), body = el('div', 'body', `<div class="eyebrow">18:30</div><h2>The day is done</h2><p>${esc(r && r.share || '')}</p>`); c.append(body); show(c, 'end'); },
    nap(n) { fade.style.opacity = 1; setTimeout(() => { fade.style.opacity = 0; showToast(n.text); }, 900); },
    end(result) { h.end(result); },
    signal: (s) => h.signal(s),
    muted: () => mute,
    setMuted(on) { mute = !!on; btns[2].classList.toggle('off', mute); },
  };
  addEventListener('keydown', (e) => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (api.onKey(e.code)) e.preventDefault(); });
  return api;
}
