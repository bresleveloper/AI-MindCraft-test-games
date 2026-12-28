// Who watches where, from your standing with each gang (architecture.md, section 9; bible, section 10): the eyes and
// clerks of the Wardens, the thieves of the Strays, the sellers of the Socks. Pure: no page, no engine, no dice (a test
// runs it). cast/watchview.js draws the cones and the bodies; DRESS's place views draw the eyes (eyeOf). CAST's file.
//
//   const watch = createWatch(state, { posts })    state: game.state, read at every step. posts: those of the places
//   watch.step(world, dt) → events                 world: { you (the walker), state?, safe: [{ x, z, r }], grace?, turf? }
//   watch.on(event)                                the walker's events: a ping turns an eye and startles a thief, a
//                                                  call turns every eye near to it (M3-4)
//   watch.reset()                                  you were taken out of it: a card, a jump
//   watch.near() → [{ at: [x, z], who, kind, state: 'calm' | 'notice' | 'warn' | 'act', share }]   the hostile ones near
//   watch.view() → { steps, ring, list }           what to draw
//   eyeOf(id) → { yaw, state, share, x, z } | null how that eye stands now, and where (a clerk walks); null: nothing yet
//
// events: { type, kind: 'eye' | 'thief' | 'seller', by: gang, id, x, z }. type: notice (it looks up), warn (1.2 s),
// hit (an eye or clerk says STOP, frozen: seconds; a thief takes a thing, take: true), stick (a seller), gone (it lost
// you, or the thief got away), caught (you ran the thief down), drop (your ping made it let go), greet (a friend),
// badge (from +2 with the Wardens, BADGE, M3-8: an eye or clerk sees your badge and lets you pass, state 'badge').
//
// A post (POSTS of isle/places/<id>.js, DRESS's):
//   { id, by: 'wardens' | 'strays' | 'socks', kind: 'eye' | 'clerk' | 'thief' | 'seller', x, z, beyond? }
//   eye: { yaw, turn: [offsets], every: s, half: rad, r: range m }   it looks at yaw + turn[floor(you.time / every) % n]
//   clerk: { path: [[x, z], …] walked there and back, speed, half: rad, r: range m }, it looks where it goes
//   thief: { r: m, its patch of tall grass }      seller: { path } or { r: m round x, z }
//   beyond: true stands outside its gang's ground (only from -3). Also: guard: true (awake at 0 and +1 too), block: a
//   turf block of isle/map.js (awake only while its gang holds it).
import { PLACE_FILES } from '../isle/solids.js';
import { blocked, floorAt, heightAt, pushOut } from '../world/here.js';
import { createBrain } from './brain.js';

export const WARN = 1.2;      // s of warning before anything happens
const EASIER = .6;             // s more of it once you took Tirza's offer (M5): the eyes blink longer
export const SAFE = 25;       // m: none this near the Sill, the bench, a port, a guest or somebody who gives work
export const MOST = 3;        // awake near you, at most
export const NEAR = 60;       // m: further off nothing is awake
const REST = 2.5;             // s a watcher sits out after it has given up or acted
const ACT = 1.6;              // s the STOP board is up
const HIT_GRACE = 6, GRACE = 2; // s nothing sees you after a hit, and after you were taken out of it
const FREEZE = 2, FOE_FREEZE = 4; // s you stand still; with a foe (-3) twice as long
const GREET = 8, GREETS = 90; // m at which a friend says hello, and no oftener than this many s
const BADGE_AT = 14, AWAY = 1.9; // m at which a Warden sees your badge; rad it then looks past you, politely at a wall
const BADGE_AGAIN = 60, BADGE_BETWEEN = 8; // s before the same one says so again; and before any says so again

export const KINDS = {
  eye: { half: .45, range: 15, every: 2, turn: [0], high: 3.3 },
  clerk: { half: .45, range: 12, speed: 1.1, pause: 1.6, high: 1.95 },
  thief: { r: 6, run: 4, speed: 8, head: .6, time: 20, catch: 1.5, far: 70, home: 3, high: 1 }, // head: s before it can be caught
  seller: { r: 10, notice: 12, lose: 18, speed: 6.5, walk: 1.07, reach: 2, chase: 6, light: 20, rest: 20, pause: 1.2, high: 1.4 },
};

// a stand-in for a place that has no posts yet (none where DRESS has put its own)
export const STAND_INS = {
  underside: [
    { id: 'underside grass', by: 'strays', kind: 'thief', x: -16, z: -185, r: 6 },
    { id: 'underside grass 2', by: 'strays', kind: 'thief', x: 36, z: -250, r: 6 },
  ],
  feed: [
    { id: 'feed sock', by: 'socks', kind: 'seller', path: [[306, 6], [306, 58]] },
    { id: 'feed sock 2', by: 'socks', kind: 'seller', path: [[368, 64], [384, 84]] },
  ],
};
export const posts = () => Object.entries(PLACE_FILES).flatMap(([id, place]) => (place.POSTS?.length ? place.POSTS : STAND_INS[id] ?? []));

// ---- the sums ----
const wrap = a => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
export const bearing = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z)); // as the walker's heading: 0 is north (-z)

// cone: { x, z, y (its ground), dir, half, range }, angles in radians
export function inCone(cone, x, z) {
  const d = Math.hypot(x - cone.x, z - cone.z);
  if (d > cone.range) return false;
  return d < .6 || Math.abs(wrap(bearing(cone.x, cone.z, x, z) - cone.dir)) <= cone.half;
}

// is there anything between the eye (`high` m above its ground at x, z) and your middle: get behind something
export function clearSight(x, z, high, tx, ty, tz, ground = heightAt(x, z)) {
  const y = ground + high, y1 = ty + 1.2, far = Math.hypot(tx - x, tz - z), n = Math.ceil(far / .5);
  for (let i = 1; i < n; i++) {
    const k = i / n;
    if (k * far < .9 || (1 - k) * far < .4) continue; // the pole itself, and you
    const px = x + (tx - x) * k, pz = z + (tz - z) * k, py = y + (y1 - y) * k;
    if (heightAt(px, pz) > py || blocked(px, py, pz, 0)) return false;
  }
  return true;
}

// does this cone see somebody whose feet are at (x, y, z)
export const sees = (cone, x, y, z, high = KINDS.eye.high) => inCone(cone, x, z) && clearSight(cone.x, cone.z, high, x, y, z, cone.y);

// one that walks: towards (tx, tz) by at most `dist`, sliding along walls, never into the sea or off a wall. → whether it moved
function walk(w, tx, tz, dist) {
  const dx = tx - w.x, dz = tz - w.z, long = Math.hypot(dx, dz);
  if (long < 1e-4) return false;
  const step = Math.min(dist, long), p = pushOut(w.x + (dx / long) * step, w.z + (dz / long) * step, w.y);
  const floor = floorAt(p.x, p.z, w.y);
  if (floor.kind === 'sea' || floor.y - w.y > .7 || w.y - floor.y > 2.5) return false;
  w.x = p.x; w.z = p.z; w.y = floor.y;
  return true;
}

// there is one world, so one watch at a time: the pictures (cast/cast.js, the places) ask which
let live = null;
export const watching = () => live;
export const eyeOf = id => live?.eye(id) ?? null;

// a post as the watch keeps it: a seller without a beat of its own walks a small round
function beat(post, K) {
  if (post.path) return post.path;
  if (post.kind !== 'seller') return [[post.x, post.z]];
  const r = (post.r ?? K.r) * .6, { x, z } = post;
  return [[x + r, z], [x, z + r], [x - r, z], [x, z - r]];
}

export function createWatch(state, { posts: list = posts() } = {}) {
  let clock = 0, steps = 0, grace = 0, last = null, badgeTold = -Infinity;
  const pending = [];
  const warning = () => WARN + (state.flags?.easier ? EASIER : 0); // read each time: the offer comes mid-game

  const watchers = list.map((post, n) => {
    const kind = post.kind, K = KINDS[kind], path = beat(post, K), home = post.path || kind === 'seller' ? path[0] : [post.x, post.z];
    const w = {
      post, id: post.id, gang: post.by ?? post.gang, kind, K, say: kind === 'clerk' ? 'eye' : kind, path, home: [...home],
      x: home[0], z: home[1], y: heightAt(home[0], home[1]), heading: post.yaw ?? Math.PI, lock: null, lure: null,
      seen: false, quiet: 0, awake: false, hostile: false, friend: false, mode: 'post', left: 0, chased: 0,
      leg: path.length > 1 ? 1 : 0, way: 1, wait: n % 3 * .8, face: 0, greetedAt: -Infinity, moved: 0,
      badge: false, politely: false, badgeAt: -Infinity,
    };
    if (path.length > 1) w.heading = bearing(w.x, w.z, path[1][0], path[1][1]);
    w.brain = createBrain({ sees: () => w.seen, warn: warning, rest: .1, act: kind === 'thief' ? .1 : ACT });
    return w;
  });

  const event = (type, w, more) => ({ type, kind: w.say, by: w.gang, id: w.id, x: w.x, z: w.z, ...more });

  function turnTo(w, want, rate, dt) {
    const gap = wrap(want - w.heading), most = rate * dt;
    w.heading = wrap(w.heading + Math.max(-most, Math.min(most, gap)));
  }

  // where a sleeping or an idle one looks, and where it walks
  function idle(w, world, dt) {
    const { kind, K, post } = w;
    if (w.lure && clock < w.lure.until) { // it looks where the ping came from, and stands
      turnTo(w, bearing(w.x, w.z, w.lure.x, w.lure.z), 6, dt);
      w.moved = 0;
      return;
    }
    w.lure = null;
    if (kind === 'eye') { // by quarters, on the walker's own clock: the eye on its pole turns by the same rule
      const turn = post.turn ?? K.turn, i = Math.floor((world.you.time ?? clock) / (post.every ?? K.every)) % turn.length;
      turnTo(w, (post.yaw ?? Math.PI) + turn[i], 9, dt);
      return;
    }
    if (kind === 'thief') return;
    // a clerk or a seller walks its beat there and back
    w.moved = 0;
    if (w.path.length < 2) return;
    const pause = post.pause ?? K.pause;
    if (w.wait > 0) {
      w.wait -= dt;
      // a Warden turns round by two quarters; a seller only waves
      if (kind === 'clerk') turnTo(w, w.face + (w.wait > pause / 2 ? 1 : 2) * Math.PI / 2, 3.5, dt);
      return;
    }
    const [tx, tz] = w.path[w.leg], speed = post.speed ?? (kind === 'clerk' ? K.speed : K.walk);
    turnTo(w, bearing(w.x, w.z, tx, tz), 5, dt);
    if (walk(w, tx, tz, speed * dt)) w.moved = speed;
    if (Math.hypot(tx - w.x, tz - w.z) < .2 || !w.moved) {
      w.wait = pause;
      w.face = w.heading;
      if (w.leg + w.way >= w.path.length || w.leg + w.way < 0) w.way = -w.way;
      w.leg += w.way;
    }
  }

  // back to its post after a chase or a flight. It is not watched: far from you it is simply there
  function goHome(w, you, dt) {
    const [hx, hz] = w.home;
    turnTo(w, bearing(w.x, w.z, hx, hz), 6, dt);
    w.moved = walk(w, hx, hz, KINDS.thief.home * dt) ? KINDS.thief.home : 0;
    if (!w.moved || Math.hypot(hx - w.x, hz - w.z) < .3 || Math.hypot(you.x - w.x, you.z - w.z) > NEAR) {
      w.x = hx; w.z = hz; w.y = heightAt(hx, hz);
      w.mode = 'post';
    }
  }

  // a thief runs from you: the best of a few ways, never far from home for long
  function flee(w, you, dt, events) {
    const K = w.K, d = Math.hypot(you.x - w.x, you.z - w.z);
    if (d < K.catch && w.left <= K.time - K.head && Math.abs(you.y - w.y) < 2) return end(w, events, 'caught', 10);
    w.left -= dt;
    if (w.left <= 0 || d > K.far) return end(w, events, 'gone', 10);
    const away = bearing(you.x, you.z, w.x, w.z), back = Math.hypot(w.x - w.home[0], w.z - w.home[1]);
    const lean = back > 40 ? wrap(bearing(w.x, w.z, w.home[0], w.home[1]) - away) * .5 : 0;
    w.moved = 0;
    for (const off of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4]) {
      const a = away + lean + off, fx = -Math.sin(a), fz = -Math.cos(a), nx = w.x + fx * 2.5, nz = w.z + fz * 2.5;
      const floor = floorAt(nx, nz, w.y), p = pushOut(nx, nz, w.y);
      if (floor.kind === 'sea' || Math.abs(floor.y - w.y) > 1.4 || Math.hypot(p.x - nx, p.z - nz) > .3) continue;
      if (walk(w, w.x + fx * 3, w.z + fz * 3, K.speed * dt)) { w.heading = a; w.moved = K.speed; break; }
    }
  }
  function end(w, events, type, quiet) {
    events.push(event(type, w));
    w.mode = 'back';
    w.quiet = quiet;
    w.brain.reset();
  }

  const coneOf = w => (w.kind === 'eye' || w.kind === 'clerk' ? {
    x: w.x, z: w.z, y: w.y, dir: w.lock ?? w.heading, half: w.post.half ?? w.K.half, range: w.post.r ?? w.K.range,
  } : null);

  // your badge (BADGE): an eye looks politely past you; a clerk stops, turns to you and nods
  function polite(w, you, dt, events) {
    const to = bearing(w.x, w.z, you.x, you.z);
    w.moved = 0;
    if (w.kind === 'clerk') turnTo(w, to, 5, dt);
    else turnTo(w, to + (wrap(w.heading - to) >= 0 ? AWAY : -AWAY), 5, dt);
    if (clock - w.badgeAt > BADGE_AGAIN && clock - badgeTold > BADGE_BETWEEN) {
      w.badgeAt = badgeTold = clock;
      events.push(event('badge', w));
    }
  }

  // whether it has you now
  function seen(w, world, d) {
    const { you } = world, now = w.brain.now;
    if (w.kind === 'thief') {
      const near = Math.hypot(you.x - w.home[0], you.z - w.home[1]) <= (w.post.r ?? w.K.r) + (now === 'idle' ? 0 : 1.5);
      return near && (now !== 'idle' || Math.hypot(you.vx ?? 0, you.vz ?? 0) > w.K.run);
    }
    if (w.kind === 'seller') {
      if (now === 'warn' || now === 'act') return d < w.K.lose;
      return (world.state ?? state).num.compute > w.K.light && d < w.K.notice && clearSight(w.x, w.z, w.K.high, you.x, you.y, you.z, w.y);
    }
    return sees(coneOf(w), you.x, you.y, you.z, w.K.high);
  }

  // ---- who is awake: at most three of those who mind you, the nearest ----
  const busy = w => w.mode === 'flee' || w.mode === 'chase' || w.brain.now === 'warn' || w.brain.now === 'act';
  function choose(world) {
    const num = (world.state ?? state).num, you = world.you, safe = world.safe ?? [];
    for (const w of watchers) {
      const standing = num[w.gang] ?? 0, from = w.post.guard ? 1 : w.post.from ?? (w.post.beyond ? -3 : -1);
      // BADGE (M3-8): from +2 no eye or clerk of the Wardens minds you, not even one that stands guard
      w.badge = w.gang === 'wardens' && (w.kind === 'eye' || w.kind === 'clerk') && standing >= 2;
      w.hostile = !w.badge && standing <= from;
      w.friend = standing >= 2;
      w.foe = standing <= -3;
      w.d = Math.hypot(you.x - w.x, you.z - w.z);
      const held = w.post.block && world.turf && world.turf[w.post.block] !== w.gang;
      const inSafe = [...w.path, w.home].some(([x, z]) => safe.some(s => Math.hypot(x - s.x, z - s.z) < (s.r ?? SAFE)));
      w.may = w.hostile && !held && !inSafe && w.d < NEAR;
    }
    const order = watchers.filter(w => w.may || busy(w)).sort((a, b) => (busy(b) - busy(a)) || (a.d - (a.awake ? 6 : 0)) - (b.d - (b.awake ? 6 : 0)));
    for (const w of watchers) w.awake = false;
    for (const w of order.slice(0, MOST)) w.awake = true;
  }

  function step(world, dt) {
    const events = pending.splice(0), { you } = world;
    if (!you) return events;
    live = self; // the one that is stepped is the one that is drawn
    steps++;
    clock += dt;
    grace = Math.max(0, grace - dt);
    last = world;
    choose(world);
    const youSafe = (world.safe ?? []).some(s => Math.hypot(you.x - s.x, you.z - s.z) < (s.r ?? SAFE));
    for (const w of watchers) {
      if (w.d > NEAR * 2.5 && w.mode === 'post') continue;
      w.quiet = Math.max(0, w.quiet - dt);
      if (w.mode === 'back') { goHome(w, you, dt); continue; }
      if (w.mode === 'flee') { flee(w, you, dt, events); continue; }
      w.politely = w.badge && !w.awake && w.d < Math.min(BADGE_AT, w.post.r ?? w.K.range) && Math.abs(you.y - w.y) < 6;
      if (!w.awake) {
        if (w.brain.now !== 'idle') w.brain.reset();
        w.lock = null;
        w.mode = 'post';
        if (w.politely) polite(w, you, dt, events);
        else idle(w, world, dt);
        if (w.friend && !w.badge && w.d < GREET && clock - w.greetedAt > GREETS) { w.greetedAt = clock; events.push(event('greet', w)); }
        continue;
      }
      const was = w.brain.now;
      // while its STOP board is up it does not look anywhere else; a safe place or a hit make all others blind to you
      w.seen = was === 'act' && w.mode !== 'chase' ? true : !youSafe && !grace && !world.grace && !w.quiet && seen(w, world, w.d);
      if (was === 'idle' || was === 'giveUp') { w.lock = null; idle(w, world, dt); }
      else if (w.mode === 'chase') { // a seller comes after you
        w.chased += dt;
        turnTo(w, bearing(w.x, w.z, you.x, you.z), 7, dt);
        w.moved = walk(w, you.x, you.z, w.K.speed * dt) ? w.K.speed : 0;
        if (w.d < w.K.reach) { events.push(event('stick', w)); w.mode = 'back'; w.quiet = w.K.rest; }
        else if (w.chased > w.K.chase || !w.seen) { events.push(event('gone', w)); w.mode = 'back'; w.quiet = REST * 2; }
        if (w.mode !== 'chase') w.brain.reset();
      } else { // notice, warn, act: it stands and turns to you (in the warning its cone does not move at all)
        w.moved = 0;
        if (w.kind === 'thief') w.heading = bearing(w.x, w.z, you.x, you.z);
        else turnTo(w, w.lock ?? bearing(w.x, w.z, you.x, you.z), was === 'notice' ? 5 : 14, dt);
      }
      if (w.mode === 'chase' || w.mode === 'back') continue;
      for (const { type } of w.brain.step(null, dt)) {
        if (type === 'notice') events.push(event('notice', w));
        else if (type === 'warn') {
          if (w.kind === 'eye' || w.kind === 'clerk') w.lock = bearing(w.x, w.z, you.x, you.z); // the head snaps to you
          events.push(event('warn', w));
        } else if (type === 'act') {
          if (w.kind === 'seller') { w.mode = 'chase'; w.chased = 0; continue; }
          events.push(event('hit', w, w.kind === 'thief' ? { take: true } : { frozen: w.foe ? FOE_FREEZE : FREEZE }));
          grace = HIT_GRACE;
          w.quiet = REST + 4;
          if (w.kind === 'thief') { w.mode = 'flee'; w.left = w.K.time; }
        } else if (type === 'giveUp') {
          if (was === 'warn') { events.push(event('gone', w)); w.quiet = REST; }
          w.lock = null;
        }
      }
      // the time of the warning is up and you are out of it: it gives up at once, no late STOP
      if (w.brain.now === 'warn' && w.brain.since > warning() + .1 && !w.seen) {
        w.brain.reset();
        w.quiet = REST;
        w.lock = null;
        events.push(event('gone', w));
      }
    }
    return events;
  }

  function on(e) {
    if (e?.type === 'call') { // a name called out loud: every eye near turns to where it came from
      for (const w of watchers) {
        if (w.brain.now === 'idle' && Math.hypot(w.x - e.x, w.z - e.z) <= (e.r ?? 40)) w.lure = { x: e.x, z: e.z, until: clock + 3 };
      }
      return;
    }
    if (e?.type !== 'ping' || e.far) return;
    const r = Math.min(e.r ?? 25, 40);
    for (const w of watchers) {
      if (Math.hypot(w.x - e.x, w.z - e.z) > r) continue;
      if (w.mode === 'flee') end(w, pending, 'drop', 10);
      else if (w.kind === 'thief') {
        if (w.brain.now === 'notice' || w.brain.now === 'warn') { w.brain.reset(); w.quiet = 4; pending.push(event('gone', w)); }
      } else if (w.brain.now === 'idle') w.lure = { x: e.x, z: e.z, until: clock + 3.5 };
    }
  }

  function reset() {
    for (const w of watchers) {
      w.brain.reset();
      w.lock = w.lure = null;
      if (w.mode === 'chase') { w.mode = 'back'; w.quiet = REST; }
    }
    grace = Math.max(grace, GRACE);
  }

  const stateOf = w => (w.mode === 'flee' || w.mode === 'chase' ? 'act' : w.brain.now === 'idle' || w.brain.now === 'giveUp' ? 'calm' : w.brain.now);
  // how it stands, for the pictures: asleep, friend, badge, calm, notice, warn, act, and on the move flee, chase, back
  const shown = w => (w.mode !== 'post' ? w.mode : !w.awake ? (w.politely ? 'badge' : w.friend ? 'friend' : 'asleep') : stateOf(w));

  // what a player should hear and see coming: the hostile ones that are awake and near
  const near = () => watchers.filter(w => (w.awake || w.mode === 'flee') && w.d < 40).map(w => ({
    at: [w.x, w.z], who: w.gang, kind: w.say, state: stateOf(w), share: w.brain.share,
  }));

  function eye(id) {
    const w = watchers.find(one => one.id === id);
    return w ? { yaw: w.lock ?? w.heading, state: shown(w), share: w.brain.share, x: w.x, z: w.z } : null;
  }

  function view() {
    const seller = watchers.find(w => w.kind === 'seller' && (w.mode === 'chase' || w.brain.now === 'warn'));
    return {
      steps,
      ring: seller && last ? { x: last.you.x, z: last.you.z, share: seller.mode === 'chase' ? 1 : seller.brain.share } : null,
      list: watchers.filter(w => w.d === undefined || w.d < 150).map(w => ({
        id: w.id, kind: w.kind, gang: w.gang, x: w.x, z: w.z, y: w.y, home: w.home, r: w.post.r ?? w.K.r ?? 0,
        heading: w.heading, cone: w.awake || w.politely ? coneOf(w) : null, share: w.brain.share, since: w.brain.since, speed: w.moved,
        state: shown(w),
      })),
    };
  }

  const self = { watchers, step, on, reset, near, view, eye };
  live = self;
  return self;
}
