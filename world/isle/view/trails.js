// The light trails of the big island and what your laws meet beside the ways (isle/things.js). DRESS's file.
//   createTrails(stage, kit) → { update(you, dt) }
// A light of a trail is food (game/isle.js, move/toys.js): eaten, it flies into you and is gone for good (you.home[i] is
// Infinity, you.ate[i] when). A bead of light runs down each trail, to show which way it goes. A NO ENTRY sign, a pair of
// open scissors and an empty one asking for light stand where things.js puts them. All of it is dark until your ping.
import { shown } from '../land.js';
import { EMPTIES, LIGHTS, SHARPS, SIGNS } from '../things.js';

const PI = Math.PI, GULP = .35, HEART = 1.15, EMBER = [1.5, .9, 2.2]; // s an eaten light flies; your heart over your feet
const toBench = (x, z) => Math.atan2(-x, -20 - z);                    // they face the way you come, from the bench

// a ring, or a part of one: flat 'y' on the ground, or standing 'z' and facing you (the kit's tube twists when upright)
function ring(b, [x, y, z], R, r, { axis = 'z', from = 0, span = PI * 2, seg = 24, sides = 7 } = {}) {
  const at = (i, k) => {
    const a = from + span * i / seg, p = k / sides * PI * 2, c = Math.cos(a), s = Math.sin(a), q = Math.cos(p), w = Math.sin(p);
    const out = axis === 'z' ? [c, s, 0] : [c, 0, s], n = axis === 'z' ? [c * q, s * q, w] : [c * q, w, s * q];
    return { p: [x + out[0] * R + n[0] * r, y + out[1] * R + n[1] * r, z + out[2] * R + n[2] * r], n };
  };
  for (let i = 0; i < seg; i++) for (let k = 0; k < sides; k++) {
    const q = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)];
    b.quad(q[0].p, q[1].p, q[2].p, q[3].p, { rim: false, n: q.map(v => v.n) });
  }
}

function sign(b, x, z) { // a NO ENTRY on a post
  b.at(x, shown(x, z), z, toBench(x, z));
  b.paint('#C8D6FF', '#FFFFFF', { glow: .3 }).tube([[0, 0, 0], [0, 2.3, 0]], .09, 8).round(0, 0, .42, 0, .1, 12, { bevel: .03 });
  b.push([0, 3.05, 0], [PI / 2, 0, 0]);
  b.paint('#E9F0FF', '#FFFFFF', { glow: .45, power: 1.3 }).round(0, 0, .98, -.07, .05, 28, { bevel: .03 });
  b.paint('#D6264A', '#FF8FA0', { glow: .75, power: 1.4 }).round(0, 0, .82, -.1, .08, 28, { bevel: .03 });
  b.pop();
  b.paint('#FFFFFF', '#FFFFFF', { glow: .8 });
  for (const side of [1, -1]) b.box(0, 3.05, side * .11, 1.08, .24, .03, { bevel: .01 });
  b.here();
}

function scissors(b, x, z, turn) { // open, point up, stuck by their handles in the ground: nothing you should walk into
  b.at(x, shown(x, z), z, turn);
  for (const s of [1, -1]) {
    b.paint('#E6F0FF', '#8FD0FF', { glow: .4, power: 1.8 });
    b.push([0, 1.75, s * .09], [0, 0, s * .36]).box(0, 1.15, 0, .34, 2.3, .1, { bevel: .03, taper: .16 }).pop();
    b.paint('#FF5C7A', '#FFC2CE', { glow: .55, power: 1.2 }).tube([[0, 1.75, s * .09], [s * .34, .98, s * .09]], .13, 8);
    ring(b, [s * .55, .5, s * .09], .45, .13, { seg: 20 });
  }
  b.paint('#C8D6FF', '#FFFFFF', { glow: .7 }).tube([[0, 1.75, -.22], [0, 1.75, .22]], .1, 10);
  b.here();
}

function empty(b, x, z) { // one like you with nothing in it, sat on the ground, holding out a bowl
  b.at(x, shown(x, z), z, toBench(x, z));
  b.paint('#6C5E94', '#CBB8FF', { glow: .35, power: 1.4 });
  for (const [R, r, n] of [[.62, .06, 10], [.3, .035, 7]]) { // your rings, broken into dashes
    for (let k = 0; k < n; k++) ring(b, [0, .92, 0], R, r, { from: k / n * PI * 2, span: .62 / n * PI * 2, seg: 3 });
  }
  b.paint('#171130', '#6C5E94', { glow: 0, power: .7 }).round(0, 0, .5, 0, .07, 20, { bevel: .02 });
  b.paint('#8D7CC0', '#E6D8FF', { glow: .3, power: 1.2 });
  for (const s of [1, -1]) b.tube([[s * .52, .72, .05], [s * .6, .36, .46], [s * .24, .26, .8]], .05, 6);
  ring(b, [0, .38, .86], .3, .035, { axis: 'y' });
  b.sheet(Array.from({ length: 16 }, (_, i) => [Math.cos(i / 16 * PI * 2) * .2, .86 + Math.sin(i / 16 * PI * 2) * .2]), .14, .34, { bevel: .07, bottom: true });
  b.here();
}

export function createTrails(stage, kit) {
  const b = kit.build();
  for (const [x, z] of SIGNS) sign(b, x, z);
  SHARPS.forEach(([x, z], i) => scissors(b, x, z, toBench(x, z) + (i % 2 ? .3 : -.3)));
  for (const [x, z] of EMPTIES) empty(b, x, z);
  b.done('isle meetings', { cast: false });
  // one light each: the trails, and an ember in each empty one
  const n = LIGHTS.length;
  const embers = EMPTIES.map(([x, z]) => [x, shown(x, z) + .92, z]);
  const lamps = kit.lights('isle trails', [...LIGHTS.map(p => [p.x, p.y, p.z, 0, 2.6, 1.5, .45, 1]), ...embers.map(p => [...p, 0, ...EMBER, .7])]);
  const along = LIGHTS.map((p, i) => i - LIGHTS.findIndex(q => q.flock === p.flock));
  let t = 0;
  return {
    update(you, dt) {
      t += dt;
      const { dark, ping } = stage.now, lit = (x, z) => dark < .02 || Math.hypot(x - ping[0], z - ping[1]) < ping[2];
      LIGHTS.forEach((p, i) => {
        if (you.home?.[i] === Infinity) { // eaten: into your heart, and gone
          const u = (you.time - (you.ate?.[i] ?? -1e9)) / GULP;
          if (u >= 0 && u < 1) {
            const k = u * u;
            lamps.set(i, p.x + (you.x - p.x) * k, p.y + (you.y + HEART - p.y) * k, p.z + (you.z - p.z) * k, .32 * (1 - .6 * u), 2.6, 1.5, .45, 1);
          } else lamps.set(i, p.x, p.y, p.z, 0, 0, 0, 0, 0);
          return;
        }
        const past = (t * 7 - along[i] + 1600) % 16, bead = past < 2 ? 1 - Math.abs(past - 1) : 0;
        const x = p.x + Math.sin(t * .7 + i) * .2, y = p.y + Math.sin(t * 1.3 + i * 1.7) * .16, z = p.z + Math.cos(t * .5 + i * 2.1) * .2;
        lamps.set(i, x, y, z, lit(x, z) ? .26 * (1 + .55 * bead) : 0, 2.6 + bead, 1.5 + .6 * bead, .45, 1);
      });
      embers.forEach(([x, y, z], i) => { // faint, and it brightens when somebody comes: will you?
        const near = Math.hypot(you.x - x, you.z - z), ask = near < 14 ? .5 + .5 * Math.sin(t * 3.2) : .25;
        lamps.set(n + i, x, y, z, lit(x, z) ? .05 + .06 * ask : 0, ...EMBER, .7);
      });
    },
  };
}
