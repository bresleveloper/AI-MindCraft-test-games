// The people of the party: who stands where, how near they come, where the cake is. OUT's file.
// Pure: no page, no engine, no chance (the same day gives the same garden).
import { GUESTS } from '../cast/model.js';
import { progress } from './cue.js';

// linear colours, as the shader counts
const SHIRTS = [[.55, .12, .05], [.72, .40, .03], [.03, .25, .27], [.06, .12, .42], [.62, .16, .24], [.72, .62, .44], [.16, .24, .05], [.24, .05, .22], [.42, .03, .03], [.04, .33, .16], [.80, .78, .70], [.10, .32, .60]];
const TROUSERS = [[.02, .03, .09], [.10, .05, .02], [.09, .09, .10], [.02, .07, .04], [.015, .015, .02], [.18, .12, .06], [.05, .08, .18]];
const HAIR = [[.008, .006, .005], [.07, .025, .008], [.42, .27, .07], [.22, .21, .21], [.28, .07, .01], [.75, .73, .70], [.03, .012, .006]];
// the six found guests look the same wherever they are (cast/model.js numbers their outlines from 1)
const NAMED = {
  benny: { shirt: [.02, .14, .40], trousers: [.015, .015, .02], hair: [.07, .025, .008] },
  rivka: { shirt: [.30, .03, .14], trousers: [.05, .02, .09], hair: [.42, .40, .40] },
  noa: { shirt: [.72, .40, .03], trousers: [.02, .07, .04], hair: [.008, .006, .005] },
  peleg: { shirt: [.80, .78, .70], trousers: [.09, .09, .10], hair: [.03, .012, .006] },
  shalom: { shirt: [.16, .24, .05], trousers: [.10, .05, .02], hair: [.75, .73, .70] },
  driver: { shirt: [.05, .08, .30], trousers: [.02, .03, .09], hair: [.22, .21, .21] },
};
const pick = (list, n) => list[((n * 7919) % list.length + list.length) % list.length];
// hat: the thing each of them holds (part 50 of npc_guests); another guest of the same outline has none
export const dress = (i, name) => (NAMED[name] ? { ...NAMED[name], outline: GUESTS.indexOf(name) + 1, hat: 1 } : { shirt: pick(SHIRTS, i * 5 + 3), trousers: pick(TROUSERS, i * 3 + 1), hair: pick(HAIR, i * 11 + 2), outline: 1 + ((i * 5 + 2) % 6) });

export const GARDEN = { x: 2, z: -85 };
// little groups that talk, clear of the table, the trees, the kennel and the way in; and clear of the surprise, where
// the camera looks from the south past your shoulder
const GROUPS = [[-4.4, -79.2], [6.4, -76.6], [-5.1, -86.6], [-1.6, -88.6], [9.8, -86.2], [11.2, -79.4], [-3.4, -93.4], [6.2, -93.2], [1.4, -96.6], [9.6, -92.4], [-6.6, -79.8], [4.6, -86.8], [-2.2, -82.4], [12, -90.4], [3.6, -90.6], [-7, -90.6]];
const face = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[1] - from[1])); // a heading: 0 is north

// everybody who is at the party, with a place in the garden. things: what the rules show at the seats (party:...)
export function crowd({ num = {}, guests = [], things = [] } = {}) {
  const out = [], seats = things.filter(t => t.id?.startsWith?.('party:'));
  seats.forEach((t, i) => {
    const name = t.id.startsWith('party:guest:') ? t.id.slice('party:guest:'.length) : null;
    out.push({ id: t.id, name, seat: true, ...dress(i + 1, name), x: t.at[0], z: t.at[1], yaw: face(t.at, [GARDEN.x, GARDEN.z]) });
  });
  for (const name of guests) if (NAMED[name] && !out.some(g => g.name === name)) out.push({ id: `guest:${name}`, name, ...dress(out.length + 1, name), x: null });
  const all = Math.max(out.length, Math.min(42, num.guests ?? 8));
  let n = out.length, k = 0;
  const taken = (x, z) => out.some(g => g.x !== null && Math.hypot(g.x - x, g.z - z) < 1.1);
  const place = () => {
    for (; k < GROUPS.length * 4; k++) {
      // three to a circle, a third of a turn apart; who is left over stands a step outside one
      const [gx, gz] = GROUPS[k % GROUPS.length], ring = Math.floor(k / GROUPS.length), a = (k % GROUPS.length) * 1.7 + ring * 2.1 + (ring > 2 ? 1.05 : 0), r = ring > 2 ? 1.5 : .68;
      const x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
      if (!taken(x, z)) { k++; return { x, z, yaw: face([x, z], [gx, gz]) }; }
    }
    return { x: -5 + (n % 9) * 1.6, z: -95 - (n % 3), yaw: Math.PI };
  };
  for (const g of out) if (g.x === null) Object.assign(g, place());
  for (; n < all; n++) out.push({ id: `any:${n}`, name: null, ...dress(n), ...place() });
  return out;
}

// how near they let you come: by trust, and never near after LOOSE (critique C5; art-direction.md, 'ring of empty grass')
export function keep(trust = 0, loose = false) {
  if (loose) return 4.6;
  return trust >= 100 ? 1.5 : trust >= 50 ? 3 : 5;
}

// where somebody stands now who has its home at (hx, hz), while you are at (x, z)
export function stepBack(hx, hz, x, z, far) {
  const dx = hx - x, dz = hz - z, d = Math.hypot(dx, dz);
  if (d >= far) return [hx, hz];
  const ux = d > .01 ? dx / d : Math.sin(hx * 3), uz = d > .01 ? dz / d : Math.cos(hx * 3);
  return [Math.max(-7.8, Math.min(12.8, x + ux * far)), Math.max(-97.6, Math.min(-74, z + uz * far))];
}

// the group for the photo, in front of the arch; the camera stands south of them. you: where the robot is
export function photoGroup(list, loose = false) {
  const you = { x: .2, z: -90.6 };
  const rows = loose
    ? [...Array(list.length)].map((_, i) => { const a = -Math.PI * (.04 + .92 * ((i * .618) % 1)), r = 4.6 + (i % 3) * .95; return [you.x + Math.cos(a) * r * 1.05, you.z + Math.sin(a) * r * .9]; })
    : [...Array(list.length)].map((_, i) => {
      const row = Math.floor(i / 7), k = i % 7, side = (k % 2 ? 1 : -1) * Math.ceil(k / 2);
      return [you.x + side * .98 + (row % 2) * .48 + (row === 0 && k === 0 ? -.95 : 0), you.z - .15 - row * .95 - (k === 0 ? .9 : 0)];
    });
  return { you, at: rows };
}

// where the cake is, and whether it is in one piece: 'kitchen' on Roni's table, 'carried', 'table' in the garden
export function cake(cue, flags = {}, carried = false) {
  const p = progress(cue);
  if (p < progress('cake')) return { where: cue === 'kitchen' && carried ? 'carried' : 'kitchen', fallen: false };
  if (cue === 'cake' && carried) return { where: 'carried', fallen: false };
  return { where: 'table', fallen: Boolean(flags.cakeGone) };
}
