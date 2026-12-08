// The close-up: one panel for every scene. A big drawing on the left with whoever is there, the beat on the right:
// what is going on, two or three big choices with their price shown first, then what happened, the tip, and on.
// Shapes follow src/logic/API.md ("Quest loop"): SceneView, Beat, Choice, SceneResult. All words come from the rules.
import { drawBackdrop, actorFor, youFace } from './backdrops.js';
import { iconCanvas } from './end/icons.js';
import { priceOfPurse } from './strip.js';

const WARN = '<svg viewBox="0 0 20 18" class="warn" role="img" aria-label="Risky"><path d="M10 1.500 19 16.500H1z"/><path d="M10 6.500v5M10 13.800v.6" class="w2"/></svg>';
const signed = (n) => (n > 0 ? '+' : '\u2212') + Math.abs(n);

// ctx: { el, esc, link, quoteBox, tipBox, choose(i, opts), scene(), view(), close(result), signal(s), origin: [x, y] | null }
export function buildScene(sv, ctx) {
  const { el, esc } = ctx, v0 = ctx.view() || {}, night = !!v0.neon || v0.minute >= 17 * 60 + 30;
  const root = el('div', 'sp'), pic = el('div', 'sp-pic'), body = el('div', 'sp-body'), slot = el('div', 'sp-actor'), stamp = el('div', 'sp-stamp'), fx = el('div', 'sp-fx');
  if (ctx.origin) root.style.transformOrigin = `${ctx.origin[0]}px ${ctx.origin[1]}px`;
  pic.append(drawBackdrop(sv.backdrop, { name: sv.name, portrait: sv.portrait, night }), slot, fx, stamp);
  const head = el('div', 'sp-head', `<div class="sp-name"><div class="eyebrow">${sv.of > 1 ? '<span class="dots"></span>' : ''}</div><h2>${esc(sv.name)}</h2></div><div class="sp-out"></div>`), content = el('div', 'sp-content');
  // The way out never scrolls away: "Not now" sits beside the name under the picture, "Next" and "Back to the street" at the foot of
  // the words. Only the words and choices scroll, and a "More below" tab says so while there is more.
  const out = head.querySelector('.sp-out'), scroll = el('div', 'sp-scroll'), foot = el('div', 'sp-foot'), more = el('button', 'sp-more', 'More below <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v13M6 12l6 6 6-6" fill="none"/></svg>');
  more.type = 'button'; scroll.append(content, more);
  const cue = () => scroll.classList.toggle('more', content.scrollHeight - content.clientHeight - content.scrollTop > 10);
  content.addEventListener('scroll', cue, { passive: true });
  more.addEventListener('click', (e) => { e.stopPropagation(); content.scrollBy({ top: Math.max(80, content.clientHeight * 0.7), behavior: 'smooth' }); });
  // watch the box and each thing in it (a late font or a wrapped line changes the words' height, not the box's); let go when the panel shuts
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(cue) : null;
  const watch = () => { if (!ro) return; ro.disconnect(); ro.observe(content); for (const c of content.children) ro.observe(c); };
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) document.fonts.ready.then(cue, () => {});
  const settle = () => { if (ctx.rearm) ctx.rearm(); content.scrollTop = 0; watch(); cue();   // a new beat or result: its buttons wait to settle (v6 review)
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(cue); setTimeout(cue, 400); };
  const left = el('div', 'sp-left'); left.append(pic, head); body.append(scroll, foot); root.append(left, body);
  let actor = null, actorKey, last = null;
  function setActor(key) { if (key === actorKey) return; actorKey = key; actor = actorFor(key, null); slot.className = 'sp-actor ' + actor.cls; slot.replaceChildren(actor.el); }
  function swap(canvas) { if (canvas) slot.replaceChildren(canvas); }
  function react(cls) { slot.classList.remove('hop', 'hit', 'pass', 'dash'); void slot.offsetWidth; slot.classList.add(cls); }
  function dots(step, of) { const d = head.querySelector('.dots'); if (d) d.innerHTML = Array.from({ length: of }, (_, i) => `<i class="${i < step ? 'on' : ''}"></i>`).join(''); }
  const hname = (ctx.healthName && ctx.healthName()) || 'Health';
  const objectives = () => ((ctx.view() || {}).quest || {}).objectives || [];
  const squares = () => (((ctx.view() || {}).bingo || {}).squares) || [];
  const shortOf = (id) => { const o = objectives().find((q) => q.square === id); if (o) return o.short; const s = squares().find((q) => q.id === id); return s ? (s.short || s.label) : id; };

  function priceChips(ch, p) {
    const out = [];
    if (p.time_min) out.push(`<i>${p.time_min} min</i>`);
    if (p.money_baht) out.push(`<i class="baht">${ch.priceIsReal ? '✓ ' : ''}${esc(priceOfPurse(p.money_baht, (ctx.view() || {}).money))}</i>`);   // the price beside the purse ("฿80 of ฿1,420"): money is limited, and this is how much is left. The tick: a price from Tereza's guide (explained once in the notebook block)
    if (p.stomach) out.push(`<i class="tum"><b style="--f:${Math.min(100, Math.round(p.stomach))}%"></b>fills ${Math.round(p.stomach)}% of tummy</i>`);   // room used, not a reward (stranger test; FLAGGED.md)
    return out.join('');
  }
  function choiceRow(ch, i) {
    const wrap = el('div', 'ch-row'), opens = objectives().filter((o) => !o.done).map((o) => o.square);
    const ticks = ch.quest ? (ch.stamps || []).filter((s) => opens.includes(s)) : [];   // only the walk's own boxes are shown (the bingo card is off the screen)
    // a button that looks like one: the action first (the dish), then what it costs and ticks, then the joke line, and an arrow
    // Draw: the label, then the rules' one line of what it gets you and costs ("shows"), then the one warning ("hint") on a risky or
    // day-ending choice. No words are added here. Older scenes have no "shows": they keep their price chips. Baht stays on the button.
    const p = ch.price || {}, chips = ch.shows ? (p.money_baht ? priceChips(ch, { money_baht: p.money_baht }) : '') : priceChips(ch, p);
    const b = el('button', 'ch' + (ch.quest ? ' gold' : '') + (ch.risk ? ' risky' : '') + (ch.endsDay ? ' danger' : ''),
      `<span class="ch-l">${esc(ch.label)}${ch.risk || ch.endsDay ? WARN : ''}</span>
       ${ch.shows ? `<span class="ch-shows">${esc(ch.shows)}</span>` : ''}${ch.hint ? `<span class="ch-hint">${esc(ch.hint)}</span>` : ''}
       <span class="ch-p">${chips}${ticks.map((s) => `<i class="tick">✓ ${esc(shortOf(s))}</i>`).join('')}</span>${ch.disabled && ch.why ? `<span class="ch-why">${esc(ch.why)}</span>` : ch.line ? `<span class="ch-line">${esc(ch.line)}</span>` : ''}${ch.disabled ? '' : '<span class="ch-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h12M12 6l6 6-6 6" fill="none"/></svg></span>'}`);
    if (ch.disabled) b.disabled = true;
    b.addEventListener('click', (e) => { e.stopPropagation(); if ((ch.risk || ch.endsDay) && performance.now() < riskyAt) return; if (!ctx.armed()) return; pick(i, false); });   // a risky or day-ending choice waits longer (v6 review should-fix 7)
    wrap.append(b);
    if (ch.share && !ch.share.disabled) { // her tip: share a dish. Half the price, half the room
      const s = el('button', 'ch share' + (ticks.length ? ' gold' : ''), `<span class="ch-l">Split it</span><span class="ch-p">${priceChips(ch, { money_baht: (ch.share.price || {}).money_baht, stomach: (ch.share.price || {}).stomach })}${ticks.map((q) => `<i class="tick">✓ ${esc(shortOf(q))}</i>`).join('')}</span>`);   // it ticks the stop too: say so (stranger test)
      s.addEventListener('click', (e) => { e.stopPropagation(); if (!ctx.armed()) return; pick(i, true); }); wrap.append(s);
    }
    return wrap;
  }
  // Tereza's notebook: her quote and a link to her article, under the choices on every beat of a place's scene. A photo box is drawn
  // only if the build supplies a bundled photo (none does). The link passes the same strict test as the end screen (her site only).
  const TICK = '\u2713 price from Tereza\u2019s guide';
  function notebook(ticked) {
    const n = (ctx.scene() || sv).notebook; if (!n || !n.quote) return ticked ? el('p', 'small nb-tick', esc(TICK)) : null;
    const box = el('div', 'nb'), url = ctx.safeLink ? ctx.safeLink(n.url) : null, photo = typeof n.photo === 'string' && !/^[a-z][a-z0-9+.-]*:|^\/\//i.test(n.photo) ? n.photo : null;
    box.innerHTML = `<b class="nb-t">${esc(n.title || '')}</b>${photo ? `<img class="nb-photo" alt="" src="${esc(photo)}">` : ''}<blockquote>\u201c${esc(n.quote)}\u201d</blockquote>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(n.link || '')}</a>` : ''}${ticked ? `<small class="nb-tick">${esc(TICK)}</small>` : ''}`;
    return box;
  }
  // A risky or day-ending choice ("Dash for it", "Push on") takes no tap until 1.2 s after its beat appeared: a finger that set off
  // for "Wait" while the panel was still zooming in must not land on the risky one below it (seen in the eager scripted walk).
  let riskyAt = 0;
  function showBeat() {
    riskyAt = (typeof performance !== 'undefined' ? performance.now() : 0) + 1200;
    const s = ctx.scene() || sv, beat = s.beat; dots(s.step, s.of);
    if (!beat) return showResult(s.result || last, true);
    setActor(beat.portrait || sv.portrait); slot.classList.remove('hop', 'hit', 'pass', 'dash'); if (actor.you) swap(youFace());
    content.className = 'sp-content beat'; content.innerHTML = `${beat.title && beat.title !== sv.name ? `<h3>${esc(beat.title)}</h3>` : ''}<p>${esc(beat.text || '')}</p>`;
    const risky = (beat.choices || []).some((c) => c.risk), tl = ctx.teach ? ((beat.kind === 'menu' && ctx.teach('bowl')) || (risky && ctx.teach('risky'))) : null;   // taught once, when it first matters
    if (tl) content.append(el('p', 'sp-teach', esc(tl)));
    const list = el('div', 'ch-list'); (beat.choices || []).forEach((ch, i) => list.append(choiceRow(ch, i))); content.append(list);
    const nb = notebook((beat.choices || []).some((c) => c.priceIsReal && c.price && c.price.money_baht)); if (nb) content.append(nb);
    if (beat.kind === 'closed' && beat.opensAt != null) content.append(el('p', 'sp-opens', `<span class="shut"></span>${esc(ctx.clock(beat.opensAt))}`));
    for (const n of [beat.hoursNote]) if (n) content.append(el('p', 'small', esc(n)));
    out.replaceChildren(); foot.replaceChildren();
    if ((beat.choices || []).length) out.append(ctx.button('Not now', 'quiet', () => ctx.close(last)));   // a quiet way out, never the biggest thing on the panel, always in the same place
    else foot.append(ctx.button('Back to the street', 'coral', () => ctx.close(last)));
    settle();
  }
  function pick(i, share) {
    const r = ctx.choose(i, { share }); if (!r) return;
    last = r; if (r.sfx) ctx.signal({ type: 'sfx', sfx: r.sfx });
    showResult(r, false);
  }
  function showResult(r, bare) {
    out.replaceChildren();
    if (!r) { content.innerHTML = ''; foot.replaceChildren(ctx.button('Back to the street', 'coral', () => ctx.close(last))); settle(); return; }
    const e = r.effects || {}, chips = []; let k = 0; const chip = (cls, html) => chips.push(`<span class="${cls}" style="--i:${k++}">${html}</span>`);
    if (typeof r.score === 'number' && r.score) chip(r.score > 0 ? 'good score' : 'bad score', `${signed(r.score)} <small>score</small>`);   // the true change in the total, from the rules
    for (const s of r.quest || []) chip('tick', `✓ ${esc(shortOf(s))}`);
    if (e.health) chip(e.health > 0 ? 'good' : 'bad', `${signed(e.health)} ${esc(hname.toLowerCase())}`);
    if (r.souvenir) chip('souv', `<b data-ico="${esc(r.souvenir.id)}"></b>${esc(r.souvenir.name)}`);
    if (e.money_baht) chip(e.money_baht > 0 ? 'good' : '', `${e.money_baht > 0 ? '+' : '−'}฿${Math.abs(e.money_baht)}`);
    if (e.time_min) chip('', `${e.time_min} min`);
    content.className = 'sp-content result';
    content.innerHTML = `<p class="punch">${esc(r.text || '')}</p>${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}${ctx.tipBox(r.tip)}`;
    const nb = notebook(); if (nb) content.append(nb);
    content.querySelectorAll('[data-ico]').forEach((b) => b.append(iconCanvas(b.dataset.ico, 22)));
    foot.replaceChildren(r.more && !r.ended ? ctx.button('Next', 'coral', showBeat) : ctx.button('Back to the street', 'coral', () => ctx.close(r)));
    settle();
    if (bare) return;
    // the picture answers: a stamp lands, the character jumps or flinches, the tuk-tuk goes past
    const bad = (e.health || 0) <= -15 || r.went === 'badly' || !!r.ended, good = !bad && ((r.quest || []).length || r.score > 0 || e.health > 0 || r.souvenir);
    if ((r.quest || []).length) { stamp.innerHTML = `<b>✓</b><span>${esc(shortOf(r.quest[0]))}</span>`; stamp.classList.remove('go'); void stamp.offsetWidth; stamp.classList.add('go'); }
    if (bad) { pic.classList.remove('shake'); void pic.offsetWidth; pic.classList.add('shake'); }
    if (actorKey === 'tuk_tuk_driver') { react(bad ? 'dash' : 'pass'); if (bad) fling('flip_flop'); }
    else { if (actor.you) swap(youFace(bad ? 'bad' : good ? 'good' : null)); if (bad && actor.alt) swap(actor.alt()); react(bad ? 'hit' : 'hop'); }
    if (bad && actorKey === 'monitor_lizard' && r.ended) drops();
    if (r.souvenir && actorKey !== 'tuk_tuk_driver') fling(r.souvenir.id, true);
  }
  function fling(ico, gentle) { const f = el('div', gentle ? 'float' : 'fling'); f.append(iconCanvas(ico, gentle ? 44 : 54)); fx.append(f); if (!gentle) for (let i = 0; i < 5; i++) { const s = el('i', 'st'); s.style.setProperty('--a', (i * 72 + 20) + 'deg'); s.style.setProperty('--d', (i * 0.07) + 's'); fx.append(s); } setTimeout(() => f.remove(), gentle ? 2400 : 1900); }
  function drops() { for (let i = 0; i < 9; i++) { const d = el('i', 'drop'); d.style.left = (18 + i * 8) + '%'; d.style.setProperty('--d', (i % 4) * 0.08 + 's'); fx.append(d); } }
  showBeat();
  return { node: root, refresh: showBeat, dispose: () => { if (ro) ro.disconnect(); } };
}
