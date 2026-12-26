// lag: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// The Lag (art-direction.md, 4; story.md, 8): everything twice, a step apart. Tall late reeds, two slow pools (the toy:
// leap in one and you land a little later), soft ground that dents half a second late, and the lit way, a plank walk
// that goes through the middle of it (the guard of THE SCARY THING stands on it). The crate of the bottle quest, and the
// daily bottle on its patch of sand. The picture (isle/view/places/lag.js) reads from here.
import { heightAt } from '../land.js';

const ground = (x, z) => heightAt(x, z);
export const POOLS = [{ id: 'poolA', x: -344, z: -352, r: 10 }, { id: 'poolB', x: -386, z: -318, r: 10 }]; // isle/map.js, LAKES
export const TOYS = POOLS.map(p => ({ kind: 'slow', ...p }));

// ---- the lit way: planks from the east, past the guard, to the middle ----
export const WAY = [[-292, -300], [-318, -321], [-345, -336]];
export const along = (() => {
  const legs = WAY.slice(1).map((b, i) => ({ a: WAY[i], b, long: Math.hypot(b[0] - WAY[i][0], b[1] - WAY[i][1]) }));
  const whole = legs.reduce((n, l) => n + l.long, 0);
  const at = (s, side = 0) => {
    let left = s;
    for (const l of legs) {
      if (left <= l.long || l === legs.at(-1)) {
        const fx = (l.b[0] - l.a[0]) / l.long, fz = (l.b[1] - l.a[1]) / l.long;
        return { x: l.a[0] + fx * left - fz * side, z: l.a[1] + fz * left + fx * side, turn: Math.atan2(fx, fz) };
      }
      left -= l.long;
    }
  };
  return { at, long: whole };
})();
export const PLANKS = Array.from({ length: Math.floor(along.long / 2.55) }, (_, i) => along.at(1.3 + i * 2.55));
export const LAMPS = Array.from({ length: 6 }, (_, i) => along.at(3 + i * 11.6, i % 2 ? -1.9 : 1.9));

export const REEDS = [[-292, -318], [-334, -300], [-356, -312], [-312, -347], [-374, -330], [-357, -362], [-330, -372],
  [-398, -308], [-376, -305], [-404, -330], [-368, -352], [-300, -348], [-322, -360], [-390, -342]];
export const DENTS = [[-310, -298], [-330, -344], [-360, -330], [-338, -318], [-366, -346], [-354, -322]];
export const SPINNERS = [{ x: -344, z: -352, up: 4.2 }, { x: -386, z: -318, up: 4.2 }, { x: -296, z: -308, up: 3.6 }];
export const CUP = [-308, -315];
export const CRATE = [-428, -293.8];                 // behind the bottle quest's spot [-428, -292]
export const SPARE = [[-430.8, -290.2], [-425.4, -294.6]];
export const DAILY = { x: -420, z: -300 };           // RULES.bottle.at: the daily bottle, after that quest
export const TITLE = { x: -355, z: -318 };
export const NOTES = [{ x: -335.6, z: -343 }, { x: -378.6, z: -308.6 }]; // what a slow pool does, by each one

export const POSTS = [], SPOTS = {};
const pin = (id, x, z, r, high, more) => ({ id, x, z, r, bottom: ground(x, z) - 1, top: ground(x, z) + high, ...more });
const thin = { cam: false, stand: false };
export const SOLIDS = [
  ...LAMPS.map(l => pin('lag lamp', l.x, l.z, .28, 4.4, thin)),
  ...REEDS.map(([x, z]) => pin('reeds', x, z, .55, 3.6, thin)),
  pin('lag crate', CRATE[0], CRATE[1], .6, 1.6, thin),
  pin('lag board', TITLE.x, TITLE.z, .2, 3.6, thin),
  ...NOTES.map(n => pin('pool board', n.x, n.z, .2, 2.6, thin)),
];
