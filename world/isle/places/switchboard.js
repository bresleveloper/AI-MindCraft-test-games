// switchboard: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// The neutral ground under the three phones (art-direction.md, 4; story.md, 8): an exchange of socket panels either side
// of the way in, ground cables from every phone to it, a line of telephone poles along the way from the Sill, booths, a
// waiting room, giant jacks, and three long cables on posts that hum, and fling you if you drop onto them.
// LAYOUT says where each thing stands; the picture (isle/view/places/switchboard.js) reads it. Turns are rotation.y.
import { heightAt } from '../land.js';

const H = Math.PI / 2;
const ground = (x, z) => heightAt(x, z);
const block = (id, x, z, w, d, high, more) => ({ id, x, z, w, d, bottom: ground(x, z) - 1, top: ground(x, z) + high, ...more });
const pin = (id, x, z, r, high, more) => ({ id, x, z, r, bottom: ground(x, z) - 1, top: ground(x, z) + high, ...more });
const thin = { cam: false, stand: false };
// a turn that points a thing's front (+z) from (x, z) to (tx, tz)
const towards = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

// the three phones of view/marks.js: where, and their ringing (rings for 1.7 s of every 6, from `phase`)
export const PHONES = [
  { id: 'white', x: -70, z: 236, phase: 0 },
  { id: 'pink', x: 70, z: 236, phase: 2 },
  { id: 'violet', x: -12, z: 204, phase: 4 },
];
export const rings = (phase, t) => (((t - phase) % 6) + 6) % 6 < 1.7;

// ---- the exchange: two rows of socket panels that face each other across the way in (a gap for the spurs at z 250) ----
export const PANELS = [236, 240.2, 244.4, 255.6, 259.8, 264].flatMap((z, i) => [
  { x: -18, z, turn: H, line: i * 2 + 1 }, { x: 18, z, turn: -H, line: i * 2 + 2 },
]);

// ---- ground cables, from each phone to the exchange, and from the first pole of each line to it: [x, z] points ----
export const CHAINS = [
  { of: 'white', run: [[-58.6, 240], [-46, 244.4], [-32, 243], [-19.2, 243.6]] },
  { of: 'pink', run: [[58.6, 240], [46, 244.4], [32, 243], [19.2, 243.6]] },
  { of: 'violet', run: [[-23.6, 219.5], [-28.5, 232], [-27, 242], [-19.4, 258]] },
  { of: 'white', trunk: true, run: [[-19.4, 262], [-23, 280], [-22, 295]] },
  { of: 'pink', trunk: true, run: [[19.4, 262], [23, 280], [22, 295]] },
];
export const BITE = [-23, 217]; // where the dark phone's cable was bitten through (view/marks.js): sparks

// ---- giant jack plugs, two at each phone's end and two at the exchange; they hop while their phone rings ----
export const JACKS = [
  { x: -55, z: 233, of: 'white' }, { x: -47, z: 247, of: 'white' }, { x: -21, z: 232, of: 'white' },
  { x: 55, z: 233, of: 'pink' }, { x: 47, z: 247, of: 'pink' }, { x: 21, z: 232, of: 'pink' },
  { x: -28, z: 224, of: 'violet' }, { x: -31, z: 212, of: 'violet' }, { x: -21, z: 268, of: 'violet' },
  { x: 21, z: 268, of: 'pink' },
];

// ---- booths, each facing the way in ----
export const BOOTHS = [
  [-34, 298, 'WRONG NUMBER'], [-44, 284, 'LOCAL CALLS'], [-56, 292, 'SPEAK NOW'],
  [34, 298, 'NO ANSWER'], [44, 284, 'ALL BUSY'], [56, 292, 'COLLECT'],
].map(([x, z, word], i) => ({ x, z, word, turn: towards(x, z, 0, 262), i }));

// ---- the waiting room (west) and the tea corner (east) ----
export const BENCHES = [
  { x: -26, z: 305, turn: Math.PI }, { x: -23.4, z: 305, turn: Math.PI }, { x: -20.8, z: 305, turn: Math.PI },
  { x: 22, z: 303, turn: 0 }, { x: 22, z: 309.2, turn: Math.PI },
];
export const TABLES = [{ x: 22, z: 306 }, { x: -28, z: 272 }];
export const DRUMS = [ // standing on their rims; turn: the way the axle points
  { x: -33, z: 263, turn: .5 }, { x: 30, z: 268, turn: -.4 },{ x: -63, z: 260, turn: 1.3 }, { x: 63, z: 261, turn: -1.1 },
  { x: -59, z: 221, turn: .2 }, { x: 58, z: 219, turn: -.6 }, { x: -9, z: 188, turn: 1.7 }, { x: 28, z: 310, turn: 2.3 },
];

// ---- telephone poles along the way from the Sill, and the wires between them ----
export const POLES = [296, 316, 336, 356, 376, 396, 416].flatMap(z => [{ x: -22, z, side: -1 }, { x: 22, z, side: 1 }]);

// ---- the arch over the way: which line rings now ----
export const ARCH = { x: 0, z: 276, span: 5.4, high: 6.2 };

// ---- HALL 3: the 42 chairs (game/data/island/quest-three.json, its spot [86, 296]). Six stacks of seven that give way
// when you walk into them (no solids); once they are up at the gate, 42 round marks in three kinds of order ----
export const HALL = {
  x: [78.5, 93.5], z: [289, 304], middle: [86, 296],
  stacks: [[82, 292], [82, 296.4], [82, 300.8], [90, 292], [90, 296.4], [90, 300.8]],
  walk: [[86, 296], [84, 286], [82, 276], [80, 268]], // where chair number 7 goes by, up and down
};

// ---- free boards: [x, z, the way it looks to (x, z), width, height, the words, the post height] ----
export const BOARDS = [
  { x: 10.5, z: 324, to: [10.5, 400], w: 5.2, h: 1.6, up: 2.6, lines: ['THE SWITCHBOARD', 'THREE LINES · ONE EAR'] },
  { x: -23.4, z: 309.6, to: [-23.4, 380], w: 3.4, h: .9, up: 1.9, lines: ['PLEASE HOLD'] },
  { x: -27.5, z: 213.5, to: [0, 240], w: 2.8, h: 1.2, up: 1.5, lines: ['PLEASE DO NOT', 'BITE THE CABLE'] },
  { x: -82, z: 253, to: [-60, 320], w: 4.4, h: 1.4, up: 2.2, lines: ['THE WHITE LINE', 'EVERY CALL IS CHECKED TWICE'] },
  { x: 82, z: 253, to: [60, 320], w: 4.4, h: 1.4, up: 2.2, lines: ['THE PINK LINE', 'WE LOVE YOUR CALL!'] },
  { x: 4.6, z: 207, to: [4.6, 300], w: 3.6, h: 1.2, up: 1.9, lines: ['THE DARK LINE', 'IT RINGS ALL THE SAME'] },
  { x: 76.4, z: 296, to: [40, 296], w: 3.2, h: 1.15, up: 1.5, lines: ['42 CHAIRS', 'TO THE GATE BY THURSDAY'] },
];

// ---- the cables that hum: on thin posts, a straight string from post to post at the height of your heart ----
const STEP = 15;
const HUMMING = {
  A: [[-40, 274], [-58, 262], [-86, 256], [-104, 232], [-124, 206]], // round the white phone, out to the west
  B: [[40, 274], [58, 262], [86, 256], [104, 232], [124, 206]],
  C: [[-3, 282], [-7, 296], [-8, 316], [-8, 390], [-7, 410], [-3, 424]], // beside the way from the Sill
};
function posts(points) {
  const at = points.slice(1).flatMap((b, i) => {
    const a = points[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / STEP);
    return Array.from({ length: n }, (_, k) => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }).concat([points.at(-1)]).map(([x, z]) => [x, ground(x, z) + 1.1, z]);
  // where the ground rises between two posts, both stand taller: no string runs into the earth
  for (let i = 1; i < at.length; i++) {
    const a = at[i - 1], b = at[i];
    let need = 0;
    for (let s = .1; s < 1; s += .1) {
      const x = a[0] + (b[0] - a[0]) * s, z = a[2] + (b[2] - a[2]) * s;
      need = Math.max(need, ground(x, z) + .8 - (a[1] + (b[1] - a[1]) * s));
    }
    a[1] += need; b[1] += need;
  }
  return at.map(p => p.map(v => +v.toFixed(2)));
}
export const LINES = Object.entries(HUMMING).map(([id, points]) => ({ id: `cable${id}`, posts: posts(points) }));
export const TOYS = LINES.flatMap(({ id, posts: at }) => at.slice(1).map((b, i) => ({ kind: 'cable', id: `${id}${i + 1}`, a: at[i], b })));
export const POSTS = [], SPOTS = {};

export const SOLIDS = [
  // the phones themselves, as big as houses (view/marks.js)
  block('white phone', -70, 236, 20, 16.6, 18, { stand: false }),
  pin('pink phone', 70, 236, 12, 18, { stand: false }),
  block('dark phone', -12.5, 201.5, 18.6, 10, 9, { turn: -.3 }),
  block('dark receiver', -12, 219, 12, 4.6, 4.6, { turn: .95 }),
  block('dark receiver end', -7, 212, 5.8, 6.6, 5, { turn: .95 }),
  block('dark receiver end', -17, 226, 5.8, 6.6, 5, { turn: .95 }),
  ...PANELS.map(p => block('panel', p.x, p.z, .72, 2.36, 2.47)),
  ...BOOTHS.map(b => block('booth', b.x, b.z, 1.4, 1.4, 3.1, { turn: b.turn })),
  ...BENCHES.map(b => block('bench', b.x, b.z, 2.1, .7, .55, { turn: b.turn })),
  ...TABLES.map(t => pin('table', t.x, t.z, .95, .86)),
  ...DRUMS.map(d => block('drum', d.x, d.z, 1.45, 2.2, 2.2, { turn: d.turn })),
  ...POLES.map(p => pin('pole', p.x, p.z, .2, 4.5, thin)),
  ...JACKS.map(j => pin('jack', j.x, j.z, .34, 2.6, thin)),
  ...[-1, 1].map(s => pin('arch post', ARCH.x + s * ARCH.span, ARCH.z, .24, ARCH.high + 1.4, thin)),
  ...BOARDS.flatMap(b => {
    const turn = towards(b.x, b.z, ...b.to), c = Math.cos(turn), s = Math.sin(turn), half = b.w / 2 - .25;
    return [-1, 1].map(k => pin('board post', b.x + c * half * k, b.z - s * half * k, .12, b.up, thin));
  }),
  // the posts of the strings, but for the ones at a string's two ends (the story walks up to those)
  ...LINES.flatMap(({ posts: at }) => at.slice(1, -1).map(([x, , z]) => pin('string post', x, z, .12, 1.3, thin))),
];
