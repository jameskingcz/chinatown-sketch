// The itinerary strip as data: what the strip shows, from the rules' view. No DOM in here (tests/routeloop.test.mjs).
// v: game.view(). Returns null when there is no route (the old street).
const clk = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');
export function stripModel(v) {
  const r = v && v.route, q = (v && v.quest) || {}; if (!r) return null;
  const next = r.stops.find((s) => !s.done) || null, done = r.stops.filter((s) => s.done).length;
  const rows = r.stops.map((s) => ({ n: s.n, id: s.placeId, done: !!s.done, next: s === next, finish: !!s.finish,
    text: s.finish && r.monday && s.title ? s.title : s.short,                      // the Monday title says where supper is instead
    sub: s.finish && s.title && !(r.monday) ? s.title : s.name,
    from: !s.done && s.opensAt != null && v.minute < s.opensAt ? 'from ' + clk(s.opensAt) : '' }));
  const d = r.detour; let detour = null;
  if (d) { // optional, never a box: the note, and whether it can still be had
    const word = d.state === 'eaten' ? 'eaten' : d.state === 'soldout' ? 'sold out' : d.reachable === false ? 'too late now' : d.reachable === true ? 'still reachable' : '';
    detour = { id: d.placeId, note: detourLabel(d), state: d.state, word, gone: d.state === 'soldout' || d.state === 'eaten' || d.reachable === false }; }
  return { title: q.title || q.name || '', done, of: r.stops.length, rows, detour, note: r.note || null, late: !!v.late && !(q.outcome === 'won'), won: q.outcome === 'won' };
}
// The detour in a few words a first-time player needs (stranger test): "braised goose, until 16:50". Words in FLAGGED.md.
const DETOUR_SHORT = { 'urai-braised-goose': 'braised goose' };
export function detourLabel(d) { if (!d) return ''; const n = DETOUR_SHORT[d.placeId] || d.name || ''; return d.soldOutAt != null ? `${n}, until ${clk(d.soldOutAt)}` : n; }
// What the score pill shows when the number moves: "+5 · hot bowl". change: a whole number; why: a few words or ''.
export function scoreFloat(change, why) { if (!change) return ''; return (change > 0 ? '+' : '−') + Math.abs(change) + (why ? ' · ' + why : ''); }
