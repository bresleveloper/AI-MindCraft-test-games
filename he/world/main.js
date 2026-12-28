// The game's page once it knows what to show: the engine's stage, the loop, the keys, the camera, your name and the hooks
// for the checks. What a world builds, and what each thing that happens there looks and sounds like, is in its own module,
// main-<world>.js (home, island, out). boot.js calls start() after it has laid the world's ground down (world/here.js).
// The rules live in move/, world/ and game/; view and sound only react to them.
import { createAudio } from './audio.js';
import { story } from './game/data.js';
import { createInput } from './input.js';
import * as follow from './move/follow.js';
import { createClock, createState, place, step, wrap } from './move/walk.js';
import { SLIDERS, TUNE } from './tune.js';
import { ring, trail } from './view/light.js';
import { createStage } from './view/stage.js';
import { clean, createWords } from './view/words.js';
import { coast, heightAt, LOOK, SPOTS, way } from './world/here.js';

const lerp = (a, b, t) => a + (b - a) * t;
// your name stays in this browser only
const STORE = 'aimindcraft-he-name';
const recall = (key = STORE) => { try { return localStorage.getItem(key); } catch { return null; } };
const keep = (text, key = STORE) => { try { localStorage.setItem(key, text); } catch { /* storage can be switched off */ } };

// begin: the start (boot.js): { world, chapter, v, at, query, without, slow }. title: the title screen while it stands
// over this world, or null. waits(begins): called instead of begins() while the title stands
export async function start(begin, { title = null, waits = null } = {}) {
  const { query } = begin, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const v = begin.v; // 1 or 3: a version of the game on the first island; 0: just walk
  // drawn without the graphics card (boot.js): the lightest picture from the start, smaller, with no trial of the others
  // (the trial alone took 15 s there), and a slow frame counts for more, or the game itself would go slow with the picture
  const software = begin.software && !query.has('level'), cap = software ? 0.1 : 0.05; // cap: s, the most a frame counts for
  const fixed = query.has('level') ? Number(query.get('level')) || 0 : query.has('low') || software ? 3 : null;
  const loading = window.__loading ?? { at() {}, done() {} }; // the loading picture (index.html)
  let name = clean(query.get('name') ?? recall() ?? '').trim();

  // ---- the engine and the world ----
  const stage = await createStage(document.getElementById('view'), { calm, level: fixed, mood: query.get('mood'), software });
  addEventListener('resize', () => stage.resize());
  loading.at(.42); // the engine and the stage: then a step for each part that is built
  const module = await import(`./main-${begin.world}.js`);
  let built = 0;
  const grown = () => loading.at(.42 + .48 * Math.min(1, ++built / module.PARTS));
  const missing = []; // modules that did not load or threw: the road check wants none

  // a part of the picture, built inside a guard: one that throws is said on the console, and the game runs without it
  async function part(file, make, fallback, ...args) {
    try {
      if (begin.without.has(file.split('/').pop())) return fallback; // ?without=cast,props for a builder's own page
      return (await (await import(`./${file}.js`))[make](...args)) ?? fallback;
    } catch (e) {
      missing.push(file);
      console.error(`${file}.js: ${e?.stack ?? e}`);
      return fallback;
    } finally {
      grown();
      stage.precompile(); // the card compiles what this part made while the next one is built
    }
  }
  const nothing = () => {};
  function noKit() { // a kit that draws nothing
    const empty = () => new BABYLON.TransformNode('nothing', stage.scene);
    const b = new Proxy({}, { get: (_, key) => (key === 'done' ? empty : key === 'count' ? () => 0 : key === 'then' ? undefined : () => b) });
    return { build: () => b, picture: empty, mark: empty, lights: () => ({ mesh: empty(), set: nothing, count: nothing }) };
  }
  function noAgent() { // the camera and the lines still need a place for you
    const position = { x: 0, y: 0, z: 0 }, still = { position, anchor: () => position, update(s) { Object.assign(position, { x: s.x, y: s.y + 1.15, z: s.z }); } };
    for (const key of ['face', 'parts', 'bright', 'laugh', 'jump', 'land', 'ask', 'say', 'wake', 'known']) still[key] = nothing;
    return still;
  }
  function noCast() { // nobody is seen, and all that others call on a cast and on a body is there (cast/cast.js)
    const make = who => ({ who, mesh: null, ready: Promise.resolve(), place: nothing, clip: nothing, look: nothing, mood: nothing, nod: nothing, part: nothing, show: nothing, dispose: nothing });
    return { make, update: nothing, wear: nothing, hear: nothing, talk: nothing };
  }

  const words = createWords(document.getElementById('words'), document.getElementById('name'));
  const gameRoot = document.getElementById('game'); // the cards and all that stands over the world
  const audio = createAudio({ spots: module.spots?.(begin) ?? [] });
  const state = createState(SPOTS.start);
  const view = follow.createView(state);
  const clock = createClock(undefined, cap);

  const events = [];
  let muted = false, driver = null, painted = [1e9, 1e9], input = null;
  let world = null; // what main-<world>.js built
  const snapshot = () => ({ x: state.x, y: state.y, z: state.z, yaw: view.yaw, fx: view.x, fy: view.y, fz: view.z });
  let prev = snapshot();
  const titled = () => Boolean(title?.open);

  const mute = () => {
    audio.mute((muted = !muted));
    world?.ui?.redrawMenu();
  };
  // ---- your name ----
  function called(as) {
    name = as;
    document.title = `\u2068${as}\u2069, סוכן ה־AI`;
    world.places?.name?.(as && `\u2068${as}\u2069`);
  }
  function askName() {
    const play = world.play, ui = world.ui;
    let typed = 0;
    const kept = play ? name : ''; // N in the game: Esc, or an empty box, keeps the name you had
    if (play && ui?.hidden) { words.hide(); ui.toggle(); } // H hid the words, and the question is one of them
    gameRoot.classList.add('asking'); // from the menu over a card: the card waits, or it would lie on the question
    world.agent.ask();
    world.places?.name?.('');
    words.ask({
      hint: play ? (kept ? story.ui.hud.rename : story.ui.hud.name) : null,
      keeps: kept,
      onKey: () => audio.start(),
      onType: text => { // every letter lands inside the wisp with a note and a little more light
        const n = Array.from(text).length;
        if (n > typed) audio.play('line', { step: n - 1 });
        typed = n;
        world.agent.say(text);
      },
      onDone: chosen => {
        gameRoot.classList.remove('asking');
        keep(chosen);
        called(chosen);
        if (chosen === kept) world.agent.known(chosen); // nothing has changed: no bell
        else {
          world.agent.wake(chosen);
          ring(state.x, state.z, 20, state.time);
          audio.play('bell');
        }
        if (!play?.begin) return words.woke(); // the line of help is for walking: the game has its cards
        play.rename(chosen);
        setTimeout(() => play.begin(), chosen === kept ? 0 : 1800);
      },
    });
  }

  // ---- the tick on your ground ring: what is next, as the world says ----
  function point(x, z) {
    const [tx, tz] = world.target?.() ?? [x, z - 1];
    const far = Math.hypot(tx - x, tz - z) || 1;
    stage.now.point = [(tx - x) / far, (tz - z) / far];
  }

  // the open card as the view wants it (move/follow.js): what it is about, whether that is low, how wide the picture is
  const looked = () => (stage.now.card ? { about: stage.now.about, low: Boolean(world.play?.low), aspect: innerWidth / innerHeight } : null);

  // ---- one fixed step ----
  function tick(dt) {
    prev = snapshot();
    const keys = input.read(), auto = driver?.(dt);
    if (auto) for (const k of ['up', 'down', 'left', 'right', 'jump', 'jumpHeld', 'ping', 'dash', 'grab', 'call']) keys[k] ||= auto[k];
    // in the boat you go where it goes: after a try without a sail it brings you back, and only then you walk
    if (world.rider?.()?.k > 0) for (const k of ['up', 'down', 'left', 'right', 'jump', 'jumpHeld', 'ping', 'dash', 'grab', 'call']) keys[k] = false;
    const now = { ...keys, yaw: view.yaw };
    const happened = step(state, now, dt);
    follow.step(view, state, now, dt, calm, looked());
    for (const e of happened) handle(e);
    // your light stays on the land: not on what stands on it, and the sea takes none
    trail.around(state.x, state.z);
    if (state.ground && state.depth === 0 && state.y - heightAt(state.x, state.z) < 0.5 && Math.hypot(state.x - painted[0], state.z - painted[1]) > 0.35) {
      painted = [state.x, state.z];
      trail.paint(state.x, state.z);
    }
    trail.fade(dt);
  }

  // what every world does with a step, a leap, a landing and a line run over. voice: the lines' instrument where you are
  function walked(e, agent, voice = 'harp') {
    if (e.type === 'step') ring(e.x, e.z, 1.6, state.time); // the heartbeat: a small ring, no sound
    else if (e.type === 'jump') agent.jump();
    else if (e.type === 'land') {
      ring(e.x, e.z, e.size, state.time);
      agent.land(e.fall);
      audio.play('thump', { step: e.fall });
      if (e.on === 'chip') audio.play('chip', { step: Math.round(e.x + e.z) });
    } else if (e.type === 'line') audio.play('line', { step: e.step, voice });
    else if (e.type === 'wade' && e.push > 1) words.touch('deep');
    else return false;
    return true;
  }

  // view and sound react to what happened
  function handle(e) {
    events.push({ t: Math.round(state.time * 1000) / 1000, ...e });
    if (events.length > 800) events.splice(0, 200);
    world.handle(e);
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
      const h = world.agent.position, far = MIRROR.far / (Math.hypot(x - h.x, y - h.y, z - h.z) || 1);
      [x, y, z] = [lerp(x, h.x + (x - h.x) * far, k), lerp(y, h.y + (y - h.y) * far, k), lerp(z, h.z + (z - h.z) * far, k)];
      [tx, ty, tz] = [lerp(tx, h.x, k), lerp(ty, h.y, k), lerp(tz, h.z, k)];
      fov = lerp(fov, TUNE.fovSlow, k);
    }
    const open = Boolean(world.play?.carded);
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
    now.gloom = world.gloom?.(x, z) ?? 0;
  }

  // while a card is about something in front of you, the wisp steps to one side: you see what you are deciding about
  const aside = [0, 0];
  function stepAside(x, z, dt) {
    const rx = Math.cos(view.yaw), rz = -Math.sin(view.yaw); // to the right on the screen
    const to = follow.aside(view, x, z, world.play?.aside, world.play?.low), k = 1 - Math.exp(-6 * dt);
    aside[0] += (rx * to - aside[0]) * k;
    aside[1] += (rz * to - aside[1]) * k;
    return aside;
  }
  function draw(alpha, dt) {
    const x = lerp(prev.x, state.x, alpha), y = lerp(prev.y, state.y, alpha), z = lerp(prev.z, state.z, alpha);
    const drawn = { ...state, x, y, z };
    const [ax, az] = stepAside(x, z, dt);
    const on = { x: x + ax, y, z: z + az }, ride = world.rider?.(); // at the end of the climb the boat takes you, and the view stays behind
    if (ride) {
      const k = ride.k * ride.k * (3 - 2 * ride.k);
      on.x = lerp(on.x, ride.at.x, k);
      on.y = lerp(y, ride.at.y, k) + 1.3 * Math.sin(Math.PI * ride.k);
      on.z = lerp(on.z, ride.at.z, k);
    }
    light(on.x, on.y, on.z);
    point(on.x, on.z);
    world.agent.update({ ...drawn, ...on }, dt);
    stage.follow(x, y, z); // the box of the shadows, on a big land
    world.draw(drawn, dt);
    game.world.each?.(drawn, dt, stage);
    audio.wind(state.speed);
    audio.hum(state.speed, !state.ground, state.depth > 0.35);
    audio.surf((40 - coast(x, z)) / 40);
    audio.birds(world.birds?.(x, z) ?? 0);
    audio.scene(words.asking || titled() ? 'title' : world.play?.mode ?? 'walk', x, z); // which music
    words.hold(words.asking || Boolean(world.play?.busy)); // the name of a place waits until no card or question is open
    const yaw = prev.yaw + wrap(view.yaw - prev.yaw) * alpha;
    aim(follow.pose(view, {
      x: lerp(prev.fx, view.x, alpha), y: lerp(prev.fy, view.y, alpha), z: lerp(prev.fz, view.z, alpha),
      yaw, head: y + 1.7,
    }, dt), dt);
    world.agent.face(stage); // before the play's update: its lines point at the marks as they face you now
    world.after?.(drawn, dt, on, yaw);
  }

  // ---- frame times, and the level of the picture: how much of it this machine takes (plan section 5) ----
  const frames = [];
  let last = null, windowTime = 0, windowCost = 0, windowFrames = 0, slow = 0, settling = 1, slowFor = 0, told = false;
  function record(raw, script, drawing) {
    if (raw <= 0 || raw > 0.25 || document.hidden) return; // a pause, not a slow frame
    frames.push([raw * 1000, script, drawing]);
    game.log?.push([raw * 1000, script, drawing]); // check/speed.mjs
    if (frames.length > 900) frames.shift();
    windowTime += raw;
    windowCost += Math.min(raw, 0.05); // one long hitch must not count as a slow machine
    windowFrames++;
    if (windowTime < 2) return;
    if (settling > 0) settling--;
    else {
      const mean = windowCost / windowFrames;
      // the lightest picture, and still slow: the seconds of it on end, so that a passing stall counts for nothing
      slowFor = fixed === null && stage.level === 3 && mean > 0.028 ? slowFor + windowTime : 0;
      if (mean <= 0.0175) slow = 0;
      // two slow windows in a row. >= and not ===: the count runs on at the lightest picture, and after climb() has tried a
      // better level it must still take you down again
      else if (++slow >= 2 && fixed === null && stage.level < 3) { stage.setLevel(stage.level + 1); slow = 0; }
    }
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
    if (fixed !== null || !stage.level || !world.play?.carded || now - tried < 60000) return;
    tried = now;
    const was = stage.level;
    stage.setLevel(was - 1);
    if (stage.sample(8)[2] > 12) stage.setLevel(was);
  }

  // the notice of a slow computer (boot.js) lies over everything and takes the keys: it waits until you have stood a few
  // seconds with nothing open, a card least of all (quietFor, in s: one card often follows another at once)
  let quietFor = 0;
  const quiet = () => world.play?.carded === false && !world.play.busy && !world.play.held && world.play.mode === 'walk' && !words.asking && !titled() && state.speed < 0.2;

  function loop(now) {
    requestAnimationFrame(loop);
    const raw = last === null ? 0 : (now - last) / 1000;
    last = now;
    const t0 = performance.now(), dt = world.play?.held ? 0 : Math.min(raw, cap); // held: you think, and the island stands still
    draw(clock.advance(dt, tick), dt);
    const t1 = performance.now();
    stage.render();
    record(raw, t1 - t0, performance.now() - t1);
    climb(now);
    quietFor = quiet() ? quietFor + Math.min(raw, 0.25) : 0;
    if (slowFor >= 30 && quietFor >= 3 && !told) { told = true; begin.slow?.(); } // half a minute of slowness means it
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
      let left = seconds, jumped = false; // and the verbs, once: press('ping', .2)
      driver = dt => {
        if ((left -= dt) < -1e-9) { driver = null; done(game.state); return null; }
        const jump = set.has('jump') || set.has('space');
        const out = { up: set.has('up'), down: set.has('down'), left: set.has('left'), right: set.has('right'), jump: jump && !jumped, jumpHeld: jump };
        if (!jumped) for (const verb of ['ping', 'dash', 'grab', 'call']) out[verb] = set.has(verb);
        jumped = true;
        return out;
      };
    });
  }

  // the long walk of the checks (LOOK.tour). On the first island it ends with its first stop again: you start at home, so
  // that one is not walked twice
  const closes = LOOK.tour.length > 1 && LOOK.tour[0].join() === LOOK.tour.at(-1).join();
  const STOPS = closes ? LOOK.tour.slice(0, -1) : LOOK.tour;
  function tour() {
    words.finish();
    warp('start');
    if (!STOPS.length) return Promise.resolve({ seconds: 0, events: events.length });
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
    const at = world.agent.position, e = stage.eye, p = stage.project(at);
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
    log: null, // an array here gets [frame, script, drawing] ms of every frame
    events,
    missing,
    begin,
    // for trying a new part in the real world from a check, before it is wired in: each(drawn, dt, stage) runs every frame
    world: { stage, kit: null, places: null, agent: null, each: null, props: null, machines: null },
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

  // ---- the same measure as the look test: 60 frames drawn back to back at 1920 x 1080, each waited for ----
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
  // what a world's module gets to build with
  const give = {
    begin, stage, state, view, words, audio, gameRoot, calm, v, events,
    options: { calm }, part, noKit, noAgent, noCast, missing, walked,
    warp, drive: fn => { driver = fn; }, askName, mute, muted: () => muted, name: () => name,
  };
  world = await module.wire(give);
  input = createInput(stage.engine.getRenderingCanvas(), {
    gesture: () => audio.start(),
    // what is open on the screen takes its keys first
    key: e => (titled() ? false : world.play?.key ? world.play.key(e) : world.ui?.key(e)),
    asking: () => words.asking || titled() || Boolean(world.play ? world.play.busy : world.ui?.open),
    rename: () => askName(),
    mute,
    hide: () => { words.hide(); world.ui?.toggle(); },
    home: () => (world.home ? world.home() : warp('start')), // the big island: back to the ring of your job first
    drag: on => { view.dragging = on; },
    look: (dx, dy) => follow.drag(view, -dx * 0.0055, dy * 0.0045),
    zoom: d => follow.zoom(view, d),
  });

  Object.assign(game.world, { kit: world.kit, places: world.places ?? null, agent: world.agent, ...world.hooks });
  if (world.play?.hooks) game.play = world.play.hooks;
  if (name) {
    world.agent.known(name);
    called(name);
  }
  if (begin.at && SPOTS[begin.at]) warp(begin.at);
  else if (begin.at) console.error(`at=${begin.at}: no such place here`);
  draw(0, 0);
  stage.precompile(); // that first draw gave its instances to what is drawn many at once: their shaders are others
  world.play?.warm?.(); // a thing's card, drawn once unseen
  await world.ready?.(); // the land under your feet, where it is cut as you go
  await stage.warm(share => loading.at(0.9 + 0.1 * share)); // every shader compiled and all drawn once, behind the loading picture
  choose();
  draw(0, 0);
  stage.render();
  loading.done();
  const begins = () => {
    if (!name && begin.world !== 'out') askName(); // door 3 too: the story calls you by it
    else if (world.play?.begin) world.play.begin();
    else words.woke();
  };
  if (titled()) waits?.(begins);
  else begins();
  if (query.has('tune')) tunePanel();
  if (query.has('bench')) bench();
  requestAnimationFrame(loop);
}
