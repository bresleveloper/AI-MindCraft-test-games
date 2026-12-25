// Where everything stands: one table for the picture, the feet, the camera and the tests.
// +X east, -Z north towards the Window, Y up, sea at 0.
import { HOLLOW, heightAt } from './land.js';

export const START = { x: 0, z: 84, heading: 0 };

export const LIBRARY = { x: -72, z: -50, r: 10.6, out: 14.6, base: 5.7, top: 33.7, from: Math.PI / 4, turns: 1.5, thick: 0.5, head: 0.6 }; // head: radians of flat landing at roof height

export const MONITOR = { w: 24, h: 15, d: 2.6, y: 14 };
export const MOTI = { x: 50, z: -25, rot: 0, stand: { x: 50, z: -25.6 } };
export const RONI = { x: -118, z: 38, rot: Math.PI / 2, stand: { x: -118.6, z: 38 } };
export const FIREWALL = { x: -108, z: 38, r: 27, base: 4.5, top: 21.5 };

export const KEY = { size: 2.2, h: 0.5, y: 4.65, step: 2.6 };
// QWERTYUIOP / ASDFGHJKL and delete / ZXCVBNM ? ENTER / the space bar, the back row at z -1
const key = (label, col, row, span = 1) => ({
  label, x: 50 + (col + (span - 1) / 2 - 4.5) * KEY.step + row * 0.5, z: -1 + row * KEY.step, w: (span - 1) * KEY.step + KEY.size,
});
export const KEYS = [
  ...Array.from('QWERTYUIOP', (c, i) => key(c, i, 0)),
  ...Array.from('ASDFGHJKL\u232B', (c, i) => key(c, i, 1)),
  ...Array.from('ZXCVBNM?', (c, i) => key(c, i, 2)),
  key('ENTER', 8, 2, 2),
  key(' ', 2, 3, 6),
];

export const CLOUD = { x: 122, z: -36, bottomR: 31, topR: 29, h: 46 };
export const cloudLump = angle => 1 + 0.07 * Math.sin(5 * angle) + 0.035 * Math.sin(11 * angle + 1);
export const cloudRadius = (angle, y) =>
  (CLOUD.bottomR + (CLOUD.topR - CLOUD.bottomR) * Math.min(1, Math.max(0, y / CLOUD.h))) * cloudLump(angle);
export const SERVERS = [[-12, 6, 9], [-3, -8, 15], [8, 5, 11], [14, -10, 7], [-16, -9, 6]];

// The look test jumbled them by 1.4 m, which leaves overhangs and no ledge to stand on. These leave .9 m or more.
export const PLATES = Array.from({ length: 8 }, (_, i) => ({
  x: -84 + Math.sin(i * 2.4) * 0.5,
  z: 122 + Math.cos(i * 2.4) * 0.5,
  r: 22 - i * 2.5,
  rot: i * 0.84,
  bottom: 4.8 + i * 1.8,
  top: 6.6 + i * 1.8,
}));

// the hackers' tower: screens stacked badly
export const TOWER = Array.from({ length: 11 }, (_, i) => ({
  w: 5 - i * 0.2,
  x: HOLLOW[0] + Math.sin(i * 2.1) * 3.4,
  y: 3.2 + Math.floor(i / 2) * 3,
  z: HOLLOW[1] + 14 + Math.cos(i * 1.7) * 1.6,
  rot: Math.sin(i * 5) * 0.5,
  lit: i % 3 === 0,
  lime: i % 2 === 0,
}));

export const JETTY = { x: 16, from: -108, planks: 32, w: 3.4, top: 1.06 };
// straight ahead of the jetty, between you and the Window: beside it, it lay under every card. 2.4 m of water between
// hull and jetty: the wisp (1.5 m across) passes, it cannot wedge
export const BOAT = { x: 16, z: -146, a: 1.5, b: 4.2, deck: 0.74 };

// the five places that can be linked, in the order the tick on your ground ring points to them
export const PLACES = ['moti', 'library', 'jetty', 'roni', 'darkweb'];

// the bell over the top plate: only a leap reaches it
export const BELL = { x: PLATES[7].x, z: PLATES[7].z, y: PLATES[7].top + 3, r: 1, h: 1.5 };

// the empty plot, and the dotted places: the mark for "later"
export const PLOT = { x: 92, z: 82, side: 24 };
export const PLINTHS = [
  [-8, 14], [62, 14], [-80, 38], [12, 152], [16, -136, JETTY.top], [-54, -36],
  [LIBRARY.x - 5, LIBRARY.z + 4, LIBRARY.top], [PLATES[7].x + 2.3, PLATES[7].z, PLATES[7].top], [PLOT.x - 8, PLOT.z - 8],
].map(([x, z, y]) => ({ x, z, y: y ?? heightAt(x, z) }));

// five flocks of twenty-two sparks, a little over the grass. Ten of the second flock lie in a row down the first hill,
// from where you start to their meadow: on the first day you run through them one after another and they play up the
// scale (design\bible.md, section 4, minute 0). Their height is that of the wisp's heart, so that none is missed
export const FLOCKS = [[-20, 40], [30, 30], [-40, -10], [0, -50], [-60, 90]];
export const TRAIL = [[0, 79.5], [0.6, 76], [2.4, 73.4], [4.6, 72], [6.6, 71.3], [12, 66], [15.5, 60], [19, 53], [22.5, 46], [26, 39]];
const FIELD = 22, TRAILED = 1; // lights in a flock; whose trail it is
export const SPARKS = FLOCKS.flatMap(([fx, fz], f) => {
  const row = f === TRAILED ? TRAIL : [], n = FIELD - row.length;
  return [
    ...row.map(([x, z]) => ({ x, z, y: heightAt(x, z) + 1.1, flock: f, trail: true })),
    ...Array.from({ length: n }, (_, i) => {
      const r = 0.8 + 4 * Math.sqrt((i + 0.5) / n), a = i * 2.39996 + f * 1.3;
      const x = fx + Math.cos(a) * r, z = fz + Math.sin(a) * r;
      return { x, z, y: heightAt(x, z) + 0.8 + ((i * 7) % 5) * 0.22, flock: f };
    }),
  ];
});

// eighteen pairs of eyes in the dark
export const EYES = Array.from({ length: 18 }, (_, i) => {
  const a = i * 2.4, r = 22 + ((i * 7) % 13), x = HOLLOW[0] + Math.cos(a) * r, z = HOLLOW[1] + Math.sin(a) * r;
  return { x, z, a, y: heightAt(x, z) + 0.5 + (i % 4) * 0.35 };
});

export const DOORS = { moti: [50, 3], jetty: [16, -110], library: [-54, -36], roni: [-80, 38], darkweb: [12, 152] };

// first arrival shows the name
export const ARRIVE = [
  { id: 'moti', name: 'Moti\u2019s computer', x: 50, z: -6, r: 26 },
  { id: 'jetty', name: 'The jetty', x: 16, z: -110, r: 11 },
  { id: 'library', name: 'The library', x: -72, z: -50, r: 25 },
  { id: 'roni', name: 'Roni\u2019s computer', x: -108, z: 38, r: 36 },
  { id: 'darkweb', name: 'The dark web', x: HOLLOW[0], z: HOLLOW[1], r: 38 },
  { id: 'cloud', name: 'The Cloud', x: 122, z: -36, r: 46 },
];

// where warp() puts you: feet position and the way you face
export const SPOTS = {
  start: { x: START.x, z: START.z, heading: START.heading },
  hill: { x: START.x, z: START.z, heading: START.heading },
  keyboard: { x: 50, z: 12, heading: 0 },
  jetty: { x: 16, z: -100, heading: 0 },
  jettyEnd: { x: 16, z: -137, y: 1.06, heading: 0 },
  library: { x: -54, z: -36, heading: Math.PI / 4 },
  ramp: { x: -63.2, z: -41.2, heading: Math.PI * 0.75 },
  roof: { x: -72, z: -50, y: 33.7, heading: Math.PI },
  roni: { x: -68, z: 38, heading: Math.PI / 2 },
  plates: { x: -60, z: 116, heading: Math.PI / 2 },
  darkweb: { x: 12, z: 141, heading: Math.PI },
  cloud: { x: 80, z: -11, heading: -1.04 },
};
