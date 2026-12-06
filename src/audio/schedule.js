// Turns the song data into note events. Pure: no audio, no clock. The engine plays what this returns,
// and the tests read it as numbers (timing, range, key) because nobody could listen on the build box.
import { STEPS_PER_BAR, BARS, STEP_SECONDS, TUNE, CHORDS, WORRY, WORRY_CHORDS, CHORD_TONES, DRUMS, CHING, MOODS, DRUM_VOL, PENTATONIC } from './song.js';

const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midiOf(name) {
  const m = /^([A-G])(b|#)?(-?\d)$/.exec(name);
  if (!m) throw new Error('bad note name: ' + name);
  return 12 * (Number(m[3]) + 1) + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
export const freqOf = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

// One bar of a lead line (8 quaver tokens) to notes: { step, dur (in steps), midi, roll }.
export function parseBar(line) {
  const tokens = line.trim().split(/\s+/);
  if (tokens.length !== 8) throw new Error('a bar needs 8 tokens: ' + line);
  const notes = [];
  tokens.forEach((tok, i) => {
    if (tok === '-') return;
    if (tok === '_') { if (!notes.length) throw new Error('hold with nothing to hold: ' + line); notes[notes.length - 1].dur += 2; return; }
    const roll = tok.endsWith('~');
    notes.push({ step: i * 2, dur: 2, midi: midiOf(roll ? tok.slice(0, -1) : tok), roll });
  });
  return notes;
}

// The next-but-one pentatonic note below: a soft parallel harmony that stays in the scale.
export function harmonyBelow(midi) {
  let m = midi; let found = 0;
  while (found < 2) { m--; if (PENTATONIC.includes(((m % 12) + 12) % 12)) found++; }
  return m;
}

const chordMidi = (chord, octave) => CHORD_TONES[chord].map((n) => midiOf(n + octave));

function bassFor(kind, chord, bar) {
  const root = midiOf(CHORD_TONES[chord][0] + '3'); // C3..B3: 131 to 247 Hz, with a square wave so a phone can hear it
  const fifth = root + 7 > midiOf('C4') ? root - 5 : root + 7;
  const up = root + 12 > midiOf('C4') ? root : root + 12;
  const out = [];
  if (kind === 'bounce') [root, up, fifth, up, root, up, fifth, up].forEach((m, i) => out.push({ step: i * 2, dur: 1.6, midi: m }));
  else if (kind === 'walk') [root, up, fifth, up, root, fifth, up, bar % 2 ? fifth : root].forEach((m, i) => out.push({ step: i * 2, dur: 1.8, midi: m }));
  else if (kind === 'pedal') for (let i = 0; i < 8; i++) out.push({ step: i * 2, dur: 1, midi: i % 2 ? root + 12 > midiOf('C4') ? root : root : root });
  else if (kind === 'long') out.push({ step: 0, dur: 7, midi: root }, { step: 8, dur: 7, midi: fifth });
  return out;
}

// Every note of one bar of one mood. step is in semiquavers from the bar line and may be fractional (rolls).
export function eventsForBar(moodName, barIndex) {
  const mood = MOODS[moodName];
  if (!mood) throw new Error('unknown mood: ' + moodName);
  const bar = ((barIndex % BARS) + BARS) % BARS;
  const ev = [];
  const push = (layer, step, dur, midi, vol, extra = {}) => ev.push({ layer, step, dur, midi, freq: freqOf(midi), vol, ...extra });

  // lead line
  let notes; let chord;
  if (mood.line === 'worry') { notes = parseBar(WORRY[bar % WORRY.length]); chord = WORRY_CHORDS[bar % WORRY_CHORDS.length]; }
  else if (mood.half) {
    // half time: one written bar is spread over two bars, so the tune drifts by at half speed on the same grid
    const src = parseBar(TUNE[Math.floor(bar / 2) % TUNE.length]);
    const second = bar % 2 === 1;
    notes = src.map((n) => ({ ...n, step: n.step * 2 - (second ? STEPS_PER_BAR : 0), dur: n.dur * 2 }))
      .filter((n) => n.step < STEPS_PER_BAR && n.step + n.dur > 0)
      .map((n) => (n.step < 0 ? null : { ...n, dur: Math.min(n.dur, STEPS_PER_BAR - n.step + 4) })).filter(Boolean);
    chord = CHORDS[Math.floor(bar / 2) % CHORDS.length];
  } else { notes = parseBar(TUNE[bar]); chord = CHORDS[bar]; }

  for (const n of notes) {
    const strikes = [];
    if (n.roll) { const gap = mood.half ? 2 : 1; for (let s = 0; s < n.dur - 0.01; s += gap) strikes.push({ step: n.step + s, dur: gap, vol: s === 0 ? 1 : 0.6 }); }
    else strikes.push({ step: n.step, dur: n.dur, vol: 1 });
    for (const st of strikes) {
      push('lead', st.step, st.dur, n.midi, mood.lead * st.vol, { wobble: !!mood.wobble });
      if (mood.octave) push('octave', st.step, st.dur, n.midi + 12, mood.octave * st.vol);
      if (mood.harmony && st.vol === 1) push('harmony', st.step, st.dur, harmonyBelow(n.midi), mood.harmony);
    }
  }

  for (const b of bassFor(mood.bass, chord, bar)) push('bass', b.step, b.dur, b.midi, mood.bassVol);

  if (mood.arp) { const tones = chordMidi(chord, 5); const pat = [0, 1, 2, 1]; for (let s = 0; s < STEPS_PER_BAR; s++) push('arp', s, 0.9, tones[pat[s % 4]], mood.arp); }
  if (mood.twinkle) {
    const run = ['C6', 'E6', 'G6', 'A6', 'C7', 'A6', 'G6', 'E6'].map(midiOf);
    for (let s = 0; s < STEPS_PER_BAR; s++) if ((s + bar) % 8 !== 7) push('twinkle', s, 0.8, run[(s + bar * 3) % run.length], mood.twinkle * (s % 4 === 0 ? 1 : 0.7));
  }
  if (mood.drone) { push('drone', 0, STEPS_PER_BAR, midiOf('C4'), mood.drone); push('drone', 0, STEPS_PER_BAR, midiOf('G4'), mood.drone); }

  const d = DRUMS[mood.drums];
  for (const part of ['kick', 'snare', 'hat']) for (let s = 0; s < STEPS_PER_BAR; s++) { const c = d[part][s]; if (c !== '.') ev.push({ layer: part, step: s, dur: 1, vol: DRUM_VOL[part] * (c === 'X' ? 1 : 0.7) }); }
  const ch = CHING[mood.ching];
  for (let s = 0; s < STEPS_PER_BAR; s++) { if (ch[s] === 'o') ev.push({ layer: 'ching', step: s, dur: 3, vol: DRUM_VOL.ching }); if (ch[s] === '+') ev.push({ layer: 'chap', step: s, dur: 1, vol: DRUM_VOL.chap }); }

  return ev.sort((a, b) => a.step - b.step);
}

// A whole stretch as a flat list with times in seconds: what the offline check and the tests read.
export function render(moodName, bars = BARS, startBar = 0) {
  const out = [];
  for (let b = 0; b < bars; b++) for (const e of eventsForBar(moodName, startBar + b)) out.push({ ...e, bar: startBar + b, time: (b * STEPS_PER_BAR + e.step) * STEP_SECONDS, seconds: e.dur * STEP_SECONDS });
  return out;
}
