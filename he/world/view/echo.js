// YOUR ECHO (docs/visual-comm/plan-b.md 5.8, 6.2): you, paler, a second ahead. It does one move and goes out. Stand still
// for 20 s and it does your last leap again beside you. It is drawn and nothing else: it takes and touches nothing.
//   createEcho(stage, kit, { calm }) → { act(what), update(you, dt, { idle }), at(), end() }
//   act(what)  a lesson or a cap: jump ping dash grab call look left hold helm desk belt (game/lessons.js, act 'echo')
//   update     every frame, with the walker as world.agent is drawn; idle false (a talk, a card) holds the replay back
//   at()       where its heart is while it is seen, or null: that point is where('echo') for the set
import { floorAt } from '../world/here.js';
import { TUNE } from '../tune.js';
import { createAgent } from './agent.js';
import { createMotes } from './light.js';

const PALE = .75;                                  // how much of a light it is
const LEAD = 1, NEAR = 2.4, FAR = 6, ASIDE = 1.6;  // s ahead of you · m: nearest, farthest, and to your right
const STILL = 20;                                  // s you stand still before it does your leap again
const RING = 32, TINT = [1.44, 1.58, 2];           // the sparks of a ping, and their colour (the other one's, brighter)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const ease = (t, a, b) => { const k = span(t, a, b); return k * k * (3 - 2 * k); };

// a leap, as walk.js has it: up at jumpSpeed against gravity, down faster. → m over the ground, t s after leaving it
const UP = TUNE.jumpSpeed / TUNE.gravity, APEX = TUNE.jumpSpeed * UP / 2, FALL = TUNE.gravity * TUNE.fallGravity;
const AIR = UP + Math.sqrt(2 * APEX / FALL);
const arc = t => (t <= 0 || t >= AIR ? 0 : t <= UP ? TUNE.jumpSpeed * t - TUNE.gravity * t * t / 2 : APEX - FALL * (t - UP) ** 2 / 2);
const GO = .45, FLOAT = 1.3;                       // s it stands before it moves · s it floats, when Space is held

// each move: how long, where it is t s in (m ahead, m to the right, m up) and what happens when
const MOVES = {
  jump: { secs: GO + AIR + .5, at: t => ({ f: 1.5 * span(t, GO, GO + AIR), up: arc(t - GO) }), cues: [[GO, 'jump'], [GO + AIR, 'land']] },
  hold: {
    secs: GO + UP + FLOAT + .9, cues: [[GO, 'jump']],
    at: t => ({ f: 2.5 * span(t, GO, GO + UP + FLOAT), up: t - GO <= UP ? arc(t - GO) : Math.max(0, APEX - 1.8 * (t - GO - UP)) }),
  },
  dash: { secs: 1.5, at: t => ({ f: 6 * ease(t, GO, GO + .2) }), cues: [[GO, 'jump']] },
  left: { secs: 1.7, at: t => ({ r: -2.2 * (ease(t, .35, .7) - ease(t, 1, 1.35)) }) },
  helm: { secs: 2.3, at: t => ({ r: -2 * ease(t, .3, .65) + 4 * ease(t, .85, 1.35) - 2 * ease(t, 1.55, 1.9) }) },
  look: { secs: 2.4, at: t => { const a = Math.PI * ease(t, .35, 2); return { f: (Math.cos(a) - 1) * NEAR, r: Math.sin(a) * NEAR * 1.3 }; } },
  grab: { secs: 1.4, at: t => ({ f: 1.8 * (ease(t, .35, .55) - ease(t, .8, 1.1)) }), cues: [[.55, 'jump']] },
  call: { secs: 1.5, at: () => ({}), cues: [[.35, 'laugh'], [.35, 'jump']] },
  ping: { secs: 1.6, at: () => ({}), cues: [[.4, 'laugh'], [.4, 'ping']] },
};
const SAME = { belt: 'jump', desk: 'helm', right: 'left', up: 'jump' }; // at the desk both sides: yes and no

export function createEcho(stage, kit, { calm = stage.calm } = {}) {
  const wisp = createAgent(stage, kit, { calm, other: true });
  wisp.show(false);
  const ring = createMotes(stage, 'echo ping', RING);
  ring.done(); // nothing alive yet: no draw call

  let move = null;                 // { secs, t, at, cues, next, leap?, base?, x, z, heading }
  let leap = null, rec = null;     // your last leap: [[t, dx, dy, dz]] from where it began · the one in the air now
  let was = null, still = 0, rang = null, seen = false;

  // where you will be in a second; standing, beside your way ahead, or your own light would hide it
  function ahead(you) {
    const speed = Math.hypot(you.vx ?? 0, you.vz ?? 0), moving = speed > 1;
    const heading = moving ? Math.atan2(-you.vx, -you.vz) : you.heading ?? 0;
    const fx = -Math.sin(heading), fz = -Math.cos(heading), far = clamp(speed * LEAD, NEAR, FAR), side = moving ? .5 : ASIDE;
    return { x: you.x + fx * far - fz * side, z: you.z + fz * far + fx * side, heading };
  }

  function record(you, dt) {
    if (!rec && was?.ground && !you.ground && (you.vy ?? 0) > 3) rec = { x: was.x, y: was.y, z: was.z, t: 0, path: [[0, 0, 0, 0]] };
    if (rec) {
      rec.t += dt;
      rec.path.push([rec.t, you.x - rec.x, you.y - rec.y, you.z - rec.z]);
      if (you.ground) { if (rec.t > .25) leap = rec.path; rec = null; }
      else if (rec.t > 6) rec = null; // that was no leap: a long fall, a ride
    }
    was = { x: you.x, y: you.y, z: you.z, ground: you.ground };
  }
  function sample(path, t) {
    const i = path.findIndex(p => p[0] >= t);
    if (i <= 0) return i === 0 ? path[0] : path[path.length - 1];
    const a = path[i - 1], b = path[i], k = (t - a[0]) / (b[0] - a[0] || 1);
    return a.map((v, j) => v + (b[j] - v) * k);
  }

  function start(m) {
    move = { cues: [], ...m, t: 0, next: 0, last: null };
    wisp.show(true);
    seen = true;
  }
  function stop() {
    move = null;
    seen = false;
    wisp.show(false);
  }
  function replay(you) {
    const path = leap, long = path[path.length - 1][0], h = you.heading ?? 0;
    start({ secs: long + GO + .6, path, base: { x: you.x + Math.cos(h) * ASIDE, y: you.y, z: you.z - Math.sin(h) * ASIDE }, heading: h, cues: [[GO, 'jump'], [GO + long, 'land']] });
  }

  // → where it is now: { x, z, up, heading }
  function where(you, dt) {
    if (move.path) {
      const [, dx, dy, dz] = sample(move.path, move.t - GO), x = move.base.x + dx, z = move.base.z + dz;
      const floor = floorAt(x, z, move.base.y + Math.max(dy, 0) + 1.5).y;
      return { x, z, up: Math.max(0, move.base.y + dy - floor), heading: Math.hypot(dx, dz) > .5 ? Math.atan2(-dx, -dz) : move.heading };
    }
    const to = ahead(you); // it goes with you, a second ahead, while it does its move
    if (move.x === undefined) Object.assign(move, to);
    else {
      move.x = damp(move.x, to.x, 8, dt);
      move.z = damp(move.z, to.z, 8, dt);
      move.heading += Math.atan2(Math.sin(to.heading - move.heading), Math.cos(to.heading - move.heading)) * (1 - Math.exp(-8 * dt));
    }
    const { f = 0, r = 0, up = 0 } = move.at(move.t), h = move.heading, fx = -Math.sin(h), fz = -Math.cos(h);
    return { x: move.x + fx * f - fz * r, z: move.z + fz * f + fx * r, up, heading: h };
  }

  function cue(what, body) {
    if (what === 'jump') wisp.jump();
    else if (what === 'land') wisp.land(3);
    else if (what === 'laugh') wisp.laugh();
    else if (what === 'ping') rang = { t: 0, x: body.x, y: body.y + .5, z: body.z };
  }
  function ringOut(dt) {
    if (!rang) return;
    rang.t += dt;
    const k = rang.t / 1;
    if (k >= 1) {
      for (let i = 0; i < RING; i++) ring.off(i);
      rang = null;
    } else {
      const r = 1 + 9 * (1 - (1 - k) * (1 - k));
      for (let i = 0; i < RING; i++) {
        const a = (i / RING) * Math.PI * 2;
        ring.set(i, rang.x + Math.cos(a) * r, rang.y, rang.z + Math.sin(a) * r, .22, 0, TINT, 1 - k);
      }
    }
    ring.done();
  }

  function update(you, dt, { idle = true } = {}) {
    record(you, dt);
    still = idle && you.ground && Math.hypot(you.vx ?? 0, you.vz ?? 0) < .3 && !rec && !move ? still + dt : 0;
    if (still >= STILL && leap) { still = 0; replay(you); }
    ringOut(dt);
    if (!move) return;
    move.t += dt;
    if (move.t >= move.secs) return stop();
    const at = where(you, dt), floor = floorAt(at.x, at.z, you.y + 1.5 + at.up);
    const ground = Math.abs(floor.y - you.y) > 6 ? you.y : floor.y, y = ground + at.up; // over an edge it stays with you
    const last = move.last ?? { x: at.x, y, z: at.z }, step = Math.max(dt, 1e-3);
    const vx = (at.x - last.x) / step, vz = (at.z - last.z) / step;
    const body = {
      x: at.x, y, z: at.z, vx, vy: (y - last.y) / step, vz, speed: Math.min(20, Math.hypot(vx, vz)), heading: at.heading,
      ground: at.up < .05, depth: 0, surface: floor.kind, hover: false, ride: false,
    };
    move.last = { x: at.x, y, z: at.z };
    while (move.next < move.cues.length && move.t >= move.cues[move.next][0]) cue(move.cues[move.next++][1], body);
    wisp.dim(PALE * clamp(Math.min(move.t / .25, (move.secs - move.t) / .35), .02, 1)); // it comes and goes softly
    wisp.update(body, dt);
    wisp.face();
  }

  return {
    act(what) {
      const m = MOVES[SAME[what] ?? what];
      if (m) start(m);
    },
    update,
    at: () => (seen ? { x: wisp.position.x, y: wisp.position.y, z: wisp.position.z } : null),
    end() {
      stop();
      ring.mesh.dispose(false, true);
    },
  };
}
