// The game: loop, keys, the camera, your name and the hooks. The rules live in move/, world/ and game/core.js; view and
// sound only react to them. Address: ?v=1 or 3 (a version of the game), ?v=0 (step one, just the world), none (the first
// screen asks). Also ?name=Anyone (skips the question), ?shot=1..12 (a still from the look test), ?bench=1, ?tune=1, ?low=1,
// ?night=0 (which of Moti's jobs come), ?note=fish|idk|stone|heart|none (the line left by the one before you).
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { createAudio } from './audio.js';
import data from './game/data.js';
import { createMachines } from './game/machines.js';
import { createPlay, LINES } from './game/play.js';
import { createProps } from './game/props.js';
import { createUi } from './game/ui.js';
import { createInput } from './input.js';
import * as follow from './move/follow.js';
import { dim } from './move/toys.js';
import { createClock, createState, place, step, wrap } from './move/walk.js';
import { NOW, pose } from './poses.js';
import { SLIDERS, TUNE } from './tune.js';
import { createAgent } from './view/agent.js';
import { createGrass } from './view/grass.js';
import { createLand } from './view/land.js';
import { ring, trail, U } from './view/light.js';
import { createLinks } from './view/links.js';
import { createPlaces } from './view/places.js';
import { createSea } from './view/sea.js';
import { createSky } from './view/sky.js';
import { createSparks } from './view/sparks.js';
import { clean, createWords } from './view/words.js';
import { coast, heightAt, HOLLOW, sm } from './world/land.js';
import { ARRIVE, DOORS, FIREWALL, KEYS, LIBRARY, PLACES, SPOTS } from './world/places.js';

const query = new URLSearchParams(location.search);
const shot = Number(query.get('shot')) || 0;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const v = ['0', '1', '3'].includes(query.get('v')) ? Number(query.get('v')) : null;
const asks = v === null && !shot && !query.has('bench') && !query.has('tune'); // which version? Nobody walks meanwhile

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

// ---- renderer ----
const renderer = new THREE.WebGLRenderer({ antialias: true, outputBufferType: THREE.HalfFloatType, powerPreference: 'high-performance', preserveDrawingBuffer: shot > 0 });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.info.autoReset = false;
renderer.debug.onShaderError = (gl, program, vs, fs) => console.error('shader:', gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs));
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(TUNE.fovSlow, 16 / 9, 0.1, 3000);
const bloom = new UnrealBloomPass(new THREE.Vector2(960, 540), 0.5, 0.55, 1);
const fullSize = bloom.setSize.bind(bloom);
bloom.setSize = (w, h) => fullSize(w / 2, h / 2); // quarter-size bloom

// the step-downs, in order: pixel ratio .8, no bloom, half the grass
let level = 0, grass = null;
function resize(w = innerWidth, h = innerHeight) {
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
function setQuality(n) {
  level = n;
  renderer.setPixelRatio((shot ? 1 : Math.min(devicePixelRatio || 1, 1)) * (n >= 1 ? 0.8 : 1));
  renderer.setEffects(n >= 2 ? [] : [bloom]);
  grass?.half(n >= 3);
  resize();
}
addEventListener('resize', () => resize());

// ---- the world ----
const sky = createSky(scene);
createLand(scene);
createSea(scene);
grass = createGrass(scene);
const places = createPlaces(scene, { calm });
const sparks = createSparks(scene);
const links = createLinks(scene, sky);
setQuality(query.has('low') ? 3 : 0);
const agent = createAgent(scene, { calm });
const words = createWords(document.getElementById('words'), document.getElementById('name'));
const gameRoot = document.getElementById('game'); // the cards and all that stands over the world

// where the music of each place is heard (plan step three, section 7): in its circle, and until `out` metres beyond it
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
const input = createInput(renderer.domElement, {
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
  places.name(as);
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
  U.uPoint.value.set(tx - x, tz - z).normalize();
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

// a card is about somebody or something: the view turns to it, once, unless your hand is on the mouse
let faced = null;
function faceIt(dt) {
  const at = play?.subject ?? null, key = at && at.join();
  if (!at) { faced = null; return; }
  if (view.dragging) faced = key;
  if (faced === key) return;
  const off = wrap(Math.atan2(state.x - at[0], state.z - at[1]) - view.yaw);
  view.yaw = view.free = wrap(view.yaw + off * (calm ? 1 : 1 - Math.exp(-6 * dt)));
  if (Math.abs(off) < 0.004) faced = key;
}

// ---- one fixed step ----
function tick(dt) {
  prev = snapshot();
  const keys = input.read(), auto = driver?.(dt);
  if (auto) for (const k of ['up', 'down', 'left', 'right', 'jump', 'jumpHeld']) keys[k] ||= auto[k];
  const now = { ...keys, yaw: view.yaw };
  const happened = step(state, now, dt);
  follow.step(view, state, now, dt, calm);
  faceIt(dt);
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
const look = new THREE.Vector3(), close = new THREE.Vector3();
let mirror = 0; // how far the view has gone there, 0 to 1
const BESIDE = 0.15; let beside = 0; // a card is open: the picture moves left by this share of the width
function aim(c, dt) {
  // not under the menu, and not while the name is asked from it
  const want = gameRoot.classList.contains('mirrored') && !gameRoot.classList.contains('sheeted') && !words.asking;
  mirror = calm ? Number(want) : Math.max(0, Math.min(1, mirror + (want ? dt : -dt) / MIRROR.time));
  const k = mirror * mirror * (3 - 2 * mirror);
  U.uGloom.value = Math.max(U.uGloom.value, k);
  let fov = c.fov;
  camera.position.set(c.x, c.y, c.z);
  look.set(c.tx, c.ty, c.tz);
  if (k > 0) {
    close.copy(camera.position).sub(agent.position).setLength(MIRROR.far).add(agent.position);
    camera.position.lerp(close, k);
    look.lerp(agent.position, k);
    fov += (TUNE.fovSlow - fov) * k;
    camera.setViewOffset(innerWidth, innerHeight, MIRROR.x * k * innerWidth, MIRROR.y * k * innerHeight, innerWidth, innerHeight);
  }
  const open = Boolean(play?.carded);
  beside = calm ? Number(open) : Math.max(0, Math.min(1, beside + (open ? dt : -dt) / 0.45));
  const b = beside * beside * (3 - 2 * beside) * (1 - k), sx = MIRROR.x * k + BESIDE * b;
  if (sx > 0) camera.setViewOffset(innerWidth, innerHeight, sx * innerWidth, MIRROR.y * k * innerHeight, innerWidth, innerHeight);
  else if (camera.view?.enabled) camera.clearViewOffset();
  camera.lookAt(look);
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
}
function light(x, y, z, time) {
  U.uTime.value = time;
  U.uPlayer.value.set(x, y, z);
  U.uGloom.value = 1 - sm(24, 60, Math.hypot(x - HOLLOW[0], z - HOLLOW[1])); // the sky goes out over the dark web
}
function render() {
  renderer.info.reset();
  renderer.render(scene, camera);
}

const lerp = (a, b, t) => a + (b - a) * t;
// while a card is about something in front of you, the wisp steps to one side: you see what you are deciding about
const aside = [0, 0];
function stepAside(x, z, dt) {
  const at = play?.aside, rx = Math.cos(view.yaw), rz = -Math.sin(view.yaw); // to the right on the screen
  let to = 0;
  if (at) {
    const seen = 0.67 * ((at[0] - x) * rx + (at[1] - z) * rz); // how far to the right the thing shows, at the wisp's distance
    to = seen > -0.35 ? Math.min(0, seen - 1.6) : Math.max(0, seen + 1.6); // 1.6 m clear of it, to the left if it can: the card is on the right
  }
  const k = 1 - Math.exp(-6 * dt);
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
  light(on.x, on.y, on.z, state.time);
  point(on.x, on.z);
  agent.update({ ...drawn, ...on }, dt);
  audio.near(places.update(drawn, dt));
  sparks.update(drawn, dt);
  links.update(dt);
  game.world.each?.(drawn, dt, camera);
  audio.wind(state.speed);
  audio.hum(state.speed, !state.ground, state.depth > 0.35);
  audio.surf((40 - coast(x, z)) / 40);
  audio.birds(birdsAt(x, z));
  audio.scene(words.asking || asks ? 'title' : play?.mode ?? 'walk', x, z); // which music
  words.hold(Boolean(play?.busy)); // the name of a place waits until no card is open
  aim(follow.pose(view, {
    x: lerp(prev.fx, view.x, alpha), y: lerp(prev.fy, view.y, alpha), z: lerp(prev.fz, view.z, alpha),
    yaw: prev.yaw + wrap(view.yaw - prev.yaw) * alpha, head: y + 1.7,
  }, dt), dt);
  camera.updateMatrixWorld();
  agent.face(camera); // before play.update: its lines point at the marks as they face you now
  play?.update(drawn, dt, camera);
}

// ---- frame times, and stepping down if they are too long ----
const frames = [];
let last = null, windowTime = 0, windowCost = 0, windowFrames = 0, slow = 0, warm = 1;
function record(raw, script, drawing) {
  if (raw <= 0 || raw > 0.25 || document.hidden) return; // a pause, not a slow frame
  frames.push([raw * 1000, script, drawing]);
  if (frames.length > 900) frames.shift();
  windowTime += raw;
  windowCost += Math.min(raw, 0.05); // one long hitch must not count as a slow machine
  windowFrames++;
  if (windowTime < 2) return;
  if (warm > 0) warm--;
  else if (windowCost / windowFrames <= 0.0175) slow = 0;
  else if (++slow === 2 && level < 3) { setQuality(level + 1); slow = 0; } // two slow windows in a row
  windowTime = windowCost = windowFrames = 0;
}
// What the GPU sees for the first time costs a slow frame or several, so it sees everything at the start: a thing's card
// (play.warm), and one drawing of the world with nothing left out, drawn over at once by the frame's own
let cold = 2; // frames until then
function prime() {
  const was = [];
  scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  renderer.render(scene, camera);
  for (const [o, visible, culled] of was) { o.visible = visible; o.frustumCulled = culled; }
  play.warm();
}
function loop(now) {
  requestAnimationFrame(loop);
  const raw = last === null ? 0 : (now - last) / 1000;
  last = now;
  const t0 = performance.now(), dt = play?.held ? 0 : Math.min(raw, 0.05); // held: you think, and the island stands still
  draw(clock.advance(dt, tick), dt);
  const t1 = performance.now();
  if (play && cold && !--cold) prime();
  render();
  record(raw, t1 - t0, performance.now() - t1);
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

// the loop: hill, keyboard, jetty, library, Roni, plates, dark web and home
const TOUR = [[30, 35], [50, 3], [31, -14], [26, -60], [17, -100], [16, -112], [16, -103], [-20, -80], [-54, -36], [-62, -16],
  [-72, 12], [-80, 38], [-78, 66], [-70, 100], [-62, 112], [-40, 135], [-14, 147], [12, 152], [10, 120], [0, 84]];
function tour() {
  words.finish();
  warp('start');
  return new Promise(done => {
    let next = 0, time = 0, since = 0, mark = [state.x, state.z];
    driver = dt => {
      time += dt;
      since += dt;
      let [x, z] = TOUR[next];
      if (Math.hypot(x - state.x, z - state.z) < 3.5) {
        if (++next === TOUR.length) { driver = null; done({ seconds: Math.round(time), events: events.length }); return null; }
        [x, z] = TOUR[next];
      }
      const off = wrap(Math.atan2(state.x - x, state.z - z) - view.yaw), far = Math.abs(off);
      let jump = false;
      if (since > 1.2) { // stuck: hop
        jump = Math.hypot(state.x - mark[0], state.z - mark[1]) < 2;
        mark = [state.x, state.z];
        since = 0;
      }
      return { up: far < 1.25, down: far > 2.4, left: off > 0.25, right: off < -0.25, jump, jumpHeld: true };
    };
  });
}

function stats() {
  const times = frames.map(f => f[0]).sort((a, b) => a - b);
  const mean = k => frames.reduce((sum, f) => sum + f[k], 0) / (frames.length || 1);
  return {
    frames: frames.length, ms: mean(0), p95: times[Math.floor(times.length * 0.95)] ?? 0, scriptMs: mean(1), drawMs: mean(2),
    calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures,
    heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e5) / 10, level,
    size: renderer.getDrawingBufferSize(new THREE.Vector2()).toArray(),
  };
}

const game = window.__game = {
  ready: false,
  events,
  // for trying a new part in the real world from a check, before it is wired in: each(drawn, dt, camera) runs every frame
  world: { scene, camera, places, agent, each: null },
  warp,
  press,
  tour,
  stats,
  get track() { return audio.track; }, // the music: { now, ready, failed }
  get muted() { return muted; },       // M
  get state() {
    return {
      name: words.asking ? '' : name, x: state.x, y: state.y, z: state.z, speed: state.speed, yaw: view.yaw, heading: state.heading,
      onGround: state.ground, depth: state.depth, surface: state.surface, time: state.time,
      awake: state.awake, finale: state.finale, typed: state.typed, sparks: state.tail.length,
      camera: camera.position.toArray(),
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
function createGamePlay() {
  state.eat = true; // a light is food: compute
  dim(state, data.versions[v].dark ?? []); // and some meadows were eaten before you woke
  return createPlay({
    v, name, ui, places, agent, sparks, links, audio, mute,
    night: tonight(), note: noteLeft(), keepNote: line => keep(line, NOTE),
    props: createProps(scene, { calm }),
    machines: createMachines(scene, { calm }),
    asking: () => words.asking,
    walker: { state, yaw: () => view.yaw, warp, drive: fn => { driver = fn; } },
  });
}

// the same measure as the look test: 60 frames drawn back to back at 1920 x 1080, each waited for
function bench() {
  const gl = renderer.getContext(), pixel = new Uint8Array(4);
  const once = () => { render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); };
  resize(1920, 1080);
  for (let i = 0; i < 12; i++) once();
  const t0 = performance.now();
  for (let i = 0; i < 60; i++) { U.uTime.value += 1e-4; once(); }
  const ms = (performance.now() - t0) / 60;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  game.bench = {
    ms, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles,
    gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown',
  };
  resize();
  const box = Object.assign(document.createElement('div'), { id: 'bench', className: 'panel' });
  box.textContent = `${ms.toFixed(1)} ms a frame at 1920 x 1080, ${game.bench.calls} calls, ${Math.round(game.bench.triangles / 1000)}k triangles, ${game.bench.gpu}`;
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
if (shot) {
  document.getElementById('words').classList.add('hidden');
  const still = pose(shot), shown = name || 'אף אחד';
  called(shown);
  light(still.x, still.y, still.z, NOW);
  U.uPoint.value.set(DOORS.moti[0] - still.x, DOORS.moti[1] - still.z).normalize();
  aim(still.camera, 0);
  agent.still(still, shown);
  agent.face(camera);
  // shot 1 is the world asleep; the others have three places linked, as the look test's arcs do
  const awake = shot === 1 ? [] : ['moti', 'library', 'roni'];
  links.still(awake);
  places.still(still, awake);
  if (shot === 2) { // the sparks of the look test's picture: on the line you have just run
    sparks.still(Array.from({ length: 26 }, (_, i) => {
      const x = 2 + Math.sin(i * 1.9) * (0.5 + i * 0.05), z = 35 + i * 0.32;
      return [x, heightAt(x, z) + 0.7 + 0.6 * Math.sin(i * 2.3) ** 2, z];
    }));
  }
  render();
  render();
  if (query.has('bench')) bench();
  game.ready = true;
} else {
  if (asks || v > 0) ui = createGameUi();
  if (v > 0) {
    document.body.classList.add('game'); // styles.css
    play = createGamePlay();
    game.play = play.hooks;
  }
  if (name) {
    agent.known(name);
    called(name);
  }
  if (asks) ui.start(); // the first screen, over the world
  else if (!name) askName();
  else if (play) play.begin();
  else words.woke();
  if (query.has('tune')) tunePanel();
  if (query.has('bench')) { draw(0, 0); bench(); }
  requestAnimationFrame(loop);
}
