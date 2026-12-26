// The people of the party: who stands where, how near they come, where the cake is, and the spots where you hear what
// became of what you did. OUT's file. Pure: no page, no engine, no chance (the same day gives the same garden).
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
const linear = hex => [0, 2, 4].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });

// the guests who came later (story-3, 4 and story-5, 5), in the order of the things: the k-th of NEW holds thing k of
// assets/prop_things.glb (1..10, then 11..24 as its ids2), and that file's extras say the body it is fitted to, its size
// and its clothes (test/out.test.js holds these to them)
export const NEW = ['yossi', 'mira', 'zvi', 'ziv', 'librarian', 'neighbour', 'printerman', 'girl', 'thumb', 'plumber',
  'taxi', 'birdseed', 'chess', 'cousin', 'tailor', 'hairdresser', 'baker', 'stars', 'locksmith', 'pianist', 'postman', 'doctor', 'lottery', 'upstairs'];
const BODY = [1, 2, 4, 6, 2, 3, 6, 3, 5, 1, 6, 5, 6, 1, 4, 3, 5, 3, 6, 4, 4, 2, 2, 1];
const SIZE = [1, .96, 1, .94, 1.04, 1, .97, .74, 1, .96, .98, 1, .94, 1.02, .96, .97, 1, .72, .96, 1.02, .98, 1, 1, 1];
const CLOTHES = ['5E7F3A 5A4230 3B2A1E', '7A4A7C 4E5A70 C9C9CF', '6B4A30 3A3A46 8A8A90', '1F6A6E 2E2E38 D8D8DC', 'E98A6B 3D3A5C 7B4A2E',
  '3F86D0 5B4636 1F1713', '8A2F45 39404F 5A3420', 'FFE27A 2E3A5C 3B2414', 'E9E2D0 2F4178 C07A2E', '2F5D9E 24406E 3B2A1E',
  '7A5238 3A3A46 2B1D16', '8C9A3F 6E5236 B9BCC8', '4B5D8C 2E2E38 D8D8DC', 'E5674A BFA77E 2B1D16', '5B3E6E 2E2E38 C9C9CF',
  'D94F8A 222233 B8323C', 'F4F0E6 8C8C94 6B4A34', '3A4FA0 2A2F4A 5A3420', '4E6E5A 3A3A46 8A8A90', '24222E 1A1A22 8A8A90',
  '2F5D9E 24406E 5A3420', 'E0447A 3E6FB0 3B2A1E', '3D9A8B 4A2A52 E0C27A', 'C9CEDD 46536E 3B2A1E'];
// four of the last guests carry nothing: the woman of the umbrella (in her yellow raincoat), the man who says nothing,
// the dancing teacher, and the other Moti, who dresses as this one does
export const PLAIN = { umbrella: [2, 1, 'E8B923 2E3A5C 2B1D16'], silent: [5, 1, '7C7872 4A4744 D8D8DC'], dance: [3, 1.02, 'C8385A 24222E 3B2414'], namesake: [6, .98, 'D8CFB8 3A4A66 6B4A30'] };
// Aunt Dina, who kisses (the voice law at a party): the same at every party
const AUNT = { outline: 2, size: 1.04, shirt: linear('C0306A'), trousers: linear('4A2A52'), hair: linear('BBB7C3') };

// hat: what a found guest of the first day holds (part 50 of npc_guests); held: the thing of a new one. Another guest of
// the same outline has neither
export function dress(i, name) {
  if (NAMED[name]) return { ...NAMED[name], outline: GUESTS.indexOf(name) + 1, hat: 1 };
  const k = NEW.indexOf(name) + 1, plain = PLAIN[name];
  if (k || plain) {
    const [shirt, trousers, hair] = (k ? CLOTHES[k - 1] : plain[2]).split(' ').map(linear);
    return { shirt, trousers, hair, outline: k ? BODY[k - 1] : plain[0], size: k ? SIZE[k - 1] : plain[1], ...(k ? { held: k } : {}) };
  }
  return { shirt: pick(SHIRTS, i * 5 + 3), trousers: pick(TROUSERS, i * 3 + 1), hair: pick(HAIR, i * 11 + 2), outline: 1 + ((i * 5 + 2) % 6) };
}

export const GARDEN = { x: 2, z: -85 };
// little groups that talk, clear of the table, the trees, the kennel and the way in; and clear of the surprise, where
// the camera looks from the south past your shoulder
const GROUPS = [[-4.4, -79.2], [6.4, -76.6], [-5.1, -86.6], [-1.6, -88.6], [9.8, -86.2], [11.2, -79.4], [-3.4, -93.4], [6.2, -93.2], [1.4, -96.6], [9.6, -92.4], [-6.6, -79.8], [4.6, -86.8], [-2.2, -82.4], [12, -90.4], [3.6, -90.6], [-7, -90.6]];
const face = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[1] - from[1])); // a heading: 0 is north

// everybody who is at the party, with a place in the garden. things: what the rules show at the seats (party:...)
// avoid: places that nobody stands on by themselves ([x, z]: the spots of the echoes)
export function crowd({ num = {}, guests = [], things = [], avoid = [] } = {}) {
  const out = [], seats = things.filter(t => t.id?.startsWith?.('party:'));
  seats.forEach((t, i) => {
    const name = t.id.startsWith('party:guest:') ? t.id.slice('party:guest:'.length) : null;
    out.push({ id: t.id, name, seat: true, ...(t.id === 'party:law:voice' ? AUNT : dress(i + 1, name)), x: t.at[0], z: t.at[1], yaw: face(t.at, [GARDEN.x, GARDEN.z]) });
  });
  for (const name of guests) if ((NAMED[name] || NEW.includes(name) || PLAIN[name]) && !out.some(g => g.name === name)) out.push({ id: `guest:${name}`, name, ...dress(out.length + 1, name), x: null });
  const all = Math.max(out.length, Math.min(42, num.guests ?? 8));
  let n = out.length, k = 0;
  const taken = (x, z) => out.some(g => g.x !== null && Math.hypot(g.x - x, g.z - z) < 1.1) || avoid.some(([u, v]) => Math.hypot(u - x, v - z) < 1.5);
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

// ---- what became of the quests and secrets: spots in the garden (story: outside.json 'echoes'; the rules tell them) ----
// helper...: who came to hold a cable in the blackout (island/hat.json; story-4, 6)
const KINDS = ['letter', 'queue', 'song', 'three', 'vera', 'zip', 'sunny', 'helperWardens', 'helperStrays', 'helperSocks', 'helperTirza', 'helperSmall', 'shula', 'bottle', 'fish', 'guests'];
// which thing stands at an echo: by what its id, or a flag it asks for, starts with
export const kindOf = e => KINDS.find(k => [e.id, ...[].concat(e.if?.flag ?? [])].some(s => s.startsWith(k))) ?? 'note';
const TOP = { letter: 1.75, queue: 1.3, song: 2.65, three: 1.2, vera: 1.1, zip: 1, sunny: 1.95, helperWardens: 1.35, helperStrays: .95, helperSocks: 1.05, helperTirza: 1, helperSmall: .75, shula: 1.55, bottle: 1.05, fish: 1.35, guests: 1.5, note: 1.35 }; // how high each thing is, m
// those of the garden that stand there now: not heard yet (the rules show them), or heard
export function echoSpots(echoes = [], things = [], flags = {}) {
  const open = new Set(things.map(t => t.id));
  return echoes.filter(e => e.at[1] < -71 && (open.has(`echo:${e.id}`) || flags[`echo_${e.id}`]))
    .map(e => ({ id: e.id, kind: kindOf(e), x: e.at[0], z: e.at[1], top: TOP[kindOf(e)], heard: Boolean(flags[`echo_${e.id}`]) }));
}

// ---- what the makers left on you (assets/chr_you.glb, extras.makers): a piece of the body for each part and maker. The
// file hides them all; the robot outside shows the ones you wear ----
export const PIECES = { 11: 'legs socks', 12: 'legs strays', 21: 'arms wardens', 22: 'arms socks', 31: 'heart strays', 32: 'heart wardens' };
export const piecesOf = (made = {}) => Object.entries(PIECES).map(([part, what]) => { const [of, by] = what.split(' '); return [Number(part), made[of] === by]; });

// each floor you practised on the treadmill takes a quarter of the wobble away (story-4, 5): 1 (none) → 0 (all four)
export const wobbleOf = (flags = {}) => 1 - ['floorRug', 'floorCable', 'floorStep', 'courseWalked'].filter(f => flags[f]).length / 4;

// is this beat of the show about that flag: a line that waits for it (story: outside.json)
export const told = (beat, flag) => [].concat(beat?.if?.flag ?? []).includes(flag);

// where the cake is, and whether it is in one piece: 'kitchen' on Roni's table, 'carried', 'table' in the garden
export function cake(cue, flags = {}, carried = false) {
  const p = progress(cue);
  if (p < progress('cake')) return { where: (cue === 'kitchen' || cue === 'carry') && carried ? 'carried' : 'kitchen', fallen: false };
  if (cue === 'cake' && carried) return { where: 'carried', fallen: false };
  return { where: 'table', fallen: Boolean(flags.cakeGone) };
}
