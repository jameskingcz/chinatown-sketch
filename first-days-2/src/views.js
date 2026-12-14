// The screens as HTML strings, built from the content file, and the rule for which screen an address shows.
// Pure functions: no DOM, nothing kept.
import { esc, fillHtml } from './text.js';
import { safeLink } from './links.js';

const t = (s, content) => fillHtml(s, content);

// A link to one of her articles: her site only, a new tab, and no referrer.
export function herLink(text, url) {
  const safe = safeLink(url);
  return safe ? `<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>` : esc(text);
}

// One of her sentences, by its key in the quotes table. Always whole, always in quotation marks, always with the link
// to its article straight under it. Her words are never filled in, cut or marked up.
export function quoteHtml(key, content) {
  const q = content.quotes && Object.hasOwn(content.quotes, key) ? content.quotes[key] : null;
  if (!q) throw new Error('no such quotation: ' + key);
  return `<figure class="hers"><blockquote>${esc('"' + q.text + '"')}</blockquote><figcaption class="from">${esc(content.labels.from)} ${herLink(q.title, q.url)}</figcaption></figure>`;
}

// A run of blocks: a line of ours ({ p }) or one of her sentences ({ q }).
export function blocksHtml(blocks, content) {
  return (blocks || []).map((b) => (b.q ? quoteHtml(b.q, content) : b.p ? `<p>${t(b.p, content)}</p>` : '')).join('');
}

export function moreHtml(content) {
  const m = content.readMore;
  return `<aside class="more"><h3>${esc(m.title)}</h3><ul>${m.links.map((l) => `<li>${herLink(l.text, l.url)}</li>`).join('')}</ul></aside>`;
}

// Which screen an address shows: { view: 'front' | 'which' | 'whichcard' | 'ride', i }. Nothing is locked: any of the
// seven moments, the card and the ride can be opened directly. Anything else is the front page.
export function route(hash, content) {
  const m = /^#\/(?:(ride)|which\/(card|\d+))$/.exec(hash || '');
  if (!m) return { view: 'front' };
  if (m[1]) return { view: 'ride' };
  if (m[2] === 'card') return { view: 'whichcard' };
  const i = Number(m[2]) - 1;
  return i >= 0 && i < content.which.screens.length ? { view: 'which', i } : { view: 'front' };
}

// A tap on a way to travel, in the opening game. It opens that option's why and closes any other, and remembers which
// options have been looked at on that screen. Returns whether anything changed. It never moves the reader, never locks
// anything and keeps no tally: there is no right answer to count.
export function pick(state, r, k, content) {
  if (!r || r.view !== 'which') return false;
  const screen = content.which.screens[r.i];
  if (!screen || !Number.isInteger(k) || k < 0 || k >= screen.options.length) return false;
  const st = state.which[r.i] || (state.which[r.i] = { open: null, seen: [] });
  if (st.open === k) return false;
  st.open = k;
  if (!st.seen.includes(k)) st.seen.push(k);
  return true;
}

// The why of one option: the verdict in bold first, then our line and her sentence in the order they were written.
function whyHtml(option, content) {
  const [first, ...rest] = option.why, lead = `<strong>${t(option.verdict, content)}</strong>`;
  return `<div class="why" id="why" tabindex="-1">` + (first.p ? `<p>${lead} ${t(first.p, content)}</p>${blocksHtml(rest, content)}` : `<p>${lead}</p>${blocksHtml(option.why, content)}`) + '</div>';
}

// The ways to travel at one moment. Every one is a live button, before and after a tap. The one whose why is open
// has it straight underneath; ones looked at earlier are marked "seen", quietly. Nothing says right or wrong.
export function pickHtml(options, st, content) {
  const open = st ? st.open : null, seen = st ? st.seen : [];
  return '<ul class="choices">' + options.map((o, k) =>
    `<li><button type="button" class="choice pick${seen.includes(k) ? ' seen' : ''}" data-pick="${k}" aria-expanded="${k === open}"${k === open ? ' aria-controls="why"' : ''}><span class="txt">${t(o.text, content)}</span></button>` +
    `${k === open ? whyHtml(o, content) : ''}</li>`).join('') + '</ul>';
}

export function frontHtml(content) {
  const f = content.front;
  return `<section class="front"><h1 tabindex="-1">${esc(f.title)}</h1><p class="eyebrow">${esc(content.section)}</p>${f.lines.map((l) => `<p>${t(l, content)}</p>`).join('')}` +
    `<p><a class="btn primary" href="#/which/1">${esc(f.button)}</a></p><p class="credit">${t(f.credit, content)}</p></section>`;
}

// One moment of the opening game. "Next" appears once the reader has tapped something, whatever it was.
export function whichHtml(content, i, state) {
  const screens = content.which.screens, s = screens[i], n = screens.length, L = content.labels, st = state.which[i];
  const back = `<a class="btn back" href="${i === 0 ? '#/' : `#/which/${i}`}">${esc(L.back)}</a>`;
  const next = st && st.seen.length ? `<a class="btn dark" href="${i + 1 < n ? `#/which/${i + 2}` : '#/which/card'}">${esc(L.next)}</a>` : '';
  return `<section class="which"><header class="lhead"><span class="where"><span class="eyebrow">${esc(content.section)}</span></span><span class="count">${i + 1} / ${n}</span></header>` +
    `<div class="bar"><i style="width:${Math.round(100 * (i + 1) / n)}%"></i></div>` +
    `<h2 tabindex="-1">${t(s.title, content)}</h2><p class="moment">${t(s.moment, content)}</p>${pickHtml(s.options, st, content)}<nav class="steps">${back}${next}</nav></section>`;
}

// The card the opening game ends on: her rule, then one row for each moment. A row leads into a scene only once that
// scene is built; until then it shows its name and advice and nothing else.
export function whichCardHtml(content) {
  const c = content.which.card, L = content.labels;
  const rows = c.rows.map((r) => `<li><span class="name">${t(r.name, content)}</span> ${t(r.advice, content)}` +
    (r.built && r.href ? ` <a class="playit" href="${esc(r.href)}">${esc(L.playIt)} ${t(r.scene, content)}</a>` : '') + '</li>').join('');
  return `<section class="whichcard"><article class="wcard"><h1 tabindex="-1">${esc(c.title)}</h1>${quoteHtml(c.quote, content)}<ul class="rows">${rows}</ul><p class="foot">${t(c.footer, content)}</p></article>` +
    `<p class="hint">${t(c.hint, content)}</p><p><a class="btn primary wide" href="#/ride">${esc(c.button)}</a></p></section>`;
}

// The pocket card page. It has one button. A reader who came by "Just tell me" has not played yet, so it offers the
// ride; one who came from a receipt has, so it offers it again. The card page tells us which by its address.
export function cardHtml(content, hash = (globalThis.location && globalThis.location.hash) || '') {
  const c = content.card, fresh = hash === '#tell';
  return `<article class="pocket"><h1>${esc(c.title)}</h1><ol>${c.lines.map((l) => `<li>${t(l, content)}</li>`).join('')}</ol>` +
    `<p class="foot">${t(c.footer, content)}</p></article><p class="hint">${t(c.hint, content)}</p>` +
    `<p><a class="btn wide${fresh ? ' primary' : ''}" href="index.html#/ride">${esc(fresh ? c.play : content.scene.again)}</a></p>`;
}
