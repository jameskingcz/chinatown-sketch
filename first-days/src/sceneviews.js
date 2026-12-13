// The words of the taxi scene as HTML strings: captions, bubbles, choices, the typed box and the receipt. No DOM.
import { esc, fillHtml } from './text.js';
import { blocksHtml, moreHtml } from './views.js';

export function beatHtml(beat, content) {
  if ('caption' in beat) return `<p class="cap">${fillHtml(beat.caption, content)}</p>`;
  if ('bubble' in beat) return `<p class="bub ${beat.bubble === 'you' ? 'you' : 'driver'}"><span class="who">${esc(content.labels[beat.bubble])}</span> ${fillHtml(beat.text, content)}</p>`;
  return '';
}

// The buttons under a node: its choices (never a typed-only one), or the single "Carry on".
export function choicesHtml(node, content) {
  if (node.next) return `<p class="on"><button type="button" class="btn dark wide" data-goto="${esc(node.next)}">${esc(content.scene.carryOn)}</button></p>`;
  const buttons = (node.choices || []).filter((c) => !c.typedOnly);
  return `<ul class="choices">${buttons.map((c) => `<li><button type="button" class="choice" data-goto="${esc(c.goto)}"><span>${fillHtml(c.say, content)}</span></button></li>`).join('')}</ul>`;
}

// The typed box. What is typed is matched in the browser and then thrown away: it has no name, is never echoed, stored or sent.
export function typedHtml(node, content) {
  return `<form class="typed" novalidate><label for="say">${esc(node.typedLabel)}</label><div class="row">` +
    `<input id="say" type="text" maxlength="120" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="send">` +
    `<button type="submit" class="btn dark">${esc(content.labels.say)}</button></div><p class="missed" role="status" hidden>${esc(node.fallback)}</p></form>`;
}

export function slipHtml(node, content) {
  const s = node.slip;
  return `<div class="slip"><h3>${esc(s.title)}</h3>${s.lines.map((l) => `<p>${fillHtml(l, content)}</p>`).join('')}` +
    (s.small ? `<p class="small">${fillHtml(s.small, content)}</p>` : '') + '</div>';
}

// A ride's end: the slip, then anything that goes under it, her links, and the two buttons. No score, no stars, no grade.
export function endHtml(node, content) {
  const sc = content.scene;
  return slipHtml(node, content) + blocksHtml(node.under, content) + moreHtml(content) +
    `<div class="again"><a class="btn primary wide" href="#/quiz/1">${esc(sc.toQuiz)}</a><button type="button" class="btn wide" data-again>${esc(sc.again)}</button><a class="btn wide" href="#/lesson/${content.lesson.cards.length}">${esc(sc.backToLesson)}</a></div>`;
}
