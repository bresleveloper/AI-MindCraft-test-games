// forum: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// The Old Forum (art-direction.md, 4; story.md, 8): speech bubbles upright and weathered, in a ring round the middle,
// with what people wrote under other people's questions; answers that were never given are only dashes. A question
// signed M. stands behind its spot, its answers lie where the quest looks for them, and two stones are still warm (the
// toy: stop on one and sit down on a question). The picture (isle/view/places/forum.js) reads from here.
import { heightAt } from '../land.js';

const ground = (x, z) => heightAt(x, z);
export const MIDDLE = [340, 370];
export const toward = (x, z, tx, tz) => Math.atan2(tx - x, tz - z); // turn: the front (+z) looks at (tx, tz)

// the ring of bubbles: [x, z, wide, high, words]; words null: an answer that was never given
export const BUBBLES = [
  [351, 342.5, 5, 2.6, 'first'],
  [327, 336.5, 5.4, 2.8, 'same'],
  [363.5, 355, 5.4, 3, 'anyone'],
  [369, 377.5, 5.2, 2.8, 'fixed'],
  [357.5, 398, 4.6, 2.6, null],
  [311.5, 391.5, 3.4, 2.6, 'plus'],
  [310.5, 357, 4.2, 2.6, 'bump'],
].map(([x, z, w, h, words]) => ({ x, z, w, h, words, turn: toward(x, z, ...MIDDLE) }));

export const QUESTION = { x: 357.2, z: 384.2, w: 4.6, h: 2.6, turn: toward(357.2, 384.2, 346, 377) };
// the four answers of M.'s question (quest-forum.json: the trail), each beside its find point, looking at the one before
export const ANSWERS = [[320.4, 404, 352, 384], [298.2, 374.6, 322, 402], [328, 343.8, 300, 372], [374.2, 350.2, 330, 346]]
  .map(([x, z, tx, tz]) => ({ x, z, turn: toward(x, z, tx, tz) }));
export const WARM = [{ id: 'stoneA', x: 336, z: 362 }, { id: 'stoneB', x: 366, z: 404 }];
export const TOYS = WARM.map(s => ({ kind: 'warm', id: s.id, x: s.x, z: s.z, r: 1.6 }));
export const SLAB = { w: 3.2, d: 2.4, top: .38 };
export const WARM_BOARD = { x: 332.6, z: 365.4, turn: toward(332.6, 365.4, 339, 352) };
export const TITLE = { x: 345.6, z: 331 };

// the artists' pieces (art-src/world/m4_places.json), moved where a way, a find point or a bubble was: [part, x, z, deg, size]
export const PIECES = [[1, 332, 374.4, -135, 1.45], [3, 318, 364, -141], [3, 352, 413, -125], [3, 306, 392, -130],
  [4, 319, 383.5, -146], [4, 360, 374, -121], [5, 346.5, 360, -132], [5, 306, 349, -139], [5, 373, 394, -120],
  [8, 322, 380, -144], [8, 344, 404.5, -125], [7, 333.2, 360.2, -137, 1.15], [7, 369, 401.6, -137, 1.15]]
  .map(([part, x, z, deg, size = 1]) => ({ part, x, z, turn: deg * Math.PI / 180, size }));
export const FLOWERS = [[350.4, 380.4, 1.1], [359.6, 381, 1]]; // when M.'s question has its fifth answer

export const POSTS = [], SPOTS = {};
const thin = { cam: false, stand: false };
const wall = (id, x, z, w, d, turn, high, more) => ({ id, x, z, w, d, turn, bottom: ground(x, z) - 1, top: ground(x, z) + high, ...more });
const post = (id, x, z, r, high) => ({ id, x, z, r, bottom: ground(x, z) - 1, top: ground(x, z) + high, ...thin });
export const SOLIDS = [
  ...BUBBLES.filter(b => b.words).map(b => wall('forum bubble', b.x, b.z, b.w, .8, b.turn, b.h + 1.1)),
  wall('the question', QUESTION.x, QUESTION.z, QUESTION.w, .8, QUESTION.turn, QUESTION.h + 1.1),
  ...ANSWERS.map(a => post('an answer', a.x, a.z, .8, 1.3)),
  ...PIECES.map(p => post('forum stone', p.x, p.z, (p.part === 8 ? 1.3 : p.part === 4 ? 1.1 : .8) * p.size, p.part === 7 ? .9 : 1.6)),
  // the warm slabs: low enough to step onto, and they take your weight
  ...WARM.map(s => wall('warm stone', s.x, s.z, SLAB.w, SLAB.d, toward(s.x, s.z, ...MIDDLE), SLAB.top, { cam: false })),
  post('forum board', TITLE.x, TITLE.z, .25, 3.6),
  post('warm board', WARM_BOARD.x, WARM_BOARD.z, .2, 2.4),
];
