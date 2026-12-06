// Music and sound for the Bangkok day game. Four calls: start, setMood, sfx, mute.
//
//   const music = createMusic();
//   button.addEventListener('pointerdown', () => music.start(), { once: true });   // only after a tap or key press
//   music.setMood('worried');            // main | worried | lift | sparkle | haze | neon; changes on the next bar line
//   music.setMood('sparkle', { bars: 2 });   // a two-bar flourish, then back to whatever was playing
//   music.sfx('eat');                    // eat | coin | bump | card | star | splash | purr | nope | uhoh
//   music.mute(true);
import { createEngine } from './engine.js';
import { MOOD_NAMES, SFX } from './song.js';

export function createMusic(opts = {}) {
  const e = createEngine(opts);
  return { start: e.start, stop: e.stop, setMood: e.setMood, sfx: e.sfx, mute: e.mute, muted: e.muted, suspend: e.suspend, resume: e.resume, mood: e.mood, started: e.started, _engine: e };
}
export const MOODS = MOOD_NAMES;
export const EFFECTS = Object.keys(SFX);
