// The digital island: tables and sums, no engine (docs/plan-babylon-digital.md, 2.2 and 2.3).
// +X east, -Z north, Y up, metres. turn: radians, as rotation.y: a front (local +z) looks towards (sin turn, cos turn),
// local +x runs towards (cos turn, -sin turn).
//   TINT   { place: '#hex' }: the places in the order of uWays[] and of the strands
//   WAYS   { id: name, w: half the width, to: [place], way: [[x, z], …] }      PADS [[x, z, r]]: where ways cross
//   POSTS  { x, z, to }: stands on shown(x, z); its light has the colour of the place `to`
//   CHIPS  { x, z, w, d, h, turn, kind, to, y }: a chip (kind 0) or a heat sink (kind 1), w along its x and d along
//          its z. y: where the body sits (drawn: the highest ground under it + .16). h: how far it stands over y; you can
//          stand on y + h, never more than 1.2 m over the ground
//   TREES  { x, z, h, r, to }: a fibre tree on shown(x, z); h: the stem of 2.3 (3 to 4 m), r: the trunk, it stops your feet
//   CIRCLES { x, z, r }: the quests' circles, left free.   TOUR [[x, z], …]: the legs of main.js tour(), left free
import { heightAt, HOLLOW, sm } from './land.js';
import { CLOUD, FIREWALL, FLOCKS, LIBRARY, MOTI, PLATES, PLINTHS, PLOT, RONI, START, TRAIL } from './places.js';
import climb from '../game/data/climb.json' with { type: 'json' };
import items from '../game/data/items.json' with { type: 'json' };
import scenes from '../game/data/scenes.json' with { type: 'json' };

const TAU = Math.PI * 2;
// the same island every time
const dice = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// ---- the height that is drawn ----
export const STEP = 0.6; // m: the sheets of glass, cut at the old game's height lines
// the bay round Tirza: sand, no steps
export const beach = (x, z) => x >= 18 && x <= 56 && z < -60 && heightAt(x, z) < 3.6;
// what stands on the land stands on this; feet and solids keep heightAt. Never more than .3 m from it
export function shown(x, z) {
  const h = heightAt(x, z);
  if (beach(x, z)) return h;
  const s = (Math.floor(h / STEP + 1e-6) + 0.5) * STEP, d = Math.hypot(x - HOLLOW[0], z - HOLLOW[1]);
  if (d > 16) return s;
  const t = Math.min(1, Math.max(0, (d - 11) / 5)); // the floor of the hollow lies on a line: it keeps its height
  return 1.8 + (s - 1.8) * t * t * (3 - 2 * t);
}

// ---- the light-ways: lanes with bends of 45 degrees; a strand in each has the colour of the place it leads to ----
export const TINT = {
  moti: '#5CF2A5', library: '#A9C8FF', jetty: '#5FD4FF', roni: '#FF5C96', cloud: '#E6ECFF', market: '#FFB070',
  darkweb: '#9A6BFF', plates: '#8FF5E1',
};
export const WAYS = [
  { id: 'hill', w: 1.75, to: ['library', 'jetty', 'roni', 'moti', 'cloud'], way: [[0, 84], [0, 72], [6, 66], [6, 44], [-8, 30], [-8, 14]] },
  { id: 'high', w: 1.5, to: ['moti', 'cloud', 'market'], way: [[-8, 14], [40, 14], [50, 14]] },
  { id: 'west', w: 0.6, to: ['roni'], way: [[-8, 14], [-26, 14], [-42, 30], [-62, 30], [-70, 38], [-80, 38]] },
  { id: 'library', w: 0.6, to: ['library'], way: [[-8, 14], [-8, 2], [-46, -36], [-54, -36]] },
  { id: 'jetty', w: 0.6, to: ['jetty'], way: [[-8, 14], [0, 6], [0, -20], [16, -36], [16, -108]] },
  { id: 'cloud', w: 0.6, to: ['cloud'], way: [[50, 14], [62, 14], [88, -12], [88, -20]] },
  { id: 'market', w: 0.6, to: ['market'], way: [[50, 14], [50, 30], [80, 60], [80, 70], [92, 82]] },
  { id: 'dark', w: 0.6, to: ['darkweb'], way: [[0, 84], [0, 96], [12, 108], [12, 152]] },
  { id: 'plates', w: 0.6, to: ['plates'], way: [[0, 84], [-12, 84], [-38, 110], [-62, 110]] },
];
export const PADS = [[0, 84, 4.6], [-8, 14, 5.2], [50, 14, 3.6], [-54, -36, 3], [-80, 38, 3], [92, 82, 3], [16, -106, 2.6], [88, -20, 3]];

// the nearest point of a way: d metres from it, u metres beside it (left of its run is under 0), v metres along it
export function along(way, x, z) {
  let best = null, gone = 0;
  for (let i = 1; i < way.length; i++) {
    const [ax, az] = way[i - 1], [bx, bz] = way[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz);
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))), px = x - ax - dx * t, pz = z - az - dz * t, d = Math.hypot(px, pz);
    if (!best || d < best.d - 1e-9) best = { d, u: d * Math.sign(dx * pz - dz * px || 1), v: gone + l * t };
    gone += l;
  }
  return best;
}
// id: the place in WAYS of the nearest way (its number), -1 when none is nearer than most; d: metres to its middle
export function wayAt(x, z, most = 9) {
  let id = -1, d = most;
  for (let i = 0; i < WAYS.length; i++) {
    const a = along(WAYS[i].way, x, z);
    if (a.d < d) { d = a.d; id = i; }
  }
  return { id, d };
}

// where each place is, to choose among the strands of one way
const AT = {
  moti: [MOTI.x, MOTI.z], library: [LIBRARY.x, LIBRARY.z], jetty: [16, -108], roni: [RONI.x, RONI.z],
  cloud: [CLOUD.x, CLOUD.z], market: [PLOT.x, PLOT.z], darkweb: HOLLOW, plates: [PLATES[0].x, PLATES[0].z],
};
// the place whose way passes nearest (within 30 m), or null. Of several strands (and of ways that meet there) the one
// whose place lies nearest
export function leads([x, z]) {
  const far = WAYS.map(w => along(w.way, x, z).d), near = Math.min(...far);
  if (near > 30) return null;
  const to = WAYS.flatMap((w, i) => (far[i] <= near + 0.5 ? w.to : []));
  const d = p => Math.hypot(x - AT[p][0], z - AT[p][1]);
  return to.reduce((a, b) => (d(b) < d(a) ? b : a));
}

// ---- the meadows ----
// the great places and their grounds: no grass, no trees, no chips
const grounds = (x, z, pad = 0) => Math.hypot(x - MOTI.x, z + 6) < 27 + pad || Math.hypot(x - LIBRARY.x, z - LIBRARY.z) < 20 + pad
  || Math.hypot(x - FIREWALL.x, z - FIREWALL.z) < 30 + pad || Math.hypot(x - HOLLOW[0], z - HOLLOW[1]) < 36 + pad
  || Math.hypot(x - CLOUD.x, z - CLOUD.z) < 36 + pad || Math.hypot(x - PLATES[0].x, z - PLATES[0].z) < 26 + pad
  || (Math.abs(x - PLOT.x) < PLOT.side / 2 + pad && Math.abs(z - PLOT.z) < PLOT.side / 2 + pad);
// 0 to 1: how thick the fibres stand. Ways and pads are not taken out here
export function meadowAt(x, z) {
  if (heightAt(x, z) < 1.2 || beach(x, z) || grounds(x, z)) return 0;
  const v = Math.sin(x * 0.07 + 1) * Math.cos(z * 0.09) + Math.sin(x * 0.03 - z * 0.05);
  let m = sm(0.22, 0.42, v);
  for (const [fx, fz] of FLOCKS) m = Math.max(m, 1 - sm(7, 10, Math.hypot(x - fx, z - fz))); // grass under every flock
  return m;
}

// ---- what is left free ----
export const CIRCLES = [
  ...[climb, scenes].flatMap(book => Object.values(book.spots).map(s => ({ x: s.at[0], z: s.at[1], r: s.r }))),
  ...Object.values(items).filter(i => i.at).map(i => ({ x: i.at[0], z: i.at[1], r: 2.4 })),
];
// the long walk of the checks (main.js, tour)
export const TOUR = [[30, 35], [50, 3], [31, -14], [26, -60], [17, -100], [16, -112], [16, -103], [-20, -80], [-54, -36], [-62, -16], [-72, 12],
  [-80, 38], [-78, 66], [-70, 100], [-62, 112], [-40, 135], [-14, 147], [12, 152], [10, 120], [0, 84], [30, 35]];

const toLeg = (x, z, [ax, az], [bx, bz]) => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
};
// may a thing that reaches r round (x, z) stand there? On no circle, meadow of lights, way, pad, plinth or the tour
function open(x, z, r) {
  return CIRCLES.every(c => Math.hypot(x - c.x, z - c.z) - r >= c.r + 1)
    && FLOCKS.every(([fx, fz]) => Math.hypot(x - fx, z - fz) - r > 9)
    && WAYS.every(w => along(w.way, x, z).d - r > w.w + 0.15)
    && PADS.every(([px, pz, pr]) => Math.hypot(x - px, z - pz) - r > pr)
    && PLINTHS.every(p => Math.hypot(x - p.x, z - p.z) - r > 1.7)
    && TOUR.slice(1).every((p, i) => toLeg(x, z, TOUR[i], p) - r > 0.8)
    && Math.hypot(x - START.x, z - START.z) - r > 5.2;
}
// the first race runs down the trail of lights (world/places.js, TRAIL), and a hand that is not careful strays from it:
// from where it leaves the hill no chip or tree stands within 9 m of it
const RACED = TRAIL.slice(5);
const raced = (x, z, r) => RACED.slice(1).some((p, i) => toLeg(x, z, RACED[i], p) - r < 9);
// (x, z) if ok, else the nearest place beside it that is, no farther than `most`
function settle(x, z, ok, most = 14) {
  for (let far = 0; far <= most; far += 0.5) {
    for (let i = 0, n = far ? Math.ceil(far * 4) : 1; i < n; i++) {
      const px = x + Math.cos(i / n * TAU) * far, pz = z + Math.sin(i / n * TAU) * far;
      if (ok(px, pz)) return [px, pz];
    }
  }
  return null;
}
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

// ---- chips and heat sinks: low enough to hop on ----
export const CHIPS = [];
{
  const rnd = dice(19);
  const SPOTS = [[18, 64, 1], [-4.5, 62.5, 0], [-3.4, 41, 0], [13, 38, 1], [-15.5, 21, 0], [2, 24, 1], [22, 19.5, 0], [31, 8, 1], [-22, 8, 1], [-33, 27, 0],
    [-4, -9, 0], [6, -22, 1], [-25, -9, 0], [-41, -24, 1], [66, 20, 0], [73, -4, 1], [57.5, 32, 0], [68, 57, 1], [13, -55, 0], [23.5, -68, 1], [-27, 92, 0], [-52, 26, 0]];
  for (const [sx, sz, kind] of SPOTS) {
    const w = 2.1 + 1.7 * rnd(), d = 1.4 + 0.9 * rnd(), h = kind ? 0.8 + 0.22 * rnd() : 0.5 + 0.3 * rnd(), turn = Math.round(rnd() * 4) * Math.PI / 4;
    const r = Math.hypot(w, d + 0.5) / 2, c = Math.cos(turn), s = Math.sin(turn);
    // the drawn ground under it
    const under = (x, z) => [-0.5, -0.25, 0, 0.25, 0.5].flatMap(u => [-0.5, 0, 0.5].map(v => shown(x + u * w * c + v * d * s, z - u * w * s + v * d * c)));
    const may = (x, z) => heightAt(x, z) > 1.2 && !beach(x, z) && !grounds(x, z) && open(x, z, r) && !raced(x, z, r)
      && CHIPS.every(o => Math.hypot(x - o.x, z - o.z) > r + Math.hypot(o.w, o.d + 0.5) / 2 + 1.6);
    // on one sheet of glass if there is room for that close by, so that it stands no higher than it is; else over the step
    const at = settle(sx, sz, (x, z) => may(x, z) && Math.max(...under(x, z)) - Math.min(...under(x, z)) < 0.01, 2.5) ?? settle(sx, sz, may);
    if (!at) continue;
    const [x, z] = at;
    CHIPS.push({ x, z, w, d, h, turn, kind, to: pick(WAYS[wayAt(x, z, 1e3).id].to, rnd), y: Math.max(...under(x, z)) + 0.16 });
  }
}

// ---- trees like the lamps of glass fibre: groves and single ones; six flank the first view ----
export const TREES = [];
{
  const rnd = dice(23), hue = dice(31);
  const GROVES = [[-13, 55, 3], [16.5, 50, 3], [-19, 25, 3], [3, 7, 2], [-27, 5, 3], [26, 24, 2], [-44, 20, 3], [-31, -14, 3], [-58, -24, 3], [-47, -46, 3],
    [24, -16, 2], [2, -60, 3], [26, -46, 2], [70, 9, 2], [77, -14, 2], [35, 47, 3], [-36, 58, 3], [-52, 46, 2], [60, 45, 2], [-14, -66, 2], [-9.5, 97, 2],
    [22, 96, 2], [-34, 82, 2], [38, 74, 3]];
  const SINGLE = [[-13.6, 76.5, 3.9], [-17.6, 79.5, 3.1], [14.8, 74.5, 3.7], [18.6, 77.6, 4], [21.5, 72.5, 3], [-20.5, 74, 3.6]];
  const spots = [];
  for (const [gx, gz, n] of GROVES) {
    for (let i = 0; i < n; i++) {
      const x = gx + (rnd() - 0.5) * 8, z = gz + (rnd() - 0.5) * 8;
      if (heightAt(x, z) < 1 || wayAt(x, z, 9).d < 2.6 || Math.hypot(x - MOTI.x, z + 6) < 21) continue;
      spots.push([x, z, 3 + rnd()]);
    }
  }
  spots.push(...SINGLE);
  const R = 0.25;
  for (const [sx, sz, h] of spots) {
    const at = settle(sx, sz, (x, z) => heightAt(x, z) > 1.2 && !beach(x, z) && !grounds(x, z, -6) && wayAt(x, z, 9).d >= 2.6 && open(x, z, R) && !raced(x, z, R)
      && CHIPS.every(c => Math.hypot(x - c.x, z - c.z) > Math.hypot(c.w, c.d) / 2 + 1.4)
      && TREES.every(t => Math.hypot(x - t.x, z - t.z) > 2.2));
    if (!at) continue;
    const [x, z] = at, near = wayAt(x, z, 40).id;
    TREES.push({ x, z, h, r: R, to: near < 0 ? 'plates' : pick(WAYS[near].to, hue) });
  }
}

// ---- posts along the ways, every 8.5 m, on one side and then the other ----
export const POSTS = [];
for (const { w, to, way } of WAYS) {
  let gone = 5, side = 1, n = 0;
  for (let i = 1; i < way.length; i++) {
    const [ax, az] = way[i - 1], [bx, bz] = way[i], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
    for (; gone < l; gone += 8.5) {
      side = -side;
      const x = ax + dx * gone + dz * side * (w + 0.75), z = az + dz * gone - dx * side * (w + 0.75), place = to[n++ % to.length];
      if (heightAt(x, z) < 0.5 || PADS.some(p => Math.hypot(x - p[0], z - p[1]) < p[2] + 1) || wayAt(x, z, 2).d < 1.25) continue;
      if (!open(x, z, 0.25) || (Math.abs(x - PLOT.x) < PLOT.side / 2 && Math.abs(z - PLOT.z) < PLOT.side / 2)) continue;
      if (CHIPS.some(c => Math.hypot(x - c.x, z - c.z) < Math.hypot(c.w, c.d) / 2 + 0.6) || TREES.some(t => Math.hypot(x - t.x, z - t.z) < 1.2)) continue;
      POSTS.push({ x, z, to: place });
    }
    gone -= l;
  }
}
