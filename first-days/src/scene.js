// The taxi ride on the page: a framed picture, then captions and speech under it, then choices. One node at a time.
// The order of things is decided by src/runner.js; this file only draws what it is told and passes taps and typing on.
// The words of a node stay on screen until the next node. Tap the picture or the words to skip the pauses.
// Nothing here keeps or sends anything: a typed reply is handed to the runner once and the box is emptied.
import { drawPicture, taxiActor } from './art/pictures.js';
import { createRunner } from './runner.js';
import { beatHtml, choicesHtml, typedHtml, endHtml } from './sceneviews.js';

export function startRide(app, content) {
  const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  app.innerHTML = '<section class="ride"><div class="stage"><div class="frame" aria-hidden="true"></div></div><div class="log" aria-live="polite" tabindex="-1"></div><div class="acts"></div></section>';
  const ride = app.querySelector('.ride'), frame = ride.querySelector('.frame'), log = ride.querySelector('.log'), acts = ride.querySelector('.acts');

  // The picture as it stands, with no movement. Only ever the drawing: nothing is laid over it.
  function still(st) { const pic = drawPicture(st); pic.classList.add('still'); frame.replaceChildren(pic); return pic; }

  const view = {
    clear(node) {
      log.innerHTML = ''; acts.innerHTML = ''; log.focus({ preventScroll: true });
      ride.classList.remove('typing'); ride.classList.toggle('ended', !!node.end);
      window.scrollTo(0, 0);
    },
    async paint(st, prev, ctl) {
      const move = !calm && !ctl.fast();
      if (st.picture === prev.picture) { still(st); return; }
      if (st.picture === 'taxiIn' && move) {          // the taxi slides in along the kerb, then we are at its open door
        const taxi = taxiActor(); taxi.classList.add('slide-in');
        frame.replaceChildren(drawPicture({ picture: 'kerb' }), taxi);
        await ctl.pause(1250); if (!ctl.alive()) return;
        still(st).classList.add('fadein');
        await ctl.pause(450); return;
      }
      if (st.picture === 'taxiOut' && move) {         // and drives off
        const taxi = taxiActor(); taxi.classList.add('slide-out');
        frame.replaceChildren(drawPicture(st), taxi);
        await ctl.pause(1250); if (!ctl.alive()) return;
        taxi.remove(); return;
      }
      still(st).classList.remove('still');
      await ctl.pause(650);
    },
    say(beat, ctl) {
      log.insertAdjacentHTML('beforeend', beatHtml(beat, content));
      if (!ctl.fast()) log.lastElementChild.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    },
    choices(node, id, ctl) {
      acts.innerHTML = (node.typed ? typedHtml(node, content) : '') + choicesHtml(node, content);
      if (!ctl.fast() && !calm) acts.lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
    end(node) { acts.innerHTML = endHtml(node, content); },
  };
  const timer = calm ? (fn) => { fn(); return () => {}; } : (fn, ms) => { const t = setTimeout(fn, ms); return () => clearTimeout(t); };
  const runner = createRunner({ content, view, timer });

  ride.addEventListener('click', (e) => {
    const again = e.target.closest('[data-again]'), go = e.target.closest('[data-goto]');
    if (again) { frame.replaceChildren(); runner.again(); }
    else if (go) runner.choose(go.dataset.goto);
    else if (e.target.closest('.frame, .log')) runner.hurry();
  });
  // A typed reply goes to the runner, which matches it in the browser. The box is emptied at once; the words are never
  // shown back, stored or sent.
  ride.addEventListener('submit', (e) => {
    const form = e.target.closest('form.typed'); if (!form) return;
    e.preventDefault();
    const input = form.querySelector('input'), matched = runner.reply(input.value);
    input.value = '';
    if (matched) input.blur(); else form.querySelector('.missed').hidden = false;
  });
  ride.addEventListener('focusin', (e) => { if (e.target.matches && e.target.matches('.typed input')) ride.classList.add('typing'); });
  ride.addEventListener('focusout', (e) => { if (e.target.matches && e.target.matches('.typed input')) ride.classList.remove('typing'); });

  runner.play(content.scene.start);
  return () => runner.stop();
}
