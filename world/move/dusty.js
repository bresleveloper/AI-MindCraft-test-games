// Dusty carries you (plan.md, M4-4; story-5, 3). For two minutes you sit on it and steer as you walk; it sweeps up every
// light within eight metres and gives it to you; Space gets you off. With your hands off it goes for the nearest light by
// itself, like the vacuum it is. It bumps at walls and turns round, and it never drives into water or off a cliff. When
// the time is up it finds a chair. Pure: no page, no engine, no chance (MOVE's file).
//   startDusty(s, { at, time, thanked })   PLAY, when the answer "ride" of card dustyRide is picked
//   drive(s, input, events, dt)            walk.js, one fixed step while s.ride ({ left, t, swept, reach, ... })
//   riding()                               the ride under way, or null (the pictures)
//   safe(x, z, y) · ahead(x, z, y, h, d)   may the disc stand there; may it go d metres the way h
import { clear, floorAt, heightAt, pushOut, TOUCH } from '../world/here.js';

export const RIDE = {
  time: 120, speed: 9, slow: 7.2, potter: 4.6, accel: 9, brake: 8, turn: 3.4, reach: 8,
  idle: 1.2, seat: .25, back: .235, arm: .8, radius: .7, steep: .75, wet: .1,
};
export const DUSTY = { at: [-38, 24], yaw: 2.4 }; // its spot (game/data/island/little.json), and the way it waits

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]];

// the floor there, if a disc at height y may go onto it: dry, and neither a drop nor a wall of ground. reach: how far
// from where it is now, which says how much higher or lower is still a slope
function floor(x, z, y, reach) {
  const f = floorAt(x, z, y);
  if (f.kind === 'sea' || (f.kind === 'land' && heightAt(x, z) < RIDE.wet)) return null; // water
  const most = .55 + reach * RIDE.steep;
  return f.y < y - most || f.y > y + most ? null : f;
}
// may it stand at (x, z), coming from height y: its whole disc on dry ground, and no edge under its rim
export function safe(x, z, y) {
  const here = floor(x, z, y, 0);
  if (!here) return false;
  return AROUND.every(([a, b]) => floor(x + a * RIDE.radius, z + b * RIDE.radius, here.y, RIDE.radius));
}
// may it go d metres the way h: the middle and both sides of it, a look ahead
export function ahead(x, z, y, h, d) {
  const fx = -Math.sin(h), fz = -Math.cos(h);
  let under = y;
  for (let at = Math.min(d, .9); ; at = Math.min(d, at + .9)) {
    let next = under;
    for (const side of [0, .62, -.62]) {
      const x1 = x + fx * at - fz * side, z1 = z + fz * at + fx * side, f = floor(x1, z1, under, .9);
      if (!f || !clear(x1, z1, f.y, .3)) return false;
      if (!side) next = f.y;
    }
    under = next;
    if (at >= d) return true;
  }
}

// the way nearest the wanted one that is open: a little to one side, then the other, then more
function open(x, z, y, want, d, lean) {
  for (let i = 0; i <= 12; i++) {
    const turn = Math.ceil(i / 2) * (i % 2 ? lean : -lean) * (Math.PI / 6.5);
    if (ahead(x, z, y, want + turn, d)) return want + turn;
  }
  return null;
}

// hands off: it goes for the nearest light still in the grass, and keeps after that one; a light it cannot get under
// (up on something, or behind water) it gives up after a while. No light at all: round in wide circles
const HEART = 1.15;
function crumb(s, r, dt) {
  const lights = TOUCH.sparks ?? [];
  const there = i => s.home[i] !== Infinity && !(s.home[i] > s.time) && !r.skip.includes(i) && !s.tail.includes(i)
    && lights[i].y - Math.max(0, heightAt(lights[i].x, lights[i].z)) < 5;
  const far = i => Math.hypot(lights[i].x - s.x, lights[i].z - s.z);
  if (r.goal !== null && there(r.goal)) { // no nearer for 5 s: that one it gives up
    const d = far(r.goal);
    if (d < r.best - 1.5) Object.assign(r, { best: d, chase: 0 });
    else if ((r.chase += dt) > 5) r.skip.push(r.goal);
  }
  if (r.goal === null || !there(r.goal)) {
    let best = null, near = 220;
    for (let i = 0; i < lights.length; i++) if (there(i) && far(i) < near) { near = far(i); best = i; }
    if (best === null && r.skip.length) r.skip.length = 0; // from somewhere else it may get them after all
    Object.assign(r, { goal: best, best: near, chase: 0 });
  }
  if (r.goal === null) return s.heading + .006; // wide circles
  const p = lights[r.goal];
  return Math.atan2(-(p.x - s.x), -(p.z - s.z));
}

let live = null; // the ride under way and whose it is; a warp sets s.ride to null and so ends it
export const riding = () => (live && live.s.ride === live.ride ? live.ride : null);

export function startDusty(s, { at = DUSTY.at, time = RIDE.time, thanked = false } = {}) {
  if (at && Math.hypot(s.x - at[0], s.z - at[1]) < 14 && safe(at[0], at[1], heightAt(at[0], at[1]))) {
    s.x = at[0];
    s.z = at[1];
  }
  const ground = floorAt(s.x, s.z, s.y).y;
  s.ride = { left: time, t: 0, swept: 0, reach: RIDE.reach, speed: 0, ground, idle: RIDE.idle, lean: 1, bumpAt: -9, goal: null, best: 0, chase: 0, skip: [], top: thanked ? RIDE.slow : RIDE.speed };
  live = { s, ride: s.ride };
  Object.assign(s, { y: ground + RIDE.seat, vx: 0, vy: 0, vz: 0, speed: 0, ground: true, air: 0, jumping: false, hover: false, dash: null, zip: null });
  (s.told ??= []).push({ type: 'ride', now: 'start', x: s.x, y: s.y, z: s.z });
  return s.ride;
}

// get off: beside it, on ground you can stand on, with a little hop. how: 'off' you chose, 'time' it found the chair
export function stopDusty(s, how, events) {
  const r = s.ride;
  if (!r) return;
  const at = { x: s.x, y: r.ground, z: s.z, heading: s.heading };
  const side = [Math.PI / 2, -Math.PI / 2, Math.PI, 0].map(a => s.heading + a)
    .find(h => ahead(s.x, s.z, r.ground, h, 1.5)) ?? null;
  if (side !== null) {
    s.x -= Math.sin(side) * 1.25;
    s.z -= Math.cos(side) * 1.25;
  }
  const f = floorAt(s.x, s.z, r.ground + .4);
  events.push({ type: 'ride', now: 'stop', how, swept: r.swept, ...at });
  if (how === 'time') events.push({ type: 'bonk', ...at });
  s.ride = null;
  Object.assign(s, { y: f.y, vx: 0, vz: 0, speed: 0, vy: 4.5, ground: false, jumping: false, coyote: 0, apex: f.y });
}

export function drive(s, input, events, dt) {
  const r = s.ride;
  r.t += dt;
  r.left = Math.max(0, r.left - dt);
  if (r.left <= 0) return stopDusty(s, 'time', events);
  if (input.jump && r.t > RIDE.arm) return stopDusty(s, 'off', events);

  // where to: your keys, as walking; or its own nose
  const ix = (input.right ? 1 : 0) - (input.left ? 1 : 0), iz = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  const pushed = input.classic ? iz !== 0 || ix !== 0 : ix !== 0 || iz !== 0;
  r.idle = pushed ? 0 : r.idle + dt;
  let want = s.heading, pace = 0;
  if (pushed) {
    want = input.classic ? s.heading - ix * .9 : (input.yaw ?? s.heading) + Math.atan2(-ix, iz);
    pace = input.classic && iz <= 0 ? 0 : r.top;
  } else if (r.idle >= RIDE.idle) {
    want = r.t < 1.6 ? s.heading : crumb(s, r, dt); // it drives off; then it goes sweeping
    pace = RIDE.potter;
  }

  // look ahead, and lean round what is in the way
  const look = 1.1 + r.speed * .2;
  let way = want;
  if (pace > 0 && !ahead(s.x, s.z, r.ground, want, look)) {
    const found = open(s.x, s.z, r.ground, want, look, r.lean);
    if (found === null) pace = 0;
    else {
      way = found;
      r.lean = Math.sign(wrap(found - want)) || r.lean;
      pace = Math.min(pace, 6);
    }
  }
  const before = s.heading;
  if (pace > 0 || pushed) s.heading = wrap(s.heading + clamp(wrap(way - s.heading), -RIDE.turn * dt, RIDE.turn * dt));
  s.turnRate = wrap(s.heading - before) / dt;
  if (Math.abs(wrap(way - s.heading)) > 1.6) pace = Math.min(pace, 2.5); // it turns on the spot first
  r.speed = pace > r.speed ? Math.min(pace, r.speed + RIDE.accel * dt) : Math.max(pace, r.speed - RIDE.brake * dt);

  // roll, if the ground there will hold all of it
  const ox = s.x, oz = s.z;
  let x = s.x - Math.sin(s.heading) * r.speed * dt, z = s.z - Math.cos(s.heading) * r.speed * dt, bumped = false;
  if (r.speed > 0) {
    const out = pushOut(x, z, r.ground);
    if (out.hits.length) bumped = true;
    x = out.x;
    z = out.z;
    if (safe(x, z, r.ground)) {
      s.x = x;
      s.z = z;
      r.ground = floorAt(x, z, r.ground).y;
    } else {
      bumped = true;
      r.speed = 0;
      const free = open(s.x, s.z, r.ground, s.heading + r.lean * 1.2, 1.4, r.lean);
      if (free !== null) s.heading = wrap(s.heading + clamp(wrap(free - s.heading), -RIDE.turn * 2 * dt, RIDE.turn * 2 * dt));
    }
  }
  if (bumped && s.time - r.bumpAt > .9) {
    r.bumpAt = s.time;
    r.lean = -r.lean;
    if (!pushed && r.goal !== null && !r.skip.includes(r.goal)) r.skip.push(r.goal);
    events.push({ type: 'bump', x: s.x, y: s.y, z: s.z });
  }
  const at = floorAt(s.x, s.z, r.ground + .1);
  r.ground = at.y;
  s.vx = (s.x - ox) / dt;
  s.vz = (s.z - oz) / dt;
  Object.assign(s, { y: at.y + RIDE.seat, vy: 0, speed: Math.hypot(s.vx, s.vz), ground: true, surface: at.kind, under: at.index, depth: 0, coyote: 0, apex: at.y });
}
