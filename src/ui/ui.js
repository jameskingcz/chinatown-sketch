// Everything the player reads or presses: HUD, toasts, the floating stick, the event card, the place card,
// the title, the bingo card and the map. DOM over the game canvas, so text is crisp and buttons are real buttons.
// Data shapes follow src/logic/API.md; nothing in here knows the rules.
import { INK, CORAL, GOLD, hex } from '../world/pix.js';
import { CLS } from '../world/raster.js';
import { portrait } from './portraits.js';
import { createQuestHud, nearestPin } from './questhud.js';
import { buildScene } from './scenepanel.js';
import { iconCanvas } from './end/icons.js';
import { scoreFloat, detourLabel } from './strip.js';

// Links go to her own article pages and nowhere else. The same strict test as the end screen and src/logic/links.js
// (it used to pass a second domain and anything after a question mark).
const SITE = 'https://thailandwithtereza.com/';
const safeLink = (url) => (typeof url === 'string' && url.startsWith(SITE) && !/[?#]/.test(url) ? url : null);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const link = (url, text) => safeLink(url) ? ` <a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : '';

export function createUI(root, stage, h) { // h = handlers from main.js
  let view = null, street = '', streetT = 0, mute = false, open = null, mapOn = false, indoors = false, toastT = 0;
  const hud = el('div', 'hud'), right = el('div', 'hud-r'), streetC = el('div', 'pill street'), toast = el('div', 'toast'), stickEl = el('div', 'stick', '<i></i>');
  const veil = el('div', 'veil'), mapBox = el('div', 'mapbox'), fade = el('div', 'fade'), stamp = el('div', 'bingo-stamp');
  const rotate = el('div', 'rotate', '<b>Turn your phone sideways to play.</b><small>If nothing happens, switch off rotation lock.</small>');
  // A quiet screen: the clock, the score out of 100 and one health bar. Nothing else lives on the street (route loop, step B).
  hud.innerHTML = `<div class="pill clock"><i class="sun"></i><b data-k="clock">15:30</b><em class="late" data-k="late"></em></div>
    <div class="pill score" aria-label="Score"><b data-k="score" class="num">10</b><small>/ <span data-k="of" class="num">100</span></small><i class="sc-float" data-k="float"></i></div>
    <div class="pill health"><span data-k="hname">${esc(h.healthName ? h.healthName() : 'Health')}</span><div class="hbar"><i data-k="hbar"></i></div><i class="hline" data-k="hline"></i></div>`;
  const K = {}; hud.querySelectorAll('[data-k]').forEach((e) => { K[e.dataset.k] = e; });
  const btns = [['map', 'Map'], ['mute', '\u266a']].map(([k, html]) => { const b = el('button', 'pill rbtn rbtn-' + k, html); b.setAttribute('aria-label', k); b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); if (k === 'map') api.toggleMap(); else { mute = !mute; b.classList.toggle('off', mute); h.signal({ type: 'mute', on: mute }); } }); right.append(b); return b; });
  root.append(mapBox, hud, right, streetC, toast, stickEl, stamp, veil, fade, rotate);
  const teachSlot = () => root.insertBefore(teachBox, stickEl);
  const clockOf = (m) => (m == null ? '' : String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0'));
  // the quest strip, hearts, markers, edge arrow and the prompt (questhud.js). The strip sits first, top left: it is the point of the day.
  // A tap on the street itself (stop the walk, or the prompt's action) is not taken within the settle time of a button press
  // on the street (a marker, the arrow, the strip, the prompt, Dash): a double tap on "Walk on" must not stop the walk it started.
  let streetBtnAt = -1e9; const pressed = () => { streetBtnAt = performance.now(); };
  const qh = createQuestHud(root, { el, esc, clock: clockOf, onGo: (id) => { pressed(); if (!open) h.goTo(id); }, onPrompt: () => { pressed(); h.interact(); }, onAlt: () => { pressed(); if (h.dash) h.dash(); }, onBack: () => { pressed(); if (!open) h.goTo('route-line'); }, onTry: pressed, avoid: () => [right, hud, ...(teachOn ? [teachBox] : [])], yieldTo: () => streetC, floor: () => (toast.classList.contains('on') ? toast.getBoundingClientRect().top : null) });
  const later = [];   // things that wait until nothing covers the street (a stamp on the strip, the quest-done card, the end)
  const flush = () => { while (later.length && !open) later.shift()(); };
  const after = (fn) => { later.push(fn); flush(); };

  // ---------- HUD (frame C: rounded white pills) ----------
  let lastKey = '', lastFilled = null;
  const bump = (e) => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
  function setView(v, extra) {
    view = v; qh.setView(v);
    const sc = v.score || { total: v.memories || 0, of: 100 }, late = !!v.late && !(v.quest && v.quest.outcome === 'won');
    const key = [v.clock, sc.total, v.health, v.healthLow, late, v.minute >= 17 * 60 + 50].join('|');
    if (key !== lastKey) {
      lastKey = key; K.clock.textContent = v.clock; hud.querySelector('.sun').classList.toggle('moon', v.minute >= 17 * 60 + 50);
      K.late.textContent = late ? 'Supper at risk' : ''; K.late.classList.toggle('on', late);
      if (shown === null) { shown = sc.total; K.score.textContent = sc.total; }
      K.of.textContent = sc.of || 100;
      K.hbar.style.width = Math.max(0, Math.min(100, v.health == null ? 100 : v.health)) + '%';                // a plain bar, no number: the rules round it
      K.hbar.closest('.pill').classList.toggle('low', !!v.healthLow);
    }
    if (shown !== null && sc.total !== shown && !open && !later.length) floatNow();   // a change nobody announced still floats: the number never moves without its float
    btns[0].classList.toggle('active', mapOn);
    const name = extra && extra.street;
    if (name && name !== street) { street = name; streetC.innerHTML = `<span>Chinatown</span> ${esc(name)}`; streetC.classList.add('on'); clearTimeout(streetT); streetT = setTimeout(() => streetC.classList.remove('on'), 2800); }
  }

  // ---------- toast ----------
  // a line that arrives while a card or a close-up is up waits, and is shown in full when the panel shuts
  // One pop-up line on screen at a time (stranger test): the rules' lines, the bar's lines and the teach box share it. A line
  // that comes while another is up waits its turn (and is dropped if it has gone stale); an urgent one (the horn, a hit)
  // takes the place at once.
  const lines = []; let lineOn = false;
  function showToast(text, hold, urgent) { if (!text) return; if (open && open !== 'title') { after(() => showToast(text, hold, urgent)); return; }
    if ((lineOn || teachOn) && !urgent) { if (toast.textContent !== text && !lines.some((l) => l.text === text)) lines.push({ text, hold, at: performance.now() }); return; }
    if (urgent && teachOn) hideTeach(true);
    putLine(text, hold); }
  function putLine(text, hold) { toast.textContent = text; toast.classList.add('on'); lineOn = true; placeLine(); clearTimeout(toastT); toastT = setTimeout(lineDone, hold || Math.min(6000, 1800 + text.length * 45)); }
  function lineDone() { toast.classList.remove('on'); lineOn = false; clearTimeout(toastT); toastT = setTimeout(nextLine, 300); }
  function nextLine() { if (lineOn || teachOn || (open && open !== 'title')) return; while (lines.length && performance.now() - lines[0].at > 15000) lines.shift(); const l = lines.shift(); if (l) putLine(l.text, l.hold); }
  // Clear of the route ahead and the next stop's sign: the line sits at the foot of the screen, or under the top row when
  // what lies ahead is down there (the world says where, h.lineAvoid: [x, y] screen points of the way ahead and the sign).
  function placeLine() {
    if (!lineOn) return; const pts = h.lineAvoid ? h.lineAvoid() : []; toast.classList.remove('up');
    if (!pts.length) return;
    const r = toast.getBoundingClientRect(), hit = (b) => pts.some(([x, y]) => x > b.left - 8 && x < b.right + 8 && y > b.top - 8 && y < b.bottom + 8);
    if (!hit(r)) return;
    let top = 0; for (const n of [hud, right, qh.back]) { const q = n.getBoundingClientRect(); if (q.width && q.right > innerWidth * 0.5) top = Math.max(top, q.bottom); }
    toast.style.setProperty('--upt', Math.round(top + 8) + 'px'); toast.classList.add('up');
    if (hit(toast.getBoundingClientRect())) toast.classList.remove('up');   // ahead is up there too: the foot of the screen, as before
  }

  // ---------- cards ----------
  // The settle rule (v6 review): no button in a panel, card or the map takes a tap until the panel has finished appearing
  // and about 400 ms have passed, and every press (and every new beat or result) starts that wait again. An early or double
  // tap can never land on "Push on", "Dash" or a choice it was not aimed at.
  const SETTLE = 400; let armed = 0;
  const arm = (appear) => { armed = performance.now() + (appear || 0) + SETTLE; };
  const unhook = () => { for (const n of veil.children) if (n._dispose) n._dispose(); };
  function show(node, kind) { hideTeach(); unhook(); veil.replaceChildren(node); veil.classList.add('on'); open = kind; arm(kind === 'scene' ? 320 : 0); if (kind !== 'title' && lineOn) { const t = toast.textContent; toast.classList.remove('on'); lineOn = false; clearTimeout(toastT); after(() => showToast(t)); } if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
  function close() { unhook(); veil.classList.remove('on', 'scene'); veil.replaceChildren(); open = null; indoors = false; flush(); nextLine(); }
  // ---------- the close-up scene (scenepanel.js) ----------
  function showScene(sv, origin) {
    if (!sv) return; if (mapOn) toggleMap(false);
    let sum = 0;
    const panel = buildScene(sv, { el, esc, link, quoteBox, tipBox, button, origin, clock: clockOf, safeLink, teach: teachLine, healthName: () => (h.healthName ? h.healthName() : 'Health'), armed: () => { if (performance.now() < armed) return false; arm(0); return true; }, rearm: () => { if (performance.now() + SETTLE > armed) arm(0); },
      choose: (i, o) => { const r = h.sceneChoose(i, o); if (r && r.score) sum += r.score; return r; }, scene: () => h.sceneNow(), view: () => view, signal: (x) => h.signal(x), close: (r) => { close(); if (sum) scored(sum, sv.name); h.sceneClosed(r); } });   // the float first, with its reason
    panel.node._dispose = panel.dispose; show(panel.node, 'scene'); veil.classList.add('scene');
  }
  // A square was stamped. A quest box lands on the strip once the street is in view again; a side order gets the old bingo stamp.
  function stamped(hp) {
    if (!hp.quest) return;                                                            // the bingo card is off this screen: only the walk's three stops are stamped
    after(() => { qh.stampBox(hp.square); h.signal({ type: 'sfx', sfx: 'star' }); stamp.innerHTML = `<b>\u2713 ${esc(hp.short || '')}</b><span>${hp.done} of ${hp.of}</span>`;
      stamp.classList.add('gold'); stamp.classList.remove('go'); void stamp.offsetWidth; stamp.classList.add('go'); });
  }
  // ---------- the score and the bar: what moved them, at the moment it happens ----------
  // The reasons are the screen's own few words (listed in FLAGGED.md for Naya); the numbers are the rules'.
  const WHY = { sun: 'sun', standing: 'standing in the sun', thirst: 'thirst', shade: 'shade', water: 'water', sit: 'a sit-down', food: 'food', knock: 'a knock', hit: 'tuk-tuk', five: 'five o\u2019clock',
    cat: 'a cat', tour_group: 'tour group', phone_zombie: 'phone zombie', influencer: 'influencer', twenty_years: 'a long story', trouser_seller: 'trousers', tank_top: 'a chat', pigeon: 'pigeons' };   // street bumps (v6 review): their few words are in FLAGGED.md
  let floatT = 0;
  // The number on the pill moves only together with its float, and the float is the change in the number since it last moved
  // (stranger test: 10, then "+27", then 35). Whatever else moved it in between is in the same float.
  // The reason waits up to a second for the number it explains (the rules' view may arrive just after the news).
  let shown = null, why = null, whyAt = 0;
  function scored(change, w) { // "+5 \u00b7 hot bowl" floating up into the score
    if (!change) return; const reason = WHY[w] !== undefined ? WHY[w] : (w || ''); after(() => { why = reason; whyAt = performance.now(); floatNow(); });
  }
  function floatNow() {
    const sc = (view && view.score) || null; if (!sc || shown === null) return; const change = sc.total - shown; if (!change) return;
    const reason = why !== null && performance.now() - whyAt < 1000 ? why : ''; why = null;
    shown = sc.total; K.score.textContent = sc.total; bump(K.score.closest('.pill'));
    K.float.textContent = scoreFloat(change, reason); K.float.className = 'sc-float ' + (change > 0 ? 'up' : 'down'); void K.float.offsetWidth; K.float.classList.add('go'); clearTimeout(floatT); floatT = setTimeout(() => K.float.classList.remove('go'), 2200);
  }
  function health(hp) { // the rules' small line for what moved the bar, shown by the bar (the bar itself follows view().health)
    const pill = K.hbar.closest('.pill'); pill.classList.remove('knock', 'heal'); void pill.offsetWidth; pill.classList.add(hp.change < 0 ? 'knock' : 'heal');
    if (!hp.text) return;
    showToast(hp.text, Math.min(7000, 2600 + hp.text.length * 50));   // the one pop-up line (stranger test: by the bar it overlapped the score's float)
  }
  // The three teach-in-play lines and the risky one (game.guide.teach): each shown once, when it first matters.
  const taught = new Set();
  function teachLine(key) { if (taught.has(key)) return null; const g = h.guide ? h.guide() : null, t = g && g.teach && g.teach[key]; if (!t) return null; taught.add(key); return t; }
  // On the street a teach line is a small box under the top row on the right, clear of the walker (the middle) and the prompt
  // (the bottom). While it is up the clock and the bar wait (the world passes paused), a tap on it puts it away, and it goes on
  // its own after TEACH_MS. Moving by hand also puts it away: you have read it.
  const TEACH_MS = 9000; let teachOn = false, teachT = 0, teachKey = null;
  const teachBox = el('div', 'teach'); teachBox.setAttribute('role', 'status');
  const teachText = el('span'), teachX = el('button', 'teach-x', '\u00d7'); teachX.setAttribute('aria-label', 'Close'); teachBox.append(teachText, teachX);
  const hideTeach = (quiet) => { if (!teachOn) return; teachOn = false; clearTimeout(teachT); teachBox.classList.remove('on'); if (!quiet) setTimeout(nextLine, 200); };
  teachBox.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); hideTeach(); });
  teachBox.addEventListener('touchstart', (e) => { e.stopPropagation(); }, { passive: true });
  function placeTeach() { let top = 0; for (const n of [hud, right, streetC, qh.strip, qh.back]) { if (!n) continue; const r = n.getBoundingClientRect(); if (r.width && r.right > innerWidth * 0.5 && (n !== streetC || streetC.classList.contains('on'))) top = Math.max(top, r.bottom); } teachBox.style.top = Math.round(top + 8) + 'px'; }
  function teach(key) { const t = teachLine(key); if (!t) return; if (lineOn) { toast.classList.remove('on'); lineOn = false; clearTimeout(toastT); }   // one pop-up at a time: the teach box takes the place
    teachKey = key; teachText.textContent = t; placeTeach(); teachBox.classList.add('on'); teachOn = true; clearTimeout(teachT); teachT = setTimeout(hideTeach, TEACH_MS); }
  function fork(d) { showToast('Optional: ' + detourLabel(d) + (d.reachable === true && d.state !== 'soldout' ? ' \u00b7 still reachable' : d.state === 'soldout' ? ' \u00b7 sold out' : d.reachable === false ? ' \u00b7 too late now' : ''), 6000); }   // after stop 2: the side branch and what it is for (the rules' own note)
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
  const fxRow = (e, score) => {
    if (!e) return ''; const out = [];
    if (score) out.push(`<span class="${score > 0 ? 'good' : 'bad'}">${esc(scoreFloat(score, ''))}</span>`);
    if (e.time_min) out.push(`<span>${e.time_min > 0 ? '+' : ''}${e.time_min} min</span>`);
    if (e.money_baht) out.push(`<span class="${e.money_baht > 0 ? 'good' : 'bad'}">${e.money_baht > 0 ? '+' : '−'}฿${Math.abs(e.money_baht)}</span>`);
    return out.length ? `<div class="fx">${out.join('')}</div>` : '';
  };
  const tipBox = (t) => !t ? '' : `<div class="tip"><b>➞ ${t.by === 'tereza' ? 'Tereza’s tip' : 'Tip'}:</b> ${esc(t.text)}${link(t.url, 'Read her guide')}${t.also ? `<br>${esc(t.also.text || '')}${link(t.also.url, 'More')}` : ''}</div>`;
  const quoteBox = (q) => !q || !q.text ? '' : `<blockquote class="quote">“${esc(q.text)}”<cite>${q.by === 'tereza' ? 'Tereza, Thailand with Tereza.' : ''}${link(q.url, 'Read her guide')}</cite></blockquote>`;
  function frame(key, look, bodyHtml) {
    const c = el('div', 'card'), pic = el('div', 'pic'); pic.append(portrait(key, look)); const body = el('div', 'body', bodyHtml); c.append(pic, body); return { c, body };
  }
  function button(label, cls, fn, sub) { const b = el('button', 'btn ' + (cls || ''), esc(label) + (sub ? `<small>${esc(sub)}</small>` : '')); b.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() < armed) return; arm(0); fn(); }); return b; }
  function carryOn(body, after) { const row = el('div', 'btns'); row.append(button('Carry on', 'coral', () => { close(); if (after) after(); })); body.append(row); }

  function showCard(card, look) { // an event card from the deck: choices first, then the punchline and the tip
    if (!card) return; if (open === 'scene') { after(() => showCard(card, look)); return; }   // never on top of a close-up: it waits until the panel shuts
    if (mapOn) toggleMap(false);   // a card never sits on top of an open map (the map stayed up underneath and the walk waited for it)
    h.signal({ type: 'mood', music: card.mood, card: true });
    const { c, body } = frame(card.portrait, look, `<div class="eyebrow">${esc(TONE[card.tone] || '')}</div><h2>${esc(card.title)}</h2><p>${esc(card.text)}</p>`);
    const row = el('div', 'btns');
    (card.choices || []).forEach((ch, i) => { const b = button(ch.label, i === 0 ? '' : 'line', () => {
      const r = h.choose(i) || {}; if (r.sfx) h.signal({ type: 'sfx', sfx: r.sfx });
      body.innerHTML = `<div class="eyebrow">${esc(TONE[card.tone] || '')}</div><h2>${esc(card.title)}</h2><p>${esc(r.text || '')}</p>${fxRow(r.effects, r.score)}${tipBox(r.tip)}`;
      carryOn(body, () => { if (r.score) scored(r.score, card.title); h.closeCard(r); });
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
        b.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() < armed) return; arm(0); const res = h.eat(pl.id, d.id, { share: !d.fits && d.fitsShared }) || {}; h.signal({ type: 'sfx', sfx: res.sfx || (res.ok ? 'eat' : 'nope') });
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

  // The opening: one card from the rules' guide (Monday's text included), the three stops in order, one button. Then the walk is shown on the map.
  function showTitle(onStart) {
    const g = (h.guide && h.guide()) || {}, o = g.opening || {}, r = (view && view.route) || { stops: [] };
    const c = el('div', 'card title'), lg = el('div', 'logo', '<small>One day in</small>Chinatown<em>\u0e16\u0e19\u0e19\u0e40\u0e22\u0e32\u0e27\u0e23\u0e32\u0e0a</em><span class="stamp">SKETCH</span>');   // the Thai line is "Yaowarat Road", from the checked list
    const body = el('div', 'body', `<h2>${esc(o.title || '')}</h2><p>${esc(o.text || '')}</p>
      <ol class="open-stops">${r.stops.map((s) => `<li><b>${s.n}</b>${esc(s.short)}</li>`).join('')}</ol>
      <p class="small">${esc(o.score || '')}</p>`);
    const row = el('div', 'btns'); row.append(button(o.button || 'Show me the walk', 'coral', () => { close(); onStart(); toggleMap(true, null, true); })); body.append(row);
    body.append(el('div', 'credit', 'Map data \u00a9 OpenStreetMap contributors. Places and tips from Thailand with Tereza.'));
    c.append(lg, body); show(c, 'title');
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
  let mapInner = null, mapMe = null, mapCap = null, mapSize = [0, 0], mapPins = null, pinSig = null, mapPan = null, mapLine = null, lineSig = null;
  function buildMapDom() {
    const w = h.world(), base = mapCanvas || (mapCanvas = buildMap());
    mapInner = el('div', 'map-inner'); base.className = 'map-base'; mapInner.append(base);
    mapLine = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); mapLine.setAttribute('class', 'map-line'); mapLine.setAttribute('viewBox', `0 0 ${w.W} ${w.H}`); mapLine.setAttribute('preserveAspectRatio', 'none'); mapInner.append(mapLine);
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
  // Pins are rebuilt from what is tappable now: the three stops of the walk (numbered, in order), the detour, and every other place
  // with a marker (small). Stations and piers are scenery: no pin. The walk itself is a dotted line under the pins.
  function syncPins() {
    const w = h.world(), L = h.line ? h.line() : null;
    const sig = h.targets().map((t) => t.id + t.kind + (t.quest ? 'q' : '')).join() + '|' + (L ? L.stops.map((s) => (s.done ? 1 : 0) + (s.next ? 'n' : '')).join('') + (L.goose ? L.goose.state : '') : ''); if (sig === pinSig) return; pinSig = sig;
    mapPins.replaceChildren();
    const add = (cls, html, x, y, name, fn) => { const b = el('button', 'pin ' + cls, html); b.style.left = (x / w.W * 100) + '%'; b.style.top = (y / w.H * 100) + '%'; b.setAttribute('aria-label', name); b._go = fn; b.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() < armed) return; arm(0); (e.detail ? tapPin(e.clientX, e.clientY) || b : b)._go(); }); mapPins.append(b); };   // a key press (detail 0) is the focused pin's
    const go = (id) => () => { toggleMap(false); h.goTo(id); };   // choosing a place puts the map away and sets you walking one leg
    const route = new Set(L ? [...L.stops.map((s) => s.id), L.goose ? L.goose.id : ''] : []);
    for (const t of h.targets()) { if (t.icon === 'shop' || route.has(t.id)) continue; add(t.kind === 'quest' ? 'pin-q' : t.kind === 'closed' ? 'pin-c' + (t.quest ? ' q' : '') : 'pin-s', t.kind === 'closed' ? `<small>${esc(clockOf(t.opensAt))}</small>` : '', t.x, t.y, t.name, go(t.id)); }
    if (L) {
      if (L.goose) add('pin-det' + (L.goose.state === 'soldout' || L.goose.state === 'eaten' ? ' gone' : ''), `<span class="pin-lb">Optional: ${esc(detourLabel({ ...L.goose, placeId: L.goose.id }))}${L.goose.state === 'soldout' ? ' \u00b7 sold out' : ''}</span>`, L.goose.x, L.goose.y, L.goose.name, go(L.goose.id));
      for (const s of L.stops) add('pin-stop' + (s.done ? ' done' : '') + (s.next ? ' next' : ''), `${s.done ? '\u2713' : s.n}<span class="pin-lb">${esc(s.short)}</span>`, s.x, s.y, s.name, go(s.id));
    }
    if (L && lineSig !== sig) { lineSig = sig; const d = (pts) => pts.map((q, k) => (k ? 'L' : 'M') + Math.round(q[0]) + ' ' + Math.round(q[1])).join('');
      mapLine.innerHTML = L.detour.map((pts) => `<path class="ml-det" d="${d(pts)}"/>`).join('') + L.legs.map((l) => `<path class="ml-under" d="${d(l.pts)}"/><path class="ml-leg${l.done ? ' done' : ''}" d="${d(l.pts)}"/>`).join('') + `<circle class="ml-start" cx="${L.start[0]}" cy="${L.start[1]}" r="14"/>`; }
  }
  // a finger on the map goes to the pin whose centre is nearest it (rings overlap neighbours' dots; see nearestPin)
  function tapPin(x, y) { const ps = [...mapPins.children].map((b) => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, b }; }); const hit = nearestPin(ps, x, y, 30); return hit ? hit.b : null; }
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
    // a pin's label never runs off the screen: one that would leave by the left (the goose's sits left of its pin) goes to the
    // other side, and back when there is room again (fix pass 2: at 667 by 375 the goose's ran off the left edge)
    for (const lb of mapPins.querySelectorAll('.pin-lb')) { const pin = lb.parentElement, r = pin.getBoundingClientRect(), wl = lb.offsetWidth;
      const left = pin.classList.contains('pin-det'), flip = left ? r.left - 6 - wl < 6 : r.right + 6 + wl > vw - 6;
      lb.classList.toggle('flip', flip && (left ? r.right + 6 + wl <= vw - 6 : r.left - 6 - wl >= 6)); }
  }
  function toggleMap(force, from, intro) {
    if (open && open !== 'title' && force !== false) return;
    mapOn = force === undefined ? !mapOn : force; if (mapOn) mapPan = null;
    if (mapOn && !mapInner) buildMapDom();
    if (mapOn) { arm(0); mapCap.classList.toggle('intro', !!intro);   // the instruction is what you see first (stranger test); "Close map" is quiet beside it
      mapCap.replaceChildren(el('span', '', intro ? '<b>Tap stop 1 to set off.</b> <small>Three stops, in order. The side branch is optional.</small>' : 'You are the coral dot. Tap a stop to walk the next leg. Drag the map to see more.'));
      mapCap.append(button('Close map', 'quiet', () => toggleMap(false))); }
    mapBox.classList.toggle('on', mapOn); clearInterval(mapTimer); if (mapOn) { pinSig = null; drawMap(); if (intro) fitWalk(); mapTimer = setInterval(drawMap, 120); } if (view) setView(view, {});
  }
  function fitWalk() { // the opening look: the middle of the walk in the middle of the screen
    const L = h.line ? h.line() : null, w = h.world(); if (!L || !mapSize[0]) return; const xs = [L.start[0], ...L.stops.map((s) => s.x)], ys = [L.start[1], ...L.stops.map((s) => s.y)], k = mapSize[0] / w.W;
    mapPan = [innerWidth / 2 - (Math.min(...xs) + Math.max(...xs)) / 2 * k, innerHeight / 2 - (Math.min(...ys) + Math.max(...ys)) / 2 * k]; drawMap();
  }

  // ---------- touch: a floating stick anywhere, a tap to interact ----------
  let st = null;
  const R = 44;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, .veil, .end, .quest, .teach')) return; if (open) return;   // the strip's rows are taps of their own (fix pass 2: the stick took the finger, so a row never got its click)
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
    const tap = st.far < 10 && performance.now() - st.t < 350; st = null; stickEl.style.display = 'none'; if (tap) { if (teachOn) { hideTeach(); return; } if (performance.now() - streetBtnAt < SETTLE) return; h.interact(); }   // with a teach line up, the first tap puts it away (and the walk, held for it, goes on)
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('lostpointercapture', up);
  const drop = () => { st = null; stickEl.style.display = 'none'; };   // a finger-up that never arrives must not leave the player walking
  addEventListener('blur', drop); addEventListener('pagehide', drop); document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); }); addEventListener('touchcancel', drop, true);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());

  const api = {
    setView, toast: showToast, showCard, showVisit, showTitle, toggleMap, showScene, stamped, showWin, loseBeat, after, quest: qh, scored, health, teach, fork,
    resize() { lastKey = ''; if (view) setView(view, {}); if (teachOn) placeTeach(); },
    stick: () => (st && (st.x || st.y) ? { x: st.x, y: st.y } : null),
    blocking: () => open, mapOpen: () => mapOn, replaceLine: placeLine, teachKey: () => (teachOn ? teachKey : null), indoors: () => indoors, teaching: () => teachOn, hideTeach,
    onKey(code) { // keys while a card is up: number keys press buttons, Enter or space the obvious one
      if (code === 'KeyM' && open !== 'title') { toggleMap(); return true; }
      if (code === 'Escape' && mapOn) { toggleMap(false); return true; }
      if (!open) return false;
      const bs = [...veil.querySelectorAll('button:not([disabled]):not(.sp-more)')];   // "More below" only scrolls: never a numbered button
      const mains = open === 'scene' ? [...veil.querySelectorAll('.ch-row > .ch:first-child')] : [];   // the badges number only the main choice of each row
      if (/^(Digit|Numpad)[1-9]$/.test(code) && mains.length) { const b = mains[+code.slice(-1) - 1]; if (b && !b.disabled) b.click(); }
      else if (/^(Digit|Numpad)[1-9]$/.test(code) && bs[+code.slice(-1) - 1]) bs[+code.slice(-1) - 1].click();
      else if ((code === 'Enter' || code === 'Space') && bs.length) (veil.querySelector('button.coral:not([disabled])') || (bs.length === 1 ? bs[0] : null))?.click();   // only an unambiguous button
      else if (code === 'Escape') (bs.find((b) => b.textContent === 'Not now' || b.textContent === 'Keep eating'))?.click();
      return true;
    },
    openPlace(pl) { if (pl.kind === 'mrt' || pl.kind === 'pier') return; const r = h.visit(pl); if (r) { h.signal({ type: 'sfx', sfx: r.kind === 'closed' ? 'nope' : 'card' }); showVisit(r, pl); } },
    showPlainEnd(r) { const c = el('div', 'card'), body = el('div', 'body', `<div class="eyebrow">18:30</div><h2>The day is done</h2><p>${esc(r && r.share || '')}</p>`); c.append(body); show(c, 'end'); },
    nap(n) { fade.style.opacity = 1; setTimeout(() => { fade.style.opacity = 0; showToast(n.text); }, 900); },
    end(result) { h.end(result); },
    signal: (s) => h.signal(s),
    muted: () => mute,
    setMuted(on) { mute = !!on; btns[1].classList.toggle('off', mute); },
  };
  teachSlot();
  addEventListener('keydown', (e) => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (api.onKey(e.code)) e.preventDefault(); });
  return api;
}
