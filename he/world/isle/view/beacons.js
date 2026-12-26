// Over each block of land its holder's sign, high on a beam of light: a white right angle, a lime crack, a white ring with a
// pink dot. So a change of hands is seen from the bench, where the lines on the ground are too thin (J2 fault 9). DRESS's
// file. It reads who holds what from turf.js (turfCard): PLAY sets that, nobody has to call this.
//   createBeacons(stage) → { update(you, dt) }
import { heightAt } from '../land.js';
import { BLOCKS, GANGS, HOMES, PLACES, TURF_INK } from '../map.js';
import { turfCard } from './turf.js';
import { movers, shapes } from './toys.js';

const HANG = 34, BEAM = 28, FLARE = 90; // where a sign hangs over its ground, its beam, and the one a change throws up (m)
const BEAM_INK = { wardens: TURF_INK.wardens, strays: TURF_INK.strays, socks: TURF_INK.dot };

// a bar from a to b in a sign's plane (x to the right, y up), t thick
function bar(shape, [x0, y0], [x1, y1], t, colour) {
  const long = Math.hypot(x1 - x0, y1 - y0) + t * .7, a = Math.atan2(y1 - y0, x1 - x0), c = Math.cos(a), s = Math.sin(a);
  const one = shapes().box(0, 0, 0, long, t, t * .8, colour, 4).geo;
  for (let i = 0; i < one.p.length; i += 3) {
    const px = one.p[i], py = one.p[i + 1], nx = one.n[i], ny = one.n[i + 1];
    one.p[i] = (x0 + x1) / 2 + px * c - py * s;
    one.p[i + 1] = (y0 + y1) / 2 + px * s + py * c;
    one.n[i] = nx * c - ny * s;
    one.n[i + 1] = nx * s + ny * c;
  }
  shape.add(one);
}
const line = (shape, points, t, colour) => points.slice(1).forEach((b, i) => bar(shape, points[i], b, t, colour));

// the signs (12 m, lit of themselves) and the beams, built round (0, 0, 0)
function signParts() {
  const parts = {}, ring = Array.from({ length: 15 }, (_, i) => [Math.cos(i / 14 * Math.PI * 2) * 5, Math.sin(i / 14 * Math.PI * 2) * 5]);
  for (const gang of GANGS) {
    const sign = shapes();
    if (gang === 'wardens') {
      line(sign, [[-4.5, 5.5], [-4.5, -4.5], [5.5, -4.5]], 2, TURF_INK.wardens);
      line(sign, [[-.8, 2], [-.8, -.8], [2, -.8]], 1.1, TURF_INK.wardens);
    } else if (gang === 'strays') line(sign, [[-1.6, 6], [2, 2.2], [-1.4, .5], [2.4, -2.6], [-.6, -3.4], [.8, -6]], 1.6, TURF_INK.strays);
    else {
      line(sign, ring, 1.5, TURF_INK.socks);
      sign.ball(0, 0, 0, 2.1, [TURF_INK.dot], 4, { tall: 1 });
    }
    parts[`sign ${gang}`] = sign.geo;
    parts[`beam ${gang}`] = shapes().box(0, BEAM / 2, 0, .8, BEAM, .8, BEAM_INK[gang], 3, { skip: [3] }).geo;
    parts[`flare ${gang}`] = shapes().box(0, FLARE / 2, 0, 1, FLARE, 1, BEAM_INK[gang], 3, { skip: [3] }).geo;
  }
  return parts;
}

// nine blocks, three gangs, three pieces each, all in one mesh: a piece of nobody's is scaled away. Every sign faces
// the bench
export function createBeacons(stage) {
  const list = [];
  for (const { x, z } of BLOCKS) {
    const y = heightAt(x, z), turn = Math.atan2(PLACES.bench[0] - x, PLACES.bench[1] - z);
    for (const what of ['beam', 'sign', 'flare']) for (const gang of GANGS) list.push([`${what} ${gang}`, x, y + (what === 'sign' ? HANG : 0), z, turn, 0]);
  }
  const all = movers(stage, 'isle turf signs', signParts(), list, { self: .2 });
  const blocks = BLOCKS.map(() => ({ to: 0, from: 0, age: 99 })); // to, from: 1.. the gang's number, 0 nobody's
  const sm = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  function draw(i) {
    const { to, from, age } = blocks[i];
    GANGS.forEach((gang, g) => {
      // the old sign goes, the new one grows past its size and settles; a tall pillar of light says where, for 8 s
      const mine = g + 1 === to, was = g + 1 === from && age < .6;
      const size = mine ? sm(.6, 1.4, age) * (1.35 - .35 * sm(1.4, 2.4, age)) : was ? 1 - sm(0, .6, age) : 0;
      const wide = mine && age < 9 ? 3.2 * sm(.4, 1, age) * (1 - sm(6, 9, age)) : 0;
      all.set(i * 9 + g, { scale: mine || was ? 1 : 0 });
      all.set(i * 9 + 3 + g, { scale: size });
      all.set(i * 9 + 6 + g, { scale: wide, sy: wide ? 1 / wide : 1 });
    });
  }
  return {
    update(you, dt = 1 / 60) {
      let moving = false;
      blocks.forEach((b, i) => {
        const k = (HOMES.length + i) * 4, now = turfCard.now[k], quiet = turfCard.now[k + 2] < 0; // -99: painted without a show
        if (now !== b.to) {
          b.from = b.to;
          b.to = now;
          b.age = quiet || stage.calm ? 99 : 0;
        } else if (b.age > 9) return;
        else b.age += dt;
        draw(i);
        moving = true;
      });
      if (moving) all.flush();
    },
  };
}
