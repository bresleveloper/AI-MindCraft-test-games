// underside: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// A gorge under the broken slab: jagged pieces of it stand all round, with the ways left open between them. Behind Zip
// (spot [20, -285]) the thousand of him sit under a slab that leans on its own shards. Six holes with lime rims that lead
// somewhere else, crates, heaps of pale parts, thieves in the tall grass, and eyes that open when you stand still.
// The picture (isle/view/places/underside.js) reads where everything stands from here.
import { heightAt } from '../land.js';

export const DEN = { x: 25, z: -293.2, w: 18, d: 6.6, props: [[16.8, -289.8], [33.6, -289.8]] };
const Y = heightAt(DEN.x, DEN.z);
const ground = (x, z) => heightAt(x, z);
const pin = (id, x, z, r, high, more) => ({ id, x, z, r, bottom: ground(x, z) - 1, top: ground(x, z) + high, ...more });

// ---- holes: step on one and you come out of its partner, facing `yaw` ----
export const HOLES = [ // pairs: [id, mouth, mouth]
  ['holeA', [-72, -218], [62, -356]],
  ['holeB', [44, -244], [-52, -352]],
  ['holeC', [-60, -266], [84, -250]],
];
// out of a hole you look towards the middle of the gorge (a heading: 0 is north, -z)
const out = ([x, z]) => Math.atan2(-(0 - x), -(-300 - z));
export const TOYS = HOLES.flatMap(([id, a, b]) => [
  { kind: 'hole', id: `${id}1`, x: a[0], z: a[1], r: 1.4, to: [...b], yaw: out(b) },
  { kind: 'hole', id: `${id}2`, x: b[0], z: b[1], r: 1.4, to: [...a], yaw: out(a) },
]);

// ---- thieves in tall grass (cast/watch.js draws them and their grass) ----
export const POSTS = [
  { id: 'underside grass', by: 'strays', kind: 'thief', x: -16, z: -185, r: 6 },
  { id: 'underside grass 2', by: 'strays', kind: 'thief', x: 36, z: -250, r: 6 },
  { id: 'underside grass 3', by: 'strays', kind: 'thief', x: -36, z: -334, r: 7 },
];
// Zip's spot [20, -285] (game/data/island/lorry.json). A card about him is looked at from the south, at the open front of
// the slab that leans over his thousand (move/follow.js reads `view`): from the north the camera sees only its roof
export const SPOTS = { zipDen: { x: 20, z: -285, heading: 0, view: 0 } };

// ---- the gorge: clusters of the broken slab's pieces, [x, z, how high, half its width, which way it leans] ----
export const HIGHER = 1.3; // they stand this much over their numbers
export const WALLS = [
  [-46, -346, 9.5, 2.6, 2.2], [-60, -322, 12, 3.2, 1.4], [-70, -292, 8, 2.4, 1.8], [-22, -372, 7, 2.2, 2.8], [-42, -368, 11, 3, 2.5],
  [46, -346, 10.5, 2.8, -2.2], [60, -320, 13, 3.4, -1.4], [70, -290, 8.5, 2.6, -1.8], [20, -374, 6.5, 2.1, -2.8], [40, -368, 10, 2.9, -2.5],
  [-66, -244, 7.5, 2.5, .9], [-52, -232, 9, 2.7, .5], [-50, -212, 5.5, 2, .3],
  [58, -272, 9, 2.8, -1.2], [54, -232, 10.5, 3, -.6], [30, -226, 6, 2.1, -.3],
  [-88, -266, 10, 3, 1.6], [90, -274, 11.5, 3.2, -1.6], [-86, -322, 7, 2.6, 1.2], [88, -330, 7.5, 2.4, -1.2],
  [-76, -310, 14, 3.4, 1.5], [76, -311, 15, 3.6, -1.5], [-72, -274, 6, 2, 1.6], [74, -266, 6.5, 2.2, -1.6],
  [-56, -374, 8, 2.6, 2], [56, -370, 9, 2.8, -2], [-10, -384, 6, 1.9, 3], [10, -386, 7, 2, -3], [-84, -244, 8, 2.6, 1], [82, -228, 7.5, 2.4, -1],
];
export const CRATES = [[-18, -290], [12, -311], [-34, -316], [34, -342], [50, -290], [-50, -310], [22, -246], [-24, -231], [58, -338], [-68, -306]];
export const STACKS = [[-30, -285], [42, -310], [-12, -350], [66, -246]];
export const HEAPS = [ // [x, z, 3 arms or 4 heads]
  [-24, -312, 3], [38, -320, 4], [-44, -286, 4], [10, -332, 3], [-16, -342, 3], [44, -276, 4], [-10, -250, 4], [16, -264, 3], [-56, -334, 3], [52, -312, 3], [-76, -238, 4],
];
export const TINS = [[-20, -306], [30, -332], [-38, -296], [8, -258], [46, -330], [-12, -236], [62, -262], [-60, -296]];
export const SHARDS = [[-14, -320], [18, -346], [-48, -262], [50, -256], [-34, -354], [66, -304], [-78, -286]];
export const BOARDS = [ // boards of words: [x, z, turn]
  [-8, -226, 2.9], [8, -312, -.2], [-28, -302, .9],
];

export const SOLIDS = [
  { id: 'den crowd', x: DEN.x, z: DEN.z, w: DEN.w, d: DEN.d, bottom: Y - 1, top: Y + 4.5, cam: false, stand: false },
  ...DEN.props.map(([x, z]) => ({ id: 'den prop', x, z, r: .8, bottom: Y - 1, top: Y + 4 })),
  ...WALLS.map(([x, z, high, r]) => pin('gorge', x, z, r * .9, high * HIGHER, { stand: false })),
  ...CRATES.map(([x, z], i) => ({ id: 'crate', x, z, w: 1.2, d: 1.2, turn: i * .7, bottom: ground(x, z) - 1, top: ground(x, z) + 1.2, cam: false })),
  ...STACKS.map(([x, z]) => pin('crates', x, z, 1.2, 2.2, { cam: false })),
  ...HEAPS.map(([x, z]) => pin('heap', x, z, 1.1, 1.3, { cam: false, stand: false })),
  ...BOARDS.map(([x, z]) => pin('board post', x, z, .2, 2.6, { cam: false, stand: false })),
];
