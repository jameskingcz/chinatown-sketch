// The slim player for "Thailand: your first days": front page, lesson, the taxi ride, quiz. About as small as it can be.
// It keeps nothing: which answer you tapped lives in memory until the page is closed; what you type is never kept at all.
import { route, frontHtml, lessonHtml, quizHtml } from './views.js';
import { startRide } from './scene.js';

const app = document.getElementById('app');
const state = { predict: null, quiz: [] };
// The draft strip can wrap to two lines on a narrow phone. Anything pinned under it sits below its real height.
const strip = document.querySelector('.draft');
const fitStrip = () => { if (strip) document.documentElement.style.setProperty('--strip', strip.offsetHeight + 'px'); };
window.addEventListener('resize', fitStrip);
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

app.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-predict], button[data-answer]');
  if (!btn || btn.disabled) return;
  const r = route(location.hash, state, content);
  if (btn.dataset.predict != null && r.view === 'lesson') { state.predict = Number(btn.dataset.predict); location.hash = `#/lesson/${r.i + 2}`; }
  if (btn.dataset.answer != null && r.view === 'quiz' && state.quiz[r.i] == null) {
    state.quiz[r.i] = Number(btn.dataset.answer);
    render({ stay: true, moveFocus: false });
    const result = app.querySelector('.result'); if (result) result.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
});
window.addEventListener('hashchange', () => render());

async function start() {
  try {
    const res = await fetch(new URL('../data/content.json', import.meta.url));
    content = await res.json();
    try { await Promise.all([document.fonts.load('500 20px "Jost"'), document.fonts.load('500 20px "Playfair Display"')]); } catch { /* show it anyway */ }
    fitStrip();
    render({ moveFocus: false });
  } catch (err) {
    console.error(err);
    app.textContent = 'This page could not load. Please try again.';
  }
}
start();
