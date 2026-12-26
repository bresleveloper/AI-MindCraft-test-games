// What happens as you move among the places: they wake, sparks join you, keys type, the bell rings, the webcam
// eye grows dizzy, lights knocked out of you roll, and the toys that stand in the places answer. No engine and no page,
// like walk.js, which calls it once a step; view and sound only react. MOVE's file.
import { floorAt, heightAt, pushOut, TOUCH } from '../world/here.js';
import { BODY } from '../world/shapes.js';

const { bell: BELL, doors: DOORS, firewall: FIREWALL, keys: KEYS, places: PLACES, sparks: SPARKS } = TOUCH;
const TAU = Math.PI * 2;
const DOORSTEP = 10;                  // a place wakes this close to it
const HEART = 1.15, TAKE = 1.6;       // the wisp's heart over the ground point, and how near it must pass a spark
const STILL = 4, HOMING = 2.5;        // stand this long and the sparks drift home; this long before one can join again
const AWAY = 25;                      // walk off the keyboard and what you typed is forgotten
const LONGEST = 16;                   // letters on the screen
const LAP_OUT = 14, DIZZY = 3, BELL_AGAIN = 3;

// home[i]: when a light that follows you is back in its place. Infinity: it is gone for good. ate[i]: when you ate it
export const freshToys = () => ({
  awake: [], finale: false, eat: false, tail: [], home: {}, ate: {}, still: 0, typed: '', bellAt: -9, lap: null, dizzyUntil: 0,
  rolling: null, stun: 0, told: [], // told: what happened between two steps, said with the next one
});

// what Moti's computer says back to a line followed by ENTER
export function reply(typed) {
  const said = typed.trim().toUpperCase();
  if (said === 'HI' || said === 'HELLO') return 'hello';
  return ({ MOTI: 'yes', RONI: 'never', HELP: 'help' })[said] ?? 'like';
}

// how near a light must be to come to you: with ARMS from three times as far
export const lightReach = s => (s.parts?.arms ? 3 : 1) * TAKE;

// ---- lights that roll: a hit throws them out of you (cast/watch.js, through PLAY) ----
// most: of one hit; time: s to take them back; stun: s you stand with none to lose; wait: s before they can be taken;
// out, up: m/s they fly, least and most; fall: m/s2; bounce: of its speed upwards; drag, slide: on the ground; r: m;
// arms: how much farther ARMS reaches for them (less than for the lights of a trail: they are running away)
export const ROLL = { most: 10, time: 5, stun: 2, wait: 0.45, arms: 1.7, out: [4.5, 8], up: [6, 9.5], fall: 24, bounce: 0.5, drag: 2.4, slide: 7, r: 0.35 };
const share = x => x - Math.floor(x);

// n: what you lose (your light, at most ROLL.most); from: [x, z] of what hit you: they fly away from it. With n 0 you
// only stand still. While some still lie, the new ones join them and the time starts anew
export function scatter(s, n, from = null) {
  const count = Math.max(0, Math.min(ROLL.most, Math.floor(n)));
  s.told ??= [];
  if (!count) {
    s.stun = ROLL.stun;
    s.told.push({ type: 'stunned', x: s.x, y: s.y, z: s.z });
    return;
  }
  const away = from && Math.hypot(s.x - from[0], s.z - from[1]) > 0.1 ? Math.atan2(s.x - from[0], s.z - from[1]) : Math.atan2(Math.sin(s.heading), Math.cos(s.heading));
  const lights = (s.rolling?.lights ?? []).filter(p => !p.got);
  for (let i = 0; i < count; i++) {
    const a = away + ((i + 0.5) / count - 0.5) * 4.2 + 0.3 * (share(Math.sin(i * 12.9898 + s.time) * 43758.5453) - 0.5);
    const out = ROLL.out[0] + (ROLL.out[1] - ROLL.out[0]) * share(i * 0.6180339887 + 0.13);
    const up = ROLL.up[0] + (ROLL.up[1] - ROLL.up[0]) * share(i * 0.7548776662 + 0.37);
    lights.push({ x: s.x, y: s.y + HEART, z: s.z, vx: Math.sin(a) * out, vy: up, vz: Math.cos(a) * out, got: false });
  }
  s.rolling = { n: lights.length, left: lights.length, time: ROLL.time, age: 0, lights };
  s.told.push({ type: 'roll', n: count, x: s.x, y: s.y, z: s.z });
}

function roll(s, events, dt) {
  if (s.told?.length) events.push(...s.told.splice(0));
  const r = s.rolling;
  if (!r) return;
  r.time -= dt;
  r.age += dt;
  const reach = (s.parts?.arms ? ROLL.arms : 1) * TAKE + ROLL.r;
  let got = 0;
  for (const p of r.lights) {
    if (p.got) continue;
    p.vy -= ROLL.fall * dt;
    let x = p.x + p.vx * dt, z = p.z + p.vz * dt, y = p.y + p.vy * dt;
    if (heightAt(x, z) < -0.1) { x = p.x; z = p.z; p.vx *= -0.5; p.vz *= -0.5; } // the sea takes none: back they come
    const out = pushOut(x, z, y - ROLL.r);
    for (const hit of out.hits) {
      const into = p.vx * hit.nx + p.vz * hit.nz;
      if (into < 0) { p.vx -= 1.6 * hit.nx * into; p.vz -= 1.6 * hit.nz * into; }
    }
    x = out.x; z = out.z;
    const floor = Math.max(0, heightAt(x, z)) + ROLL.r;
    if (y <= floor) {
      y = floor;
      p.vy = p.vy < -2 ? -p.vy * ROLL.bounce : 0;
      const drag = Math.exp(-ROLL.drag * dt);
      p.vx = p.vx * drag - (heightAt(x + 0.5, z) - heightAt(x - 0.5, z)) * ROLL.slide * dt; // and a little down the slope
      p.vz = p.vz * drag - (heightAt(x, z + 0.5) - heightAt(x, z - 0.5)) * ROLL.slide * dt;
    }
    p.x = x; p.y = y; p.z = z;
    if (r.age > ROLL.wait && Math.hypot(p.x - s.x, p.z - s.z) < reach && Math.abs(p.y - s.y - HEART) < 3) { p.got = true; got++; }
  }
  if (got) {
    r.left -= got;
    events.push({ type: 'snatch', n: got, left: r.left, x: s.x, y: s.y, z: s.z });
  }
  if (!r.left) s.rolling = null;
  else if (r.time <= 0) {
    events.push({ type: 'gone', n: r.left, x: s.x, y: s.y, z: s.z, at: r.lights.filter(p => !p.got).map(p => [p.x, p.y, p.z]) });
    s.rolling = null;
  }
}

// ---- the toys that stand in the places: TOUCH.toys, built by isle/places/*.js ----
//   queueGate { id, x, z, ax, az, bx, bz, period, open, phase }  shut when (time + phase) % period >= open: jump it or wait
//   lane      { id, x, z, yaw, length, width, speed }             a moving lane: it carries you, and your leap
//   bounce    { id, x, z, y?, r, up, push? }                      step on it and up you go
//   hole      { id, x, z, r, to: [x, z], yaw }                    in here, out there
//   cable     { id, a: [x, y, z], b: [x, y, z] }                  hums as you walk into it; drop onto it and it flings you
const REACH = 30;                                     // m: the ones this near are looked at
const GATE = { top: 1.15, ease: 0.14, knock: [1.2, 0.6], hear: 16 }; // knock: s before it opens (then the bell: go)
const CABLE = { near: 0.45, twang: 14, again: 1.5, ears: 9 };
const HOLE = { r: 1.4, up: 8, on: 6 };
const mod = (n, m) => ((n % m) + m) % m;

// those near you, asked once a step
function near(s) {
  if (s.nearAt !== s.time) {
    s.nearAt = s.time;
    s.nearToys = (TOUCH.toys ?? []).filter(t => t.kind !== 'cable'
      && Math.abs(t.x - s.x) < REACH + (t.length ?? 0) / 2 && Math.abs(t.z - s.z) < REACH + (t.length ?? 0) / 2);
  }
  return s.nearToys;
}
const kind = (s, k) => near(s).filter(t => t.kind === k);

// a gate's arm: 0 shut … 1 open (the picture draws it from this, in step with the feet)
export function gateOpen(toy, time) {
  const t = mod(time + (toy.phase ?? 0), toy.period);
  return t < toy.open ? Math.min(1, t / GATE.ease, (toy.open - t) / GATE.ease) : 0;
}
// the shut ones, as bars (s.gifts.queue: they stand open for you)
function gates(s) {
  if (s.gifts?.queue === true) return [];
  return kind(s, 'queueGate').filter(g => mod(s.time + (g.phase ?? 0), g.period) >= g.open)
    .map(g => ({ id: g.id, ax: g.ax, az: g.az, bx: g.bx, bz: g.bz, top: heightAt(g.x, g.z) + GATE.top }));
}
// the first gate of a lane is heard: two knocks, and as it opens the bell
function beats(s, events, dt) {
  for (const g of kind(s, 'queueGate')) {
    if (g.phase || Math.hypot(g.x - s.x, g.z - s.z) > GATE.hear) continue;
    const t = mod(s.time, g.period), was = mod(s.time - dt, g.period);
    const passed = mark => was < mark && t >= mark;
    const step = t < was ? 2 : passed(g.period - GATE.knock[0]) ? 0 : passed(g.period - GATE.knock[1]) ? 1 : null;
    if (step !== null) events.push({ type: 'gate', id: g.id, step, x: g.x, z: g.z });
  }
}

function holes(s, events) {
  if (s.holeAt) { // step off the mouth you came out of before a hole takes you again
    if (Math.hypot(s.x - s.holeAt[0], s.z - s.holeAt[1]) > HOLE.r + 0.6) s.holeAt = null;
    return;
  }
  if (!s.ground) return;
  for (const h of kind(s, 'hole')) {
    if (Math.hypot(s.x - h.x, s.z - h.z) > (h.r ?? HOLE.r)) continue;
    const [x, z] = h.to, yaw = h.yaw ?? s.heading, y = floorAt(x, z, heightAt(x, z)).y;
    Object.assign(s, {
      x, z, y: y + 0.1, vx: -Math.sin(yaw) * HOLE.on, vz: -Math.cos(yaw) * HOLE.on, vy: HOLE.up, heading: yaw,
      ground: false, jumping: false, coyote: 0, air: 0, apex: y, dash: null, lane: null, line: null, holeAt: [x, z],
    });
    events.push({ type: 'hole', id: h.id, x: h.x, z: h.z, to: h.to });
    return;
  }
}

// s.cable: how near the nearest cable is, 0 to 1 (the ear hums with it)
function cables(s, events, dt) {
  let close = 0;
  for (const c of TOUCH.toys ?? []) {
    if (c.kind !== 'cable') continue;
    const [ax, ay, az] = c.a, [bx, by, bz] = c.b, ex = bx - ax, ez = bz - az;
    const t = Math.max(0, Math.min(1, ((s.x - ax) * ex + (s.z - az) * ez) / (ex * ex + ez * ez || 1)));
    const x = ax + ex * t, y = ay + (by - ay) * t, z = az + ez * t, d = Math.hypot(s.x - x, s.z - z);
    close = Math.max(close, 1 - d / CABLE.ears);
    if (d > CABLE.near) continue;
    if (!s.ground && s.vy < 0 && s.y <= y && s.y - s.vy * dt * 2 >= y) { // onto it from above: up you go
      Object.assign(s, { vy: CABLE.twang, jumping: false, coyote: 0, air: 0, apex: s.y, airDashed: false });
      s.wallAt[c.id] = s.time;
      events.push({ type: 'cable', id: c.id, x, y, z, twang: true });
    } else if (s.y < y && s.y + BODY.h > y && s.time - (s.wallAt[c.id] ?? -9) > CABLE.again) {
      s.wallAt[c.id] = s.time;
      events.push({ type: 'cable', id: c.id, x, y, z });
    }
  }
  s.cable = close;
}

// ---- what an activity puts in your way (and takes out again when it ends): s.belts, s.pads, s.bars, s.bumpers ----
const RADIUS = BODY.r, BAR = 0.6, TOP = 0.1; // m: you against a moving thing, and against a bar; this much under it counts

// a moving lane { id, x, z, yaw (a heading: 0 is north), length, width, speed (under 0: against you) } under your feet
// → [vx, vz] that it carries you with. s.lane is what a leap takes with it
export function ride(s, events) {
  let vx = 0, vz = 0, on = null;
  if (s.ground) {
    for (const b of [...(s.belts ?? []), ...kind(s, 'lane')]) {
      const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), dx = s.x - b.x, dz = s.z - b.z;
      if (Math.abs(dx * fx + dz * fz) > b.length / 2 || Math.abs(dz * fx - dx * fz) > b.width / 2) continue;
      vx += fx * b.speed; vz += fz * b.speed; on = b;
    }
    if (on && on.id !== s.lane?.id) events.push({ type: 'lane', id: on.id, speed: on.speed });
    s.lane = on ? { id: on.id, vx, vz } : null;
  }
  return [vx, vz];
}

// a bar { id, ax, az, bx, bz, top } that you must jump, and a heavy thing that moves { x, z, yaw, length, width, top,
// vx, vz }: what stands where you would be → where you are instead
export function blockers(s, x, z, events) {
  const shut = gates(s);
  for (const bar of shut.length ? [...(s.bars ?? []), ...shut] : s.bars ?? []) {
    if (s.y >= bar.top - TOP) continue;
    const ex = bar.bx - bar.ax, ez = bar.bz - bar.az, long = Math.hypot(ex, ez) || 1, nx = -ez / long, nz = ex / long;
    const t = Math.max(0, Math.min(1, ((x - bar.ax) * ex + (z - bar.az) * ez) / (long * long)));
    const cx = bar.ax + ex * t, cz = bar.az + ez * t;
    const side = (s.x - bar.ax) * nx + (s.z - bar.az) * nz >= 0 ? 1 : -1, through = ((x - cx) * nx + (z - cz) * nz) * side;
    const mid = t > 0 && t < 1, near = Math.hypot(x - cx, z - cz);
    if (mid ? through >= BAR : near >= BAR) continue;
    if (mid) { x = cx + nx * side * BAR; z = cz + nz * side * BAR; }
    else if (near > 1e-6) { x = cx + ((x - cx) / near) * BAR; z = cz + ((z - cz) / near) * BAR; }
    const into = (s.vx * nx + s.vz * nz) * side;
    if (into < 0) { s.vx -= nx * side * into; s.vz -= nz * side * into; }
    if (into < -0.5 && s.time - (s.wallAt[bar.id] ?? -9) > 1) events.push({ type: 'wall', id: bar.id, x, y: s.y, z });
    if (into < -0.5) s.wallAt[bar.id] = s.time;
  }
  for (const b of s.bumpers ?? []) {
    if (s.y >= b.top) continue;
    const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), dx = x - b.x, dz = z - b.z;
    let along = dx * fx + dz * fz, across = dz * fx - dx * fz;
    const hl = b.length / 2 + RADIUS, hw = b.width / 2 + RADIUS;
    if (Math.abs(along) >= hl || Math.abs(across) >= hw) continue;
    if (hl - Math.abs(along) < hw - Math.abs(across)) along = Math.sign(along || 1) * hl;
    else across = Math.sign(across || 1) * hw;
    const px = b.x + fx * along - fz * across, pz = b.z + fz * along + fx * across, ox = px - x, oz = pz - z, out = Math.hypot(ox, oz);
    x = px; z = pz;
    if (out > 1e-6) { // it shoves you along at its own speed, and your speed into it is gone
      const nx = ox / out, nz = oz / out, rel = (s.vx - (b.vx ?? 0)) * nx + (s.vz - (b.vz ?? 0)) * nz;
      if (rel < 0) { s.vx -= nx * rel; s.vz -= nz * rel; }
    }
  }
  return [x, z];
}

// a bounce pad { id, x, y, z, r, up, push: [vx, vz] }: step on it and up you go
export function launch(s, events) {
  const stood = kind(s, 'bounce').map(t => ({ r: 1.6, up: 17, y: heightAt(t.x, t.z), ...t }));
  if (s.vy > 0.1 || !(s.pads?.length || stood.length)) return;
  for (const p of [...(s.pads ?? []), ...stood]) {
    if (Math.hypot(s.x - p.x, s.z - p.z) > p.r || s.y > p.y + 1.2 || s.y < p.y - 1.2) continue;
    Object.assign(s, { vy: p.up, ground: false, jumping: false, coyote: 0, air: 0, apex: s.y, dash: null, lane: null });
    if (p.push) { s.vx = p.push[0]; s.vz = p.push[1]; }
    events.push({ type: 'bounce', id: p.id, x: p.x, y: p.y, z: p.z });
    return;
  }
}

export function touch(s, events, dt) {
  holes(s, events);
  cables(s, events, dt);
  beats(s, events, dt);
  roll(s, events, dt);
  wake(s, events);
  sparks(s, events, dt);
  keyboard(s, events);
  bell(s, events);
  lap(s, events);
}

function wake(s, events) {
  for (const id of PLACES) {
    if (s.awake.includes(id) || Math.hypot(s.x - DOORS[id][0], s.z - DOORS[id][1]) >= DOORSTEP) continue;
    s.awake = [...s.awake, id];
    events.push({ type: 'wake', id, awake: s.awake });
  }
  if (PLACES.length && s.awake.length === PLACES.length && !s.finale) {
    s.finale = true;
    events.push({ type: 'finale' });
  }
}

function sparks(s, events, dt) {
  s.still = s.ground && s.speed < 0.2 ? s.still + dt : 0;
  if (s.still >= STILL && s.tail.length) {
    events.push({ type: 'spark', home: s.tail });
    for (const i of s.tail) s.home[i] = s.time + HOMING;
    s.tail = [];
  }
  const take = lightReach(s);
  for (let i = 0; i < SPARKS.length; i++) {
    const p = SPARKS[i];
    if (Math.abs(p.x - s.x) > take || Math.abs(p.z - s.z) > take) continue;
    if (s.tail.includes(i) || s.home[i] > s.time) continue;
    if (Math.hypot(p.x - s.x, p.y - (s.y + HEART), p.z - s.z) > take) continue;
    if (s.eat) { s.home[i] = Infinity; s.ate[i] = s.time; } // food: nothing follows you, and it never grows back
    else s.tail = [...s.tail, i];
    events.push({ type: 'spark', index: i, count: s.tail.length, x: p.x, z: p.z });
  }
}

// a key types only when you drop onto it from a leap (walk.js marks that `hard`)
function keyboard(s, events) {
  for (let i = 0, n = events.length; i < n; i++) {
    const e = events[i];
    if (e.type !== 'key' || !e.hard) continue;
    const { label } = KEYS[e.index];
    if (label === 'ENTER') {
      events.push({ type: 'answer', id: reply(s.typed), typed: s.typed });
      s.typed = '';
    } else {
      s.typed = label === '\u232B' ? s.typed.slice(0, -1) : (s.typed + label.toLowerCase()).slice(0, LONGEST);
      events.push({ type: 'type', text: s.typed });
    }
  }
  if (s.typed && DOORS.moti && Math.hypot(s.x - DOORS.moti[0], s.z - DOORS.moti[1]) > AWAY) {
    s.typed = '';
    events.push({ type: 'type', text: '' });
  }
}

function bell(s, events) {
  if (!BELL || s.time - s.bellAt < BELL_AGAIN || Math.hypot(s.x - BELL.x, s.z - BELL.z) > BELL.r + 0.5) return;
  if (s.y + BODY.h < BELL.y || s.y > BELL.y + BELL.h) return;
  s.bellAt = s.time;
  events.push({ type: 'bell', x: BELL.x, z: BELL.z });
}

// one lap round the firewall, watched all the way, is more than the eye can take
function lap(s, events) {
  if (!FIREWALL) return;
  const dx = s.x - FIREWALL.x, dz = s.z - FIREWALL.z, r = Math.hypot(dx, dz);
  if (r > FIREWALL.r + LAP_OUT || r < FIREWALL.r - 2 || s.y > FIREWALL.top) { s.lap = null; return; }
  const at = Math.atan2(dz, dx);
  if (!s.lap) s.lap = { at, turned: 0 };
  s.lap.turned += Math.atan2(Math.sin(at - s.lap.at), Math.cos(at - s.lap.at));
  s.lap.at = at;
  if (Math.abs(s.lap.turned) < TAU) return;
  s.lap.turned = 0;
  if (s.time < s.dizzyUntil) return;
  s.dizzyUntil = s.time + DIZZY;
  events.push({ type: 'dizzy' });
}

// the lights of these meadows (their index in FLOCKS) are gone: whoever was here before you ate them. Nothing to eat
// there, and no flight into you: they have no time in `ate`
export function dim(s, flocks) {
  SPARKS.forEach((p, i) => { if (flocks.includes(p.flock)) s.home[i] = Infinity; });
  s.tail = s.tail.filter(i => s.home[i] !== Infinity);
}
