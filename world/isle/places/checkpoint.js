// checkpoint: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// The Wardens' ground (art-direction.md, 4): right angles, rows of gates, counters, belts, ruled squares and footprints.
// LAYOUT says where each thing stands; the picture (isle/view/places/checkpoint.js) reads it. Turns are rotation.y; a
// heading is the walker's (0 north, +PI/2 west). The exam floor (x -378..-328, z 20..64) holds nothing that stands.
import { heightAt } from '../land.js';

const H = Math.PI / 2;
const ground = (x, z) => heightAt(x, z);
const block = (id, x, z, w, d, high, more) => ({ id, x, z, w, d, bottom: ground(x, z) - 1, top: ground(x, z) + high, ...more });
const pin = (id, x, z, r, high, more) => ({ id, x, z, r, bottom: ground(x, z) - 1, top: ground(x, z) + high, ...more });
// a point [lx, lz] of a thing that stands at [x, z] turned by `turn`, in the world
export const local = (x, z, turn, lx, lz = 0) => [x + lx * Math.cos(turn) + lz * Math.sin(turn), z - lx * Math.sin(turn) + lz * Math.cos(turn)];

// ---- the queue gates: three lanes of three gates, one, two, AND ----
export const PERIOD = 2.8, OPEN = 1.4, BEAT = .6; // s: a gate opens for OPEN, the next one BEAT later
// a lane starts at its spot (story.md, 8) and goes west or north (way -1) from there, along 'x' or 'z': so nobody's way to
// the spot clips a post
const LANES = [['gateA', -292, 22, 'x', -1], ['gateB', -344, -44, 'z', -1], ['gateC', -398, 28, 'x', -1]];
export const GATES = LANES.flatMap(([id, x, z, along, way]) => [2.5, 7.5, 12.5].map((d, i) => ({
  id: `${id}${i + 1}`, n: i + 1, x: along === 'x' ? x + d * way : x, z: along === 'z' ? z + d * way : z,
  turn: along === 'x' ? H : 0, along, way, phase: (PERIOD - i * BEAT) % PERIOD,
})));
export const TOYS = GATES.map(g => {
  const [ax, az] = local(g.x, g.z, g.turn, 1.12), [bx, bz] = local(g.x, g.z, g.turn, -1.12);
  return { kind: 'queueGate', id: g.id, x: g.x, z: g.z, ax, az, bx, bz, period: PERIOD, open: OPEN, phase: g.phase };
});

// ---- where the pieces stand ----
// counters that face north, to the ones who queue from the way; a clerk behind each
export const COUNTERS = [{ x: -290, z: 46, words: 'serving' }, { x: -282, z: 46, words: 'take' }, { x: -274, z: 46, words: 'closed' }];
export const DESK = { x: -346, z: 9 };                                     // Vera's desk with its two stamps: YES and NO
export const WALL = { x: -319.6, z: 45, w: .6, d: 20, high: 3.2 };          // the forty requests come out of it, on belts
export const BELTS = [39, 45, 51].map(z => ({ x: -322, z }));
export const PRESS = { x: -322, z: 45 };                                    // a stamp that comes down on one belt
export const MONUMENT = { x: -306, z: 16 };                                 // the big stamp, on a plinth
export const EAST_GATE = { x: -262, z: 30, turn: H };                        // over the way from the bench, its arm up
export const DOOR31 = { x: -296.8, z: 84, turn: -H };                         // the end of the hall: the DIRECTOR's door
export const VAULT = { x: -397, z: -17 };
export const TAP = { x: -412.5, z: 87.5 };                                  // the plumber's sign
export const CLERKS = [ // who, [x, z], heading
  [-290, 47.6, 0], [-282, 47.6, 0], [-274, 47.6, 0], [-325, 45, -H], [-325, 51, -H],
];
// the queue that ends at its own beginning, round where Rivka stands: posts on a circle, ropes between, a way in from the south
export const RING = { x: -251, z: 59, r: 5.1, n: 16, gap: [4, 5] };
export const ringPost = i => [RING.x + RING.r * Math.cos(i / RING.n * Math.PI * 2), RING.z + RING.r * Math.sin(i / RING.n * Math.PI * 2)];
export const ROPES = [ // [x0, z0, x1, z1]
  ...Array.from({ length: RING.n }, (_, i) => i).filter(i => !RING.gap.includes(i) && !RING.gap.includes(i + 1)).map(i => [...ringPost(i), ...ringPost(i + 1)]),
  ...[-286, -278].flatMap(x => [0, 1, 2].map(k => [x, 44.4 - k * 2, x, 42.4 - k * 2])), // between the lanes of the counters
];
// the posts at the ropes' ends, each once
export const PINS = [...new Map(ROPES.flatMap(([a, b, c, d]) => [[a, b], [c, d]]).map(p => [p.map(v => v.toFixed(1)).join(), p])).values()];

// ---- AFTER YOU (game/data/island/quest-queue.json, its spot [-262, 52]): a narrow gate, a locked second gate beside
// it, two hundred people behind the two delivery robots (their bodies are CAST's, at the spot); once it is done they are
// all through, and the robots stand before the next door ----
export const AFTER = {
  gate: { x: -262, z: 50, half: .62 }, second: { x: -259.6, z: 50, half: .62 },
  fences: [[-270, -262.78], [-258.84, -256.4]], // [from x, to x], at the gates' z
  robots: [[-262.2, 51.1], [-261.8, 52.9]],    // where cast/cast.js stands them: for their words
  door: { x: -263.9, z: 52, turn: Math.PI / 2 }, // the next door, there once they are through
};

// ---- the watchers (cast/watch.js; tasks/wishes.md). None near a port, a guest or a job's giver ----
const eye = (id, x, z, yaw, turn, more) => ({ id: `checkpoint ${id}`, by: 'wardens', kind: 'eye', x, z, yaw, r: 17, half: .45, turn, every: 2, ...more });
const clerk = (id, path, more) => ({ id: `checkpoint ${id}`, by: 'wardens', kind: 'clerk', x: path[0][0], z: path[0][1], path, speed: 1.6, r: 12, half: .5, ...more });
export const POSTS = [
  eye('eye east', -276, 14, 2 * H, [0, -H]),            // south over the way, then west along the first gates
  eye('eye north', -358, -60, -H, [0, -H]),             // east, then south down the way to the north
  eye('eye south', -336, 92, H, [0, H]),                // west, then south, by the row of great gates
  clerk('clerk west', [[-418, 20], [-418, -4]]),
  clerk('clerk hall', [[-308, 66], [-286, 66]]),
  clerk('clerk gate', [[-280, -4], [-262, -4]]),
  eye('eye bench way', -172, -34, 2 * H, [0, H], { beyond: true }),
  eye('eye road', -112, 162, 2 * H, [0, -H], { beyond: true }),
];

// ---- what stops the feet ----
const gatePosts = (id, x, z, turn) => [1.35, -1.35].map(lx => {
  const [px, pz] = local(x, z, turn, lx);
  return pin(id, px, pz, .27, 2.5);
});
const along = ([x0, z0, x1, z1]) => [.25, .5, .75].map(t => pin('rope', x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, .14, 1, { stand: false, cam: false }));

export const SOLIDS = [
  // the landmarks (view/marks.js): the tower, and the row of great gates that the way to the Cache goes through
  block('tower', -368, 4, 15, 17, 52), block('tower', -368, 4, 17, 15, 52),
  ...Array.from({ length: 7 }, (_, k) => -350 + (k - 2) * 13).flatMap(x => [-4.4, 4.4].map(dx => block('great gate', x + dx, 106, 1.8, 2.4, 13))),
  ...GATES.flatMap(g => gatePosts('queue gate', g.x, g.z, g.turn)),
  ...gatePosts('east gate', EAST_GATE.x, EAST_GATE.z, EAST_GATE.turn),
  ...COUNTERS.map(c => block('counter', c.x, c.z, 3.3, 1, 1.15)),
  block('desk', DESK.x, DESK.z, 3.3, 1, 1.15),
  ...[-2.4, 2.4].map(dx => block('stamp stand', DESK.x + dx, DESK.z, .8, .8, 1.4)),
  block('request wall', WALL.x, WALL.z, WALL.w, WALL.d, WALL.high),
  ...BELTS.map(b => block('belt', b.x, b.z, 4, 1.26, .92)),
  ...[-.95, .95].map(dz => pin('press', PRESS.x, PRESS.z + dz, .14, 2.4)),
  block('big stamp', MONUMENT.x, MONUMENT.z, 3.4, 2.8, 2.6),
  block('door 31', DOOR31.x, DOOR31.z, 1.9, .5, 2.9, { turn: DOOR31.turn }),
  block('vault', VAULT.x, VAULT.z, 3.8, 1.8, 3.2),
  pin('tap sign', TAP.x, TAP.z, .2, 2.4),
  ...[AFTER.gate, AFTER.second].flatMap(g => [-g.half, g.half].map(dx => pin('narrow gate', g.x + dx, g.z, .14, 2.4, { cam: false }))),
  ...AFTER.fences.map(([a, b]) => block('fence', (a + b) / 2, AFTER.gate.z, b - a, .12, 1.05, { cam: false, stand: false })),
  block('second gate', AFTER.second.x, AFTER.second.z, AFTER.second.half * 2, .12, 1.05, { cam: false, stand: false }),
  ...CLERKS.map(([x, z]) => pin('clerk', x, z, .35, 1.8, { cam: false, stand: false })),
  ...PINS.map(([x, z]) => pin('queue post', x, z, .18, 1.1, { cam: false, stand: false })),
  ...ROPES.flatMap(along),
  ...POSTS.filter(p => p.kind === 'eye').map(p => pin('eye post', p.x, p.z, .22, 3.6, { cam: false })),
];
export const SPOTS = {};
