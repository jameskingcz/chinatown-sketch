// The pictures of the taxi scene, drawn in code in the game's style (frame C: flat shapes, thick ink line, the street palette).
// A picture is 200 by 150 units, drawn at 4 texture pixels per unit. What may be shown is fixed by the content file
// (the scene's own list; see NOTES.md) and by games/bangkok-day/THAI-LOOK.md: nothing on the dashboard but the meter;
// the driver is an ordinary man at work.
import { V, PAL } from './vec.js';
import { face } from './face.js';
import { kerbRoad, W, H } from './kerb.js';
import { taxiSide } from './taxi.js';
import { DRIVER, taxiDoor, backSeat, hotel } from './drawings.js';
import { rideApp } from './rideapp.js';
export { PICTURES, MOODS } from './names.js';

const LOOK = { plain: { eyes: 'dot', mouth: 'flat' }, smile: { eyes: 'happy', mouth: 'smile' }, lookAway: { eyes: 'dot', mouth: 'flat' } };
function driverFace(mood) {
  const v = face({ ...DRIVER, ...(LOOK[mood] || LOOK.plain) });
  if (mood === 'lookAway') {   // ours, drawn over the game's plain face: the same dot eyes, moved two units towards the road ahead. A man watching the road.
    for (const x of [24, 40]) { v.el(x, 28, 2.5, 3.1, DRIVER.skin, 0); v.el(x - 2, 28, 2, 2.6, '#1f1a24', 0); }
  }
  return v.c;
}

const taxiCanvas = (s) => taxiSide(PAL.taxiGreen, PAL.taxiYellow, s).c;
// Where the side-on taxi stands at the kerb, in picture units (three times the game's size).
const AT = { x: 31, y: 46.5, w: 138, h: 72 };

const DRAW = {
  kerb(v) { kerbRoad(v, true); },
  taxiDoor,
  backSeat,
  hotel,
  rideApp,
};
// Until a picture has its own drawing it falls back to the kerb, so the scene always has something honest to show.
export function hasDrawing(name) { return !!DRAW[name]; }

// state: { picture, face, meter }. Returns a canvas for the frame. "taxiIn" is the taxi once it has stopped (the close-up
// at the open door); "taxiOut" is the kerb it leaves behind. The slide itself is taxiActor(), moved by the page.
export function drawPicture(state) {
  const v = new V(W, H, 4), name = state.picture === 'taxiIn' ? 'taxiDoor' : state.picture === 'taxiOut' ? 'kerb' : state.picture;
  try { (DRAW[name] || DRAW.kerb)(v, state, driverFace); } catch (e) { console.warn('picture failed:', name, e); }
  v.c.className = 'pic'; v.c.dataset.picture = DRAW[name] ? name : 'kerb (stand-in for ' + name + ')';
  return v.c;
}

// The taxi that slides in or out along the kerb: the game's side-on taxi, green over yellow.
export function taxiActor() {
  const c = taxiCanvas(12);
  c.className = 'actor';
  Object.assign(c.style, { left: `${AT.x / W * 100}%`, top: `${AT.y / H * 100}%`, width: `${AT.w / W * 100}%`, height: `${AT.h / H * 100}%` });
  return c;
}
