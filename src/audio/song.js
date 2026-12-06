// The tune, as data, so it can be tuned without touching the engine.
// Key of C, major pentatonic (C D E G A): the five-note shape of a lot of luk thung and molam melody.
// Written by Teek on 5 Dec 2026 on a box with no speakers. NOBODY HAS HEARD THIS YET. Expect to move notes.
//
// Grid: 4/4, 132 beats a minute, 16 steps (semiquavers) to the bar. Lead lines are written in quavers: 8 tokens a bar.
// Tokens: a note name (C5), '-' rest, '_' hold the previous note, and a trailing '~' for a ranat-style roll
// (the note is struck again and again, fast, for as long as it is held).

export const BPM = 132;
export const STEPS_PER_BAR = 16;
export const BARS = 16;                      // the loop length shared by every mood
export const KEY = 'C';
export const PENTATONIC = [0, 2, 4, 7, 9];   // C D E G A as pitch classes
export const STEP_SECONDS = 60 / BPM / 4;

// The main tune: A A2 B A3, four bars each. Meant to be hummable: the first two bars are the hook.
export const TUNE = [
  // A
  'E5 G5 A5 G5 E5 D5 C5 D5',
  'E5 G5 A5 C6 A5~ _ G5 -',
  'A5 C6 A5 G5 E5 G5 E5 D5',
  'C5 D5 E5 D5 C5~ _ _ -',
  // A2: the hook again, reaching one note higher
  'E5 G5 A5 G5 E5 D5 C5 D5',
  'E5 G5 A5 C6 D6~ _ C6 -',
  'A5 C6 A5 G5 E5 D5 C5 A4',
  'C5 - C5 D5 C5~ _ _ -',
  // B: call and response, off the beat
  'G5 - G5 A5 - G5 E5 D5',
  'E5 - E5 G5 - E5 D5 C5',
  'D5 E5 G5 A5 C6 A5 G5 E5',
  'D5~ _ _ - G5 A5 C6 D6',
  // A3: the hook from the top of the keyboard, then home
  'E6 D6 C6 A5 G5 A5 C6 A5',
  'G5 E5 G5 A5 C6~ _ A5 -',
  'A5 C6 A5 G5 E5 D5 C5 A4',
  'C5 D5 E5 G5 C6~ _ _ -',
];
export const CHORDS = ['C', 'C', 'Am', 'C', 'C', 'C', 'Am', 'C', 'G', 'Am', 'C', 'G', 'C', 'Am', 'F', 'C'];

// The worried turn (a scam, an obstacle): same notes, but it sits on A (the relative minor), low and nagging,
// with one note from outside the scale (E flat) as the raised eyebrow. Four bars, repeated.
export const WORRY = [
  'A4 - A4 C5 - A4 Eb5 D5',
  'A4 - A4 C5 - A4 G4 -',
  'A4 - A4 C5 - A4 Eb5 D5',
  'C5 A4 G4 A4 - - E5 -',
];
export const WORRY_CHORDS = ['Am', 'Am', 'Am', 'Am'];

export const CHORD_TONES = { C: ['C', 'E', 'G'], Am: ['A', 'C', 'E'], G: ['G', 'B', 'D'], F: ['F', 'A', 'C'] };

// Percussion patterns over 16 steps. x = hit, X = accented hit, . = nothing.
export const DRUMS = {
  light:  { kick: 'X.....x.X.......', snare: '................', hat: 'x.x.x.x.x.x.x.x.' },
  full:   { kick: 'X.....x.X.....x.', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.' },
  full16: { kick: 'X..x..x.X..x..x.', snare: '....X.......X..x', hat: 'xxxxxxxxxxxxxxxx' },
  tick:   { kick: 'X...............', snare: '................', hat: 'x.xxx.xxx.xxx.xx' },
  sparse: { kick: 'X...............', snare: '................', hat: 'x.......x.......' },
};
// Ching and chap: the little hand cymbals that keep time in Thai music. o = ching (open, rings), + = chap (damped, the strong beat).
export const CHING = {
  thai:  'o...+...o...+...',
  every: 'o.o.+.o.o.o.+.o.',
  chap:  '....+.......+...',
  one:   'o...............',
  none:  '................',
};

// Each mood is a recipe over the same grid, key and loop length, so the engine can change mood on any bar line.
// Volumes are per layer, 0 to 1, before the master. Tuned by arithmetic, not by ear.
export const MOODS = {
  main:    { line: 'tune',  lead: 0.30, octave: 0,    harmony: 0,    bass: 'bounce', bassVol: 0.20, drums: 'light',  ching: 'thai',  drone: 0.035, arp: 0,    twinkle: 0 },
  worried: { line: 'worry', lead: 0.28, octave: 0,    harmony: 0,    bass: 'pedal',  bassVol: 0.20, drums: 'tick',   ching: 'chap',  drone: 0,     arp: 0,    twinkle: 0 },
  lift:    { line: 'tune',  lead: 0.30, octave: 0,    harmony: 0.13, bass: 'bounce', bassVol: 0.20, drums: 'full',   ching: 'thai',  drone: 0.035, arp: 0.06, twinkle: 0 },
  sparkle: { line: 'tune',  lead: 0.28, octave: 0,    harmony: 0,    bass: 'bounce', bassVol: 0.16, drums: 'light',  ching: 'every', drone: 0,     arp: 0.05, twinkle: 0.10 },
  haze:    { line: 'tune',  lead: 0.28, octave: 0,    harmony: 0,    bass: 'long',   bassVol: 0.16, drums: 'sparse', ching: 'one',   drone: 0.06,  arp: 0,    twinkle: 0, half: true, wobble: true },
  neon:    { line: 'tune',  lead: 0.27, octave: 0.12, harmony: 0.11, bass: 'walk',   bassVol: 0.20, drums: 'full16', ching: 'thai',  drone: 0.03,  arp: 0.06, twinkle: 0 },
};
export const MOOD_NAMES = Object.keys(MOODS);
export const DRUM_VOL = { kick: 0.26, snare: 0.13, hat: 0.045, ching: 0.10, chap: 0.07 };

// Short effects: lists of notes. t and dur in seconds. slide: glide to this note over the duration.
export const SFX = {
  eat:    [{ t: 0, note: 'E5', dur: 0.06, wave: 'square', vol: 0.22 }, { t: 0.08, note: 'A5', dur: 0.06, wave: 'square', vol: 0.22 }, { t: 0.16, note: 'E5', dur: 0.06, wave: 'square', vol: 0.2 }, { t: 0.24, note: 'A5', dur: 0.09, wave: 'square', vol: 0.2 }],
  coin:   [{ t: 0, note: 'B5', dur: 0.07, wave: 'square', vol: 0.2 }, { t: 0.07, note: 'E6', dur: 0.28, wave: 'square', vol: 0.2 }],
  bump:   [{ t: 0, note: 'G3', slide: 'G2', dur: 0.14, wave: 'triangle', vol: 0.4 }, { t: 0, noise: 'thud', dur: 0.08, vol: 0.2 }],
  card:   [{ t: 0, note: 'C5', dur: 0.05, wave: 'triangle', vol: 0.25 }, { t: 0.05, note: 'E5', dur: 0.05, wave: 'triangle', vol: 0.25 }, { t: 0.10, note: 'G5', dur: 0.05, wave: 'triangle', vol: 0.25 }, { t: 0.15, note: 'C6', dur: 0.16, wave: 'triangle', vol: 0.25 }],
  star:   [{ t: 0, note: 'C6', dur: 0.08, wave: 'triangle', vol: 0.24 }, { t: 0.07, note: 'D6', dur: 0.08, wave: 'triangle', vol: 0.24 }, { t: 0.14, note: 'E6', dur: 0.08, wave: 'triangle', vol: 0.24 }, { t: 0.21, note: 'G6', dur: 0.08, wave: 'triangle', vol: 0.24 }, { t: 0.28, note: 'A6', dur: 0.08, wave: 'triangle', vol: 0.24 }, { t: 0.35, note: 'C7', dur: 0.5, wave: 'triangle', vol: 0.26 }, { t: 0.35, noise: 'ching', dur: 0.5, vol: 0.12 }],
  splash: [{ t: 0, noise: 'splash', dur: 0.3, vol: 0.2 }],
  purr:   [{ t: 0, note: 'A3', dur: 0.5, wave: 'triangle', vol: 0.3, tremolo: 24 }],
  nope:   [{ t: 0, note: 'Eb5', slide: 'D5', dur: 0.16, wave: 'square', vol: 0.2 }, { t: 0.18, note: 'A4', slide: 'G4', dur: 0.32, wave: 'square', vol: 0.2 }],
  uhoh:   [{ t: 0, note: 'A4', dur: 0.09, wave: 'square', vol: 0.2 }, { t: 0.11, note: 'Eb5', dur: 0.2, wave: 'square', vol: 0.2 }],
};
