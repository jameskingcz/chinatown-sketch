// Boot: load the map, make the UI, start Phaser, connect the real rules and the music.
import { loadMap } from './mapdata.js';
import { WorldScene, SPEED } from './scene.js';
import { api, connect, log } from './adapter.js';
import { createUI } from '../ui/ui.js';
import { MISSING } from '../ui/portraits.js';
const Phaser = window.Phaser;
const q = new URLSearchParams(location.search);
const stage = document.getElementById('stage');

// Whole-number zoom so pixels stay square: about 190 pixel rows on a desk screen, wider on wide screens.
// Phones get one step more zoom than a desk screen of the same height: a thumb needs bigger targets than a mouse.
const coarse = matchMedia('(pointer: coarse)').matches || q.get('touch');
// The canvas is the size of the window; the camera zooms so about 180 world pixels fit top to bottom on a desk screen and
// about 215 on a phone (a wider look around, so traffic does not arrive without warning).
// Quest loop: wider again (about 222 and 236 rows), so the next marked place is more often in view.
// Drawn at the screen's own resolution (up to 2x) so a phone is not soft; CSS size stays the window.
const DPR = Math.min(2, Math.max(1, +q.get('dpr') || window.devicePixelRatio || 1));
const fit = () => { const z = (q.get('z') ? +q.get('z') : innerHeight / (coarse ? 236 : 222)) * DPR; return { z, w: Math.round(innerWidth * DPR), h: Math.round(innerHeight * DPR) }; };
await Promise.all(['700 20px "Noto Sans Thai"', '900 20px "Noto Sans TC"', '600 20px Jost', '700 20px Jost', '800 20px Jost'].map((f) => document.fonts.load(f, 'กขค金行Aa').catch(() => null)));   // sign fonts must be in before the signs are drawn

const world = await loadMap('data/map.json');
let scene = null;

// ---------- rules and music (the only place they are created) ----------
const logic = await import('../logic/index.js');
const content = await logic.loadContent((name) => fetch(`data/content/${name}.json`).then((r) => r.json()));
const gameOpts = q.get('seed') ? { seed: q.get('seed') } : { date: logic.todayInBangkok ? logic.todayInBangkok() : new Date().toISOString().slice(0, 10) };   // no seed = the daily run, by the Bangkok calendar
if (q.get('luck')) gameOpts.luck = q.get('luck');   // "Try the day again": the same day, new dice
gameOpts.walkMps = SPEED / (world.map.ppm || 2);   // the walker's real speed in real-map metres a second: the rules answer "is the goose still reachable?" with it
if (q.get('debug') && q.get('date')) { delete gameOpts.seed; gameOpts.date = q.get('date'); }   // testing only: a named day (a Monday)
if (q.get('debug') && q.get('minute')) gameOpts.startMinute = +q.get('minute');   // testing only (with ?debug=1): start later in the day
if (q.get('loseday') === '0') gameOpts.loseDay = false;
const rules = logic.createGame(content, gameOpts);
connect(rules);
const { createMusic } = await import('../audio/index.js');
const music = createMusic();
let mood = '', ended = false;

const signals = [];
const handlers = {
  world: () => world, places: () => (scene ? scene.props.places : []), player: () => (scene ? scene.player : { x: 0, y: 0 }),
  interact: () => scene && scene.interact(),
  dash: () => scene && scene.dash(),   // the kerb's second button: the risky dash
  goTo: (id) => scene && scene.quest.goTo(id), targets: () => (scene ? scene.quest.targets : []),
  sceneChoose: (i, o) => api.sceneChoose(i, o), sceneNow: () => api.view().scene, sceneClosed: (r) => scene && scene.quest.closed(r),
  guide: () => rules.guide, healthName: () => rules.healthName, line: () => (scene ? scene.quest.info() : null), lineAvoid: () => (scene ? scene.quest.ahead() : []),   // where a pop-up line must not sit: the way ahead and the next stop's sign
  firstTouch: () => music.start(),
  signal(s) { // everything that makes a noise goes through here
    signals.push(s); if (signals.length > 100) signals.shift();
    try {
      if (s.type === 'gesture' || s.type === 'start') music.start();
      else if (s.type === 'sfx' && s.sfx) music.sfx(s.sfx === 'beep' ? 'uhoh' : s.sfx);
      else if (s.type === 'mood' && s.music && s.music !== mood) { mood = s.music; music.setMood(s.music); if (s.card) music.sfx('card'); }
      else if (s.type === 'neon') music.sfx('star');
      else if (s.type === 'mute') music.mute(!!s.on);
    } catch (err) { console.warn('music:', err); }
  },
  choose: (i) => api.choose(i),
  closeCard: (r) => { api.closeCard(); if (scene && r) { scene.popFx(r.effects); if (r.routesTo) scene.props.pointAt(r.routesTo); } },
  fx: (e) => scene && scene.popFx(e),
  eat: (id, dish, opts) => { const r = api.eat(id, dish, opts); if (r && r.ok && scene) scene.carrying = 25; return r; },   // you walk out holding it; pigeons notice
  visit: (pl) => api.visit(pl.id),
  async end(result) {
    if (ended) return; ended = true; if (scene) scene.paused = true;
    const fresh = () => { const u = new URL(location.href); u.searchParams.set('seed', Math.random().toString(36).slice(2, 8)); u.searchParams.delete('luck'); u.searchParams.delete('cards'); location.href = u.href; };
    const again = () => { const u = new URL(location.href); u.searchParams.set('luck', Math.random().toString(36).slice(2, 7)); u.searchParams.delete('cards'); location.href = u.href; };   // the same day again (same date or seed: weekday, weather, opening hours), with new luck
    const daily = () => { const u = new URL(location.href); u.searchParams.delete('seed'); u.searchParams.delete('luck'); u.searchParams.delete('cards'); location.href = u.href; };
    try { const m = await import('../ui/end/end.js'); m.showEnd({ root: document.getElementById('ui'), result, view: api.view(), captures: scene ? scene.snaps : [], onRetry: again, onReplay: fresh, onDaily: q.get('seed') || q.get('luck') ? daily : null, music }); }
    catch (err) { console.warn('end screen did not load:', err); ui.showPlainEnd(result); }
  },
};
const ui = createUI(document.getElementById('ui'), stage, handlers);
try { ui.setMuted(music.muted()); } catch (e) { /* older music object */ }   // mute is remembered across Play again

const f = fit();
const game = new Phaser.Game({
  type: q.get('canvas') ? Phaser.CANVAS : Phaser.AUTO, parent: 'game', width: f.w, height: f.h, pixelArt: false, roundPixels: false, antialias: true,
  banner: false, audio: { noAudio: true }, scale: { mode: Phaser.Scale.NONE, zoom: 1 / DPR }, backgroundColor: '#1a1a1a', input: { mouse: false, touch: false, gamepad: false },
});
const hudFit = () => ui.resize();
const seedText = q.get('seed') || gameOpts.date; let seedNum = 7; for (const ch of seedText) seedNum = (Math.imul(seedNum, 31) + ch.charCodeAt(0)) | 0;
const lines = {}; for (const [k, hz] of Object.entries(content.extras.hazards)) lines[k] = (hz.idle || []).map((t) => t.toUpperCase().replace(/[^A-Z0-9 .,!?':\-]/g, ''));   // what characters mutter comes from the content, not from the world
if (content.extras.hazards.trouser_seller.idleAfter) lines.trouser_seller_after = content.extras.hazards.trouser_seller.idleAfter.map((t) => t.toUpperCase().replace(/[^A-Z0-9 .,!?':\-]/g, ''));
const opts = { signScale: coarse || innerHeight < 480 ? 1.45 : 1, zoom: f.z, seedNum: Math.abs(seedNum) || 7, lines, x: q.get('x') ? +q.get('x') : undefined, y: q.get('y') ? +q.get('y') : undefined, demo: !!q.get('demo'),
  sceneNames: Object.fromEntries(((content.scenes && content.scenes.scenes) || []).filter((sc) => sc.thing).map((sc) => [sc.thing, sc.name])) };
game.scene.add('world', WorldScene, true, { world, ui, opts });
game.events.once('step', () => {
  scene = game.scene.getScene('world');
  const begin = () => { scene.paused = false; scene.quest.sync(scene.view, 0, true); };
  if (q.get('skip')) begin(); else ui.showTitle(() => { begin(); handlers.signal({ type: 'start' }); });
  if (q.get('debug')) import('./devtools.js').then((m) => { m.install(window.__dbg); m.installBot(window.__dbg); m.installQuestBot(window.__dbg); }).catch(() => console.info('dev tools are not in this build'));
});
document.addEventListener('visibilitychange', () => { try { music.mute(document.hidden || ui.muted()); } catch (e) { /* no sound yet */ } });   // a hidden tab is silent and (in the scene) paused
let rt = 0;
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const n = fit(); game.scale.resize(n.w, n.h); if (scene) scene.setZoom(n.z); hudFit(); }, 80); });
if (q.get('debug')) window.__dbg = { game, world, api, rules, music, missing: MISSING, log, signals, ui, get scene() { return scene; }, renderer: () => (game.renderer.type === Phaser.WEBGL ? 'webgl' : 'canvas') };
