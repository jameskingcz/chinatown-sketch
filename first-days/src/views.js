// The player's screens as HTML strings, built from the content file, and the rule for which screen a URL shows.
// Pure functions: no DOM, nothing kept. The data shapes for lesson, predict and mcq are the ones the quiz giveaway
// checker in tools/ reads (see NOTES.md); the player itself is new and small.
import { esc, fillHtml } from './text.js';
import { safeLink } from './links.js';

const LETTERS = 'ABCDEFG';
const t = (s, content) => fillHtml(s, content);

// A link to one of her articles: her site only, a new tab, and no referrer.
export function herLink(text, url) {
  const safe = safeLink(url);
  return safe ? `<a href="${esc(safe)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>` : esc(text);
}

// state: { predict: index or null, quiz: [index, ...] }. Returns { view: 'front' | 'lesson' | 'ride' | 'quiz', i }.
export function route(hash, state, content) {
  const m = /^#\/(lesson|quiz|ride)(?:\/(\d+))?$/.exec(hash || '');
  if (!m) return { view: 'front' };
  if (m[1] === 'ride') return m[2] ? { view: 'front' } : { view: 'ride' };
  const list = m[1] === 'lesson' ? content.lesson.cards : content.quiz.questions, i = Number(m[2]) - 1;
  if (!m[2] || i < 0 || i >= list.length) return { view: 'front' };
  if (m[1] === 'quiz') return { view: 'quiz', i };
  if (list[i].needsPredict && state.predict == null) return { view: 'lesson', i: list.findIndex((c) => c.predict) };
  return { view: 'lesson', i };
}

export function blocksHtml(blocks, content) {
  return (blocks || []).map((b) => {
    if (b.p) return `<p>${t(b.p, content)}</p>`;
    if (b.quote) return `<blockquote>${esc('"' + b.quote + '"')}</blockquote>`;   // her words: never filled, never marked up
    if (b.from) return `<p class="from">${esc(b.from)} ${herLink(b.text, b.url)}</p>`;
    if (b.ol) return `<ol>${b.ol.map((li) => `<li>${t(li, content)}</li>`).join('')}</ol>`;
    if (b.ul) return `<ul>${b.ul.map((li) => `<li>${t(li, content)}</li>`).join('')}</ul>`;
    return '';
  }).join('');
}

export function moreHtml(content) {
  const m = content.lesson.readMore;
  return `<aside class="more"><h3>${esc(m.title)}</h3><ul>${m.links.map((l) => `<li>${herLink(l.text, l.url)}</li>`).join('')}</ul></aside>`;
}

const head = (label, i, n) => `<header class="lhead"><span class="eyebrow">${esc(label)}</span><span class="count">${i + 1} / ${n}</span></header>` +
  `<div class="bar"><i style="width:${Math.round(100 * (i + 1) / n)}%"></i></div>`;
const option = (o, k, cls, attr, content, mark) => `<li><button type="button" class="choice${cls}" ${attr}><span class="key">${LETTERS[k]}.</span> <span>${t(o.text, content)}</span>${mark || ''}</button></li>`;

export function frontHtml(content) {
  const f = content.front;
  return `<section class="front"><h1 tabindex="-1">${esc(f.title)}</h1><p class="eyebrow">${esc(content.lesson.section)}</p>${f.lines.map((l) => `<p>${t(l, content)}</p>`).join('')}` +
    `<p><a class="btn primary" href="#/lesson/1">${esc(f.button)}</a></p><p class="credit">${t(f.credit, content)}</p></section>`;
}

export function lessonHtml(content, i, state) {
  const cards = content.lesson.cards, card = cards[i], n = cards.length, L = content.labels;
  const back = `<a class="btn back" href="${i === 0 ? '#/' : `#/lesson/${i}`}">${esc(L.back)}</a>`;
  let body = '', next = i + 1 < n ? `<a class="btn dark" href="#/lesson/${i + 2}">${esc(L.next)}</a>` : `<a class="btn dark" href="#/quiz/1">${esc(L.quiz)}</a>`;
  if (card.predict) {
    const p = card.predict;
    body = `<h2 tabindex="-1">${t(p.title, content)}</h2><ul class="choices">` +
      p.options.map((o, k) => option(o, k, state.predict === k ? ' picked' : '', `data-predict="${k}"`, content)).join('') + '</ul>';
    if (state.predict == null) next = '';
  } else {
    if (card.needsPredict && card.title && state.predict != null) body += `<p class="said">${esc(L.chose.replace('{letter}', LETTERS[state.predict]))}</p>`;
    if (card.title) body += `<h2 tabindex="-1">${t(card.title, content)}</h2>`;
    body += blocksHtml(card.body, content);
    if (card.play) body += `<p><a class="btn primary wide" href="#/ride">${esc(card.play)}</a></p>`;
    if (card.more) body += moreHtml(content);
  }
  return `<section class="lesson">${head(content.lesson.title, i, n).replace(`<span class="eyebrow">${esc(content.lesson.title)}</span>`, `<span class="where"><span class="eyebrow">${esc(content.lesson.section)}</span><span class="ltitle">${esc(content.lesson.title)}</span></span>`)}${body}<nav class="steps">${back}${next}</nav></section>`;
}

export function quizHtml(content, i, state) {
  const qs = content.quiz.questions, q = qs[i], L = content.labels, picked = state.quiz[i], done = picked != null;
  const right = q.options.findIndex((o) => o.correct);
  const opts = q.options.map((o, k) => {
    const cls = (done && k === right ? ' right' : done && k === picked ? ' wrong' : '');
    const mark = done && k === right ? '<span class="mark" aria-hidden="true">✓</span>' : done && k === picked ? '<span class="mark" aria-hidden="true">✗</span>' : '';
    return option(o, k, cls, `data-answer="${k}"${done ? ' disabled' : ''}`, content, mark);
  }).join('');
  let after = '';
  if (done) {
    const onward = i + 1 < qs.length ? `<a class="btn dark" href="#/quiz/${i + 2}">${esc(L.next)}</a>` : `<a class="btn primary wide" href="card.html">${esc(content.quiz.after)}</a>`;
    after = `<div class="result" role="status"><p><strong>${esc(L.answer.replace("{letter}", LETTERS[right]))}</strong> ${t(q.explain, content)}</p></div><nav class="steps">${onward}</nav>`;
  }
  return `<section class="quiz">${head(L.quiz, i, qs.length)}<p class="q" tabindex="-1">${t(q.title, content)}</p><ul class="choices">${opts}</ul>${after}</section>`;
}

export function cardHtml(content) {
  const c = content.card;
  return `<article class="pocket"><h1>${esc(c.title)}</h1><ol>${c.lines.map((l) => `<li>${t(l, content)}</li>`).join('')}</ol>` +
    `<p class="foot">${t(c.footer, content)}</p></article><p class="hint">${t(c.hint, content)}</p>` +
    `<p><a class="btn wide" href="index.html#/lesson/8">${esc(content.scene.backToLesson)}</a></p>`;
}
