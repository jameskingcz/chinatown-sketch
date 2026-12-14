// The words of the taxi scene as HTML strings: captions, bubbles, her tips, choices, the typed box and the receipt. No DOM.
import { esc, fillHtml } from './text.js';
import { blocksHtml, moreHtml, quoteHtml } from './views.js';

// One beat of the ride. A tip is a card headed with her name that holds only her sentence and its link. A line of ours,
// if the tip has one, is a plain caption before the card, so nothing of ours reads as hers.
export function beatHtml(beat, content) {
  if ('caption' in beat) return `<p class="cap">${fillHtml(beat.caption, content)}</p>`;
  if ('bubble' in beat) return `<p class="bub ${beat.bubble === 'you' ? 'you' : 'driver'}"><span class="who">${esc(content.labels[beat.bubble])}</span> ${fillHtml(beat.text, content)}</p>`;
  if ('tip' in beat) return (beat.lead ? `<p class="cap lead">${fillHtml(beat.lead, content)}</p>` : '') + `<aside class="tip"><p class="who">${esc(content.labels.tereza)}</p>${quoteHtml(beat.tip, content)}</aside>`;
  return '';
}

// The buttons under a node: its choices (never a typed-only one), or the single "Carry on". Under the start's choices
// there is also a small way out for a reader who only wants the answer: it opens the pocket card.
export function choicesHtml(node, content) {
  if (node.next) return `<p class="on"><button type="button" class="btn dark wide" data-goto="${esc(node.next)}">${esc(content.scene.carryOn)}</button></p>`;
  const buttons = (node.choices || []).filter((c) => !c.typedOnly);
  return `<ul class="choices">${buttons.map((c) => `<li><button type="button" class="choice" data-goto="${esc(c.goto)}"><span>${fillHtml(c.say, content)}</span></button></li>`).join('')}</ul>` +
    (node.tell ? `<p class="tell"><a href="card.html#tell">${esc(node.tell)}</a></p>` : '');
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

// A ride's end: the slip, one sentence of hers under it, her guides, and two buttons. No score, no stars, no grade.
export function endHtml(node, content) {
  const sc = content.scene;
  return slipHtml(node, content) + blocksHtml(node.under, content) + moreHtml(content) +
    `<div class="again"><a class="btn primary wide" href="card.html">${esc(sc.toCard)}</a><button type="button" class="btn wide" data-again>${esc(sc.again)}</button></div>`;
}
