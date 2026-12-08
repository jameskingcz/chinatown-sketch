// Everything the player reads or presses (version 7, phone first): one slim top row, the message band along the bottom edge,
// the floating stick, the cards, the title and the map. DOM over the game canvas, so text is crisp and buttons are real buttons.
// Data shapes follow src/logic/API.md; nothing in here knows the rules.
import { INK, CORAL, GOLD, hex } from '../world/pix.js';
import { CLS } from '../world/raster.js';
import { portrait } from './portraits.js';
import { createQuestHud, nearestPin } from './questhud.js';
import { buildScene } from './scenepanel.js';
import { iconCanvas } from './end/icons.js';
import { scoreFloat, detourLabel, flavourOk, priceOfPurse } from './strip.js';

// Links go to her own article pages and nowhere else. The same strict test as the end screen and src/logic/links.js
// (it used to pass a second domain and anything after a question mark).
const SITE = 'https://thailandwithtereza.com/';
const safeLink = (url) => (typeof url === 'string' && url.startsWith(SITE) && !/[?#]/.test(url) ? url : null);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const link = (url, text) => safeLink(url) ? ` <a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>` : '';

export function createUI(root, stage, h) { // h = handlers from main.js
  let view = null, mute = false, open = null, mapOn = false, indoors = false, toastT = 0, topB = 0, topAt = -1e9;
  // One slim top row (version 7): the mission chip on the left, the time, the score and a short health bar in the middle, Map
  // and sound on the right. Nothing else lives at the top. Messages have one place: the band along the bottom edge.
  const top = el('div', 'top'), nums = el('div', 'nums'), tbtns = el('div', 'tbtns'), band = el('div', 'band'), bandText = el('span'), bandOk = el('button', 'band-ok', 'OK'), stickEl = el('div', 'stick', '<i></i>');
  const veil = el('div', 'veil'), mapBox = el('div', 'mapbox'), fade = el('div', 'fade');
  const rotate = el('div', 'rotate', '<b>Turn your phone sideways to play.</b><small>If nothing happens, switch off rotation lock.</small>');
  band.setAttribute('role', 'status'); bandOk.type = 'button'; band.append(bandText, bandOk);
  const hName = esc(h.healthName ? h.healthName() : 'Health');
  nums.innerHTML = `<span class="n n-clock"><i class="sun"></i><b data-k="clock">15:30</b></span>
    <span class="n n-score" aria-label="Score"><b data-k="score" class="num">10</b><small>/<span data-k="of">100</span></small><i class="n-float" data-k="float"></i></span>
    <span class="n n-health" aria-label="${hName}" title="${hName}"><svg class="hrt" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 20.500C5 15.500 2 12 2 7.800 2 4.800 4.300 2.500 7.200 2.500c1.900 0 3.700 1 4.800 2.700 1.100-1.700 2.900-2.700 4.800-2.700 2.900 0 5.200 2.300 5.200 5.300 0 4.200-3 7.700-10 12.700z"/></svg><span class="hbar"><i data-k="hbar"></i></span><em class="hlow">Low</em><i class="n-float" data-k="hfloat"></i></span>`;
  const K = {}; nums.querySelectorAll('[data-k]').forEach((e) => { K[e.dataset.k] = e; });
  const nHealth = nums.querySelector('.n-health'), nScore = nums.querySelector('.n-score');
  const btns = [['map', 'Map'], ['mute', '♪']].map(([k, html]) => { const b = el('button', 'tbtn tbtn-' + k, `<span>${html}</span>`); b.type = 'button'; b.setAttribute('aria-label', k === 'map' ? 'Map' : 'Sound'); b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); pressed(); if (k === 'map') api.toggleMap(); else { mute = !mute; b.classList.toggle('off', mute); h.signal({ type: 'mute', on: mute }); } }); tbtns.append(b); return b; });
  root.append(mapBox, top, band, stickEl, veil, fade, rotate);
  const clockOf = (m) => (m == null ? '' : String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0'));
  // the mission chip and its itinerary, the markers, the one pointer and the prompt (questhud.js).
  // A tap on the street itself (stop the walk, or the prompt's action) is not taken within the settle time of a button press
  // on the street (a marker, the pointer, the chip, the prompt, Dash): a double tap on "Walk on" must not stop the walk it started.
  let streetBtnAt = -1e9; const pressed = () => { streetBtnAt = performance.now(); };
  const qh = createQuestHud(root, { el, esc, clock: clockOf, topRow: () => top, money: () => (view ? view.money : null), onGo: (id) => { pressed(); if (!open) h.goTo(id); }, onPrompt: () => { pressed(); h.interact(); }, onAlt: () => { pressed(); if (h.dash) h.dash(); }, onTry: pressed,
    onPromptChange: (on) => { if (on && lineOn && lineKind === 'flavour') lineDone(); } });   // a flavour line never stays while a prompt is up
  top.append(qh.chip, nums, tbtns);
  const later = [];   // things that wait until nothing covers the street (a tick on the chip, the quest-done card, the end)
  const flush = () => { while (later.length && !open) later.shift()(); };
  const after = (fn) => { later.push(fn); flush(); };

  // ---------- the top row ----------
  let lastKey = '';
  const bump = (e) => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
  function setView(v) {
    view = v; qh.setView(v);
    const sc = v.score || { total: v.memories || 0, of: 100 }, late = !!v.late && !(v.quest && v.quest.outcome === 'won');
    const key = [v.clock, sc.total, v.health, v.healthLow, late, v.minute >= 17 * 60 + 50].join('|');
    if (key !== lastKey) {
      lastKey = key; K.clock.textContent = v.clock; nums.querySelector('.sun').classList.toggle('moon', v.minute >= 17 * 60 + 50);
      nums.classList.toggle('late', late);                                                                   // the clock turns red; the words are in the itinerary
      if (shown === null) { shown = sc.total; K.score.textContent = sc.total; }
      K.of.textContent = sc.of || 100;
      K.hbar.style.width = Math.max(0, Math.min(100, v.health == null ? 100 : v.health)) + '%';                // a plain bar, no number: the rules round it
      nHealth.classList.toggle('low', !!v.healthLow);
    }
    if (shown !== null && sc.total !== shown && !open && !later.length) floatNow();   // a change nobody announced still floats: the number never moves without its float
    btns[0].classList.toggle('active', mapOn);
    // Low health is impossible to miss (version 7): the bar pulses red with "Low" beside it, and the rules' own line (shade,
    // water or a seat) comes back in the band every LOW_AGAIN_MS while the bar is still low and nothing else is being said.
    if (v.healthLow && lowText && !open && !lineOn && !teachOn && !mapOn && v.phase === 'playing' && performance.now() - lowAt > LOW_AGAIN_MS) { lowAt = performance.now(); putLine(lowText, 5000, 'low'); }
  }

  // ---------- the message band ----------
  // One message at a time, in one fixed band along the bottom edge: one line where it fits, two at most in smaller type. It
  // never sits on the play area: the walker, the prompt and the pointer are all above it (ui.css). A line that arrives while a
  // card or a close-up is up waits, and is shown when the panel shuts; one that comes while another is up waits its turn (and
  // is dropped if it has gone stale); an urgent one (the horn, a hit, low health) takes the place at once.
  // Flavour lines (the sun on your neck) are rarer: once each per day, never with a prompt up, never two within 8 seconds.
  const lines = [], said = new Set(), LOW_AGAIN_MS = 14000; let lineOn = false, lineKind = '', flavourAt = -1e9, lowText = '', lowAt = 0;
  function showToast(text, hold, urgent, kind) { if (!text) return;
    if (kind === 'flavour') { const now = performance.now(); if (open || !flavourOk(text, { said, lastAt: flavourAt, now, prompt: qh.promptOn(), busy: lineOn || teachOn || lines.length > 0 })) return; said.add(text); flavourAt = now; }
    if (open && open !== 'title') { after(() => showToast(text, hold, urgent, kind)); return; }
    if ((lineOn || teachOn) && !urgent) { if (bandText.textContent !== text && !lines.some((l) => l.text === text)) lines.push({ text, hold, kind, at: performance.now() }); return; }
    if (urgent && teachOn) hideTeach(true);
    putLine(text, hold, kind || (urgent ? 'urgent' : '')); }
  function putLine(text, hold, kind) { lineKind = kind || ''; setBand(text, lineKind); lineOn = true; clearTimeout(toastT); toastT = setTimeout(lineDone, hold || Math.min(6000, 1800 + text.length * 45)); }
  function setBand(text, kind) { bandText.textContent = text; band.className = 'band on' + (kind ? ' k-' + kind : ''); if (bandText.offsetHeight > 26) band.classList.add('two'); }   // more than one line: smaller type, two lines at most
  function lineDone() { band.classList.remove('on'); lineOn = false; clearTimeout(toastT); toastT = setTimeout(nextLine, 300); }
  function nextLine() { if (lineOn || teachOn || (open && open !== 'title')) return; while (lines.length && performance.now() - lines[0].at > 15000) lines.shift(); const l = lines.shift(); if (l) putLine(l.text, l.hold, l.kind); }

  // ---------- cards ----------
  // The settle rule (v6 review): no button in a panel, card or the map takes a tap until the panel has finished appearing
  // and about 400 ms have passed, and every press (and every new beat or result) starts that wait again. An early or double
  // tap can never land on "Push on", "Dash" or a choice it was not aimed at.
  const SETTLE = 400; let armed = 0;
  const arm = (appear) => { armed = performance.now() + (appear || 0) + SETTLE; };
  const unhook = () => { for (const n of veil.children) if (n._dispose) n._dispose(); };
  function show(node, kind) { hideTeach(); unhook(); veil.replaceChildren(node); veil.classList.add('on'); open = kind; arm(kind === 'scene' ? 320 : 0); if (kind !== 'title' && lineOn) { const t = bandText.textContent, lk = lineKind; band.classList.remove('on'); lineOn = false; clearTimeout(toastT); if (lk !== 'flavour') after(() => showToast(t, null, false, lk)); } if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
  function close() { unhook(); veil.classList.remove('on', 'scene'); veil.replaceChildren(); open = null; indoors = false; flush(); nextLine(); }
  // ---------- the close-up scene (scenepanel.js) ----------
  function showScene(sv, origin) {
    if (!sv) return; if (mapOn) toggleMap(false);
    let sum = 0;
    const panel = buildScene(sv, { el, esc, link, quoteBox, tipBox, button, origin, clock: clockOf, safeLink, teach: teachLine, healthName: () => (h.healthName ? h.healthName() : 'Health'), armed: () => { if (performance.now() < armed) return false; arm(0); return true; }, rearm: () => { if (performance.now() + SETTLE > armed) arm(0); },
      choose: (i, o) => { const r = h.sceneChoose(i, o); if (r && r.score) sum += r.score; return r; }, scene: () => h.sceneNow(), view: () => view, signal: (x) => h.signal(x), close: (r) => { close(); if (sum) scored(sum, sv.name); h.sceneClosed(r); } });   // the float first, with its reason
    panel.node._dispose = panel.dispose; show(panel.node, 'scene'); veil.classList.add('scene');
  }
  // A stop was ticked: the chip jumps and the band says so, once the street is in view again (no stamp over the walker).
  function stamped(hp) {
    if (!hp.quest) return;                                                            // only the walk's three stops are ticked on this screen
    after(() => { qh.stampBox(hp.square); h.signal({ type: 'sfx', sfx: 'star' }); showToast(`✓ ${hp.short || ''} · ${hp.done} of ${hp.of}`, 3200, false, 'tick'); });
  }
  // ---------- the score and the bar: what moved them, at the moment it happens ----------
  // The reasons are the screen's own few words (listed in FLAGGED.md for Naya); the numbers are the rules'.
  const WHY = { sun: 'sun', standing: 'standing in the sun', thirst: 'thirst', shade: 'shade', water: 'water', sit: 'a sit-down', food: 'food', knock: 'a knock', hit: 'a tuk-tuk', five: 'five o\u2019clock',
    cat: 'a cat', tour_group: 'a tour group', phone_zombie: 'a phone zombie', influencer: 'an influencer', twenty_years: 'a long story', trouser_seller: 'trousers', tank_top: 'a chat', pigeon: 'pigeons' };   // street bumps (v6 review): their few words are in FLAGGED.md
  let floatT = 0;
  // The number on the pill moves only together with its float, and the float is the change in the number since it last moved
  // (stranger test: 10, then "+27", then 35). Whatever else moved it in between is in the same float.
  // The reason waits up to a second for the number it explains (the rules' view may arrive just after the news).
  let shown = null, why = null, whyAt = 0;
  function scored(change, w) { // "+5 \u00b7 hot bowl" floating up into the score
    if (!change) return; const reason = WHY[w] !== undefined ? WHY[w] : (w || ''); after(() => { why = reason; whyAt = performance.now(); floatNow(); });
  }
  const nfloat = (e, text, up) => { e.textContent = text; e.className = 'n-float ' + (up ? 'up' : 'down'); void e.offsetWidth; e.classList.add('go'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('go'), 2400); };
  function floatNow() {
    const sc = (view && view.score) || null; if (!sc || shown === null) return; const change = sc.total - shown; if (!change) return;
    const reason = why !== null && performance.now() - whyAt < 1000 ? why : ''; why = null;
    shown = sc.total; K.score.textContent = sc.total; bump(nScore);
    nfloat(K.float, scoreFloat(change, reason), change > 0);   // small, just under its number in the top row
  }
  function health(hp) { // what moved the bar: the change floats small under the bar; the rules' line for it goes to the band
    nHealth.classList.remove('knock', 'heal'); void nHealth.offsetWidth; nHealth.classList.add(hp.change < 0 ? 'knock' : 'heal');
    if (hp.change) nfloat(K.hfloat, scoreFloat(hp.change, WHY[hp.why] !== undefined ? WHY[hp.why] : ''), hp.change > 0);
    if (!hp.text) return;
    if (hp.low) { lowText = hp.text; lowAt = performance.now(); showToast(hp.text, 7000, true, 'low'); return; }   // low health: at once, in red, and again while it lasts (setView)
    showToast(hp.text, Math.min(7000, 2600 + hp.text.length * 50), false, FLAVOUR[hp.why] ? 'flavour' : '');
  }
  const FLAVOUR = { sun: 1, standing: 1, thirst: 1, shade: 1 };   // the street's own small talk: rare (see the band)
  // The three teach-in-play lines and the risky one (game.guide.teach): each shown once, when it first matters.
  const taught = new Set();
  function teachLine(key) { if (taught.has(key)) return null; const g = h.guide ? h.guide() : null, t = g && g.teach && g.teach[key]; if (!t) return null; taught.add(key); return t; }
  // On the street a teach line uses the band too (gold, with OK). While it is up the clock and the bar wait (the world passes
  // paused), a tap anywhere puts it away, and it goes on its own after TEACH_MS. Moving by hand also puts it away: you have read it.
  const TEACH_MS = 9000; let teachOn = false, teachT = 0, teachKey = null;
  const hideTeach = (quiet) => { if (!teachOn) return; teachOn = false; clearTimeout(teachT); band.classList.remove('on'); if (!quiet) setTimeout(nextLine, 200); };
  band.addEventListener('pointerdown', (e) => { if (!teachOn) return; e.stopPropagation(); e.preventDefault(); pressed(); hideTeach(); });
  function teach(key) { const t = teachLine(key); if (!t) return; if (lineOn) { lineOn = false; clearTimeout(toastT); }   // one message at a time: the teach line takes the band
    teachKey = key; setBand(t, 'teach'); teachOn = true; clearTimeout(teachT); teachT = setTimeout(hideTeach, TEACH_MS); }
  function fork(d) { showToast('Optional: ' + detourLabel(d) + (d.reachable === true && d.state !== 'soldout' ? ' \u00b7 still time' : d.state === 'soldout' ? ' \u00b7 sold out' : d.reachable === false ? ' \u00b7 too late now' : ''), 6000); }   // after stop 2: the side branch and what it is for (the rules' own note)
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
    if (e.time_min) out.push(`<span>${e.time_min} min</span>`);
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
        const why = !d.canAfford ? 'Not enough baht' : !d.fits ? (d.fitsShared ? 'Too full: split it' : 'Too full') : d.line;
        const b = el('button', 'btn dish', `<b>${esc(d.name)}<small>${esc(why || '')}</small></b><i>${d.priceIsReal ? '\u2713 ' : ''}${esc(priceOfPurse(d.price, view ? view.money : null))}</i>`);   // the price beside the purse; the tick is a price from Tereza's guide
        if (!d.canAfford || (!d.fits && !d.fitsShared)) b.disabled = true;
        b.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() < armed) return; arm(0); const res = h.eat(pl.id, d.id, { share: !d.fits && d.fitsShared }) || {}; h.signal({ type: 'sfx', sfx: res.sfx || (res.ok ? 'eat' : 'nope') });
          body.innerHTML = `<div class="eyebrow">${res.ok ? 'Eaten' : 'Not this time'}</div><h2>${esc(d.name)}</h2><p>${esc(res.text || '')}</p>${fxRow(res.effects)}`;
          carryOn(body, () => { h.fx(res.effects); if (res.card) showCard(res.card); }); });
        row.append(b);
      }
      if ((r.dishes || []).some((d) => d.priceIsReal)) body.append(el('p', 'small', '\u2713 price from Tereza\u2019s guide'));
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
    const row = el('div', 'btns'); row.append(button(o.button || 'Show me the walk', 'coral', () => { close(); onStart(); introDue = true; toggleMap(true, null, true); })); body.append(row);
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
  // Version 7: the map is for orientation. It opens with the whole walk fitted to the screen (the line, the three stops, the
  // detour), "you are here" large and pulsing, one line of caption, and Close always in view. Nothing to drag, nothing else
  // pinned. A tap on a stop walks the next leg and shuts the map.
  let mapInner = null, mapMe = null, mapCap = null, mapPins = null, pinSig = null, mapLine = null, lineSig = null, mapBox2 = null;
  function buildMapDom() {
    const w = h.world(), base = mapCanvas || (mapCanvas = buildMap());
    mapInner = el('div', 'map-inner'); base.className = 'map-base'; mapInner.append(base);
    mapLine = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); mapLine.setAttribute('class', 'map-line'); mapLine.setAttribute('viewBox', `0 0 ${w.W} ${w.H}`); mapLine.setAttribute('preserveAspectRatio', 'none'); mapInner.append(mapLine);
    mapPins = el('div', 'map-pins'); mapInner.append(mapPins);
    mapMe = el('div', 'me', '<b>You are here</b>'); mapInner.append(mapMe);
    mapInner.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) e.stopPropagation(); });   // a finger on the map is not the stick
    mapCap = el('div', 'map-cap');
    mapBox.append(mapInner, mapCap, el('div', 'credit', '© OpenStreetMap contributors'));
  }
  // Pins: the three stops of the walk (numbered, in order) and the detour. The walk itself is a dotted line under them.
  function syncPins() {
    const w = h.world(), L = h.line ? h.line() : null;
    const sig = L ? L.stops.map((s) => (s.done ? 1 : 0) + (s.missed ? 'm' : '') + (s.next ? 'n' : '')).join('') + (L.goose ? L.goose.state : '') : ''; if (sig === pinSig) return; pinSig = sig;
    mapPins.replaceChildren(); if (!L) return;
    const add = (cls, html, x, y, name, fn) => { const b = el('button', 'pin ' + cls, html); b.style.left = (x / w.W * 100) + '%'; b.style.top = (y / w.H * 100) + '%'; b.setAttribute('aria-label', name); b._go = fn; b.addEventListener('click', (e) => { e.stopPropagation(); if (performance.now() < armed) return; arm(0); (e.detail ? tapPin(e.clientX, e.clientY) || b : b)._go(); }); mapPins.append(b); };   // a key press (detail 0) is the focused pin's
    const go = (id) => () => { toggleMap(false); h.goTo(id); };   // choosing a place puts the map away and sets you walking one leg
    if (L.goose) add('pin-det' + (L.goose.state === 'soldout' || L.goose.state === 'eaten' ? ' gone' : ''), `<span class="pin-lb">Optional: ${esc(detourLabel({ ...L.goose, placeId: L.goose.id }))}${L.goose.state === 'soldout' ? ' · sold out' : ''}</span>`, L.goose.x, L.goose.y, L.goose.name, go(L.goose.id));
    for (const s of L.stops) add('pin-stop' + (s.done ? ' done' : '') + (s.missed ? ' missed' : '') + (s.next ? ' next' : ''), `${s.done ? '✓' : s.n}<span class="pin-lb">${esc(s.short)}</span>`, s.x, s.y, s.name, go(s.id));
    if (lineSig !== sig) { lineSig = sig; const d = (pts) => pts.map((q, k) => (k ? 'L' : 'M') + Math.round(q[0]) + ' ' + Math.round(q[1])).join('');
      mapLine.innerHTML = L.detour.map((pts) => `<path class="ml-det" d="${d(pts)}"/>`).join('') + L.legs.map((l) => `<path class="ml-under" d="${d(l.pts)}"/><path class="ml-leg${l.done || l.missed ? ' done' : ''}" d="${d(l.pts)}"/>`).join('') + `<circle class="ml-start" cx="${L.start[0]}" cy="${L.start[1]}" r="14"/>`; }
    const xs = [L.start[0]], ys = [L.start[1]]; for (const l of [...L.legs.map((q) => q.pts), ...L.detour]) for (const q of l) { xs.push(q[0]); ys.push(q[1]); } for (const q of [...L.stops, ...(L.goose ? [L.goose] : [])]) { xs.push(q.x); ys.push(q.y); }
    mapBox2 = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  // a finger on the map goes to the pin whose centre is nearest it (rings overlap neighbours' dots; see nearestPin)
  function tapPin(x, y) { const ps = [...mapPins.children].map((b) => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, b }; }); const hit = nearestPin(ps, x, y, 30); return hit ? hit.b : null; }
  function drawMap() {
    if (!mapOn || !mapInner) return; syncPins(); const w = h.world(), me = h.player(), vw = root.clientWidth || innerWidth, vh = root.clientHeight || innerHeight;
    const tr = top.getBoundingClientRect(), cr = mapCap.getBoundingClientRect(), areaL = tr.left, areaR = tr.right, areaT = Math.max(tr.bottom, cr.bottom) + 6, areaB = vh - Math.max(6, parseFloat(getComputedStyle(root).getPropertyValue('--sab')) || 0);
    // the walk and you, with room round them for the pins and their labels (the labels sit to the right of a stop, to the left of the detour)
    const bb = mapBox2 || [0, 0, w.W, w.H], x0 = Math.min(bb[0], me.x), y0 = Math.min(bb[1], me.y), x1 = Math.max(bb[2], me.x), y1 = Math.max(bb[3], me.y);
    const padL = 110, padR = Math.min(150, (areaR - areaL) * 0.26), padY = 22;
    const k = Math.max(0.05, Math.min((areaR - areaL - padL - padR) / Math.max(1, x1 - x0), (areaB - areaT - padY * 2) / Math.max(1, y1 - y0)));
    mapInner.style.width = (w.W * k) + 'px'; mapInner.style.height = (w.H * k) + 'px';
    const tx = areaL + padL + (areaR - areaL - padL - padR - (x1 - x0) * k) / 2 - x0 * k, ty = areaT + padY + (areaB - areaT - padY * 2 - (y1 - y0) * k) / 2 - y0 * k;
    mapInner.style.transform = `translate(${Math.round(tx)}px, ${Math.round(ty)}px)`;
    mapMe.style.left = (me.x / w.W * 100) + '%'; mapMe.style.top = (me.y / w.H * 100) + '%';
    // a pin's label never runs off the screen or under the caption: it goes to the side with room
    for (const lb of mapPins.querySelectorAll('.pin-lb')) { const pin = lb.parentElement, r = pin.getBoundingClientRect(), wl = lb.offsetWidth;
      const left = pin.classList.contains('pin-det'), flip = left ? r.left - 6 - wl < areaL : r.right + 6 + wl > areaR;
      lb.classList.toggle('flip', flip && (left ? r.right + 6 + wl <= areaR : r.left - 6 - wl >= areaL)); }
    const mr = mapMe.getBoundingClientRect(); mapMe.classList.toggle('flip', mr.left - 110 < areaL);   // "You are here" keeps on the screen too
  }
  let introDue = false;   // the itinerary opens by itself once, when the first map shuts: straight after the opening
  function toggleMap(force, from, intro) {
    if (open && open !== 'title' && force !== false) return;
    mapOn = force === undefined ? !mapOn : force;
    if (mapOn && !mapInner) buildMapDom();
    if (mapOn) { arm(0); qh.closeItin(); mapCap.classList.toggle('intro', !!intro);   // the instruction is what you see first (stranger test); "Close map" is quiet beside it
      mapCap.replaceChildren(el('span', '', intro ? '<b>Tap stop 1 to set off.</b>' : 'Tap a stop to walk the next leg.'));
      mapCap.append(button('Close map', 'quiet', () => toggleMap(false))); }
    if (!mapOn && introDue) { introDue = false; qh.openItin(7000); }
    mapBox.classList.toggle('on', mapOn); clearInterval(mapTimer); if (mapOn) { pinSig = null; drawMap(); mapTimer = setInterval(drawMap, 160); } if (view) setView(view);
  }

  // ---------- touch: a floating stick anywhere, a tap to interact ----------
  let st = null;
  const R = 44;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, .veil, .end, .itin, .band.k-teach')) return; if (open) return;   // the strip's rows are taps of their own (fix pass 2: the stick took the finger, so a row never got its click)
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
    const tap = st.far < 10 && performance.now() - st.t < 350; st = null; stickEl.style.display = 'none'; if (tap) { if (qh.justShut()) return; if (teachOn) { hideTeach(); return; } if (performance.now() - streetBtnAt < SETTLE) return; h.interact(); }   // the tap that shut the itinerary does nothing else   // with a teach line up, the first tap puts it away (and the walk, held for it, goes on)
  };
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up); stage.addEventListener('lostpointercapture', up);
  const drop = () => { st = null; stickEl.style.display = 'none'; };   // a finger-up that never arrives must not leave the player walking
  addEventListener('blur', drop); addEventListener('pagehide', drop); document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); }); addEventListener('touchcancel', drop, true);
  stage.addEventListener('contextmenu', (e) => e.preventDefault());
  for (const g of ['gesturestart', 'gesturechange']) document.addEventListener(g, (e) => e.preventDefault(), { passive: false });   // Safari ignores user-scalable=no: a pinch must not zoom the page

  const api = {
    setView, toast: showToast, showCard, showVisit, showTitle, toggleMap, showScene, stamped, showWin, loseBeat, after, quest: qh, scored, health, teach, fork,
    resize() { lastKey = ''; topAt = -1e9; if (view) setView(view); },
    topEdge() { const n = performance.now(); if (n - topAt > 500) { topAt = n; topB = top.getBoundingClientRect().bottom; } return topB; },   // the top row's bottom edge (CSS px): world labels never draw under it
    stick: () => (st && (st.x || st.y) ? { x: st.x, y: st.y } : null),
    blocking: () => open, mapOpen: () => mapOn, teachKey: () => (teachOn ? teachKey : null), indoors: () => indoors, teaching: () => teachOn, hideTeach,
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
  addEventListener('keydown', (e) => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (api.onKey(e.code)) e.preventDefault(); });
  return api;
}
