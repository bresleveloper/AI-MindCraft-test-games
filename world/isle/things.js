// What lies on the big island beside the places (architecture.md, section 6; design/story.md, section 8; critique, C4).
// DRESS's file, pure.
//   TRAILS   seven of twelve lights, a long curve between two places: { id, points: [[x, z] x 12] }
//   CRUMBS   fifteen little heaps of three off the road, behind the signs and near the ports: [x, z]
//   LIGHTS   all of them, ready for TOUCH.sparks: { x, y, z, flock (trails only), trail: true }. They grow back at a day's
//            end (game/isle.js). A trail taken whole gives three more; a crumb has no flock, so no more
//   SIGNS    NO ENTRY (the legs' law)     SHARPS: something sharp (the arms')     EMPTIES: asking for light (the heart's)
//   keptFree(x, z) → the story walks there: nothing tall or scattered (the exam's floor, the course, the lorry's ring)
//   PORTS    eleven sockets you sign in at and jump to (plan, M2-8; M5): { id, x, z, name }. The rules know them by id
// TOYS and MASTS: none here (the toys stand in the place files).
//   TUNNELS  the strays' friend's power (from +2, plan M3-8): six holes that are there only while you have it.
//            openTunnels(lists, on) puts them into these lists of toys, or takes them out
import { shown } from './land.js';
import { PLACES } from './map.js';

// twelve along a curve from a to z that bends past `via`
function curve(id, a, via, z) {
  return { id, points: Array.from({ length: 12 }, (_, i) => {
    const t = i / 11, u = 1 - t;
    return [+(u * u * a[0] + 2 * u * t * via[0] + t * t * z[0]).toFixed(1), +(u * u * a[1] + 2 * u * t * via[1] + t * t * z[1]).toFixed(1)];
  }) };
}

export const TRAILS = [
  curve('phones', [0, 512], [16, 390], [0, 278]),             // from the Sill down to the phones
  curve('underside', [2, -56], [-30, -150], [12, -250]),      // from the bench down into the Underside
  curve('stair', [26, -318], [30, -380], [3, -432]),          // from the Underside to the Long Stair
  curve('checkpoint', [-246, 36], [-168, -36], [-40, -14]),   // from the Checkpoint to the bench
  curve('feed', [246, 36], [168, -36], [40, -14]),            // and from the Feed
  curve('toCheckpoint', [-36, 228], [-140, 196], [-250, 86]), // from the Switchboard to the Checkpoint
  curve('toFeed', [36, 228], [140, 196], [250, 86]),          // and to the Feed
  // M4: to the outer places
  curve('toCache', [-226, 300], [-330, 300], [-398, 380]),    // past the plant and the rows of copies, round the lake
  curve('fromForum', [318, 326], [190, 318], [70, 266]),      // from the Old Forum back to the middle
  curve('toLinks', [362, -124], [374, -210], [356, -290]),    // and from the Feed out to Dead Links
];
const OLDER = 7; // the trails that were there before M4: their lights keep their numbers
// behind each of the SIGNS (as you come from the bench), and one for each of the PORTS, beyond its board
export const CRUMBS = [
  [-234.9, 21.8], [233.9, 21.8], [-27, -153], [-308.9, -62.9], [-426.9, 7.6], [-270.6, 114.5], [223.2, 205.1], [-197.9, 263.4],
  [52.2, 539.6], [5.4, 244.2], [-335.6, -44.2], [316.2, -10.4], [-45.2, -281.6], [51.4, -63.4], [-30, -536],
];
const light = (x, z, up, more) => ({ x, z, y: shown(x, z) + up, trail: true, ...more });
export const LIGHTS = [ // new ones only at the end: a saved game keeps the eaten ones by their number
  ...TRAILS.slice(0, OLDER).flatMap((t, flock) => t.points.map(([x, z]) => light(x, z, 1.1, { flock }))),
  ...CRUMBS.flatMap(([x, z]) => [[0, 0], [1.2, .5], [.4, 1.3]].map(([a, b]) => light(+(x + a).toFixed(1), +(z + b).toFixed(1), .9))),
  ...TRAILS.slice(OLDER).flatMap((t, k) => t.points.map(([x, z]) => light(x, z, 1.1, { flock: OLDER + k }))),
];

// [x, z]. One of each within 15 m of each of the three ways between the bench and a district; the others where story.md
// has them
export const SIGNS = [[-232, 22], [232, 22], [-26, -150], [-306, -62], [-424, 8], [-268, 114], [222, 204], [-196, 262]];
export const SHARPS = [[-138, -30], [138, -30], [-28, -196], [332, -314], [-334, 102]];
export const EMPTIES = [[-100, -10], [100, -10], [-4, -110], [-22, 442], [134, 304], [-162, 134], [304, 302], [-302, 274]];
export const TOYS = [], MASTS = [];

// beside a way, never on it, and clear of the quests, the watchers (25 m) and the walls; drawn by view/trails.js
export const PORTS = [
  { id: 'sill', x: 48, z: 516, name: 'The Sill' },
  { id: 'switchboard', x: 28, z: 236, name: 'The Switchboard' },
  { id: 'checkpoint', x: -312, z: -40, name: 'The Checkpoint' },
  { id: 'feed', x: 312, z: -34, name: 'The Feed' },
  { id: 'underside', x: -41, z: -258, name: 'The Underside' },
  { id: 'bench', x: 36, z: -45, name: 'The bench' },
  { id: 'door', x: -30, z: -512, name: 'The Door' },
  // M5: the four far places. Nobody's ground, 5 lights, like the rest
  { id: 'cache', x: -326, z: 298, name: 'The Cache' },
  { id: 'forum', x: 348, z: 322, name: 'The Old Forum' },
  { id: 'lag', x: -362, z: -284, name: 'The Lag' },
  { id: 'links', x: 362, z: -286, name: 'Dead Links' },
];

// the lorry's ring (game/data/island/lorry.json, route)
const RING = [[0, -170], [106, -126], [150, -20], [106, 86], [0, 130], [-106, 86], [-150, -20], [-106, -126]];
function ringAway(x, z) {
  let least = 1e9;
  for (let i = 0; i < RING.length; i++) {
    const [ax, az] = RING[i], [bx, bz] = RING[(i + 1) % RING.length], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    least = Math.min(least, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return least;
}
export const keptFree = (x, z) => (x > -378 && x < -328 && z > 20 && z < 64) // the exam (the Checkpoint)
  || (x > 333 && x < 412 && z > -32 && z < 72)                               // the course (the Feed)
  || (z < -386 && Math.abs(x) < 130)                                         // the longest stairs and the Door
  || ringAway(x, z) < 6;

// ---- TUNNELS: "six holes, straight through the island". Three pairs far apart. They are nowhere until the strays are
// your friends (view/trails.js draws them and keeps the lists: the walker's, and the Underside's for the maps) ----
const PAIRS = [ // [where it goes to from the other mouth, x, z, the words on the other mouth's board]
  [['checkpoint', -300, 38, 'THE CHECKPOINT'], ['feed', 262, 58, 'THE FEED']],
  [['underside', -30, -234, 'THE UNDERSIDE'], ['switchboard', 30, 196, 'THE SWITCHBOARD']],
  [['cache', -312, 350, 'THE CACHE'], ['links', 318, -316, 'DEAD LINKS']],
];
// out of a mouth you look towards the middle of its place (a heading: 0 is north, -z). `face`: the same at this mouth, for
// its board, which stands behind it, seen from the place
const facing = ([at, x, z]) => Math.atan2(-(PLACES[at][0] - x), -(PLACES[at][1] - z));
export const TUNNELS = PAIRS.flatMap(([a, b], i) => [[a, b, 1], [b, a, 2]].map(([from, to, k]) =>
  ({ kind: 'hole', id: `tunnel${i + 1}${k}`, x: from[1], z: from[2], r: 1.4, to: [to[1], to[2]], yaw: facing(to), word: to[3], face: facing(from) })));
export function openTunnels(lists, on) {
  for (const toys of lists) for (const hole of TUNNELS) {
    const at = toys.indexOf(hole);
    if (on && at < 0) toys.push(hole);
    else if (!on && at >= 0) toys.splice(at, 1);
  }
}
