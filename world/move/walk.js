// The feet. walk.step(state, input, dt) moves the state and returns what happened; picture and sound only react.
// input: { up, down, left, right, jump (pressed this step), jumpHeld, yaw (view), classic, ping, dash, grab, call }
import { TUNE as T } from '../tune.js';
import { blockers, freshToys, launch, ride, touch, zip } from './toys.js';
import { drive } from './dusty.js';
import { endDash, freshMoves, step as verbs } from './verbs.js';
import { ARRIVE, ceilingAt, coast, floorAt, heightAt, pushOut, slopeAt, START, TOUCH } from '../world/here.js';
import { BODY } from '../world/shapes.js';

const { boat: BOAT, jetty: JETTY, ramp: LIBRARY } = TOUCH; // null where the world has none

export const STEP = 1 / 120;
const JUMP_DEPTH = 0.6;   // no jumping where the swell has you
const LINE = 0.6;         // the height of one glass sheet, and of one note
const FOOTFALL = 3;       // a heartbeat: one small ring every few metres, no sound
const BEND = 0.3, LEAN = 1.2; // at the head of the library ramp: radians a metre, and how far inwards at most
const HIT = 2.5, SHOVE = 9;   // meet the firewall faster than this and it throws you back at this speed

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mod = (n, m) => ((n % m) + m) % m;
export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// fixed steps, whatever the frame rate; a frame never counts for more than .05 s
export function createClock(step = STEP, cap = 0.05) {
  let left = 0;
  return {
    advance(dt, tick) {
      left += Math.min(dt, cap);
      while (left >= step - 1e-9) { tick(step); left -= step; }
      return Math.max(0, Math.min(1, left / step));
    },
  };
}

export function createState(spot = START) {
  return place({ time: 0, seen: {}, lineAt: {}, wallAt: {}, noteAt: -9, wadeAt: -9, ...freshToys(), ...freshMoves() }, spot);
}

// put the feet somewhere (start, warp, R)
export function place(s, { x, z, y, heading = 0 }) {
  const floor = floorAt(x, z, y ?? heightAt(x, z));
  return Object.assign(s, {
    x, y: floor.y, z, vx: 0, vy: 0, vz: 0, speed: 0, heading, turnRate: 0, ground: true, surface: floor.kind,
    air: 0, coyote: 0, buffer: 0, jumping: false, apex: floor.y, runTime: 0, depth: Math.max(0, -floor.y),
    line: null, stride: 0, key: -1, under: floor.index, curve: 0, push: 0, shoved: 0, still: 0, lap: null,
    dash: null, dashWish: 0, pingWish: 0, airDashed: false, lane: null, hover: false, holeAt: null, zip: null, grabWish: 0, callWish: 0, pull: 0, ride: null,
  });
}

function shoreward(x, z) {
  const gx = coast(x + 1, z) - coast(x - 1, z), gz = coast(x, z + 1) - coast(x, z - 1), l = Math.hypot(gx, gz) || 1;
  return [gx / l, gz / l];
}

const STILL_KEYS = { up: false, down: false, left: false, right: false, jump: false, jumpHeld: false, ping: false, dash: false, grab: false, call: false };

export function step(s, input, dt) {
  const events = [], ox = s.x, oz = s.z;
  s.time += dt;
  if (s.stun > 0) { // knocked with no light on you (toys.js): for a moment your keys do nothing
    s.stun = Math.max(0, s.stun - dt);
    input = { ...input, ...STILL_KEYS };
  }
  // ping and dash (verbs.js); a dash sets s.dash, and it carries you this step. On Dusty you may only ping and call
  events.push(...verbs(s, s.ride ? { ...input, dash: false, grab: false, jump: false, jumpHeld: false } : input, dt));
  if (s.ride) { // on Dusty: it carries you, the feet rest (dusty.js)
    drive(s, input, events, dt);
    touch(s, events, dt);
    return events;
  }
  if (s.zip) { // on a cable: it carries you, the feet rest (toys.js)
    zip(s, input, events, dt);
    touch(s, events, dt);
    return events;
  }

  // ---- where you want to go ----
  let dir = null, back = false;
  if (input.classic) { // turn on the spot, walk backwards
    const turn = (input.left ? 1 : 0) - (input.right ? 1 : 0), go = (input.up ? 1 : 0) - (input.down ? 1 : 0);
    s.turnRate = (turn * T.classicTurn * Math.PI) / 180;
    s.heading = wrap(s.heading + s.turnRate * dt);
    if (go) { back = go < 0; dir = back ? s.heading + Math.PI : s.heading; }
  } else {
    const ix = (input.right ? 1 : 0) - (input.left ? 1 : 0), iz = (input.up ? 1 : 0) - (input.down ? 1 : 0);
    if (ix || iz) dir = input.yaw + Math.atan2(-ix, iz);
    const before = s.heading;
    if (dir !== null) s.heading = wrap(s.heading + wrap(dir - s.heading) * (1 - Math.exp(-T.turnDamp * dt)));
    s.turnRate = wrap(s.heading - before) / dt;
  }

  // ---- speed: faster downhill, slower uphill, slow in the sea ----
  const speed = Math.hypot(s.vx, s.vz);
  if (dir !== null && speed > 2) s.runTime += dt;
  else if (dir === null && speed < 1) s.runTime = 0;
  let tx = 0, tz = 0;
  if (dir !== null) {
    const dx = -Math.sin(dir), dz = -Math.cos(dir);
    const base = back ? T.classicBack : T.run + (T.sprint - T.run) * clamp((s.runTime - T.sprintAfter) / 0.5, 0, 1);
    let want = base;
    if (s.depth > T.wadeDepth) want = T.wadeSpeed;
    else if (s.ground) {
      const landing = s.surface === 'ramp' && s.y > LIBRARY.top - 0.01;
      const slope = landing ? 0 : clamp(slopeAt(s.x, s.z, s.surface, dx, dz), -0.7, 0.7);
      want = base * (slope < 0 ? 1 - T.downBoost * slope : 1 - T.upDrag * slope);
    } else want = Math.max(base, speed); // keep the momentum of the run-up
    want = Math.min(want, T.maxSpeed, s.slow || T.maxSpeed); // s.slow: the weight of what you carry (acts/carry.js)
    tx = dx * want; tz = dz * want;
  }
  s.shoved = Math.max(0, s.shoved - dt); // thrown back by the firewall: your push counts for less a moment
  if (s.dash) { s.vx = s.dash.vx; s.vz = s.dash.vz; } // verbs.js has worked out how far the dash goes this step
  else {
    const rate = (s.ground ? (dir !== null ? T.accel : T.brake) : dir !== null ? T.airSteer : 0) * (s.shoved > 0 ? 0.35 : 1) * dt;
    const ex = tx - s.vx, ez = tz - s.vz, gap = Math.hypot(ex, ez), share = gap > rate ? rate / gap : 1;
    s.vx += ex * share; s.vz += ez * share;
  }

  // ---- jump: a little late still counts, a little early too ----
  if (input.jump) s.buffer = T.buffer;
  else if (s.buffer > 0) s.buffer -= dt;
  if (s.coyote > 0) s.coyote -= dt;
  if (s.buffer > 0 && (s.ground || s.coyote > 0) && s.depth <= JUMP_DEPTH) {
    if (s.dash) endDash(s, T.maxSpeed); // a jump out of a dash is a long leap
    const v = Math.hypot(s.vx, s.vz);
    const climbing = s.ground && v > 0.1 ? Math.max(0, slopeAt(s.x, s.z, s.surface, s.vx / v, s.vz / v) * v) : 0;
    s.vy = (T.jumpSpeed + T.slopeJump * climbing) * (s.parts?.legs === 'socks' ? T.socksJump : 1);
    if (s.lane) { s.vx += s.lane.vx; s.vz += s.lane.vz; } // a moving lane's speed goes into the leap with you
    Object.assign(s, { ground: false, jumping: true, coyote: 0, buffer: 0, air: 0, apex: s.y });
    events.push({ type: 'jump', x: s.x, z: s.z, y: s.y });
  }

  // ---- along the ground: the swell, then the walls ----
  let nx = s.x + s.vx * dt, nz = s.z + s.vz * dt;
  const carried = ride(s, events); // a moving lane under your feet (toys.js)
  nx += carried[0] * dt; nz += carried[1] * dt;
  s.push = 0;
  if (s.y < -0.05) {
    const deep = -heightAt(nx, nz);
    if (deep > T.pushFrom) {
      s.push = T.pushSpeed * Math.min(1, (deep - T.pushFrom) / (T.pushFull - T.pushFrom));
      const [gx, gz] = shoreward(nx, nz);
      nx += gx * s.push * dt; nz += gz * s.push * dt;
    }
  }
  // gliding takes you over no wall and never out to sea
  let high = s.y;
  if (s.hover) {
    const hop = heightAt(nx, nz) + T.hoverOver;
    if (high > hop && !pushOut(s.x, s.z, hop).hits.length) high = hop; // (not while a roof is under you)
    const off = coast(nx, nz);
    if (off < -2 && off < coast(s.x, s.z)) {
      const [gx, gz] = shoreward(nx, nz), into = s.vx * gx + s.vz * gz;
      if (into < 0) { s.vx -= gx * into; s.vz -= gz * into; }
      nx = s.x + s.vx * dt; nz = s.z + s.vz * dt;
    }
  }
  const out = pushOut(nx, nz, high);
  nx = out.x; nz = out.z;
  // a dash that meets a wall head-on ends there: no wall can be dashed through
  if (s.dash && out.hits.some(hit => s.vx * hit.nx + s.vz * hit.nz < -0.7 * Math.hypot(s.vx, s.vz))) endDash(s, T.dashExit);
  if (s.push > 0) { // the swell must not pin you against what stands in the sea: it carries you round it
    const pinned = out.hits.find(hit => hit.id === 'jetty' || hit.id === 'boat');
    if (pinned) nx += (nx < (pinned.id === 'jetty' ? JETTY : BOAT).x ? -1 : 1) * s.push * dt;
  }
  for (const hit of out.hits) {
    const into = s.vx * hit.nx + s.vz * hit.nz;
    if (into >= 0) continue;
    s.vx -= hit.nx * into; s.vz -= hit.nz * into; // slide along it
    const flame = hit.id === 'firewall' && into < -HIT;
    if (flame) { s.vx += hit.nx * SHOVE; s.vz += hit.nz * SHOVE; s.shoved = 0.25; }
    if (into < -0.5) {
      // one event for one meeting with a wall; the firewall answers every throw
      if (flame || s.time - (s.wallAt[hit.id] ?? -9) > 1) events.push({ type: 'wall', id: hit.id, x: nx, y: s.y, z: nz });
      s.wallAt[hit.id] = s.time;
    }
  }

  [nx, nz] = blockers(s, nx, nz, events); // bars to jump over and heavy things that move (toys.js)

  // ---- up and down ----
  let landed = false;
  const prev = s.y;
  if (s.ground) {
    const floor = floorAt(nx, nz, s.y);
    if (floor.y >= s.y - T.stepUp - 0.05) { s.y = floor.y; s.surface = floor.kind; s.under = floor.index; }
    else Object.assign(s, { ground: false, coyote: T.coyote, vy: 0, jumping: false, air: 0, apex: s.y });
  }
  if (!s.ground) {
    s.air += dt;
    if (s.dash) s.vy = 0; // a dash in the air goes straight on
    const g = s.dash || s.hover ? 0 : s.vy > 0 ? T.gravity * (s.jumping && !input.jumpHeld ? T.cutGravity : 1) : T.gravity * T.fallGravity;
    let y = s.y + s.vy * dt - 0.5 * g * dt * dt;
    s.vy = Math.max(s.vy - g * dt, -T.maxFall);
    if (s.hover) s.vy = -T.hoverFall + (s.vy + T.hoverFall) * Math.exp(-T.hoverEase * dt); // the fall slows to a glide
    if (y > s.y) {
      const roof = ceilingAt(nx, nz, s.y);
      if (y + BODY.h > roof) { y = roof - BODY.h; s.vy = 0; }
    }
    s.apex = s.hover ? y : Math.max(s.apex, y); // you land as softly as you come down
    const floor = floorAt(nx, nz, Math.max(prev, y));
    if (y <= floor.y) {
      if (s.vy <= 0) {
        y = floor.y; landed = true;
        const fall = Math.max(0, s.apex - floor.y);
        Object.assign(s, { ground: true, jumping: false, vy: 0, surface: floor.kind, under: floor.index });
        if (s.air > 0.18 || fall > 0.8) events.push({ type: 'land', x: nx, z: nz, y, fall, size: clamp(3 + 1.5 * fall, 4, 45), on: floor.kind });
      } else if (floor.kind === 'land') y = floor.y; // jumping into a hillside
    }
    s.y = y;
  }
  launch(s, events); // a bounce pad under you (toys.js)
  s.depth = Math.max(0, -s.y);

  // ---- the ramp turns, so your direction turns with it (the view follows in follow.js) ----
  s.curve = 0;
  if (s.ground && s.surface === 'ramp') {
    let turn = -wrap(Math.atan2(nz - LIBRARY.z, nx - LIBRARY.x) - Math.atan2(oz - LIBRARY.z, ox - LIBRARY.x));
    // near the top, holding only up carries you on to the roof; steer at all and the way is yours
    if (s.y > LIBRARY.top - 0.4 && input.up && !input.left && !input.right) {
      const rx = nx - LIBRARY.x, rz = nz - LIBRARY.z, r = Math.hypot(rx, rz);
      const inward = -(s.vx * rx + s.vz * rz) / r, climbing = (s.vz * rx - s.vx * rz) / r, lean = Math.atan2(inward, climbing);
      if (climbing > 0 && lean < LEAN) turn -= Math.min(BEND * Math.hypot(s.vx, s.vz) * dt, LEAN - lean);
    }
    const c = Math.cos(turn), n = Math.sin(turn), vx = s.vx;
    s.vx = vx * c + s.vz * n; s.vz = -vx * n + s.vz * c;
    s.heading = wrap(s.heading + turn);
    s.curve = turn;
  }
  s.x = nx; s.z = nz;
  if (s.dash && s.dash.left <= 1e-9 && s.dash.wait <= 0) endDash(s, dir !== null ? T.sprint : T.dashExit); // you run on, or settle
  s.speed = Math.hypot(s.vx, s.vz);

  // ---- what happened ----
  if (s.ground && s.depth === 0) {
    const k = Math.floor(s.y / LINE + 1e-6);
    if (s.line !== null && k !== s.line) {
      const line = Math.max(k, s.line);
      if (s.time - s.noteAt >= 0.07 && s.time - (s.lineAt[line] ?? -9) >= 0.4) {
        s.noteAt = s.lineAt[line] = s.time;
        // a broken chord that climbs
        events.push({ type: 'line', k, step: Math.floor(k / 3) + [0, 2, 4][mod(k, 3)] - 4, x: nx, z: nz });
      }
    }
    s.line = k;
  } else s.line = null; // silent in the air and in the sea

  if (s.ground) {
    s.stride += Math.hypot(nx - ox, nz - oz);
    if (s.stride >= FOOTFALL) {
      s.stride %= FOOTFALL;
      events.push({ type: 'step', x: nx, z: nz, y: s.y });
    }
  }
  if (s.depth > T.wadeDepth && s.time - s.wadeAt > 0.4) {
    s.wadeAt = s.time;
    events.push({ type: 'wade', depth: s.depth, push: s.push, x: nx, z: nz });
  }
  const key = s.ground && s.surface === 'key' ? s.under : -1;
  if (key !== s.key) {
    if (key >= 0) events.push({ type: 'key', index: key, hard: landed });
    s.key = key;
  }
  for (const a of ARRIVE) {
    if (!s.seen[a.id] && Math.hypot(s.x - a.x, s.z - a.z) < a.r) {
      s.seen[a.id] = true;
      events.push({ type: 'reach', id: a.id, name: a.name });
    }
  }
  if (BOAT && !s.seen.boat && Math.hypot(s.x - BOAT.x, s.z - BOAT.z) < 9) {
    s.seen.boat = true;
    events.push({ type: 'reach', id: 'boat' });
  }
  touch(s, events, dt); // what the places make of it
  return events;
}
