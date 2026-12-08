// Nothing covers the walker (James's standing rule). The DOM overlays keep clear by layout (questhud.js); this is the same
// rule for the street's own signs, which are drawn in the world: a blue street-name plate, a blade sign and its neon, a shop
// board, a place's sign and its name label. While one of them is drawn in front of the walker's body, or above the marker
// over the head, it fades back to SIGN_FADE (still there: the signs are the look of the street) and comes back when the
// walker has gone by. Pure: no Phaser in here (tests/cover.test.mjs). All boxes are world pixels.
export const SIGN_FADE = 0.3;         // how much of a sign is left while it stands over the walker
export const FADE_AIR = 8;            // the fade starts this far before the sign reaches the walker (about an eighth of a second of walking)
export const FADE_RATE = 16;          // a second: how fast a sign fades and comes back
export const MARKER_DEPTH = 399995;   // the marker over the head is drawn above everything that stands on the street (scene.js: DEPTH_TOP - 5)

// The walker's two parts, feet at (x, y): the body (22 by 30, drawn at the depth of the feet) and the marker over the head
// (11 by 8, bobbing a pixel or two).
export function walkerParts(x, y) {
  return { body: { l: x - 11, t: y - 30, r: x + 11, b: y + 2, depth: y }, marker: { l: x - 6, t: y - 39, r: x + 6, b: y - 27, depth: MARKER_DEPTH } };
}
const hit = (a, b, air) => a.r > b.l - air && a.l < b.r + air && a.b > b.t - air && a.t < b.b + air;
// Which part of the walker a sign is drawn over: 'marker', 'body' or null. sign: { l, t, r, b, depth }. air: how near counts
// (0 for the strict count; FADE_AIR for the fade, sideways and in depth: a plate the walker is about to step behind fades
// before the feet pass it).
export function signOver(sign, me, air = 0, markerAir = air) {   // markerAir: the air round the marker alone (a name label: 0)
  if (sign.depth > me.marker.depth && hit(sign, me.marker, markerAir)) return 'marker';
  if (sign.depth > me.body.depth - air && hit(sign, me.body, air)) return 'body';
  return null;
}
// What a sign's alpha should be heading for. kind: the sign's kind (scene.sign). A name label (session 71) has no air round the marker:
// with it the label greyed where the walk stops, up to 16 px short of a door. Round the body it keeps the air, so a walker passing under it never catches it solid.
export function fadeTo(sign, me, kind) { return signOver(sign, me, FADE_AIR, kind === 'label' ? 0 : FADE_AIR) ? SIGN_FADE : 1; }
export function easeAlpha(a, target, dt) { const n = target + (a - target) * Math.exp(-FADE_RATE * dt); return Math.abs(n - target) < 0.01 ? target : n; }
// A place's name label (props.js) stands LABEL_GAP above its sign's foot, plus LABEL_LIFT (session 71): at 38 alone it sat
// over the marker on the walker's head at the door and greyed there every time. Lifted, it clears the marker by about ten
// pixels (more than the bob and the fade's air), so at the door it stays whole. It still fades where it really covers.
export const LABEL_GAP = 38;
export const LABEL_LIFT = 16;   // 12 (the cold review's figure) still met the marker where the walk stops short of a door (up to 16 px, route.js arrivedAt), seen in shots/s71
export const labelFoot = (signY) => signY - LABEL_GAP - LABEL_LIFT;
