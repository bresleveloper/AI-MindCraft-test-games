// The big island as tables (architecture.md, section 6; bible.md, section 12). LAND's file, pure: the land, the worker, the
// feet, the ways and test/island.test.js read it. +X east, -Z north, Y up, metres. The Window stands in the south, the
// Door in the north. A height that a flat holds is (k + .5) * .6, so that its sheet shows exactly there.

export const PLACES = { // id: [x, z]
  sill: [0, 540], switchboard: [0, 250], checkpoint: [-350, 30], feed: [350, 30], underside: [0, -300], bench: [0, -20],
  lag: [-350, -340], links: [350, -340], cache: [-340, 370], forum: [340, 370], door: [0, -560],
};
export const TINT = { // id: '#hex', in the order of the places: uWays[] and the strands of the ways
  sill: '#FFD0A0', switchboard: '#5FD4FF', checkpoint: '#E6ECFF', feed: '#FFB0D0', underside: '#9A6BFF', bench: '#FFB84D',
  lag: '#8FF5E1', links: '#A9C8FF', cache: '#5CF2A5', forum: '#FFB070', door: '#FFE9BC',
};

export const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const D = (x, z) => Math.sqrt(x * x + z * z);

// metres inland from the water line, negative out at sea (the shader has the same numbers: isle/ground.js)
export function coast(x, z) {
  const a = Math.atan2(z, x);
  return 648 + 22 * Math.sin(2 * a + 1) + 12 * Math.sin(5 * a) + 7 * Math.sin(9 * a + 2) - D(x, z);
}

// the ledge of the Sill: a slab of dark glass 20 m up (half its width, its north edge, its back, how round its corners),
// and from the middle of its north edge a broad way down (half its width, where it meets the land)
export const LEDGE = { x: 92, z0: 490, z1: 618, r: 14, y: 20.1, ramp: 34, foot: 438 };
// the longest stairs in the world, and the level top under the Door. x: half the stair's width; z0, z1: its foot and its
// head; base, top: its heights there; door: the foot of the Door (z -560). ridge, off: the top and its sides reach |x|
export const STAIR = { x: 48, z0: -395, z1: -505, steps: 26, base: 4.5, top: 58.5, door: 60.3, ridge: 115, off: 250 };

// hills [x, z, radius, height]. None stands in the way from the Sill to the Door and the giant (the bible: at most 34 m
// within 20 m of the middle line at the Switchboard, 43 within 40 at the bench, 52 within 65 at the Underside)
export const HILLS = [
  // the west
  [-560, 190, 130, 40], [-560, -170, 130, 50], [-470, -60, 90, 28], [-430, 230, 90, 22], [-480, 320, 80, 18], [-440, -180, 80, 22],
  [-225, 165, 110, 24], [-205, -150, 112, 34], [-185, 400, 90, 24], [-190, -470, 130, 30], [-280, -520, 80, 20],
  [-130, 330, 50, 10], [-120, 40, 80, 16], [-105, 130, 60, 9], [-250, -220, 60, 14], [-205, 250, 50, 10],
  // the east
  [570, 215, 140, 44], [575, -120, 140, 49], [480, -230, 80, 30], [430, 230, 90, 22], [480, 330, 80, 18], [470, -430, 90, 24],
  [235, 185, 108, 26], [225, -165, 118, 36], [190, 415, 92, 26], [200, -480, 130, 34], [290, -520, 80, 20],
  [130, 320, 50, 10], [120, 60, 70, 14], [110, 140, 55, 8], [210, 250, 50, 10],
  // the walls of the Underside's gorge
  [-148, -228, 74, 20], [-166, -342, 86, 26], [150, -236, 72, 22], [160, -354, 84, 27],
  // low swells in the middle: you go over them, and you see over them
  [0, 110, 72, 6], [-52, -150, 58, 8], [58, -112, 52, 7], [46, 392, 60, 5], [-44, 420, 44, 4],
];

// flats [x, z, flat radius, blend radius, height]: each place on its own level. The last is the hill of the bench
export const FLATS = [
  [0, 250, 84, 130, 6.3], [-350, 30, 100, 150, 9.3], [350, 30, 92, 140, 8.7], [0, -300, 74, 112, 3.3],
  [-350, -340, 96, 140, 2.7], [350, -340, 62, 110, 14.1], [-340, 370, 84, 130, 1.5], [340, 370, 88, 140, 9.3],
  [0, -20, 34, 140, 35.1],
];

// still water, under the sea's surface [x, z, radius, how deep]: the lake of the Cache and the two slow pools of the Lag
export const LAKES = [[-352, 408, 34, .45], [-344, -352, 10, .45], [-386, -318, 10, .45]];
// the swamp of the Lag: shallow pools round its middle. The ways stay dry, and so does where somebody stands (DRY)
export const SWAMP = { x: -350, z: -340, r: 100, depth: .3 };
export const DRY = [[-350, -340], [-318, -322], [-366, -310], [-428, -292], [-404, -384], [-282, -404], [-260, -230]];
// the gaps of Dead Links, which its cables cross: [ax, az, bx, bz, half width]
export const GAPS = [[306, -388, 354, -354, 7], [378, -344, 401, -293, 7]];

// the ways { w: half the width, to: [place], way: [[x, z], …] } and the pads [x, z, radius] where they bend and end. No
// cell of 8 m has more than four pads (the land's shader looks up no more)
export const WAYS = [], PADS = [];
{
  const way = (w, to, ...points) => { WAYS.push({ w, to: to.split(' '), way: points }); for (const p of points.slice(1, -1)) PADS.push([...p, 3]); };
  // between the places
  way(1.75, 'switchboard checkpoint feed bench', [0, 540], [0, 440], [0, 250]);
  way(.6, 'bench', [0, 250], [0, 150], [14, 136], [14, 56], [0, 42], [0, -20]);
  way(.6, 'underside', [0, -20], [0, -64], [-16, -80], [-16, -204], [0, -220], [0, -300]);
  way(.6, 'door', [0, -300], [0, -395], [0, -505], [0, -546]);
  way(.6, 'bench', [-350, 30], [-250, 30], [-200, -20], [0, -20]);
  way(.6, 'bench', [350, 30], [250, 30], [200, -20], [0, -20]);
  way(.6, 'lag', [-350, 30], [-350, -90], [-384, -124], [-384, -250], [-350, -284], [-350, -340]);
  way(.6, 'cache', [-350, 30], [-350, 150], [-318, 182], [-318, 300], [-340, 322], [-340, 370]);
  way(.6, 'links', [350, 30], [350, -80], [384, -114], [384, -244], [352, -276], [350, -340]);
  way(.6, 'forum', [350, 30], [350, 152], [332, 170], [332, 306], [340, 314], [340, 370]);
  way(.6, 'switchboard', [-340, 370], [-300, 330], [-80, 330], [0, 250]);
  way(.6, 'switchboard', [340, 370], [300, 330], [80, 330], [0, 250]);
  way(.6, 'underside', [-350, -340], [-300, -340], [-260, -300], [0, -300]);
  way(.6, 'underside', [350, -340], [300, -340], [260, -300], [0, -300]);
  way(.6, 'sill', [-340, 370], [-300, 370], [-230, 440], [-60, 440], [0, 440]);
  way(.6, 'sill', [340, 370], [300, 370], [230, 440], [60, 440], [0, 440]);
  way(.6, 'door', [-350, -340], [-330, -440], [-250, -500], [-130, -546], [0, -546]);
  way(.6, 'door', [350, -340], [368, -354], [368, -430], [330, -470], [250, -500], [130, -546], [0, -546]);
  // short ones, from a place to somebody or something in it, ending in a pad
  const spur = (place, ...points) => { way(.6, place, PLACES[place], ...points); PADS.push([...points.at(-1), 2.6]); };
  spur('sill', [0, 572]);
  spur('sill', [20, 540], [44, 520]);
  spur('switchboard', [-70, 250]);
  spur('switchboard', [70, 250]);
  spur('checkpoint', [-330, 40]);
  spur('checkpoint', [-312, -8], [-312, -34]);
  spur('feed', [335, 40]);
  spur('feed', [388, 20], [402, 20]);
  spur('underside', [20, -285]);
  spur('underside', [-34, -258]);
  spur('bench', [-20, 2], [-38, 24]);
  spur('bench', [18, -20], [36, -38]);
  spur('lag', [-318, -322]);
  spur('lag', [-392, -298], [-428, -292]);
  spur('links', [352, -322]);
  spur('cache', [-300, 410]);
  spur('cache', [-412, 372]);
  spur('forum', [352, 384]);
  spur('forum', [300, 420]);
  for (const id in PLACES) if (id !== 'door') PADS.push([...PLACES[id], 4.8]);
  PADS.push([0, -546, 4.8], [18, -530, 2.6]);
}

// ---- turf (bible, 8; plan, M2-4): whose ground it is. Drawn by isle/view/turf.js and land.js; also for the round map,
// who watches where and the radio: turfOf, turfAt ----
export const GANGS = ['wardens', 'strays', 'socks']; // on the card they are 1, 2 and 3
// their lines (art direction, 4 and 5): white right angles, lime cracks, white rings with a pink dot
export const TURF_INK = { wardens: '#EAF1FF', strays: '#B8F53C', socks: '#EAF1FF', dot: '#FF77C4' };
export const CORNER = 9; // m: how round the corners of a ground are

const toBench = (x, z) => Math.round(Math.atan2(x - PLACES.bench[0], PLACES.bench[1] - z) * 180 / Math.PI); // degrees from north
// { of, x, z, r: half its width, turn: degrees clockwise from north }. A gang's own ground never changes hands
// bare: [x0, z0, x1, z1] with a floor of its own, where no pattern is drawn (DRESS's exam floor, ruled every 6 m)
export const HOMES = [
  { of: 'wardens', x: -350, z: 30, r: 58, turn: 0, bare: [-371, 27, -335, 57] }, // the Checkpoint
  { of: 'strays', x: 0, z: -300, r: 46, turn: 0 },   // the Underside
  { of: 'socks', x: 350, z: 30, r: 54, turn: 0 },    // the Feed
];
// nine blocks in a ring round the bench's hill, three on each border: { id, x, z, r, turn, between: [the two
// neighbours], holder: the first of them, who has it while they are even }. The ids and the order of a border's two are
// the rules' (game/ladder.js, turf)
export const BLOCKS = [ // clockwise from north
  ['strays-socks-1', 58, -178], ['strays-socks-2', 142, -82], ['strays-socks-3', 176, -16],
  ['socks-wardens-1', 112, 118], ['socks-wardens-2', 0, 160], ['socks-wardens-3', -114, 116],
  ['wardens-strays-1', -178, -14], ['wardens-strays-2', -139, -76], ['wardens-strays-3', -50, -156],
].map(([id, x, z]) => {
  const between = id.split('-').slice(0, 2);
  return { id, x, z, r: 28, turn: toBench(x, z), between, holder: between[0] };
});

// metres outside a ground (a square with round corners, turned); negative: inside it
export function turfOut({ x, z, r, turn }, px, pz) {
  const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), dx = px - x, dz = pz - z;
  const qx = Math.abs(dx * c + dz * s) - (r - CORNER), qz = Math.abs(dz * c - dx * s) - (r - CORNER);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - CORNER;
}
// who holds each of BLOCKS, from what the gangs think of you ({ wardens, strays, socks }: state.num): the stronger of its
// two neighbours, the first of them while they are even
export const turfOf = (num = {}) => BLOCKS.map(({ between: [a, b] }) => ((num[b] ?? 0) > (num[a] ?? 0) ? b : a));
// whose ground (x, z) is: 'wardens', 'strays', 'socks' or null
export function turfAt(x, z, num) {
  const home = HOMES.find(h => turfOut(h, x, z) <= 0);
  if (home) return home.of;
  const i = BLOCKS.findIndex(b => turfOut(b, x, z) <= 0);
  return i < 0 ? null : turfOf(num)[i];
}

// the long walk of the checks: through all places (the Door at its own spot, in front of the Door)
export const LOOP = ['sill', 'switchboard', 'checkpoint', 'lag', 'underside', 'links', 'feed', 'bench', 'cache', 'switchboard', 'forum', 'feed', 'underside', 'door'];

// where the camera of the shows stands (move/follow.js, look; art direction, section 8). fov: up and down, degrees
export const LOOKS = {
  island: { from: [0, 27, 532], to: [0, 25, 512], fov: 58 },
  giant: { from: [0, 27, 546], to: [0, 40, -14], fov: 27 },
  door: { from: [0, 27, 546], to: [0, 106, -560], fov: 14 },
  window: { from: [0, 21.3, 508], to: [0, 28.8, 524], fov: 58 },
  whole: { from: [-96, 74, 290], to: [0, 124, 612], fov: 50 },
  // Shula's screen over the bench, while she talks (game/isle.js): the screen stands high over you, and from behind you the
  // camera would look up past it (the bench stands 12 m north of its place's middle: isle/places/bench.js)
  bench: { from: [15, 47.5, -17], to: [9, 44.8, -36], fov: 46 },
  // the cards at the Door (game/isle.js): from behind you it is only daylight, so it is seen from the head of the stair,
  // whole: both sides, the drum, the slats and you small at its foot
  atDoor: { from: [30, 68, -412], to: [6, 125, -560], fov: 64 },
};
