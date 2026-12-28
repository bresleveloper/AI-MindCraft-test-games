// links: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// Dead Links (story.md, 8): the ground is cut by two deep gaps, and two cables of the old links still hang over them.
// With arms you ride them (move/toys.js, GRAB); each comes down on firm ground on the far side. The picture
// (isle/view/places/links.js) reads where everything stands from here.
// M4: 404, a hole in the shape of the numbers (it sends you somewhere else); the bridge at README's back, broken until
// you have read him, and then it holds (solids with `open`, closed by the picture); cable ends and pages in the wind.
import { heightAt } from '../land.js';
import { GAPS } from '../map.js';

const ground = (x, z) => heightAt(x, z);
const HIGH = 1.1; // the string hangs this much over the ground at its posts: at your heart, as at the Switchboard

// each cable: its ends, and the two posts that stand on the gap's edges; all on one line
const RUNS = {
  D: [[312, -346], [321.6, -359.3], [340, -385], [348, -396]],
  E: [[360, -306], [376, -313.2], [402, -324.8], [418, -332]],
};
export const LINES = Object.entries(RUNS).map(([id, run]) => ({ id: `cable${id}`, posts: run.map(([x, z]) => [x, +(ground(x, z) + HIGH).toFixed(2), z]) }));
export const HOLE = { x: 336, z: -330, to: [358, -380] }; // `to`: firm ground by the north gap, facing the bridge
export const TOYS = LINES.flatMap(({ id, posts }) => posts.slice(1).map((b, i) => ({ kind: 'cable', id: `${id}${i + 1}`, a: posts[i], b })))
  .concat({ kind: 'hole', id: 'hole404', x: HOLE.x, z: HOLE.z, r: 2.2, to: HOLE.to, yaw: Math.atan2(-(350 - HOLE.to[0]), -(-340 - HOLE.to[1])) });
export const POSTS = [], SPOTS = {};

// ---- the bridge from README's back over the tip of the south gap: two stubs that stand, and the middle that holds later
const FROM = [384.6, -354.9], TILL = [370, -334];
const long = Math.hypot(TILL[0] - FROM[0], TILL[1] - FROM[1]), way = [(TILL[0] - FROM[0]) / long, (TILL[1] - FROM[1]) / long];
export const BRIDGE = {
  long, way, turn: Math.atan2(-way[1], way[0]), top: +(ground(...FROM) + .02).toFixed(2), wide: 2.8,
  stub: 6.2, at: s => [FROM[0] + way[0] * s, FROM[1] + way[1] * s],
};
export const SIGNS = { title: { x: 357.6, z: -301 }, hole: { x: 332, z: -325 }, bridge: { x: 387.2, z: -353 } };
// down in a gap, under its rim, the land hides you from a camera behind you: there the play lifts it (game/isle.js)
export const underRim = (x, y, z) => y < BRIDGE.top - 4 && GAPS.some(([ax, az, bx, bz, w]) => {
  const dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * u, z - az - dz * u) < w + 3;
});
// the artists' pieces (art-src/world/m4_places.json): [part, x, z, deg, size]; pages move (the picture)
export const PIECES = [[2, 326, -326, -32, 1.45], [2, 376, -322, -50], [2, 364.5, -361, -28], [3, 338, -316, -16, 1.89],
  [4, 352, -310, -13], [7, 374, -309, -39, 1.25], [8, 357, -318, -28, 1.74]]
  .map(([part, x, z, deg, size = 1]) => ({ part, x, z, turn: deg * Math.PI / 180, size }));
export const PAGES = [[358, -327], [366, -312], [346, -298], [372, -336], [328, -304], [341, -347], [361, -349]];

// the posts on the gaps' edges; the two ends stay open, you walk right up to take hold. And the two piers of the broken
// bridge (view/marks.js draws them), for the camera alone, or one fills half of the picture at cable D (J3, fault 15):
// from over your head up, since a way of ways.js runs through the foot of the west one
export const SOLIDS = LINES.flatMap(({ posts }) => posts.slice(1, -1).map(([x, , z]) =>
  ({ id: 'string post', x, z, r: .14, bottom: ground(x, z) - 1, top: ground(x, z) + HIGH + .2, cam: false, stand: false })))
  .concat([302, 398].map(x => ({ id: 'bridge pier', x, z: -340, w: 7, d: 7, bottom: ground(x, -340) + 2.5, top: ground(x, -340) + 90, stand: false })));
const deck = (id, from, to, more) => {
  const [x, z] = BRIDGE.at((from + to) / 2);
  return { id, x: +x.toFixed(2), z: +z.toFixed(2), w: +(to - from).toFixed(2), d: BRIDGE.wide, turn: BRIDGE.turn,
    bottom: BRIDGE.top - .8, top: BRIDGE.top, cam: false, ...more };
};
const post = (id, x, z, r, high) => ({ id, x, z, r, bottom: ground(x, z) - 1, top: ground(x, z) + high, cam: false, stand: false });
SOLIDS.push(deck('bridge stub', 0, BRIDGE.stub), deck('bridge stub', BRIDGE.long - BRIDGE.stub, BRIDGE.long),
  deck('readmeBridge', BRIDGE.stub - .3, BRIDGE.long - BRIDGE.stub + .3, { open: true }),
  ...PIECES.filter(p => p.part !== 4).map(p => post('links stone', p.x, p.z, p.part === 7 ? .4 : .7 * p.size, 2)),
  post('links board', SIGNS.title.x, SIGNS.title.z, .25, 3.6), post('links board', SIGNS.hole.x, SIGNS.hole.z, .2, 2.4),
  post('links board', SIGNS.bridge.x, SIGNS.bridge.z, .2, 2.4));
