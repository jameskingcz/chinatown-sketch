// Matches a typed reply to one of a node's choices. It runs in the browser, on the reader's own device, with no AI and no
// network. It only reads the words; it keeps nothing. The rules (see NOTES.md for where they were agreed):
//   1. Normalise: at most 120 characters, lower case, contractions spelt out, punctuation dropped, number words as digits.
//   2. Score each choice: a point for each of its phrases found as whole words; two points if it takes an offer and the
//      reply holds a number from 20 up to one below the figure it names; any of its "not" phrases makes its score nought.
//   3. Decide: the top score must be at least 1 and must beat the next one. Otherwise there is no match (the page then
//      shows the fallback line and the buttons).

const MAX = 120, LOWEST_OFFER = 20;
const WHOLE = [
  [/\bwon't\b/g, 'will not'], [/\bcan't\b/g, 'can not'], [/\bshan't\b/g, 'shall not'], [/\blet's\b/g, 'let us'],
  [/\b(wont)\b/g, 'will not'], [/\b(cant)\b/g, 'can not'], [/\b(dont)\b/g, 'do not'], [/\b(didnt)\b/g, 'did not'], [/\b(isnt)\b/g, 'is not'],
  [/\b(wouldnt)\b/g, 'would not'], [/\b(thats)\b/g, 'that is'], [/\b(whats)\b/g, 'what is'], [/\b(im)\b/g, 'i am'],
  [/n't\b/g, ' not'], [/'ll\b/g, ' will'], [/'re\b/g, ' are'], [/'ve\b/g, ' have'], [/'m\b/g, ' am'], [/'d\b/g, ' would'],
  [/\b(that|it|he|she|what|there|here|who|this)'s\b/g, '$1 is'], [/'s\b/g, ''],
];
const SMALL = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const isNumberWord = (t) => Object.hasOwn(SMALL, t) || t === 'hundred' || t === 'thousand';

// "two hundred and fifty baht" becomes "250 baht".
function wordsToDigits(tokens) {
  const out = [];
  let cur = null, total = 0, open = false, lone = false;   // lone: the number so far is one word from one to nine
  const flush = () => { if (open) out.push(String(total + (cur || 0))); cur = null; total = 0; open = false; lone = false; };
  tokens.forEach((t, i) => {
    if (Object.hasOwn(SMALL, t)) {
      const n = SMALL[t];
      if (lone && n >= 20) cur = cur * 100 + n;                 // spoken hundreds: "four fifty" is 450, "one fifty" is 150
      else { lone = !open && n >= 1 && n <= 9; cur = (cur || 0) + n; }
      if (n >= 20) lone = false;
      open = true;
    }
    else if (t === 'hundred') { cur = (cur || 1) * 100; open = true; lone = false; }
    else if (t === 'thousand') { total += (cur || 1) * 1000; cur = null; open = true; lone = false; }
    else if (t === 'and' && open && isNumberWord(tokens[i + 1])) { /* "two hundred and fifty" */ }
    else { flush(); out.push(t); }
  });
  flush();
  return out;
}

export function normalise(typed) {
  let s = typed == null ? '' : String(typed);
  s = s.slice(0, MAX).toLowerCase().replace(/[‘’‛′`]/g, "'");
  for (const [re, to] of WHOLE) s = s.replace(re, to);
  s = s.replace(/(\d),(?=\d{3}(\D|$))/g, '$1').replace(/[^a-z0-9]+/g, ' ').replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2').trim();
  return s ? wordsToDigits(s.split(/\s+/)).join(' ') : '';
}

// The whole numbers in a normalised reply.
export function numbersIn(norm) {
  return norm.split(' ').filter((t) => /^\d{1,7}$/.test(t)).map(Number);
}

const holds = (norm, phrase) => { const p = normalise(phrase); return p !== '' && ` ${norm} `.includes(` ${p} `); };

// choices: [{ goto, match: [phrase], not: [phrase], numberBelow: name of a figure }]. numbers: the content's numbers block.
// Returns the goto of the one choice that wins, or null.
export function matchReply(typed, choices, numbers) {
  const norm = normalise(typed);
  if (!norm || !Array.isArray(choices)) return null;
  const nums = numbersIn(norm);
  const scored = choices.map((c) => {
    if ((c.not || []).some((p) => holds(norm, p))) return { goto: c.goto, score: 0 };
    let score = (c.match || []).filter((p) => holds(norm, p)).length;
    const limit = c.numberBelow ? (numbers || {})[c.numberBelow] : null;
    if (Number.isFinite(limit) && nums.some((n) => n >= LOWEST_OFFER && n < limit)) score += 2;
    return { goto: c.goto, score };
  }).sort((a, b) => b.score - a.score);
  if (!scored.length || scored[0].score < 1) return null;
  if (scored.length > 1 && scored[1].score === scored[0].score) return null;
  return scored[0].goto;
}
