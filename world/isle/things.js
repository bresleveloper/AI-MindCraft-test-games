// What lies on the big island beside the places (architecture.md, section 6; design/story.md, section 8; critique, C4).
// DRESS's file, pure.
//   TRAILS   five of twelve lights, a long curve between two places: { id, points: [[x, z] x 12] }
//   LIGHTS   the same sixty, ready for TOUCH.sparks: { x, y, z, flock, trail: true }. They do not grow back
//   SIGNS    NO ENTRY (the legs' law)     SHARPS: something sharp (the arms')     EMPTIES: asking for light (the heart's)
//   keptFree(x, z) → the story walks there: nothing tall or scattered (the exam's floor, the course, the lorry's ring)
// CRUMBS, TOYS, PORTS and MASTS come with milestone 2.
import { shown } from './land.js';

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
];
export const LIGHTS = TRAILS.flatMap((t, flock) => t.points.map(([x, z]) => ({ x, z, y: shown(x, z) + 1.1, flock, trail: true })));

// [x, z]. One of each within 15 m of each of the three ways between the bench and a district; the others where story.md
// has them
export const SIGNS = [[-232, 22], [232, 22], [-26, -150], [-306, -62], [-424, 8], [-268, 114], [222, 204], [-196, 262]];
export const SHARPS = [[-138, -30], [138, -30], [-28, -196], [332, -314], [-334, 102]];
export const EMPTIES = [[-100, -10], [100, -10], [-4, -110], [-22, 442], [134, 304], [-162, 134], [304, 302], [-302, 274]];
export const CRUMBS = [], TOYS = [], PORTS = [], MASTS = [];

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
