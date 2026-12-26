// What happens as you move among the places: they wake, sparks join you, keys type, the bell rings, the webcam
// eye grows dizzy, lights knocked out of you roll, and the toys that stand in the places answer. No engine and no page,
// like walk.js, which calls it once a step; view and sound only react. MOVE's file.
import { floorAt, heightAt, pushOut, TOUCH } from '../world/here.js';
import { BODY } from '../world/shapes.js';
import { TUNE as T } from '../tune.js';
import { wade } from './wade.js';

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
  if (said === 'היי' || said === 'שלום') return 'hello';
  return ({ 'מוטי': 'yes', 'רוני': 'never', 'עזרה': 'help' })[said] ?? 'like';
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
  // ARMS reach farther only while you move: stand still and you have back no more than without them (judge M3, fault 13)
  const reach = s.ride?.reach ?? (s.parts?.arms && s.speed > 2 ? ROLL.arms : 1) * TAKE + ROLL.r;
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
    if (!s.ground && s.vy < 0 && s.y <= y && s.y - s.vy * dt * 2 >= y && !(s.time - (s.zipAt ?? -9) < 1.2)) { // onto it from above: up you go (not as you come off a ride)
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

// ---- GRAB: with arms, E at a cable: you ride along it, over its spans and posts, to where it ends ----
// reach: m to the side you may be; under, over: your feet from the string; lift: your feet ride this far over it;
// hop, away: at its end you leap off with these (m/s); again: s before you can take hold once more
export const ZIP = { reach: 3.2, under: 4, over: 2, lift: 0.35, start: 9, top: 19, accel: 14, hop: 6, away: 11, again: 0.8, spark: 0.06,
  low: 2.4, leap: 1.8, leapTime: 0.55 }; // a thing lower than `low` (and a step) you leap with the ride: `leap` m, for so long
const strung = new WeakMap(); // TOUCH.toys → its chains
const same = (a, b) => Math.abs(a[0] - b[0]) < 0.1 && Math.abs(a[2] - b[2]) < 0.1;

// the spans that share their ends, as one way → [{ pts: [[x, y, z]], at: [m to each], ids: [span], length }]
export function chainsOf(toys = TOUCH.toys ?? []) {
  let out = strung.get(toys);
  if (out) return out;
  const spans = toys.filter(t => t.kind === 'cable' && t.a), used = new Set();
  out = [];
  for (const first of spans) {
    if (used.has(first)) continue;
    used.add(first);
    const pts = [first.a, first.b], ids = [first.id];
    for (let grown = true; grown;) {
      grown = false;
      for (const c of spans) {
        if (used.has(c)) continue;
        const end = pts.at(-1), head = pts[0];
        if (same(c.a, end)) { pts.push(c.b); ids.push(c.id); }
        else if (same(c.b, end)) { pts.push(c.a); ids.push(c.id); }
        else if (same(c.b, head)) { pts.unshift(c.a); ids.unshift(c.id); }
        else if (same(c.a, head)) { pts.unshift(c.b); ids.unshift(c.id); }
        else continue;
        used.add(c);
        grown = true;
      }
    }
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]));
    out.push({ pts, at, ids, length: at.at(-1) });
  }
  strung.set(toys, out);
  return out;
}
// a point of a chain, s metres along it, with the way it runs there
export function onChain({ pts, at, ids, length }, s) {
  let i = 0;
  while (i < ids.length - 1 && at[i + 1] < s) i++;
  const a = pts[i], b = pts[i + 1], long = at[i + 1] - at[i] || 1, u = Math.max(0, Math.min(1, (s - at[i]) / long));
  return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, z: a[2] + (b[2] - a[2]) * u, tx: (b[0] - a[0]) / long, tz: (b[2] - a[2]) / long, id: ids[i], length };
}
// the ride a press of E would start here → { chain, at, dir } or null. The way you face (or move), unless it ends at once
export function cableAt(s) {
  if (s.time - (s.zipAt ?? -99) < ZIP.again) return null;
  let best = null, near = ZIP.reach;
  for (const chain of chainsOf()) {
    for (let i = 0; i < chain.ids.length; i++) {
      const a = chain.pts[i], b = chain.pts[i + 1], ex = b[0] - a[0], ez = b[2] - a[2];
      const u = Math.max(0, Math.min(1, ((s.x - a[0]) * ex + (s.z - a[2]) * ez) / (ex * ex + ez * ez || 1)));
      const d = Math.hypot(s.x - a[0] - ex * u, s.z - a[2] - ez * u), y = a[1] + (b[1] - a[1]) * u;
      if (d > near || s.y < y - ZIP.under || s.y > y + ZIP.over) continue;
      near = d;
      best = { chain, at: chain.at[i] + Math.hypot(ex, ez) * u, tx: ex, tz: ez };
    }
  }
  if (!best) return null;
  const moving = Math.hypot(s.vx, s.vz) > 2, wx = moving ? s.vx : -Math.sin(s.heading), wz = moving ? s.vz : -Math.cos(s.heading);
  let dir = wx * best.tx + wz * best.tz >= 0 ? 1 : -1;
  const room = dir > 0 ? best.chain.length - best.at : best.at;
  if (room < 6 && best.chain.length - room > room) dir = -dir;
  return { chain: best.chain, at: best.at, dir };
}
export function grabCable(s, { chain, at, dir }, events) {
  const p = onChain(chain, at);
  s.zip = { chain, at, dir, v: Math.max(ZIP.start, Math.hypot(s.vx, s.vz)), id: p.id, spark: 0, leap: 0 };
  s.ground = false;
  s.lane = null;
  events.push({ type: 'grab', on: true, x: p.x, y: p.y, z: p.z, id: p.id });
  events.push({ type: 'cable', id: p.id, x: p.x, y: p.y, z: p.z });
}
// off you come: at its end with a hop, with a jump of your own, or short of anything that stands in the way
function release(s, events, how, away = null) {
  const z = s.zip, p = onChain(z.chain, z.at), v = Math.min(z.v, how === 'jump' ? T.maxSpeed : ZIP.away);
  s.zip = null;
  s.zipAt = s.time;
  Object.assign(s, {
    vx: away ? away.nx * 5 : p.tx * z.dir * v, vz: away ? away.nz * 5 : p.tz * z.dir * v, // short of a wall: off to its side
    vy: how === 'jump' ? T.jumpSpeed * (s.parts?.legs === 'socks' ? T.socksJump : 1) : ZIP.hop,
    ground: false, jumping: how === 'jump', coyote: 0, buffer: 0, air: 0, apex: s.y, airDashed: false,
    runTime: Math.max(s.runTime ?? 0, T.sprintAfter + 0.5),
  });
  events.push({ type: 'grab', on: false, how, x: s.x, y: s.y, z: s.z });
}
// what under a point of a cable stands taller than `high` (and a step) over the ground; the string's own posts aside
const inTheWay = (p, high) => pushOut(p.x, p.z, Math.max(0, heightAt(p.x, p.z)) + high).hits.find(h => !/(string|cable) post/.test(h.id));
// one step of the ride (walk.js calls it instead of walking you while s.zip)
export function zip(s, input, events, dt) {
  const z = s.zip;
  if (input.jump) return release(s, events, 'jump');
  z.v = Math.min(ZIP.top, z.v + ZIP.accel * dt);
  const next = z.at + z.dir * z.v * dt;
  if (next <= 0 || next >= z.chain.length) { z.at = Math.max(0, Math.min(z.chain.length, next)); return release(s, events, 'end'); }
  const p = onChain(z.chain, next);
  // no wall is passed on a cable. A low thing across it (a drum) you leap; what is tall stops the ride short of it
  const wall = inTheWay(p, ZIP.low);
  if (wall) return release(s, events, 'wall', wall);
  if (z.leap <= 0 && inTheWay(onChain(z.chain, Math.max(0, Math.min(z.chain.length, next + z.dir * z.v * 0.2))), 0.8)) z.leap = ZIP.leapTime;
  z.leap = Math.max(0, z.leap - dt);
  const up = z.leap ? ZIP.leap * Math.sin((Math.PI * z.leap) / ZIP.leapTime) : 0;
  z.at = next;
  const vx = p.tx * z.dir * z.v, vz = p.tz * z.dir * z.v;
  Object.assign(s, { x: p.x, y: p.y + ZIP.lift + up, z: p.z, vx, vz, vy: 0, speed: z.v, heading: Math.atan2(-vx, -vz), turnRate: 0, surface: 'cable', apex: p.y, air: 0, line: null });
  if (p.id !== z.id) { z.id = p.id; events.push({ type: 'cable', id: p.id, x: p.x, y: p.y, z: p.z }); } // each span shakes and sings
  if ((z.spark -= dt) <= 0) { z.spark = ZIP.spark; events.push({ type: 'zip', x: p.x, y: p.y, z: p.z }); }
}

// ---- what an activity puts in your way (and takes out again when it ends): s.belts, s.pads, s.bars, s.bumpers ----
const RADIUS = BODY.r, BAR = 0.6, TOP = 0.1; // m: you against a moving thing, and against a bar; this much under it counts

// KEVIN's shift done (s.gifts.kevin): the places' lanes carry you both ways. A lane goes the way you walk onto it, and
// turns round when you do → 1 its own way, -1 back
function goes(s, id, fx, fz) {
  const own = Math.hypot(s.vx, s.vz), was = s.lane?.id === id ? s.lane.way : 0;
  const toward = own > 1 ? (s.vx * fx + s.vz * fz) / own : -Math.sin(s.heading) * fx - Math.cos(s.heading) * fz;
  if (!was) return toward < -0.3 ? -1 : 1;
  return own > 1 && toward * was < -0.5 ? -was : was;
}

// a moving lane { id, x, z, yaw (a heading: 0 is north), length, width, speed (under 0: against you) } under your feet
// → [vx, vz] that it carries you with. s.lane is what a leap takes with it
export function ride(s, events) {
  let vx = 0, vz = 0, on = null, way = 1;
  if (s.ground) {
    const places = kind(s, 'lane'), quick = s.gifts?.express ? 2 : 1; // EXPRESS's friend: the places' lanes run twice as fast
    for (const b of [...(s.belts ?? []), ...places]) {
      const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), dx = s.x - b.x, dz = s.z - b.z;
      if (Math.abs(dx * fx + dz * fz) > b.length / 2 || Math.abs(dz * fx - dx * fz) > b.width / 2) continue;
      way = places.includes(b) && s.gifts?.kevin ? goes(s, b.id, fx, fz) : 1;
      const k = places.includes(b) ? b.speed * quick * way : b.speed;
      vx += fx * k; vz += fz * k; on = b;
    }
    if (on && on.id !== s.lane?.id) events.push({ type: 'lane', id: on.id, speed: on.speed });
    s.lane = on ? { id: on.id, vx, vz, way } : null;
  }
  const v = Math.hypot(s.vx, s.vz);
  if (s.pull && s.ground && v > 1) { vx += (s.vz / v) * s.pull; vz -= (s.vx / v) * s.pull; } // two left legs (acts/race.js)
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
  if (s.gifts?.books) stood.push({ id: 'books', x: -262, z: 318, r: 1.8, up: 17, y: heightAt(-262, 318) }); // the plant, after job books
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
  if (!s.ride) holes(s, events); // Dusty does not fall down holes (dusty.js)
  wade(s, events, near(s), dt); // deep water, slow pools, warm stones (wade.js, DRESS's)
  cables(s, events, dt);
  s.canRide = Boolean(s.parts?.arms && !s.zip && !s.slow && !s.ride && cableAt(s)); // a prompt may say: E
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
  const take = s.ride?.reach ?? lightReach(s); // on Dusty it sweeps (dusty.js)
  for (let i = 0; i < SPARKS.length; i++) {
    const p = SPARKS[i];
    if (Math.abs(p.x - s.x) > take || Math.abs(p.z - s.z) > take) continue;
    if (s.tail.includes(i) || s.home[i] > s.time) continue;
    if (Math.hypot(p.x - s.x, p.y - (s.y + HEART), p.z - s.z) > take) continue;
    if (s.eat) { s.home[i] = Infinity; s.ate[i] = s.time; } // food: nothing follows you, and it never grows back
    else s.tail = [...s.tail, i];
    if (s.ride) s.ride.swept++;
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
