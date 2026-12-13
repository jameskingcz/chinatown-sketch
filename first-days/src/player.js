// The slim player for "Thailand: your first days": front page, lesson, the taxi ride, quiz. About as small as it can be.
// It keeps nothing: which answer you tapped lives in memory until the page is closed; what you type is never kept at all.
import { route, choose, frontHtml, lessonHtml, quizHtml } from './views.js';
import { startRide } from './scene.js';

const app = document.getElementById('app');
const state = { predict: null, quiz: [] };
let content = null, stopRide = null;

function render(opts = {}) {
  if (stopRide) { stopRide(); stopRide = null; }
  const r = route(location.hash, state, content);
  const want = r.view === 'front' ? '#/' : r.view === 'ride' ? '#/ride' : `#/${r.view}/${r.i + 1}`;
  if (location.hash && location.hash !== want) history.replaceState(null, '', want);   // a screen you may not see yet, or an address we do not know
  if (r.view === 'ride') stopRide = startRide(app, content);
  else app.innerHTML = r.view === 'lesson' ? lessonHtml(content, r.i, state) : r.view === 'quiz' ? quizHtml(content, r.i, state) : frontHtml(content);
  if (!opts.stay) window.scrollTo(0, 0);
  const target = app.querySelector(opts.focus || '[tabindex="-1"]');
  if (target && opts.moveFocus !== false) target.focus({ preventScroll: true });
}

// After a tap the screen stays put and the answer appears under the choices. If it starts low on the screen (or below
// it), scroll just far enough that it begins a little under the middle, without scrolling the tapped choice away.
function reveal() {
  const box = app.querySelector('.result'), mine = app.querySelector('.choice.yours');
  if (!box) return;
  const y = window.scrollY, h = window.innerHeight, top = box.getBoundingClientRect().top + y;
  let want = top - h * 0.55;
  if (mine) want = Math.min(want, mine.getBoundingClientRect().top + y - 8);
  want = Math.max(want, top - h + 120);   // but always show the start of the answer
  if (want > y + 1) window.scrollTo({ top: want, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

app.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-predict], button[data-answer]');
  if (!btn || btn.disabled) return;
  const kind = btn.dataset.predict != null ? 'predict' : 'answer';
  if (!choose(state, route(location.hash, state, content), kind, Number(btn.dataset[kind]), content)) return;
  render({ stay: true, focus: '.result' });
  reveal();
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
