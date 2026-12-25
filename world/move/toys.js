// What happens as you move among the places: they wake, sparks join you, keys type, the bell rings, the webcam
// eye grows dizzy. No engine and no page, like walk.js, which calls it once a step; view and sound only react.
import { TOUCH } from '../world/here.js';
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
});

// what Moti's computer says back to a line followed by ENTER
export function reply(typed) {
  const said = typed.trim().toUpperCase();
  if (said === 'HI' || said === 'HELLO') return 'hello';
  return ({ MOTI: 'yes', RONI: 'never', HELP: 'help' })[said] ?? 'like';
}

// how near a light must be to come to you: with ARMS from three times as far
export const lightReach = s => (s.parts?.arms ? 3 : 1) * TAKE;

// ---- what an activity puts in your way (and takes out again when it ends): s.belts, s.pads, s.bars, s.bumpers ----
const RADIUS = BODY.r, BAR = 0.6, TOP = 0.1; // m: you against a moving thing, and against a bar; this much under it counts

// a moving lane { id, x, z, yaw (a heading: 0 is north), length, width, speed (under 0: against you) } under your feet
// → [vx, vz] that it carries you with. s.lane is what a leap takes with it
export function ride(s, events) {
  let vx = 0, vz = 0, on = null;
  if (s.ground) {
    for (const b of s.belts ?? []) {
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
  for (const bar of s.bars ?? []) {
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
  if (!s.pads?.length || s.vy > 0.1) return;
  for (const p of s.pads) {
    if (Math.hypot(s.x - p.x, s.z - p.z) > p.r || s.y > p.y + 1.2 || s.y < p.y - 1.2) continue;
    Object.assign(s, { vy: p.up, ground: false, jumping: false, coyote: 0, air: 0, apex: s.y, dash: null, lane: null });
    if (p.push) { s.vx = p.push[0]; s.vz = p.push[1]; }
    events.push({ type: 'bounce', id: p.id, x: p.x, y: p.y, z: p.z });
    return;
  }
}

export function touch(s, events, dt) {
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
