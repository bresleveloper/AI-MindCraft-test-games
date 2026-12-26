// bench: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// The bench is ART's lm_bench.glb (view/marks.js). It stands 12 m north of the middle of its place (J2 fault 12): you come
// up and stand before it, and Shula's screen is in front of you, not over your head. The way down into the Underside runs
// under it from south to north, so the low shelf and the drawers leave a corridor there, and marks.js leaves the same one
// out of the picture. Its top does not stop the camera: when it would hide you it turns to glass (view/marks.js).
import { heightAt } from '../land.js';
import { PLACES } from '../map.js';

export const BENCH = [PLACES.bench[0], PLACES.bench[1] - 12];
const [X, Z] = BENCH, Y = heightAt(X, Z);
const part = (id, x, z, w, d, bottom, top, more) => ({ id, x: X + x, z: Z + z, w, d, bottom: Y + bottom, top: Y + top, ...more });

export const SOLIDS = [
  ...[-15.35, 15.35].flatMap(x => [-4.35, 4.35].map(z => part('bench leg', x, z, 1.5, 1.5, -1, 4.6))),
  part('bench top', 0, 0, 34.2, 11, 4.6, 5.9, { cam: false }),
  part('bench shelf', -10.1, -2.95, 10.8, 2.1, 1.1, 1.5, { cam: false }),
  part('bench shelf', -10.1, 2.75, 10.8, 1.7, 1.1, 1.5, { cam: false }),
  part('bench drawers', 10.6, -3.1, 8.4, 2.4, .9, 4.5),
  part('bench drawers', 10.6, 4.05, 8.4, 4.3, .9, 4.5),
];

// ---- the treadmill east of the bench (game/data/island/treadmill.json: its spot): it lies west to east ----
export const TREADMILL = { x: 26, z: -6, long: 2.5, wide: 1.2 };
{
  const { x, z, long, wide } = TREADMILL, y = heightAt(x, z);
  const post = (px, pz) => ({ id: 'treadmill post', x: px, z: pz, r: .1, bottom: y - 1, top: y + 1.3, cam: false, stand: false });
  SOLIDS.push(...[-long, long].flatMap(dx => [-wide - .18, wide + .18].map(dz => post(x + dx, z + dz))), post(x + long + .55, z));
}
export const TOYS = [], POSTS = [], SPOTS = {};

// does the bench stand between the camera and you, or are you or the camera under it: then it is drawn as glass
export function benchHides(eye, me) {
  const lo = [X - 17.6, Y + 3.9, Z - 6], hi = [X + 17.6, Y + 9, Z + 6];
  const under = (p, low) => p.x > lo[0] && p.x < hi[0] && p.z > lo[2] && p.z < hi[2] && p.y > Y - 1 && p.y < low;
  if (under(me, Y + 5) || under(eye, Y + 7.5)) return true;
  const from = [eye.x, eye.y, eye.z], to = [me.x, me.y + 1.2, me.z]; // your middle
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = to[i] - from[i];
    if (Math.abs(d) < 1e-6) { if (from[i] < lo[i] || from[i] > hi[i]) return false; continue; }
    const a = (lo[i] - from[i]) / d, b = (hi[i] - from[i]) / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  return t0 <= t1;
}
