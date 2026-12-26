// cache: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// The Cache (art-direction.md, 4; story.md, 8): copies in rows, each row one step older, and south of them a shallow lake
// that holds the same place in 2009. Walk into it (the toy: deep water) and it lights up. After DOES SHE STILL ASK?
// stepping stones cross it, the short way to the Window. The picture (isle/view/places/cache.js) reads from here.
import { heightAt } from '../land.js';

const ground = (x, z) => heightAt(x, z);
export const LAKE = { x: -352, z: 408, r: 34 }; // isle/map.js, LAKES

// ---- the copies: rows from the newest (north) to the oldest (by the lake); one number for each, its age ----
export const AGES = 6;
const ROWS = [322, 330, 338, 346, 354, 362];
const WAYS = [[[-318, 300], [-340, 322], [-340, 370]], [[-340, 370], [-300, 330]], [[-340, 370], [-412, 372]], [[-340, 370], [-300, 370]]];
// who stands there (the story's spots and the trail of books), each with room round it
const FREE = [[-395, 335], [-352, 350], [-330, 326], [-296, 342], [-322, 392], [-392, 446], [-412, 372], [-262, 318], [-312, 350]]; // the last: a tunnel's mouth
const toSeg = (x, z, [ax, az], [bx, bz]) => {
  const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
  return Math.hypot(x - ax - ex * t, z - az - ez * t);
};
const room = (x, z) => WAYS.every(way => way.slice(1).every((b, i) => toSeg(x, z, way[i], b) > 3.6)) && FREE.every(([px, pz]) => Math.hypot(x - px, z - pz) > 4.6);
export const TILES = ROWS.flatMap((z, age) => [
  ...Array.from({ length: 11 }, (_, i) => [-388 + i * 4.2, z]), // the west block
  ...Array.from({ length: 6 }, (_, i) => [-334 + i * 4.2, z]),  // the east one, along the way
].filter(([x]) => room(x, z)).map(([x, zz]) => ({ x, z: zz, age })));
// the ends of the rows that face the way carry their age (the picture writes it)
export const LABELS = ROWS.flatMap((z, age) => [{ x: -345.2, z, age, side: 1 }, { x: -335.4, z, age, side: -1 }])
  .filter(({ x, z }) => room(x + (x < -340 ? .6 : -.6), z) || (x > -340 && z < 348));

export const BOARD = { x: -345.4, z: 366 };        // THE CACHE, at the end of the way
export const DEEP = { x: -334.6, z: 374.4 };       // the board at the water's edge
export const PLANT = { x: -262, z: 318 };          // the books quest's plant: a bounce pad after it (move/toys.js)
export const DIAL = { x: -392, z: 446 };           // the board with a hundred dials
export const OLD = { x: -412, z: 372 };            // the small old model, in its pool
export const BOOKS = [[-296, 342], [-330, 326], [-352, 350], [-306, 372]]; // the trail of books (the find quest): the plant is the first
export const THIN = [-322, 392];
export const VERSIONS = [[-357.5, 316.5], [-326.5, 315]];
export const FLOPPIES = [[-362, 342], [-319.5, 343.5], [-315, 331]];
export const MODELS = [[-346.5, 318]];             // an old model of the place, hung by its loop

// the stepping stones across the lake: the straight line from the old one to the Window, stone by stone
const FROM = [-381, 388], TO = [-320, 419];
export const STONES = (() => {
  const dx = TO[0] - FROM[0], dz = TO[1] - FROM[1], long = Math.hypot(dx, dz), n = Math.round(long / 2.75), fx = dx / long, fz = dz / long;
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = i / n * long, side = (i % 2 ? 1 : -1) * .22;
    return [+(FROM[0] + fx * s - fz * side).toFixed(2), +(FROM[1] + fz * s + fx * side).toFixed(2)];
  });
})();
export const STONE_TOP = .14; // over the water (sea level 0)

export const TOYS = [{ kind: 'deep', id: 'deepWater', x: LAKE.x, z: LAKE.z, r: LAKE.r, length: LAKE.r * 2 }]; // length: move/toys.js looks this much farther for it
export const POSTS = [], SPOTS = {};

const pin = (id, x, z, r, high, more) => ({ id, x, z, r, bottom: ground(x, z) - 1, top: ground(x, z) + high, ...more });
const thin = { cam: false, stand: false };
export const SOLIDS = [
  // the copies themselves stop nobody: they are pictures, and you walk through them
  ...VERSIONS.map(([x, z]) => ({ id: 'versions', x, z, w: 6.6, d: .5, bottom: ground(x, z) - 1, top: ground(x, z) + 1.6, ...thin })),
  ...LABELS.map(({ x, z }) => pin('age post', x, z, .12, 3, thin)),
  ...[-1.5, 1.5].map(k => pin('cache board', BOARD.x + k, BOARD.z + .1, .12, 3.6, thin)),
  pin('deep board', DEEP.x, DEEP.z, .2, 2.6, thin),
  { id: 'dial board', x: DIAL.x, z: DIAL.z + 2.2, w: 3.4, d: .4, bottom: ground(DIAL.x, DIAL.z) - 1, top: ground(DIAL.x, DIAL.z) + 3.4, ...thin }, // behind the spot
  ...FLOPPIES.map(([x, z], i) => ({ id: 'floppy', x, z, w: 2.6, d: .6, turn: 2.6 + i * 1.9, bottom: ground(x, z) - 1, top: ground(x, z) + 2.6, ...thin })),
  ...MODELS.map(([x, z]) => pin('gallows', x - .9, z, .12, 3, thin)),
  // the stones: not there until the view closes them (openUp), after the old one is up at the Window
  ...STONES.map(([x, z]) => ({ id: 'cacheStep', x, z, r: 1.14, bottom: -1.2, top: STONE_TOP, cam: false, open: true })),
];
