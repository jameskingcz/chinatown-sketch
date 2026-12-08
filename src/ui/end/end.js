// The end screen: the score out of 100 with its four lines, passed or not, which tourist you were, the postcard to share,
// and the cheat sheet: how to do this in real life, in Tereza's words, with links to her guides. Plain DOM. See SEAM.md.
import { drawPostcard, dateLine } from './postcard.js';
import { shareNow, canvasToBlob, makeFile, copyText, SHARE_WORDS } from './share.js';
import { iconCanvas } from './icons.js';

const KIND_LABEL = { stay: 'Where to stay', order: 'The order of the day', mistake: 'Next time', praise: 'You got this right', footer: 'Before you go' };
const SITE = 'https://thailandwithtereza.com/';

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
function ensureCss() {
  if (document.querySelector('link[data-end-css]') || [...document.styleSheets].some((s) => s.href && /\/end\/end\.css/.test(s.href))) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('./end.css', import.meta.url).href; l.dataset.endCss = '1'; document.head.appendChild(l);
}
// Only her own article pages are ever linked. Anything else is dropped rather than shown.
export const safeLink = (url) => (typeof url === 'string' && url.startsWith(SITE) && !/[?#]/.test(url) ? url : null);
function link(label, url, cls) {
  const href = safeLink(url); if (!href) return null;
  const a = el('a', cls, label); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a;
}

// The line under the score on a day that did not pass. Session 73: when supper (the last stop) was eaten, what is missing is a
// stop before it, not supper. Builder-written words, in FLAGGED.md. The walk has three stops, so at most two can be missed.
const MISSED_COUNT = ['', 'One stop was missed.', 'Two stops were missed.'];
export function notPassedLine(result) {
  const os = (result && result.quest && result.quest.objectives) || [];
  const fed = os.length > 0 && !!os[os.length - 1].done, left = os.filter((o) => !o.done).length;
  return fed && MISSED_COUNT[left] ? 'Not passed. ' + MISSED_COUNT[left] : 'Not passed. Finish supper to pass.';
}

export function showEnd({ root, result, view = null, captures = [], onReplay = null, onDaily = null, onRetry = null, music = null }) {
  ensureCss();
  const host = root || document.body;
  const box = el('div', 'end'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'The end of the day');
  const page = el('div', 'end-page'); box.append(page);
  const timers = []; let closed = false;
  const later = (fn, ms) => timers.push(setTimeout(() => { if (!closed) fn(); }, ms));
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- the top: stars with a little ceremony, the tourist, the postcard ----
  const hero = el('section', 'end-hero');
  const left = el('div', 'end-hero-main');
  left.append(el('div', 'end-eyebrow', result.date ? dateLine(result) : `${dateLine(result)}${result.day ? '. In the game it was a ' + result.day.name : ''}`));
  // how the day ended, in the content's own words (the quest loop): won, out of time, out of hearts, the tuk-tuk, the lizard
  if (result.headline) { const hl = el('h1', 'end-headline ' + (result.outcome || ''), result.headline); left.append(hl); }
  if (result.quest && result.quest.objectives) { const qb = el('div', 'end-quest'); qb.append(el('b', null, result.quest.name)); for (const o of result.quest.objectives) { const sp = el('span', o.done ? 'on' : ''); sp.append(el('i'), document.createTextNode(o.short)); qb.append(sp); } left.append(qb); }
  // (the retry button that sat here on a lost day has gone: "Try the day again" now rides the bottom edge of every end screen, see .end-again)
  // The score out of 100 (route loop): the number, whether the day passed (supper eaten at the finish, nothing else), and the band.
  // Stars only on a day that passed. No pass mark is drawn anywhere: there is none.
  const total = typeof result.score === 'number' ? result.score : result.memories, of = (result.scoreParts && result.scoreParts.of) || 100, passed = !!result.passed;
  const starRow = el('div', 'end-stars' + (passed ? '' : ' nopass')); starRow.setAttribute('aria-label', passed ? `${result.stars} of 3 stars` : 'Not passed');
  if (passed) for (let i = 0; i < 3; i++) {
    const got = i < result.stars; const st = el('span', 'end-star' + (got ? ' got' : ''));
    st.append(iconCanvas('star', 56, { off: !got })); starRow.append(st);
    if (calm) st.classList.add('in'); else later(() => { st.classList.add('in'); if (got && music && music.sfx) { try { music.sfx('star'); } catch { /* sound is optional */ } } }, 350 + i * 420);
  }
  const mem = el('div', 'end-mem'); const num = el('b', null, calm ? String(total) : '0'); mem.append(num, el('span', null, ` out of ${of}`)); starRow.append(mem);
  starRow.append(el('div', 'end-band ' + (passed ? 'pass' : 'no'), passed ? (result.bandName || 'Pass') : notPassedLine(result)));
  if (!calm) { const t0 = performance.now(); const tick = () => { if (closed) return; const f = Math.min(1, (performance.now() - t0 - 300) / 1300); num.textContent = String(Math.round(total * Math.max(0, f) ** 0.6)); if (f < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
  left.append(starRow);
  if (result.tourist) {
    const t = el('div', 'end-tourist');
    const badge = el('div', 'end-badge'); badge.append(iconCanvas(result.tourist.icon, 56));
    const words = el('div');
    words.append(el('div', 'end-eyebrow', 'Which tourist were you today?'), el('h1', null, result.tourist.name), el('p', 'end-verdict', result.tourist.verdict));
    t.append(badge, words); left.append(t);
  }
  const acts = el('div', 'end-actions');
  const shareBtn = el('button', 'end-btn coral', 'Share the postcard'); shareBtn.type = 'button';
  const copyBtn = el('button', 'end-btn line', 'Copy the result'); copyBtn.type = 'button';
  acts.append(shareBtn, copyBtn); left.append(acts);
  const note = el('p', 'end-small', 'The postcard is made right here. Nothing is uploaded.'); left.append(note);

  // The postcard is drawn once, turned into a file once, and shown as an ordinary picture (so press-and-hold saves it on a phone).
  const right = el('div', 'end-card-preview');
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920;
  const pic = document.createElement('img'); pic.className = 'end-postcard'; pic.alt = 'Your postcard of the day'; pic.width = 1080; pic.height = 1920;
  right.append(pic);
  hero.append(left, right); page.append(hero);
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  let made = null; let busy = false; let picUrl = null;
  shareBtn.disabled = true;
  const ready = drawPostcard({ result, captures, canvas: cv }).then(() => canvasToBlob(cv)).then((blob) => {
    made = { blob, file: makeFile(blob) };
    picUrl = URL.createObjectURL(blob); pic.src = picUrl;
    if (!closed) shareBtn.disabled = false;
    return cv;
  }).catch(() => { if (!closed) { shareBtn.textContent = 'The postcard could not be drawn'; } return null; });
  const flash = (btn, text) => { const old = btn.dataset.label || btn.textContent; btn.dataset.label = old; btn.textContent = text; later(() => { btn.textContent = old; }, 3200); };
  shareBtn.addEventListener('click', () => {
    if (busy || !made) return;           // one share at a time; no file yet means the button is still disabled
    busy = true; shareBtn.disabled = true;
    shareNow({ file: made.file, blob: made.blob, result, touch })   // called straight from the tap: nothing is waited for before navigator.share
      .then((what) => { const words = SHARE_WORDS[what]; if (words && !closed) { flash(shareBtn, words); note.textContent = what === 'hold' ? 'Press and hold the postcard, then choose Save or Share.' : note.textContent; } })
      .finally(() => { busy = false; if (!closed) shareBtn.disabled = false; });
  });
  copyBtn.addEventListener('click', async () => { const ok = await copyText(result.shareText); flash(copyBtn, ok ? 'Copied' : 'Could not copy'); });

  // ---- the day at a glance: postcard lines, score, bingo ----
  const day = el('section', 'end-day');
  const pc = el('div', 'end-panel');
  pc.append(el('div', 'end-eyebrow', 'The funniest thing that happened'), el('p', 'end-funny', result.postcard.funniest));
  const home = el('div', 'end-home'); home.append(iconCanvas('cloud', 40));
  const hw = el('div'); hw.append(el('div', 'end-eyebrow', `${result.postcard.home.from}, ${result.postcard.home.place}`), el('p', null, result.postcard.home.text)); home.append(hw); pc.append(home);
  if (result.postcard.ate.length) { pc.append(el('div', 'end-eyebrow', `What you ate (${result.postcard.ate.length})`)); const ul = el('ul', 'end-ate'); result.postcard.ate.forEach((a, i) => { const li = el('li'); li.append(iconCanvas((result.postcard.plate || [])[i] || 'snack', 22), el('span', null, a)); ul.append(li); }); pc.append(ul); }
  if ((result.souvenirs || []).length) { pc.append(el('div', 'end-eyebrow', `Souvenirs (${result.souvenirs.length})`)); const ul = el('ul', 'end-ate end-souv'); for (const sv of result.souvenirs) { const li = el('li'); li.append(iconCanvas(sv.id, 26), el('span', null, sv.name)); ul.append(li); } pc.append(ul); }
  day.append(pc);

  const sc = el('div', 'end-panel');
  sc.append(el('div', 'end-eyebrow', 'The score'));
  const tb = el('table', 'end-score');   // the four lines of the score, each out of its own cap (the rules' breakdown)
  for (const b of result.breakdown) { const tr = el('tr'); const bar = el('i'); bar.style.width = Math.max(4, Math.round(60 * Math.max(0, b.points) / Math.max(1, b.of || 1))) + 'px'; const td = el('td'); td.append(bar); tr.append(el('th', null, b.label), td, el('td', 'n', b.of ? `${b.points} / ${b.of}` : String(b.points))); tb.append(tr); }
  const tot = el('tr', 'total'); tot.append(el('th', null, 'Score'), el('td'), el('td', 'n', `${total} / ${of}`)); tb.append(tot);
  sc.append(tb); day.append(sc);
  page.append(day);

  // ---- the cheat sheet ----
  const cs = el('section', 'end-cheat');
  cs.append(el('div', 'end-eyebrow', 'Your cheat sheet'), el('h2', null, 'How to do this in real life'));
  cs.append(el('p', 'end-lede', 'Tips from Tereza\u2019s own guides, picked by what you did today. Her words are in quotation marks; anything else is ours.'));
  for (const b of result.cheatSheet) {
    const art = el('article', 'end-tip ' + b.kind);
    art.append(el('div', 'end-kind', KIND_LABEL[b.kind] || ''));
    if (b.lead) art.append(el('p', 'ours', b.lead));
    if (b.by === 'tereza') {
      const q = el('blockquote'); q.append(el('p', null, b.text)); // her words, exactly as given; the quotation marks are added by the style sheet
      const cite = el('cite'); const src = link('Tereza, Thailand with Tereza', b.url); cite.append(src || document.createTextNode('Tereza')); q.append(cite); art.append(q);
    } else art.append(el('p', 'ours', b.text));
    const links = el('div', 'end-links');
    (b.links || []).forEach((l, i) => { const a = link(l.label, l.url, 'end-link' + (i === 0 ? ' first' : '')); if (a) links.append(a); });
    if (links.children.length) art.append(links);
    cs.append(art);
  }
  page.append(cs);

  // ---- again ----
  const again = el('section', 'end-again');
  const t0 = performance.now(), settled = () => performance.now() - t0 > 700;   // the settle rule (v6 review): a tap left over from the day is not a choice here
  if (onRetry) { const tb = el('button', 'end-btn coral', 'Try the day again'); tb.type = 'button'; tb.append(el('small', null, 'Half past three again. New luck.')); tb.addEventListener('click', () => { if (!settled()) return; api.close(); onRetry(); }); again.append(tb); }
  const replay = el('button', 'end-btn ink', 'Play again'); replay.type = 'button'; if (onRetry) replay.append(el('small', null, 'A different day'));
  replay.addEventListener('click', () => { if (!settled()) return; api.close(); if (onReplay) onReplay(); }); again.append(replay);
  if (onDaily) { const d = el('button', 'end-btn line', 'Today’s challenge'); d.type = 'button'; d.append(el('small', null, 'The same day for everyone')); d.addEventListener('click', () => { if (!settled()) return; api.close(); onDaily(); }); again.append(d); }
  page.append(again);
  page.append(el('p', 'end-small end-credit', 'Map data © OpenStreetMap contributors.'));

  // Touches, clicks and keys on the end screen stay on the end screen: the world's walking stick listens on #stage, above this element.
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'click', 'wheel', 'keydown', 'keyup', 'contextmenu'])
    box.addEventListener(type, (e) => e.stopPropagation());
  box.tabIndex = -1;
  host.append(box);
  try { box.focus({ preventScroll: true }); } catch { /* focus is a nicety */ }
  if (music && music.setMood) { try { music.setMood('neon'); } catch { /* optional */ } }
  box.scrollTop = 0;
  const api = { close() { if (closed) return; closed = true; timers.forEach(clearTimeout); box.remove(); if (picUrl) { try { URL.revokeObjectURL(picUrl); } catch { /* already gone */ } } }, element: box, postcard: cv, picture: pic, ready, view };
  return api;
}
