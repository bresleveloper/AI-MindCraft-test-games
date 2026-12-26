// door: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// The Door itself, its daylight and what goes past in the gap are view/marks.js's; the stairs are the land's. Here:
// Roni's small window with its small lamp, beside the way up. She stands in it (the game seats her on her spot), her
// log book and her lamp on the ledge in front of her. And the three landings of the Long Stair, where she asks: a floor
// with a ring, two lamps that turn gold when you have been up there, and its number.
import { heightAt } from '../../land.js';
import { LANDINGS, RONI } from '../../places/door.js';
import { plate, signs } from '../toys.js';

// all the words here are one table, for the Hebrew version
export const WORDS = { landing: 'LANDING', asks: 'SHE HAS A QUESTION' };
Object.assign(WORDS, {"landing":"תחנה","asks":"יש לה שאלה"});
const COOL = [.55, .8, 1.7], GOLD = [2.8, 1.8, .7];

// the landings: → { lights(i, lit), dispose() }
function landings(stage, kit) {
  const Y = heightAt, b = kit.build(), points = [], boards = [];
  LANDINGS.forEach(([x, z], i) => {
    const y = Y(x, z);
    b.paint('#27305C', '#8FF5E1', { glow: .24, power: 1.2 }).box(x, y + .04, z, 15, .08, 2.9, { bevel: 0 });
    b.paint('#EAF6FF', '#8FF5E1', { glow: .8 });
    for (const dz of [-1.5, 1.5]) b.box(x, y + .1, z + dz, 15.4, .08, .12, { bevel: 0 });
    for (let k = -14; k <= 14; k++) if (Math.abs(k) > 3) b.box(x + k * 2.2, y + .07, z + 1.5, 1.2, .06, .14, { bevel: 0 }); // a line across the stair
    b.tube(Array.from({ length: 25 }, (_, k) => [x + Math.cos(k / 24 * Math.PI * 2) * 1.2, y + .12, z + Math.sin(k / 24 * Math.PI * 2) * 1.2]), .06, 5);
    for (const s of [-1, 1]) {
      const px = x + s * 8.2;
      b.paint('#27305C', '#8FF5E1', { glow: .2 }).box(px, y + .1, z, .8, .2, .8);
      b.paint('#EAF6FF', '#8FF5E1', { glow: .2, power: 1.1 }).box(px, y + 1.8, z, .2, 3.4, .2, { bevel: .04 });
      points.push([px, y + 3.7, z, .3, ...COOL, .9]);
    }
    b.paint('#1B1F3A', '#8FF5E1', { glow: .1 }).box(x - 8.2, y + 2.5, z + .13, 2.24, .94, .04, { bevel: 0 }); // its back
    boards.push({ x: x - 8.2, y: y + 2.5, z: z + .16, face: Math.PI, w: 2.2, h: .9, paint: plate('#1B1F3A', '#8FF5E1', [[`${WORDS.landing} ${i + 1}`, .36, '#EAF6FF', .34], [WORDS.asks, .19, '#8FF5E1', .74]]) });
  });
  const mesh = b.done('door landings', { cast: false }), lamps = kit.lights('door landing lamps', points), words = signs(stage, kit, 'door landing words', boards);
  return {
    lights(i, lit) {
      for (const k of [i * 2, i * 2 + 1]) {
        const [x, y, z, r, , , , halo] = points[k];
        lamps.set(k, x, y, z, lit ? r * 1.4 : r, ...(lit ? GOLD : COOL), halo);
      }
    },
    dispose() { mesh.dispose(); lamps.mesh.dispose(); words.dispose(); },
  };
}

export function* build({ stage, kit }) {
  const { x: X, z: Z, yaw } = RONI, Y = heightAt(X, Z), turn = yaw + Math.PI, c = Math.cos(turn), s = Math.sin(turn);
  const world = ([x, y, z]) => [X + x * c + z * s, Y + y, Z - x * s + z * c]; // her own metres: +z is out of the window
  const b = kit.build();
  b.at(X, Y, Z, turn);
  b.paint('#1D2A52', '#9FC0FF', { power: 1.2, glow: .2 }).box(0, .05, .05, 3.4, .1, 2.1, { bevel: .04 });
  // the wall behind her: warm, so that she shows against it
  b.paint('#57391F', '#FFD9A0', { power: 1.1, glow: .35 }).box(0, 1.5, -.62, 2.7, 2.75, .08, { bevel: .03 });
  b.paint('#27376A', '#9FC0FF', { power: 1.3, glow: .25 });
  for (const x of [-1.42, 1.42]) b.box(x, 1.5, -.1, .2, 2.9, 1.16, { bevel: .06 }); // the two sides
  b.box(0, .44, .64, 2.66, .74, .14, { bevel: .05 }); // under the ledge
  b.box(0, 2.98, .06, 3.3, .24, 1.66, { bevel: .08 });
  b.paint('#C8D6FF', '#FFFFFF', { power: 1.2, glow: .5 });
  b.box(0, .86, .68, 3, .1, .5, { bevel: .03 }); // the ledge
  b.box(0, 2.84, .86, 3.1, .07, .1, { bevel: .02 }); // the lit edge of the roof
  b.box(0, .5, .72, 2.2, .05, .02, { bevel: 0 });
  yield;
  // her log book, red as her cardigan, and a pencil on it
  b.paint('#8B2F3B', '#FF9AA6', { glow: .25 }).box(-.72, .95, .72, .56, .08, .4, { bevel: .02 });
  b.paint('#F4EFE2', '#FFFFFF', { glow: .3 }).box(-.72, .995, .72, .5, .012, .35, { bevel: 0 });
  b.paint('#FFC64D', '#FFF1C4', { glow: .4 }).tube([[-.95, 1.02, .82], [-.55, 1.02, .66]], .018, 6);
  // the small lamp: a foot, a stem that bends over, a shade
  b.paint('#C8D6FF', '#FFFFFF', { glow: .3 }).round(.94, .7, .16, .91, .95, 16, { bevel: .015 })
    .tube([[.94, .95, .7], [.96, 1.3, .7], [.86, 1.46, .7], [.74, 1.47, .7]], .024, 8);
  b.paint('#FFE3B0', '#FFFFFF', { glow: 1.4, power: 1.2 }).sheet(Array.from({ length: 16 }, (_, i) => [.72 + Math.cos(i / 16 * Math.PI * 2) * .2, .7 + Math.sin(i / 16 * Math.PI * 2) * .2]), 1.32, 1.48, { bevel: .09, bottom: true });
  b.here();
  const mesh = b.done('isle roni window', { cast: false });
  const bulb = world([.72, 1.28, .7]);
  const lamps = kit.lights('isle roni lamp', [[...bulb, .08, 2.6, 1.7, .8, .9]]);
  yield;
  const stair = landings(stage, kit), been = LANDINGS.map(() => false);
  let clock = 0;
  return {
    update(you, dt) {
      clock += dt;
      LANDINGS.forEach(([, z], i) => { // you have been up to it: its lamps stay gold
        if (!been[i] && you.z < z + 1.5 && Math.abs(you.x) < 47 && you.z > -520) { been[i] = true; stair.lights(i, true); }
      });
      const lit = stage.now.dark > .5 ? 0 : 1, f = 1 + .04 * Math.sin(clock * 9) * Math.sin(clock * 2.3);
      lamps.set(0, ...bulb, .08 * lit, 2.6 * f, 1.7 * f, .8 * f, .9);
    },
    set() {}, handle() {},
    dispose() { mesh.dispose(); lamps.mesh.dispose(); stair.dispose(); },
  };
}
