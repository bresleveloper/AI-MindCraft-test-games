// feed: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// The Mega Socks' ground (art-direction.md, 4; story.md, 8): round things and stripes. Cupcake kiosks, cages of single
// socks, sample stands, loudspeakers, price tags that swing over the way in, a tall screen that never stops scrolling,
// three lanes that move, three bounce pads, and sellers who will not leave you alone.
// LAYOUT says where each thing stands; the picture (isle/view/places/feed.js) reads it. Turns are rotation.y.
// The showroom's course (x 333..412, z -32..72) holds nothing tall.
import { heightAt } from '../land.js';

const ground = (x, z) => heightAt(x, z);
const pin = (id, x, z, r, high, more) => ({ id, x, z, r, bottom: ground(x, z) - 1, top: ground(x, z) + high, ...more });
const thin = { cam: false, stand: false };
const towards = (x, z, tx, tz) => Math.atan2(tx - x, tz - z); // a turn that points a thing's front (+z) there

// ---- the lanes that move: from the first point to the second ----
export const SPEED = 6, WIDTH = 3.2;
export const LANES = [
  { id: 'laneA', a: [296, 44], b: [394, 108] }, // past the north plaza (it keeps off the course's start)
  { id: 'laneB', a: [412, -4], b: [314, -56] }, // back towards the port
  { id: 'laneC', a: [424, 30], b: [330, 118] },
];
export const PADS_UP = [['bounceA', 342, 96], ['bounceB', 386, 16], ['bounceC', 288, -44]].map(([id, x, z]) => ({ id, x, z }));
export const TOYS = [
  ...LANES.map(({ id, a, b }) => ({
    kind: 'lane', id, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, yaw: Math.atan2(a[0] - b[0], a[1] - b[1]),
    length: Math.hypot(b[0] - a[0], b[1] - a[1]), width: WIDTH, speed: SPEED,
  })),
  ...PADS_UP.map(p => ({ kind: 'bounce', id: p.id, x: p.x, z: p.z, r: 1.3, up: 17 })),
];

// ---- where the pieces stand ----
export const KIOSKS = [ // each looks to the plaza, or back at the way
  [322, 52, 'חינם!*'], [326, 8, 'קנו עכשיו'], [304, 40, '5 במחיר 4'], [296, 16, 'אחרון במלאי'],
  [420, 62, 'כזה רך'], [420, 0, 'חדש חדש'], [360, 100, 'רק היום'], [330, -60, 'תמדדו אותי'],
  [278, -14, 'כן!'], [392, 86, 'גם אני'], [344, -46, '2 במחיר 3'], [428, -30, 'היייי!'], [286, 72, 'רק אחד'],
].map(([x, z, word]) => ({ x, z, word, turn: z < -30 ? towards(x, z, 312, -34) : towards(x, z, x > 360 ? 370 : 300, 30) }));
export const CAGES = [[310, 58, 'דוגמיות'], [316, -18, 'אחד בחינם'], [372, 118, 'לא זוג'], [428, 52, 'דוגמיות'], [280, -36, 'דוגמיות'], [420, 108, 'בודדים?']]
  .map(([x, z, word]) => ({ x, z, word, turn: towards(x, z, 330, 30) }));
export const STANDS = [[318, 46], [304, 12], [414, 52], [356, 106], [290, -24], [368, -50], [404, 100], [300, 84], [426, 18], [346, 118]].map(([x, z]) => ({ x, z }));
export const SPEAKERS = [[272, 38], [314, 22], [346, 84], [414, -44], [410, 64], [292, 90], [384, -58]].map(([x, z], i) => ({ x, z, turn: i * 1.9 }));
export const SOCKPOLES = [[262, 40], [278, 20], [302, 20], [278, 40], [326, 42], [378, 112],
  [268, -8], [290, 58], [332, 73], [404, -20], [420, 90], [398, 112], [348, -62], [272, 60], [320, -44]].map(([x, z], i) => ({ x, z, turn: i % 2 ? Math.PI : 0 }));
export const BUNTING = [ // runs of 4 m pieces, from, to
  [[262, 12], [286, 12]], [[262, 48], [286, 48]], [[310, 66], [330, 72]], [[364, 112], [388, 124]], [[420, -14], [428, 14]],
  [[268, -30], [284, -46]], [[300, 96], [324, 108]], [[406, 88], [430, 80]], [[340, -56], [364, -52]], [[262, 58], [262, 82]],
];
export const STREET = [266, 290, 314]; // wires over the way in, at z 20..40, with price tags on them
export const SCREEN = { x: 318, z: 16, w: 5, h: 7.2, up: 1.6, turn: towards(318, 16, 272, 34) };
export const SONG = { x: 246, z: 20.4 }; // the quest's loudspeaker: it stands just beside the spot [246, 22]
export const ARCH = { x: 254, z: 30, half: 8, high: 8.6 }; // over the way in from the bench
export const TARGETS = [[292, -6, 9], [366, 98, 9], [300, 108, 8], [408, 114, 8], [274, 72, 7], [356, -54, 6], [426, -44, 7]]; // painted rounds
// balloons on strings: tied at [x, z] `from` m up, the balloon `up` m over the ground, r across half
export const BALLOONS = [
  ...KIOSKS.map((k, i) => ({ x: k.x + (i % 2 ? .8 : -.8), z: k.z + (i % 3 - 1) * .5, from: 3.1, up: 5.6 + (i * 7 % 5) * .35, r: .55 + (i % 3) * .08 })),
  ...CAGES.map((c, i) => ({ x: c.x, z: c.z, from: 2.6, up: 5.2 + (i % 2) * .7, r: .62 })),
  ...STANDS.filter((_, i) => i % 2 === 0).map((o, i) => ({ x: o.x + .3, z: o.z, from: 1.5, up: 4.4 + i * .25, r: .46 })),
  { x: 262, z: 52, from: .2, up: 9.5, r: 1.5 }, { x: 310, z: 76, from: .2, up: 11, r: 1.7 }, { x: 424, z: 84, from: .2, up: 10, r: 1.6 },
  { x: 298, z: -52, from: .2, up: 10.5, r: 1.55 }, { x: 392, z: -40, from: 3, up: 9, r: 1.3 },
];

// ---- the sellers (cast/watch.js): none within 25 m of a port, a guest or anybody with something to say. One walks across
// each of the four ways into the middle of the Feed, so that you meet them however you cross it (J2 fault 10) ----
const seller = (id, path) => ({ id: `feed ${id}`, by: 'socks', kind: 'seller', x: path[0][0], z: path[0][1], path });
export const POSTS = [
  seller('sock west', [[286, 38], [288, 14]]),
  seller('sock port', [[338, -4], [366, -8]]),
  seller('sock far', [[376, 10], [374, 44]]),
  seller('sock north', [[362, 76], [338, 82]]),
];
export const SPOTS = {};

export const SOLIDS = [
  ...KIOSKS.map(k => pin('kiosk', k.x, k.z, 1.36, 3.4)),
  ...CAGES.map(c => pin('cage', c.x, c.z, 1.16, 2.6)),
  ...STANDS.map(s => pin('stand', s.x, s.z, .8, 1)),
  ...SPEAKERS.map(s => pin('speaker', s.x, s.z, .3, 3.1, thin)),
  ...SOCKPOLES.map(s => pin('sock pole', s.x, s.z, .25, 3.2, thin)),
  ...STREET.flatMap(x => [20, 40].map(z => pin('tag post', x, z, .14, 5.3, thin))),
  ...[-1, 1].map(k => pin('arch post', ARCH.x, ARCH.z + k * ARCH.half, .34, ARCH.high + .6, thin)),
  ...BALLOONS.filter(o => o.from < 1).map(o => pin('balloon tie', o.x, o.z, .2, 1, thin)),
  ...[-1, 1].map(k => {
    const c = Math.cos(SCREEN.turn), s = Math.sin(SCREEN.turn), half = SCREEN.w / 2;
    return pin('screen post', SCREEN.x + c * half * k, SCREEN.z - s * half * k, .22, SCREEN.up + SCREEN.h, thin);
  }),
];
