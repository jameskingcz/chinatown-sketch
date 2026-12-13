// The taxi scene as data: checking it, walking it, and working out what the picture shows after each beat.
// Pure functions, no DOM. A node has beats (played in order) and then exactly one of: choices, next, or end with a slip.
import { PICTURES, MOODS } from './art/names.js';
import { placeholders, lookup } from './text.js';

export { PICTURES, MOODS };
export const START_STATE = Object.freeze({ picture: null, face: null, meter: null });   // meter: null is dark, a number is lit
const SPEAKERS = ['driver', 'you'];
const isVisual = (b) => 'picture' in b || 'face' in b || 'meter' in b;

// A meter beat is "dark" or one placeholder for a figure, such as "{meterStart}". Returns null (dark) or the number.
export function meterValue(raw, content) {
  if (raw === 'dark') return null;
  const names = placeholders(raw);
  if (names.length !== 1 || raw !== `{${names[0]}}`) throw new Error('meter must be "dark" or one figure: ' + raw);
  const hit = lookup(names[0], content);
  if (!hit || hit.kind !== 'number') throw new Error('meter: no such figure: ' + raw);
  return hit.value;
}

// Everything wrong with a scene, as a list of plain sentences. An empty list means it can be played.
export function checkScene(scene, content) {
  const bad = [], nodes = scene.nodes || {}, ids = Object.keys(nodes);
  if (!nodes[scene.start]) bad.push(`the start node "${scene.start}" does not exist`);
  const outs = (n) => (n.choices ? n.choices.map((c) => c.goto) : n.next ? [n.next] : []);
  for (const id of ids) {
    const n = nodes[id], kinds = [Array.isArray(n.choices), typeof n.next === 'string', n.end === true].filter(Boolean).length;
    if (kinds !== 1) bad.push(`${id}: needs exactly one of choices, next or end`);
    for (const to of outs(n)) if (!nodes[to]) bad.push(`${id}: goes to "${to}", which does not exist`);
    if (n.end) {
      if (!n.slip || !n.slip.title || !Array.isArray(n.slip.lines) || !n.slip.lines.length) bad.push(`${id}: an end needs a receipt with a title and lines`);
      if (n.beats && n.beats.length) bad.push(`${id}: an end has no beats`);
    }
    for (const b of n.beats || []) {
      if ('picture' in b) { if (!PICTURES.includes(b.picture)) bad.push(`${id}: no picture called "${b.picture}"`); }
      else if ('face' in b) { if (!MOODS.includes(b.face)) bad.push(`${id}: no face called "${b.face}"`); }
      else if ('meter' in b) { try { meterValue(b.meter, content); } catch (e) { bad.push(`${id}: ${e.message}`); } }
      else if ('caption' in b) { if (!b.caption) bad.push(`${id}: an empty caption`); }
      else if ('bubble' in b) { if (!SPEAKERS.includes(b.bubble) || !b.text) bad.push(`${id}: a bubble needs a speaker (driver or you) and text`); }
      else bad.push(`${id}: a beat of no known kind`);
    }
    if (n.choices) {
      const buttons = n.choices.filter((c) => !c.typedOnly);
      if (!buttons.length) bad.push(`${id}: needs at least one choice with a button`);
      for (const c of buttons) if (!c.say) bad.push(`${id}: a choice with a button needs words`);
      for (const c of n.choices) {
        if (c.typedOnly && !n.typed) bad.push(`${id}: a typed-only choice in a node that takes no typing`);
        if (n.typed && (!Array.isArray(c.match) || !c.match.length)) bad.push(`${id}: every choice of a typed node needs phrases to match`);
        if (c.numberBelow && !(lookup(c.numberBelow, content) || {}).value) bad.push(`${id}: numberBelow names no figure`);
      }
    }
    if (n.typed && (!n.choices || !n.typedLabel || !n.fallback)) bad.push(`${id}: a typed node needs choices, a label and a fallback line`);
  }
  // every node can be reached, and no path comes back on itself
  const seen = new Set(), onPath = new Set();
  let loop = false;
  (function visit(id) {
    if (!nodes[id]) return;
    if (onPath.has(id)) { loop = true; return; }
    if (seen.has(id)) return;
    seen.add(id); onPath.add(id);
    for (const to of outs(nodes[id])) visit(to);
    onPath.delete(id);
  })(scene.start);
  if (loop) bad.push('a loop: some path never ends');
  for (const id of ids) if (!seen.has(id)) bad.push(`${id}: cannot be reached from the start`);
  return bad;
}

// Every way through, as lists of node names. Only call on a scene that passes checkScene (no loops).
export function paths(scene) {
  const out = [];
  (function walk(id, trail) {
    const n = scene.nodes[id], here = [...trail, id];
    if (n.end) { out.push(here); return; }
    const tos = n.choices ? [...new Set(n.choices.map((c) => c.goto))] : [n.next];
    for (const to of tos) walk(to, here);
  })(scene.start, []);
  return out;
}

// Group a node's beats into steps. A step is what changes in the picture, then the words that go with it (or none).
// Two pictures in a row are two steps, so a taxi can drive off before the next picture arrives.
export function steps(beats) {
  const out = [];
  let visual = [];
  for (const b of beats || []) {
    if (!isVisual(b)) { out.push({ visual, text: b }); visual = []; continue; }
    if ('picture' in b && visual.some((v) => 'picture' in v)) { out.push({ visual, text: null }); visual = []; }
    visual.push(b);
  }
  if (visual.length) out.push({ visual, text: null });
  return out;
}

// What the frame shows after a step's visual beats. A new picture clears the face and darkens the meter.
export function nextState(state, visual, content) {
  let st = { ...state };
  for (const b of visual) {
    if ('picture' in b) { if (b.picture !== st.picture) st = { picture: b.picture, face: null, meter: null }; }
    else if ('face' in b) st.face = b.face;
    else if ('meter' in b) st.meter = meterValue(b.meter, content);
  }
  return st;
}
