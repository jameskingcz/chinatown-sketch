// The close-up: one panel for every scene. A big drawing on the left with whoever is there, the beat on the right:
// what is going on, two or three big choices with their price shown first, then what happened, the tip, and on.
// Shapes follow src/logic/API.md ("Quest loop"): SceneView, Beat, Choice, SceneResult. All words come from the rules.
import { drawBackdrop, actorFor, youFace } from './backdrops.js';
import { iconCanvas } from './end/icons.js';

const HEART = '<svg viewBox="0 0 20 18" class="hrt"><path d="M10 16.5C4 12 1.5 8.5 1.5 5.5A4 4 0 0 1 10 4a4 4 0 0 1 8.5 1.5c0 3-2.500 6.500-8.500 11z"/></svg>';
const WARN = '<svg viewBox="0 0 20 18" class="warn" role="img" aria-label="Risky"><path d="M10 1.500 19 16.500H1z"/><path d="M10 6.500v5M10 13.800v.6" class="w2"/></svg>';
const halves = (n) => { const a = Math.abs(n), whole = Math.floor(a / 2), half = a % 2; return (n < 0 ? '−' : '+') + (whole ? whole : '') + (half ? '½' : '') + (a > 2 ? ' hearts' : ' heart'); };

// ctx: { el, esc, link, quoteBox, tipBox, choose(i, opts), scene(), view(), close(result), signal(s), origin: [x, y] | null }
export function buildScene(sv, ctx) {
  const { el, esc } = ctx, v0 = ctx.view() || {}, night = !!v0.neon || v0.minute >= 17 * 60 + 30;
  const root = el('div', 'sp'), pic = el('div', 'sp-pic'), body = el('div', 'sp-body'), slot = el('div', 'sp-actor'), stamp = el('div', 'sp-stamp'), fx = el('div', 'sp-fx');
  if (ctx.origin) root.style.transformOrigin = `${ctx.origin[0]}px ${ctx.origin[1]}px`;
  pic.append(drawBackdrop(sv.backdrop, { name: sv.name, portrait: sv.portrait, night }), slot, fx, stamp);
  const head = el('div', 'sp-head', `<div class="eyebrow">${sv.of > 1 ? '<span class="dots"></span>' : ''}</div><h2>${esc(sv.name)}</h2>`), content = el('div', 'sp-content');
  const left = el('div', 'sp-left'); left.append(pic, head); body.append(content); root.append(left, body);
  let actor = null, actorKey, last = null;
  function setActor(key) { if (key === actorKey) return; actorKey = key; actor = actorFor(key, null); slot.className = 'sp-actor ' + actor.cls; slot.replaceChildren(actor.el); }
  function swap(canvas) { if (canvas) slot.replaceChildren(canvas); }
  function react(cls) { slot.classList.remove('hop', 'hit', 'pass', 'dash'); void slot.offsetWidth; slot.classList.add(cls); }
  function dots(step, of) { const d = head.querySelector('.dots'); if (d) d.innerHTML = Array.from({ length: of }, (_, i) => `<i class="${i < step ? 'on' : ''}"></i>`).join(''); }
  const objectives = () => ((ctx.view() || {}).quest || {}).objectives || [];
  const squares = () => (((ctx.view() || {}).bingo || {}).squares) || [];
  const shortOf = (id) => { const o = objectives().find((q) => q.square === id); if (o) return o.short; const s = squares().find((q) => q.id === id); return s ? (s.short || s.label) : id; };

  function priceChips(ch, p) {
    const out = [];
    if (p.time_min) out.push(`<i>${p.time_min} min</i>`);
    if (p.money_baht) out.push(`<i class="baht">${ch.priceIsReal ? '✓ ' : ''}฿${p.money_baht}${ch.priceIsReal ? '' : '<u>game money</u>'}</i>`);
    if (p.stomach) out.push(`<i class="tum"><b style="--f:${Math.min(100, Math.round(p.stomach))}%"></b>tummy +${Math.round(p.stomach)}</i>`);
    return out.join('');
  }
  function choiceRow(ch, i) {
    const wrap = el('div', 'ch-row'), opens = objectives().filter((o) => !o.done).map((o) => o.square);
    const ticks = (ch.stamps || []).filter((s) => opens.includes(s)), side = (ch.stamps || []).filter((s) => !opens.includes(s)).slice(0, 1);
    // a button that looks like one: the action first (the dish), then what it costs and ticks, then the joke line, and an arrow
    const b = el('button', 'ch' + (ch.quest ? ' gold' : '') + (ch.risk ? ' risky' : ''),
      `<span class="ch-l">${esc(ch.label)}${ch.risk ? WARN : ''}</span>
       <span class="ch-p">${priceChips(ch, ch.price || {})}${ticks.map((s) => `<i class="tick">✓ ${esc(shortOf(s))}</i>`).join('')}${side.map((s) => `<i class="sq">▣ ${esc(shortOf(s))}</i>`).join('')}</span>${ch.disabled && ch.why ? `<span class="ch-why">${esc(ch.why)}</span>` : ch.line ? `<span class="ch-line">${esc(ch.line)}</span>` : ''}${ch.disabled ? '' : '<span class="ch-go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h12M12 6l6 6-6 6" fill="none"/></svg></span>'}`);
    if (ch.disabled) b.disabled = true;
    b.addEventListener('click', (e) => { e.stopPropagation(); if (!ctx.armed()) return; pick(i, false); });
    wrap.append(b);
    if (ch.share && !ch.share.disabled) { // her tip: share a dish. Half the price, half the room
      const s = el('button', 'ch share', `<span class="ch-l">Share it</span><span class="ch-p">${priceChips(ch, { money_baht: (ch.share.price || {}).money_baht, stomach: (ch.share.price || {}).stomach })}</span>`);
      s.addEventListener('click', (e) => { e.stopPropagation(); if (!ctx.armed()) return; pick(i, true); }); wrap.append(s);
    }
    return wrap;
  }
  function showBeat() {
    const s = ctx.scene() || sv, beat = s.beat; dots(s.step, s.of);
    if (!beat) return showResult(s.result || last, true);
    setActor(beat.portrait || sv.portrait); slot.classList.remove('hop', 'hit', 'pass', 'dash'); if (actor.you) swap(youFace());
    content.className = 'sp-content beat'; content.innerHTML = `${beat.title && beat.title !== sv.name ? `<h3>${esc(beat.title)}</h3>` : ''}<p>${esc(beat.text || '')}</p>${ctx.quoteBox(beat.quote)}`;
    const list = el('div', 'ch-list'); (beat.choices || []).forEach((ch, i) => list.append(choiceRow(ch, i))); content.append(list);
    if (beat.kind === 'closed' && beat.opensAt != null) content.append(el('p', 'sp-opens', `<span class="shut"></span>${esc(ctx.clock(beat.opensAt))}`));
    for (const n of [beat.priceNote, beat.hoursNote]) if (n) content.append(el('p', 'small', esc(n)));
    const row = el('div', 'btns');
    if ((beat.choices || []).length) { row.className = 'btns quiet-row'; row.append(ctx.button('Not now', 'quiet', () => ctx.close(last))); }   // a quiet way out, never the biggest thing on the panel
    else row.append(ctx.button('Continue', 'coral', () => ctx.close(last)));
    content.append(row); content.scrollTop = 0;
  }
  function pick(i, share) {
    const r = ctx.choose(i, { share }); if (!r) return;
    last = r; if (r.sfx) ctx.signal({ type: 'sfx', sfx: r.sfx });
    showResult(r, false);
  }
  function showResult(r, bare) {
    if (!r) { content.innerHTML = ''; const row = el('div', 'btns'); row.append(ctx.button('Continue', 'coral', () => ctx.close(last))); content.append(row); return; }
    const e = r.effects || {}, chips = []; let k = 0; const chip = (cls, html) => chips.push(`<span class="${cls}" style="--i:${k++}">${html}</span>`);
    for (const s of r.quest || []) chip('tick', `✓ ${esc(shortOf(s))}`);
    for (const s of (r.stamped || []).filter((q) => !(r.quest || []).includes(q))) chip('sq', `▣ ${esc(shortOf(s))}`);
    if (r.rolled) chip(r.rolled === 'lucky' ? 'good' : 'bad', r.rolled === 'lucky' ? 'Lucky' : 'Unlucky');
    if (e.halves) chip(e.halves > 0 ? 'good heart' : 'bad heart', HEART + halves(e.halves));
    if (e.memories) chip(e.memories > 0 ? 'good' : 'bad', `${e.memories > 0 ? '+' : ''}${e.memories} ${Math.abs(e.memories) === 1 ? 'memory' : 'memories'}`);
    if (r.souvenir) chip('souv', `<b data-ico="${esc(r.souvenir.id)}"></b>${esc(r.souvenir.name)}`);
    if (e.money_baht) chip(e.money_baht > 0 ? 'good' : '', `${e.money_baht > 0 ? '+' : '−'}฿${Math.abs(e.money_baht)}`);
    if (e.time_min) chip('', `${e.time_min} min`);
    content.className = 'sp-content result';
    content.innerHTML = `<p class="punch">${esc(r.text || '')}</p>${chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}${ctx.tipBox(r.tip)}`;
    content.querySelectorAll('[data-ico]').forEach((b) => b.append(iconCanvas(b.dataset.ico, 22)));
    const row = el('div', 'btns');
    row.append(r.more && !r.ended ? ctx.button('Next', 'coral', showBeat) : ctx.button('Continue', 'coral', () => ctx.close(r)));
    content.append(row); content.scrollTop = 0;
    if (bare) return;
    // the picture answers: a stamp lands, the character jumps or flinches, the tuk-tuk goes past
    const bad = (e.halves || 0) < 0 || !!r.ended, good = !bad && ((r.quest || []).length || e.memories > 0 || e.halves > 0 || r.souvenir);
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
  return { node: root, refresh: showBeat };
}
