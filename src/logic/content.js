// Loading and indexing the content JSON. No fetch in here: the caller passes a loader.

export async function loadContent(loadJson) {
  const [places, events, tips, extras, scenes] = await Promise.all(['places', 'events', 'tips', 'extras', 'scenes'].map((n) => loadJson(n)));
  return { places, events, tips, extras, scenes };
}

export function indexContent(raw) {
  if (raw.place && raw.card) return raw; // already indexed
  const places = [...raw.places.places, ...raw.places.transport];
  const place = Object.fromEntries(places.map((p) => [p.id, p]));
  const cards = raw.events.events;
  const card = Object.fromEntries(cards.map((c) => [c.id, c]));
  const square = Object.fromEntries(raw.extras.squares.map((s) => [s.id, s]));
  const tip = Object.fromEntries(raw.tips.tips.map((t) => [t.id, t]));
  const S = raw.scenes;
  if (!S || !S.quest) throw new Error('content: scenes.json is missing (loadContent loads it; run node tools/content/build.mjs)');
  const scenes = [...S.scenes, ...(S.incidents || []), S.disasters.tuk_tuk.scene, S.disasters.lizard.scene, S.disasters.step.scene];
  const scene = Object.fromEntries(scenes.map((x) => [x.id, x]));
  const sceneOfPlace = Object.fromEntries(S.scenes.filter((x) => x.place).map((x) => [x.place, x]));
  const sceneOfThing = Object.fromEntries(S.scenes.filter((x) => x.thing).map((x) => [x.thing, x]));
  return { raw, places, place, cards, card, square, squares: raw.extras.squares, tips: raw.tips.tips, tip, extras: raw.extras,
    S, scene, sceneOfPlace, sceneOfThing,
    start: raw.events.meta.start, checked: raw.places.meta.checked, closedLines: raw.places.closedLines, maxBehaviour: raw.tips.meta.max_behaviour };
}

// Zone of a point: the zone of the nearest known place. Crude, cheap and good enough for a 1.6 km map.
export function zoneOf(C, lat, lon) {
  let best = null; let bestD = Infinity;
  const k = Math.cos(13.74 * Math.PI / 180);
  for (const p of C.places) {
    const dy = p.lat - lat; const dx = (p.lon - lon) * k;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best ? best.zone : null;
}
