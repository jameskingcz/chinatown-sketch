// Plays the schedule with WebAudio. No samples, no downloads: oscillators and one buffer of noise made here.
// Voices are tuned for a phone speaker: the tune lives between 400 Hz and 2.6 kHz, and the bass is a square wave
// in the octave above 130 Hz so its harmonics carry it. Nobody has listened to this yet (built on a box with no speakers).
import { STEPS_PER_BAR, STEP_SECONDS, MOODS, SFX } from './song.js';
import { eventsForBar, midiOf, freqOf } from './schedule.js';

const LOOKAHEAD = 0.25;   // seconds of notes kept scheduled ahead of the clock
const TICK_MS = 50;
export const MASTER = 0.6; // set by arithmetic so the fullest bar of the fullest mood stays under full scale; a compressor sits after it anyway

export function createEngine(opts = {}) {
  const Ctor = opts.AudioContext || globalThis.AudioContext || globalThis.webkitAudioContext;
  let ctx = null; let master = null; let comp = null; let noise = null; let timer = null;
  let mood = 'main'; let pending = null; let revert = null; // revert: { to, bars }
  let bar = 0; let barStart = 0; let stepPtr = 0; let barEvents = null; let started = false; let hidden = false;
  // Mute is remembered for the browser session only (one flag, nothing about the player), so "Play again" keeps it.
  const store = opts.storage !== undefined ? opts.storage : (() => { try { return globalThis.sessionStorage || null; } catch { return null; } })();
  let muted = false; try { muted = !!store && store.getItem('bkk-mute') === '1'; } catch { muted = false; }
  const doc = opts.document !== undefined ? opts.document : globalThis.document;
  const wake = () => { if (ctx && started && !hidden && ctx.state !== 'running' && ctx.resume) { try { ctx.resume(); } catch { /* try again on the next tap */ } } };
  if (doc && doc.addEventListener) {
    // Hidden tab: stop (the game is paused too). Seen again: carry on. iOS may refuse to resume without a touch, so any tap or key also wakes it.
    doc.addEventListener('visibilitychange', () => {
      hidden = doc.visibilityState === 'hidden';
      if (!ctx || !started) return;
      if (hidden) { if (ctx.suspend) { try { ctx.suspend(); } catch { /* nothing to do */ } } } else wake();
    });
    doc.addEventListener('pointerdown', wake, { passive: true });
    doc.addEventListener('keydown', wake, { passive: true });
  }

  function build() {
    ctx = new Ctor();
    master = ctx.createGain(); master.gain.value = muted ? 0 : MASTER;
    comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 1);
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noise.getChannelData(0);
    let seed = 12345; // fixed noise so every phone gets the same hi-hat
    for (let i = 0; i < len; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; data[i] = seed / 2147483648 - 1; }
  }

  // one enveloped oscillator
  function tone(t, { freq, dur, vol, wave = 'triangle', attack = 0.004, decay = null, sustain = 0, slideTo = null, vibrato = 0, detune = 0, tremolo = 0, lowpass = 0 }) {
    const osc = ctx.createOscillator(); const g = ctx.createGain();
    osc.type = wave; osc.frequency.setValueAtTime(freq, t);
    if (detune) osc.detune.setValueAtTime(detune, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const end = t + dur;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    if (decay) { // plucked: falls away whatever the written length
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * sustain), t + attack + decay);
      g.gain.setValueAtTime(Math.max(0.0001, vol * sustain), Math.max(t + attack + decay, end));
    } else g.gain.setValueAtTime(vol, end);
    g.gain.exponentialRampToValueAtTime(0.0001, Math.max(t + attack + (decay || 0), end) + 0.03);
    const stop = Math.max(t + attack + (decay || 0), end) + 0.06;
    let out = osc;
    if (lowpass) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lowpass; osc.connect(f); out = f; }
    if (vibrato || tremolo) {
      const lfo = ctx.createOscillator(); const lg = ctx.createGain();
      lfo.frequency.value = vibrato ? 5.2 : tremolo;
      if (vibrato) { lg.gain.value = vibrato; lfo.connect(lg); lg.connect(osc.detune); }
      else { // the tremolo has a gain node of its own, before the envelope, so the envelope can still fall to silence (no click)
        const trem = ctx.createGain(); trem.gain.value = 0.75; lg.gain.value = 0.25; lfo.connect(lg); lg.connect(trem.gain); out.connect(trem); out = trem;
      }
      lfo.start(t); lfo.stop(stop);
    }
    out.connect(g); g.connect(master);
    osc.start(t); osc.stop(stop);
  }

  function hit(t, { type, vol, dur }) {
    if (type === 'kick') { // a short falling thump; the top of it is what a phone plays
      tone(t, { freq: 190, slideTo: 70, dur: 0.09, vol, wave: 'triangle', attack: 0.002 });
      return;
    }
    if (type === 'ching' || type === 'chap') { // two high partials, ringing (ching) or choked (chap)
      const ring = type === 'ching' ? 0.32 : 0.05;
      tone(t, { freq: 3136, dur: 0.01, vol, wave: 'sine', attack: 0.001, decay: ring });
      tone(t, { freq: 4699, dur: 0.01, vol: vol * 0.5, wave: 'sine', attack: 0.001, decay: ring * 0.7 });
      if (type === 'chap') hit(t, { type: 'hat', vol: vol * 0.6 });
      return;
    }
    const src = ctx.createBufferSource(); src.buffer = noise;
    const f = ctx.createBiquadFilter(); const g = ctx.createGain();
    const shape = { hat: ['highpass', 7000, 0.035], snare: ['bandpass', 1900, 0.13], thud: ['lowpass', 500, 0.08], splash: ['bandpass', 2500, dur || 0.3] }[type] || ['highpass', 7000, 0.035];
    f.type = shape[0]; f.frequency.setValueAtTime(shape[1], t);
    if (type === 'splash') f.frequency.exponentialRampToValueAtTime(600, t + shape[2]);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + shape[2]);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, (t * 1000 % 700) / 1000); src.stop(t + shape[2] + 0.02);
  }

  // how each layer sounds
  function play(e, t) {
    const dur = e.dur * STEP_SECONDS;
    switch (e.layer) {
      case 'lead': // ranat-like: a hard little mallet strike that dies quickly, triangle body plus a square edge
        tone(t, { freq: e.freq, dur, vol: e.vol, wave: 'triangle', decay: e.wobble ? 0.5 : 0.28, sustain: 0.12, vibrato: e.wobble ? 22 : 0 });
        tone(t, { freq: e.freq, dur, vol: e.vol * 0.35, wave: 'square', decay: 0.09, sustain: 0.02, detune: e.wobble ? -12 : 0 });
        break;
      case 'octave': tone(t, { freq: e.freq, dur, vol: e.vol, wave: 'triangle', decay: 0.2, sustain: 0.05 }); break;
      case 'harmony': tone(t, { freq: e.freq, dur, vol: e.vol, wave: 'triangle', decay: 0.25, sustain: 0.1 }); break;
      case 'bass': tone(t, { freq: e.freq, dur, vol: e.vol, wave: 'square', decay: 0.18, sustain: 0.45, lowpass: 1100 }); break;
      case 'arp': tone(t, { freq: e.freq, dur, vol: e.vol, wave: 'square', decay: 0.07, sustain: 0.05 }); break;
      case 'twinkle': tone(t, { freq: e.freq, dur, vol: e.vol, wave: 'sine', decay: 0.16, sustain: 0.02 }); break;
      case 'drone': tone(t, { freq: e.freq, dur, vol: e.vol, wave: 'square', attack: 0.08, lowpass: 1400, tremolo: 6 }); break; // a khaen-ish reed under the tune
      default: hit(t, { type: e.layer, vol: e.vol });
    }
  }

  // Called by the timer (or by a test). Keeps the next quarter second scheduled, one semiquaver step at a time,
  // so a bar's voices are spread over many timer calls. Mood changes only on a bar line. Never schedules into the past.
  function pump(now = ctx ? ctx.currentTime : 0) {
    if (!ctx || !started || hidden || ctx.state === 'suspended') return;
    const barLen = STEPS_PER_BAR * STEP_SECONDS;
    if (now - (barStart + stepPtr * STEP_SECONDS) > barLen) { // asleep for more than a bar: skip whole bars, keep the beat
      const n = Math.floor((now - barStart) / barLen);
      bar += n; barStart += n * barLen; stepPtr = 0; barEvents = null;
    }
    for (let guard = 0; guard < 4 * STEPS_PER_BAR; guard++) {
      const tStep = barStart + stepPtr * STEP_SECONDS;
      if (tStep >= now + LOOKAHEAD) break;
      if (stepPtr === 0) { if (pending) { mood = pending; pending = null; } else if (revert && --revert.bars <= 0) { mood = revert.to; revert = null; } barEvents = null; }
      if (!barEvents) barEvents = eventsForBar(mood, bar);
      if (tStep >= now - 1e-4) for (const e of barEvents) if (Math.floor(e.step) === stepPtr) play(e, Math.max(now, barStart + e.step * STEP_SECONDS));   // a late step is dropped, not bunched up
      stepPtr++;
      if (stepPtr >= STEPS_PER_BAR) { stepPtr = 0; bar++; barStart += barLen; barEvents = null; }
    }
  }

  return {
    // Must be called from a tap or a key press: browsers will not start audio otherwise.
    start() {
      if (!Ctor) return false;
      if (!ctx) build();
      if (ctx.state !== 'running' && ctx.resume) ctx.resume();   // 'suspended' at first; iOS says 'interrupted' after a call, a lock or an app switch
      if (started) return true;
      started = true; hidden = !!(doc && doc.visibilityState === 'hidden'); bar = 0; stepPtr = 0; barEvents = null; barStart = ctx.currentTime + 0.08;
      pump();
      if (opts.timer !== false) timer = setInterval(() => pump(), TICK_MS);
      return true;
    },
    stop() { if (timer) clearInterval(timer); timer = null; started = false; if (master && ctx) { master.gain.setTargetAtTime(0, ctx.currentTime, 0.03); } },
    // Changes on the next bar line so it never trips over itself. opts.bars: go back to the old mood after that many bars.
    setMood(name, o = {}) {
      if (!MOODS[name]) return false;
      const current = pending || mood;
      if (name === current && !o.bars) { return true; }
      if (o.bars) revert = { to: revert ? revert.to : current, bars: o.bars + 1 }; else revert = null;
      pending = name;
      return true;
    },
    // For the world, if it wants to pause the music itself (the engine already does this when the tab is hidden).
    suspend() { if (ctx && ctx.suspend) { try { ctx.suspend(); } catch { /* nothing to do */ } } },
    resume() { if (ctx && started && ctx.state !== 'running' && ctx.resume) { try { ctx.resume(); } catch { /* next tap */ } } },
    mood: () => pending || mood,
    sfx(name) {
      if (!ctx || !started || !SFX[name]) return false;
      const t0 = ctx.currentTime + 0.01;
      for (const n of SFX[name]) {
        if (n.noise) hit(t0 + n.t, { type: n.noise, vol: n.vol, dur: n.dur });
        else tone(t0 + n.t, { freq: freqOf(midiOf(n.note)), slideTo: n.slide ? freqOf(midiOf(n.slide)) : null, dur: n.dur, vol: n.vol, wave: n.wave, tremolo: n.tremolo || 0 });
      }
      return true;
    },
    mute(on = true) {
      muted = !!on;
      try { if (store) store.setItem('bkk-mute', muted ? '1' : '0'); } catch { /* private mode: mute lasts for this page only */ }
      if (master && ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(muted ? 0 : MASTER, ctx.currentTime, 0.02); }
      return muted;
    },
    muted: () => muted,
    started: () => started,
    _pump: pump, _bar: () => bar, _ctx: () => ctx,
  };
}
