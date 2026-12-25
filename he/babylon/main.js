// The game: loading, the loop, keys, the camera, your name and the hooks. The rules live in move/, world/ and
// game/core.js; view and sound only react to them. view/stage.js holds the engine (Babylon, the page's global).
// Address: ?v=1 or 3 (a version of the game), ?v=0 (step one, just the world), none (the first screen asks). Also
// ?name=Anyone (skips the question), ?bench=1, ?tune=1, ?level=0..3 (that level of the picture, for good; ?low=1 is 3),
// ?mood=gold|morning|dusk|dawn (that light, for good), ?night=0 (which of Moti's jobs come),
// ?note=fish|idk|stone|heart|none (the line left by the one before you).
import { createAudio } from './audio.js';
import data from './game/data.js';
import { createPlay, LINES } from './game/play.js';
import { createUi } from './game/ui.js';
import { createInput } from './input.js';
import * as follow from './move/follow.js';
import { dim } from './move/toys.js';
import { createClock, createState, place, step, wrap } from './move/walk.js';
import { SLIDERS, TUNE } from './tune.js';
import { ring, trail } from './view/light.js';
import { createStage } from './view/stage.js';
import { clean, createWords } from './view/words.js';
import { coast, heightAt, HOLLOW, sm } from './world/land.js';
import { ARRIVE, DOORS, FIREWALL, KEYS, LIBRARY, PLACES, SPOTS } from './world/places.js';
import { TOUR } from './world/net.js';
import { way } from './world/ways.js';

const query = new URLSearchParams(location.search);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const v = ['0', '1', '3'].includes(query.get('v')) ? Number(query.get('v')) : null;
const asks = v === null && !query.has('bench') && !query.has('tune'); // which version? Nobody walks meanwhile
const fixed = query.has('level') ? Number(query.get('level')) || 0 : query.has('low') ? 3 : null;
const loading = window.__loading ?? { at() {}, done() {} }; // the loading picture (index.html)
const lerp = (a, b, t) => a + (b - a) * t;

// your name stays in this browser only, and so do the night you are on and the line that the one before you left
const STORE = 'aimindcraft-name', NIGHT = 'aimindcraft-night', NOTE = 'aimindcraft-note';
const recall = (key = STORE) => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (text, key = STORE) => { try { localStorage.setItem(key, text); } catch { /* storage can be switched off */ } };
let name = clean(query.get('name') ?? recall() ?? '').trim();

// ?night= and ?note= win over what is kept. A game that begins without ?night= puts the kept night up by one, so that
// Moti's jobs change. The kept line stays until a new one is written; any other word than a line means no note
function tonight() {
  const said = query.get('night'), n = Number(said ?? recall(NIGHT)); // nothing kept: the first night is 0
  const night = Number.isSafeInteger(n) && n > 0 ? n : 0;
  if (said === null) keep(String(night + 1), NIGHT);
  return night;
}
function noteLeft() {
  const said = query.get('note') ?? recall(NOTE);
  return Object.values(LINES).includes(said) ? said : null;
}

// ---- the engine and the world ----
const stage = await createStage(document.getElementById('view'), { calm, level: fixed, mood: query.get('mood') });
addEventListener('resize', () => stage.resize());
loading.at(.42); // the engine and the stage: then a step for each part that is built
const PARTS = 10;
let built = 0;
const grown = () => loading.at(.42 + .48 * Math.min(1, ++built / PARTS));

// a part of the picture, built inside a guard: one that throws is said on the console, and the game runs without it
async function part(file, make, fallback, ...args) {
  try {
    return (await (await import(`./${file}.js`))[make](...args)) ?? fallback;
  } catch (e) {
    console.error(`${file}.js: ${e?.stack ?? e}`);
    return fallback;
  } finally {
    grown();
  }
}
const nothing = () => {};
function noKit() { // a kit that draws nothing
  const empty = () => new BABYLON.TransformNode('nothing', stage.scene);
  const b = new Proxy({}, { get: (_, key) => (key === 'done' ? empty : key === 'count' ? () => 0 : key === 'then' ? undefined : () => b) });
  return { build: () => b, picture: empty, mark: empty, lights: () => ({ mesh: empty(), set: nothing, count: nothing }) };
}
const NO_PLACES = {
  name: nothing, handle: nothing, update: () => 0, open: nothing, noticed: nothing, signs: nothing, face: nothing,
  bare: nothing, stands: nothing, sail: nothing, leave: nothing, rider: () => null, turn: nothing,
};
function noAgent() { // the camera and the lines still need a place for you
  const position = { x: 0, y: 0, z: 0 }, still = { position, anchor: () => position, update(s) { Object.assign(position, { x: s.x, y: s.y + 1.15, z: s.z }); } };
  for (const key of ['face', 'parts', 'bright', 'laugh', 'jump', 'land', 'ask', 'say', 'wake', 'known']) still[key] = nothing;
  return still;
}

const options = { calm };
const kit = await part('view/kit', 'loadKit', noKit(), stage);
const sky = await part('view/sky', 'createSky', { sash: nothing }, stage, kit, options);
const scenery = [sky];
for (const [file, make] of [['land', 'createLand'], ['sea', 'createSea'], ['grass', 'createGrass'], ['woods', 'createWoods']]) scenery.push(await part(`view/${file}`, make, {}, stage, kit, options));
const places = await part('view/places', 'createPlaces', NO_PLACES, stage, kit, options);
const sparks = await part('view/sparks', 'createSparks', { update: nothing, pay: nothing }, stage, kit, options);
const links = await part('view/links', 'createLinks', { wake: nothing, finale: nothing, update: nothing }, stage, kit, sky, options);
const agent = await part('view/agent', 'createAgent', noAgent(), stage, kit, options);
const moving = scenery.filter(made => typeof made?.update === 'function');

const words = createWords(document.getElementById('words'), document.getElementById('name'));
const gameRoot = document.getElementById('game'); // the cards and all that stands over the world

// where the music of each place is heard (plan step 3, section 7): in its circle, and until `out` metres beyond it
function heard() {
  const spot = (id, x, z, r, out = 8) => ({ id, x, z, r, out });
  return [
    ...ARRIVE.map(a => spot(a.id, a.x, a.z, a.r)),
    spot('plates', -84, 122, 24), spot('boat', 16, -130, 14),
    ...(v === 3 ? ['fridge', 'printer', 'bell', 'vacuum', 'router'].map(id => spot(id, ...data.climb.spots[id].at, 10, 3)) : []),
  ];
}
const audio = createAudio({ spots: heard() });
const state = createState(SPOTS.start);
const view = follow.createView(state);
const clock = createClock();

const events = [];
let muted = false, driver = null, painted = [1e9, 1e9];
let ui = null, play = null; // the game's cards, and the game on the island: none of them in step one
const snapshot = () => ({ x: state.x, y: state.y, z: state.z, yaw: view.yaw, fx: view.x, fy: view.y, fz: view.z });
let prev = snapshot();

const mute = () => {
  audio.mute((muted = !muted));
  ui?.redrawMenu();
};
const input = createInput(stage.engine.getRenderingCanvas(), {
  gesture: () => audio.start(),
  key: e => (play ? play.key(e) : ui?.key(e)), // what is open on the screen takes its keys first
  asking: () => words.asking || Boolean(play ? play.busy : ui?.open),
  rename: () => askName(),
  mute,
  hide: () => { words.hide(); ui?.toggle(); },
  home: () => warp('start'),
  drag: on => { view.dragging = on; },
  look: (dx, dy) => follow.drag(view, -dx * 0.0055, dy * 0.0045),
  zoom: d => follow.zoom(view, d),
});

// ---- your name ----
function called(as) {
  name = as;
  document.title = `\u2068${as}\u2069, סוכן ה־AI`;
  places.name(as && `\u2068${as}\u2069`);
}
function askName() {
  let typed = 0;
  const kept = play ? name : ''; // N in the game: Esc, or an empty box, keeps the name you had
  if (play && ui.hidden) { words.hide(); ui.toggle(); } // H hid the words, and the question is one of them
  gameRoot.classList.add('asking'); // from the menu over a card: the card waits, or it would lie on the question
  agent.ask();
  places.name('');
  words.ask({
    hint: play ? (kept ? data.ui.hud.rename : data.ui.hud.name) : null,
    keeps: kept,
    onKey: () => audio.start(),
    onType: text => { // every letter lands inside the wisp with a note and a little more light
      const n = Array.from(text).length;
      if (n > typed) audio.play('line', { step: n - 1 });
      typed = n;
      agent.say(text);
    },
    onDone: chosen => {
      gameRoot.classList.remove('asking');
      keep(chosen);
      called(chosen);
      if (chosen === kept) agent.known(chosen); // nothing has changed: no bell
      else {
        agent.wake(chosen);
        ring(state.x, state.z, 20, state.time);
        audio.play('bell');
      }
      if (!play) return words.woke(); // the line of help is step one's: the game has its cards
      play.rename(chosen);
      setTimeout(() => play.begin(), chosen === kept ? 0 : 1800);
    },
  });
}

// ---- the tick on your ground ring: what is next in the game, else the next place still asleep, then the Window ----
function point(x, z) {
  const next = PLACES.find(id => !state.awake.includes(id)), [tx, tz] = play?.target ?? (next ? DOORS[next] : [0, -1300]);
  const far = Math.hypot(tx - x, tz - z) || 1;
  stage.now.point = [(tx - x) / far, (tz - z) / far];
}

// ---- what depends on where you are ----
// within 45 m of a place, the lines under your feet sound in its instrument
const VOICES = [['blip', DOORS.moti[0], -6], ['glass', LIBRARY.x, LIBRARY.z], ['muted', FIREWALL.x, FIREWALL.z], ['deep', ...HOLLOW]];
const voiceAt = (x, z) => VOICES.find(([, px, pz]) => Math.hypot(x - px, z - pz) < 45)?.[0] ?? 'harp';
// higher to the right and towards the back of the keyboard; the space bar is low
const pitchOf = ({ label, x, z }) => (label === ' ' ? -5 : Math.round((x - 38) / 2.6) + 2 * (2 - Math.round((z + 1) / 2.6)));
// birds north of z -60, most at the end of the jetty, and everywhere once the Window has opened
function birdsAt(x, z) {
  let k = z < -60 ? 0.6 : 0;
  if (Math.abs(x - 16) < 3 && z < -132) k = 1.4;
  return state.finale ? 1.5 * Math.max(k, 0.35) : k;
}

// the open card as the view wants it (move/follow.js): what it is about, whether that is low, how wide the picture is
const looked = () => (stage.now.card ? { about: stage.now.about, low: Boolean(play?.low), aspect: innerWidth / innerHeight } : null);

// ---- one fixed step ----
function tick(dt) {
  prev = snapshot();
  const keys = input.read(), auto = driver?.(dt);
  if (auto) for (const k of ['up', 'down', 'left', 'right', 'jump', 'jumpHeld']) keys[k] ||= auto[k];
  const now = { ...keys, yaw: view.yaw };
  const happened = step(state, now, dt);
  follow.step(view, state, now, dt, calm, looked());
  for (const e of happened) handle(e);
  // your light stays on the land: not on what stands on it, and the sea takes none
  if (state.ground && state.depth === 0 && state.y - heightAt(state.x, state.z) < 0.5 && Math.hypot(state.x - painted[0], state.z - painted[1]) > 0.35) {
    painted = [state.x, state.z];
    trail.paint(state.x, state.z);
  }
  trail.fade(dt);
}

// view and sound react to what happened
function handle(e) {
  events.push({ t: Math.round(state.time * 1000) / 1000, ...e });
  if (events.length > 800) events.splice(0, 200);
  places.handle(e);
  play?.handle(e);
  if (e.type === 'step') ring(e.x, e.z, 1.6, state.time); // the heartbeat: a small ring, no sound
  else if (e.type === 'jump') agent.jump();
  else if (e.type === 'land') {
    ring(e.x, e.z, e.size, state.time);
    agent.land(e.fall);
    audio.play('thump', { step: e.fall });
    if (e.on === 'chip') audio.play('chip', { step: Math.round(e.x + e.z) });
  } else if (e.type === 'line') audio.play('line', { step: e.step, voice: voiceAt(e.x, e.z) });
  else if (e.type === 'key') {
    audio.play('key', { step: pitchOf(KEYS[e.index]) });
    if (e.hard) ring(KEYS[e.index].x, KEYS[e.index].z, 1.4, state.time);
  } else if (e.type === 'answer') audio.play('reply');
  else if (e.type === 'spark' && !e.home && !play) audio.play('spark', { step: e.count });
  else if (e.type === 'bell') {
    ring(e.x, e.z, 400, state.time); // one ring over the whole island
    audio.play('toll');
  } else if (e.type === 'dizzy') audio.play('dizzy');
  else if (e.type === 'wake') {
    links.wake(e.id, e.awake);
    audio.play('chord', { step: e.awake.length - 1 });
    audio.brain(Math.min(4, e.awake.length));
  } else if (e.type === 'finale' && !play) { // in the game the big moment waits for the ending
    links.finale();
    setTimeout(() => audio.play('answer'), 4200); // as the long arc reaches the Window
  } else if (e.type === 'wall' && e.id === 'cloud') words.touch('steep');
  else if (e.type === 'wall' && e.id === 'firewall') {
    if (!play) words.touch('locked'); // in the game the cards say more
    audio.play('shove');
  } else if (e.type === 'wade' && e.push > 1) words.touch('deep');
  else if (e.type === 'reach' && e.id === 'boat') { if (v !== 3) words.touch('boat'); } // version 3 has a card there
  else if (e.type === 'reach' && !(v === 3 && e.id === 'cloud')) words.place(e.id, e.name); // version 3: the door there has its name over it
}

// ---- drawing ----
// B, what you are: the view comes to 4 m from the wisp along the line it is on, in .35 s, and the picture is moved so that
// the wisp stands at 36% of the width: the words have the rest. x, y: that move, in shares of the screen
const MIRROR = { far: 4, time: 0.35, x: 0.14, y: -0.01 };
let mirror = 0; // how far the view has gone there, 0 to 1
const BESIDE = 0.15; let beside = 0; // a card is open: the picture moves left by this share of the width
function aim(c, dt) {
  // not under the menu, and not while the name is asked from it
  const want = gameRoot.classList.contains('mirrored') && !gameRoot.classList.contains('sheeted') && !words.asking;
  mirror = calm ? Number(want) : Math.max(0, Math.min(1, mirror + (want ? dt : -dt) / MIRROR.time));
  const k = mirror * mirror * (3 - 2 * mirror);
  let { x, y, z, tx, ty, tz, fov } = c;
  if (k > 0) {
    const h = agent.position, far = MIRROR.far / (Math.hypot(x - h.x, y - h.y, z - h.z) || 1);
    [x, y, z] = [lerp(x, h.x + (x - h.x) * far, k), lerp(y, h.y + (y - h.y) * far, k), lerp(z, h.z + (z - h.z) * far, k)];
    [tx, ty, tz] = [lerp(tx, h.x, k), lerp(ty, h.y, k), lerp(tz, h.z, k)];
    fov = lerp(fov, TUNE.fovSlow, k);
  }
  const open = Boolean(play?.carded);
  beside = calm ? Number(open) : Math.max(0, Math.min(1, beside + (open ? dt : -dt) / 0.45));
  const b = beside * beside * (3 - 2 * beside), sx = MIRROR.x * k + BESIDE * b * (1 - k);
  stage.hush = k;                   // in B the world steps back round the wisp
  stage.soften = 1 - Math.max(k, b); // and nothing of a card or of you is blurred
  stage.aim({ x, y, z, tx, ty, tz, fov, sx, sy: MIRROR.y * k });
}
function light(x, y, z) {
  const now = stage.now;
  now.time = state.time;
  Object.assign(now.player, { x, y, z });
  now.speed = state.speed;
  now.gloom = 1 - sm(24, 60, Math.hypot(x - HOLLOW[0], z - HOLLOW[1])); // the sky goes out over the dark web
}

// while a card is about something in front of you, the wisp steps to one side: you see what you are deciding about
const aside = [0, 0];
function stepAside(x, z, dt) {
  const rx = Math.cos(view.yaw), rz = -Math.sin(view.yaw); // to the right on the screen
  const to = follow.aside(view, x, z, play?.aside, play?.low), k = 1 - Math.exp(-6 * dt);
  aside[0] += (rx * to - aside[0]) * k;
  aside[1] += (rz * to - aside[1]) * k;
  return aside;
}
function draw(alpha, dt) {
  const x = lerp(prev.x, state.x, alpha), y = lerp(prev.y, state.y, alpha), z = lerp(prev.z, state.z, alpha);
  const drawn = { ...state, x, y, z };
  const [ax, az] = stepAside(x, z, dt);
  const on = { x: x + ax, y, z: z + az }, ride = places.rider(); // at the end of the climb the boat takes you, and the view stays behind
  if (ride) {
    const k = ride.k * ride.k * (3 - 2 * ride.k);
    on.x = lerp(on.x, ride.at.x, k);
    on.y = lerp(y, ride.at.y, k) + 1.3 * Math.sin(Math.PI * ride.k);
    on.z = lerp(on.z, ride.at.z, k);
  }
  light(on.x, on.y, on.z);
  point(on.x, on.z);
  agent.update({ ...drawn, ...on }, dt);
  audio.near(places.update(drawn, dt));
  sparks.update(drawn, dt);
  links.update(drawn, dt);
  for (const made of moving) made.update(drawn, dt);
  game.world.each?.(drawn, dt, stage);
  audio.wind(state.speed);
  audio.hum(state.speed, !state.ground, state.depth > 0.35);
  audio.surf((40 - coast(x, z)) / 40);
  audio.birds(birdsAt(x, z));
  audio.scene(words.asking || asks ? 'title' : play?.mode ?? 'walk', x, z); // which music
  words.hold(Boolean(play?.busy)); // the name of a place waits until no card is open
  const yaw = prev.yaw + wrap(view.yaw - prev.yaw) * alpha;
  aim(follow.pose(view, {
    x: lerp(prev.fx, view.x, alpha), y: lerp(prev.fy, view.y, alpha), z: lerp(prev.fz, view.z, alpha),
    yaw, head: y + 1.7,
  }, dt), dt);
  agent.face(stage); // before play.update: its lines point at the marks as they face you now
  play?.update(drawn, dt);
  ui?.map?.turn(on.x, on.z, yaw);
}

// ---- frame times, and the level of the picture: how much of it this machine takes (plan section 5) ----
const frames = [];
let last = null, windowTime = 0, windowCost = 0, windowFrames = 0, slow = 0, settling = 1;
function record(raw, script, drawing) {
  if (raw <= 0 || raw > 0.25 || document.hidden) return; // a pause, not a slow frame
  frames.push([raw * 1000, script, drawing]);
  if (frames.length > 900) frames.shift();
  windowTime += raw;
  windowCost += Math.min(raw, 0.05); // one long hitch must not count as a slow machine
  windowFrames++;
  if (windowTime < 2) return;
  if (settling > 0) settling--;
  else if (windowCost / windowFrames <= 0.0175) slow = 0;
  else if (++slow === 2 && fixed === null && stage.level < 3) { stage.setLevel(stage.level + 1); slow = 0; } // two slow windows in a row
  windowTime = windowCost = windowFrames = 0;
}
// behind the loading picture: the level that the quarter mark of some frames asks for. Eight tell a card that is fast
// enough from 24, and it loads the sooner
function choose() {
  if (fixed !== null) return;
  let times = stage.sample(8);
  if (times[2] > 10) times = [...times, ...stage.sample(16)].sort((a, b) => a - b);
  const quarter = times[Math.floor(times.length / 4)], n = quarter > 28 ? 3 : quarter > 19 ? 2 : quarter > 14.5 ? 1 : 0;
  if (n) stage.setLevel(n);
}
// back up, only while a card is open (nothing moves then), when the next better level draws fast; once a minute at most
let tried = 0;
function climb(now) {
  if (fixed !== null || !stage.level || !play?.carded || now - tried < 60000) return;
  tried = now;
  const was = stage.level;
  stage.setLevel(was - 1);
  if (stage.sample(8)[2] > 12) stage.setLevel(was);
}

function loop(now) {
  requestAnimationFrame(loop);
  const raw = last === null ? 0 : (now - last) / 1000;
  last = now;
  const t0 = performance.now(), dt = play?.held ? 0 : Math.min(raw, 0.05); // held: you think, and the island stands still
  draw(clock.advance(dt, tick), dt);
  const t1 = performance.now();
  stage.render();
  record(raw, t1 - t0, performance.now() - t1);
  climb(now);
  game.ready = true;
}

// ---- hooks ----
function warp(where) {
  const spot = typeof where === 'string' ? SPOTS[where] : where;
  if (!spot) throw new Error(`no such place: ${where}`);
  place(state, spot);
  follow.snap(view, state);
  prev = snapshot();
}

// hold keys for a while, through the same input as the keyboard: press('up left', 2)
function press(keys, seconds) {
  words.finish();
  const set = new Set([keys].flat().join(' ').toLowerCase().split(/[\s+,]+/));
  return new Promise(done => {
    let left = seconds, jumped = false;
    driver = dt => {
      if ((left -= dt) < -1e-9) { driver = null; done(game.state); return null; }
      const jump = set.has('jump') || set.has('space');
      const out = { up: set.has('up'), down: set.has('down'), left: set.has('left'), right: set.has('right'), jump: jump && !jumped, jumpHeld: jump };
      jumped = true;
      return out;
    };
  });
}

// the loop: hill, keyboard, jetty, library, Roni, plates, dark web and home. TOUR (world/net.js, which keeps it
// clear) ends with the first stop again: you start at home, so that one is not walked twice
const STOPS = TOUR.slice(0, -1);
function tour() {
  words.finish();
  warp('start');
  return new Promise(done => {
    let next = 0, legs = null, time = 0, since = 0, mark = [state.x, state.z];
    driver = dt => {
      time += dt;
      since += dt;
      if (Math.hypot(STOPS[next][0] - state.x, STOPS[next][1] - state.z) < 3.5) {
        if (++next === STOPS.length) { driver = null; done({ seconds: Math.round(time), events: events.length }); return null; }
        legs = null;
      }
      legs ??= way([state.x, state.z], STOPS[next]); // round what stands (world/ways.js)
      while (legs.length > 1 && Math.hypot(legs[0][0] - state.x, legs[0][1] - state.z) < 1.5) legs.shift();
      const [x, z] = legs[0];
      const off = wrap(Math.atan2(state.x - x, state.z - z) - view.yaw), far = Math.abs(off);
      let jump = false;
      if (since > 1.2) { // stuck: hop, and look for the way again
        jump = Math.hypot(state.x - mark[0], state.z - mark[1]) < 2;
        if (jump) legs = null;
        mark = [state.x, state.z];
        since = 0;
      }
      return { up: far < 1.25, down: far > 2.4, left: off > 0.1, right: off < -0.1, jump, jumpHeld: true };
    };
  });
}

function stats() {
  const times = frames.map(f => f[0]).sort((a, b) => a - b);
  const mean = k => frames.reduce((sum, f) => sum + f[k], 0) / (frames.length || 1);
  return {
    frames: frames.length, ms: mean(0), p95: times[Math.floor(times.length * 0.95)] ?? 0, scriptMs: mean(1), drawMs: mean(2),
    heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e5) / 10, ...stage.stats(),
  };
}

// where the wisp is on the screen, for the checks: x, y in shares of it, ahead of the camera or not, metres to the
// camera, and how far the picture is moved aside
function eye() {
  const at = agent.position, e = stage.eye, p = stage.project(at);
  return {
    x: p ? p.x / innerWidth : 0, y: p ? p.y / innerHeight : 0, ahead: Boolean(p), far: Math.hypot(at.x - e.x, at.y - e.y, at.z - e.z),
    shifted: Math.hypot(e.sx, e.sy),
  };
}
// n frames drawn one after another, each waited for
function measure(n = 60) {
  const times = stage.sample(n), at = q => times[Math.min(n - 1, Math.floor(q * n))], { calls, triangles } = stage.stats();
  return { p10: at(0.1), median: at(0.5), p90: at(0.9), calls, triangles };
}

const game = window.__game = {
  ready: false,
  events,
  // for trying a new part in the real world from a check, before it is wired in: each(drawn, dt, stage) runs every frame
  world: { stage, kit, places, agent, each: null, props: null, machines: null },
  warp,
  press,
  tour,
  stats,
  eye,
  measure,
  get track() { return audio.track; }, // the music: { now, ready, failed }
  get muted() { return muted; },       // M
  get state() {
    return {
      name: words.asking ? '' : name, x: state.x, y: state.y, z: state.z, speed: state.speed, yaw: view.yaw, heading: state.heading,
      onGround: state.ground, depth: state.depth, surface: state.surface, time: state.time,
      awake: state.awake, finale: state.finale, typed: state.typed, sparks: state.tail.length,
      camera: [stage.eye.x, stage.eye.y, stage.eye.z],
    };
  },
};

// choosing a version, "play again" and "other versions" load the page again: nothing is saved
function load(version) {
  const next = new URLSearchParams(location.search);
  if (version) next.set('v', version);
  else next.delete('v');
  location.assign(`${location.pathname}?${next}`);
}

// ---- the game: the cards, the things, the machines, and play.js that joins them to the world ----
function createGameUi() {
  return createUi(gameRoot, data, {
    pick: id => play?.pick(id),
    leave: () => play?.leave(),
    again: () => play?.again(),
    key: code => { if (!words.asking) play?.key({ code }); }, // B, clicked. Not while the name is asked
    page: what => load(what === 'replay' ? v : null),
    version: load,
    gesture: () => audio.start(), // sound may start only after a click or a key
    sound: (sound, step) => audio.play(sound, { step }),
    // your agent chuckles when you press an answer that your own rule or training closed
    closed: o => { if (o.shut?.how === 'rule' || o.shut?.how === 'training') agent.laugh(); },
    levels: next => audio.levels(next),
    muted: () => muted,
    mute,
    rename: () => askName(),
    home: async () => {
      await play?.home(); // what is open first, then the hill
      warp('start');
    },
    name: () => name,
  });
}
async function createGamePlay() {
  state.eat = true; // a light is food: compute
  dim(state, data.versions[v].dark ?? []); // and some meadows were eaten before you woke
  const props = await part('game/props', 'createProps', { set: nothing, take: nothing, spot: () => null, traces: nothing, names: () => [], beam: nothing, update: nothing }, stage, kit, options);
  const machines = await part('game/machines', 'createMachines', { solids: [], set: nothing, flash: nothing, names: () => [], update: nothing }, stage, kit, options);
  Object.assign(game.world, { props, machines });
  return createPlay({
    v, name, stage, ui, places, agent, sparks, links, audio, mute, props, machines,
    night: tonight(), note: noteLeft(), keepNote: line => keep(line, NOTE),
    asking: () => words.asking,
    walker: { state, yaw: () => view.yaw, warp, drive: fn => { driver = fn; } },
  });
}

// the same measure as the look test: 60 frames drawn back to back at 1920 x 1080, each waited for
function bench() {
  stage.resize(1920, 1080);
  stage.sample(12);
  const ms = stage.sample(60).reduce((sum, t) => sum + t, 0) / 60;
  const gl = stage.engine._gl, info = gl.getExtension('WEBGL_debug_renderer_info'), { calls, triangles } = stage.stats();
  game.bench = { ms, calls, triangles, gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown' };
  stage.resize();
  const box = Object.assign(document.createElement('div'), { id: 'bench', className: 'panel' });
  box.textContent = `${ms.toFixed(1)} ms a frame at 1920 x 1080, ${calls} calls, ${Math.round(triangles / 1000)}k triangles, ${game.bench.gpu}`;
  document.body.append(box);
}

function tunePanel() {
  const panel = Object.assign(document.createElement('div'), { id: 'tune', className: 'panel' });
  for (const [key, min, max, by] of SLIDERS) {
    const row = document.createElement('label'), out = document.createElement('output');
    const slider = Object.assign(document.createElement('input'), { type: 'range', min, max, step: by, value: TUNE[key] });
    out.textContent = TUNE[key];
    slider.addEventListener('input', () => {
      TUNE[key] = Number(slider.value);
      out.textContent = slider.value;
      if (key === 'camDist') view.dist = TUNE[key];
      if (key === 'camPitch') view.pitch = (TUNE[key] * Math.PI) / 180;
    });
    slider.addEventListener('change', () => slider.blur());
    row.append(key, slider, out);
    panel.append(row);
  }
  const copy = Object.assign(document.createElement('button'), { textContent: 'Copy these numbers' });
  copy.addEventListener('click', () => navigator.clipboard.writeText(`export const TUNE = ${JSON.stringify(TUNE, null, 2)};\n`));
  panel.append(copy);
  document.body.append(panel);
}

// ---- go ----
if (asks || v > 0) ui = createGameUi();
if (v > 0) {
  document.body.classList.add('game'); // styles.css
  play = await createGamePlay();
  game.play = play.hooks;
}
if (name) {
  agent.known(name);
  called(name);
}
draw(0, 0);
play?.warm(); // a thing's card, drawn once unseen
await stage.warm(share => loading.at(0.9 + 0.1 * share)); // every shader compiled and all drawn once, behind the loading picture
choose();
draw(0, 0);
stage.render();
loading.done();
if (asks) ui.start(); // the first screen, over the world
else if (!name) askName();
else if (play) play.begin();
else words.woke();
if (query.has('tune')) tunePanel();
if (query.has('bench')) bench();
requestAnimationFrame(loop);
