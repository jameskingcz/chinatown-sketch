// The slim player for "Thailand: your first days", version 2: front page, the opening game (seven moments and the card
// they end on) and the taxi ride. It keeps nothing: what you tapped lives in memory until the page is closed; what you
// type in the ride is never kept at all.
import { route, pick, frontHtml, whichHtml, whichCardHtml } from './views.js';
import { startRide } from './scene.js';

const app = document.getElementById('app');
const state = { which: [] };
let content = null, stopRide = null;
const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

function render(opts = {}) {
  if (stopRide) { stopRide(); stopRide = null; }
  const r = route(location.hash, content);
  const want = r.view === 'front' ? '#/' : r.view === 'ride' ? '#/ride' : r.view === 'whichcard' ? '#/which/card' : `#/which/${r.i + 1}`;
  if (location.hash && location.hash !== want) history.replaceState(null, '', want);   // an address we do not know
  app.classList.toggle('cardpage', r.view === 'whichcard');
  if (r.view === 'ride') stopRide = startRide(app, content);
  else app.innerHTML = r.view === 'which' ? whichHtml(content, r.i, state) : r.view === 'whichcard' ? whichCardHtml(content) : frontHtml(content);
  if (!opts.stay) window.scrollTo(0, 0);
  const target = app.querySelector(opts.focus || '[tabindex="-1"]');
  if (target && opts.moveFocus !== false) target.focus({ preventScroll: true });
}

// After a tap the screen stays put and the why opens under the option. Scroll only as far as needed: down until the
// why is in view (but never so far that its option leaves the top), or up if closing another why moved the option away.
function reveal(k) {
  const btn = app.querySelector(`button[data-pick="${k}"]`), why = app.querySelector('.why');
  if (!btn || !why) return;
  const b = btn.getBoundingClientRect(), w = why.getBoundingClientRect(), h = window.innerHeight;
  let by = 0;
  if (w.bottom > h - 12) by = Math.min(w.bottom - h + 12, b.top - 8);
  if (b.top < 8) by = b.top - 8;
  if (Math.abs(by) > 1) window.scrollBy({ top: by, behavior: calm() ? 'auto' : 'smooth' });
}

app.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-pick]');
  if (!btn) return;
  const k = Number(btn.dataset.pick);
  if (!pick(state, route(location.hash, content), k, content)) return;
  render({ stay: true, focus: `button[data-pick="${k}"]` });
  reveal(k);
});
window.addEventListener('hashchange', () => render());

async function start() {
  try {
    const res = await fetch(new URL('../data/content.json', import.meta.url));
    content = await res.json();
    try { await Promise.all([document.fonts.load('500 20px "Jost"'), document.fonts.load('500 20px "Playfair Display"')]); } catch { /* show it anyway */ }
    render({ moveFocus: false });
  } catch (err) {
    console.error(err);
    app.textContent = 'This page could not load. Please try again.';
  }
}
start();
