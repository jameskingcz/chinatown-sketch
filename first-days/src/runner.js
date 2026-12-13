// The beat runner behind the taxi ride. No DOM in here: it tells a "view" what to do, so it can be tested without a page.
// The view needs five things: clear(node, id), paint(shownNow, shownBefore, ctl) (may be async), say(beat),
// choices(node, id) and end(node, id). There is no call for a portrait of the driver: his face is only ever part of the
// taxi close-up. A typed reply is matched and dropped here; nothing is kept.
import { steps, nextState, START_STATE } from './scenegraph.js';
import { matchReply } from './matcher.js';

const readTime = (beat) => Math.max(900, Math.min(2200, 600 + 20 * String(beat.caption || beat.text || '').length));

// What the frame should show for a scene state. The face counts only in the close-up, where the driver is drawn at the
// wheel; over any other picture (the hotel above all) it is dropped. byApp: you came by app car, so no taxi at the hotel.
export function shown(state, byApp) {
  return { picture: state.picture, face: state.picture === 'taxiIn' ? state.face || 'plain' : null, meter: state.meter, byApp: !!byApp };
}
const same = (a, b) => a.picture === b.picture && a.face === b.face && a.meter === b.meter && a.byApp === b.byApp;

// timer(fn, ms) must call fn later and return a function that cancels it. The page passes setTimeout; tests pass their own.
export function createRunner({ content, view, timer }) {
  const scene = content.scene;
  let state = START_STATE, byApp = false, run = 0, fast = false, pending = null, at = null, ready = false;

  // A pause that a tap can cut short. Once a node has been hurried, the rest of it plays without pauses.
  const pause = (ms) => new Promise((done) => {
    if (fast || ms <= 0) return done();
    let cancel = null;
    const finish = () => { pending = null; done(); };
    pending = () => { if (cancel) cancel(); finish(); };
    cancel = timer(finish, ms);
  });

  async function play(id) {
    const node = scene.nodes[id];
    if (!node) return;
    const my = ++run;
    if (pending) pending();
    at = id; fast = false; ready = false;
    const ctl = { pause, alive: () => my === run, fast: () => fast };
    view.clear(node, id);
    if (node.end) { view.end(node, id); ready = true; return; }
    const list = steps(node.beats);
    for (const step of list) {
      const before = shown(state, byApp);
      state = nextState(state, step.visual, content);
      if (state.picture === 'rideApp') byApp = true;
      const now = shown(state, byApp);
      if (!same(now, before)) { await view.paint(now, before, ctl); if (my !== run) return; }
      if (!step.text) continue;
      view.say(step.text, ctl);
      await pause(step === list.at(-1) ? 500 : readTime(step.text)); if (my !== run) return;
    }
    view.choices(node, id, ctl);
    ready = true;
  }

  const offers = (node, goto) => !!node && !node.end && (node.choices ? node.choices.some((c) => c.goto === goto) : node.next === goto);
  return {
    play,
    get at() { return at; },
    // A tap on a choice (or on "Carry on"). Only what the node offers, and only once it has finished speaking.
    choose(goto) { if (!ready || !offers(scene.nodes[at], goto)) return false; play(goto); return true; },
    // A typed reply. True if it matched one of the node's choices (and the scene has moved on), false if not.
    reply(typed) {
      const node = scene.nodes[at];
      if (!ready || !node || !node.typed) return false;
      const goto = matchReply(typed, node.choices, content.numbers);
      if (!goto || !scene.nodes[goto]) return false;
      play(goto); return true;
    },
    again() { state = START_STATE; byApp = false; play(scene.start); },
    hurry() { fast = true; if (pending) pending(); },
    stop() { run++; ready = false; if (pending) pending(); },
  };
}
