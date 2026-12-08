// The itinerary strip as data: what the strip shows, from the rules' view. No DOM in here (tests/routeloop.test.mjs).
// v: game.view(). Returns null when there is no route (the old street).
const clk = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');
export function stripModel(v) {
  const r = v && v.route, q = (v && v.quest) || {}; if (!r) return null;
  // a missed stop (session 71: its place can no longer do it today) is passed by: the next stop is the first one neither done nor missed
  const next = r.stops.find((s) => !s.done && !s.missed) || null, done = r.stops.filter((s) => s.done).length;
  const rows = r.stops.map((s) => ({ n: s.n, id: s.placeId, done: !!s.done, missed: !s.done && !!s.missed, next: s === next, finish: !!s.finish,
    text: s.finish && r.monday && s.title ? s.title : s.short,                      // the Monday title says where supper is instead
    sub: s.finish && s.title && !(r.monday) ? s.title : s.name,
    from: !s.done && !s.missed && s.opensAt != null && v.minute < s.opensAt ? 'from ' + clk(s.opensAt) : '' }));
  const d = r.detour; let detour = null;
  if (d) { // optional, never a box: the note, and whether it can still be had
    const word = d.state === 'eaten' ? 'eaten' : d.state === 'soldout' ? 'sold out' : d.reachable === false ? 'too late now' : d.reachable === true ? 'still time' : '';
    detour = { id: d.placeId, note: detourLabel(d), state: d.state, word, gone: d.state === 'soldout' || d.state === 'eaten' || d.reachable === false }; }
  return { title: q.title || q.name || '', done, of: r.stops.length, rows, detour, note: r.note || null, late: !!v.late && !(q.outcome === 'won'), won: q.outcome === 'won' };
}
// The detour in a few words a first-time player needs (stranger test): "braised goose, until 16:50". Words in FLAGGED.md.
const DETOUR_SHORT = { 'urai-braised-goose': 'braised goose' };
export function detourLabel(d) { if (!d) return ''; const n = DETOUR_SHORT[d.placeId] || d.name || ''; return d.soldOutAt != null ? `${n}, until ${clk(d.soldOutAt)}` : n; }
// The tag on a missed stop's row in the itinerary (session 71; builder-written, FLAGGED.md): its place can no longer do it today.
export const MISSED_WORD = 'missed';
// What the score pill shows when the number moves: "+5 · hot bowl". change: a whole number; why: a few words or ''.
export function scoreFloat(change, why) { if (!change) return ''; return (change > 0 ? '+' : '−') + Math.abs(change) + (why ? ' · ' + why : ''); }
// Version 7. The mission chip's one line: the next stop in the rules' own short words ("Slurp something"); when all three are
// ticked, the walk's own title. m: what stripModel returned.
export function chipText(m) { if (!m) return ''; const next = m.rows.find((r) => r.next); return next ? next.text : m.title; }
// The purse: baht left, with a comma for thousands ("\u0e3f1,420"). null when the rules give no money.
export function baht(n) { return '\u0e3f' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
export function purseText(money) { return typeof money === 'number' && isFinite(money) ? baht(money) : ''; }
// A price beside the purse inside a scene: "\u0e3f80 of \u0e3f1,420". price: what the choice costs; money: what is in the purse.
export function priceOfPurse(price, money) { return typeof money === 'number' && isFinite(money) ? `${baht(price)} of ${baht(money)}` : baht(price); }
// Flavour lines ("Sun on your neck..."): at most once each per day, never while a prompt is up or another line is showing, and
// never two within FLAVOUR_GAP_MS. said: a Set of lines already shown; lastAt: when the last one showed (ms).
export const FLAVOUR_GAP_MS = 8000;
export function flavourOk(text, { said, lastAt, now, prompt, busy }) { return !!text && !said.has(text) && !prompt && !busy && now - lastAt >= FLAVOUR_GAP_MS; }
// A place's tag (a DOM marker or the world's own name label) never draws under the top row, where half its words would show
// between the chip and the numbers: hidden while its top reaches up to the row's bottom edge. tagTop, rowBottom: CSS pixels;
// rowBottom 0 (not measured yet) hides nothing.
export function underRow(tagTop, rowBottom, air = 2) { return rowBottom > 0 && tagTop < rowBottom + air; }
// The itinerary opens by itself once and shuts by itself after a while; never while a finger is on it, nor just after a touch
// (the tap that was meant for a row would land on the street instead). touchedAt: when it was last touched (ms).
export const ITIN_GRACE_MS = 1500;
export function itinMayShut({ now, touchedAt, down }) { return !down && now - touchedAt >= ITIN_GRACE_MS; }
// Where the open itinerary scrolls (a Monday's note on a short phone) it shows a cue at its foot while there is more below.
// box: the scrolling element (or its three numbers). A pixel or two of rounding is not a scroll.
export function moreBelow(box) { return !!box && box.scrollHeight - box.clientHeight - box.scrollTop > 3; }
