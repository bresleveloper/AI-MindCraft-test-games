// bench: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// The bench is ART's lm_bench.glb (view/marks.js). The ways run through it from west to east (z -20), so the low shelf
// and the drawers leave a corridor there, and marks.js leaves the same corridor out of the picture.
import { heightAt } from '../land.js';
import { PLACES } from '../map.js';

const [X, Z] = PLACES.bench, Y = heightAt(X, Z);
const part = (id, x, z, w, d, bottom, top, more) => ({ id, x: X + x, z: Z + z, w, d, bottom: Y + bottom, top: Y + top, ...more });

export const SOLIDS = [
  ...[-15.35, 15.35].flatMap(x => [-4.35, 4.35].map(z => part('bench leg', x, z, 1.5, 1.5, -1, 4.6))),
  part('bench top', 0, 0, 34.2, 11, 4.6, 5.9),
  part('bench shelf', -10.1, -2.95, 10.8, 2.1, 1.1, 1.5, { cam: false }),
  part('bench shelf', -10.1, 2.75, 10.8, 1.7, 1.1, 1.5, { cam: false }),
  part('bench drawers', 10.6, -3.1, 8.4, 2.4, .9, 4.5),
  part('bench drawers', 10.6, 4.05, 8.4, 4.3, .9, 4.5),
];
export const TOYS = [], POSTS = [], SPOTS = {};
