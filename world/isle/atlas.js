// The big island as plain data: what never moves on its maps, the `atlas` of the service `chart`
// (docs/visual-comm/plan-b.md, 3.3 and 3.9). What the big map (screens/today/hud/map.js) once read straight from the island's files is read here.
// Pure: no page, no engine, and no ground laid (a screen may ask before the world is up).
import { BLOCKS, CORNER, HOMES, PLACES, TINT, turfOut } from './map.js';
import { NAMES } from './say.js';
import { PLACE_FILES } from './solids.js';
import { PORTS, TUNNELS } from './things.js';

export { PLACES, BLOCKS, PORTS };
export const DISTRICTS = { checkpoint: 'wardens', feed: 'socks', underside: 'strays' }; // whose district it is
export const PLACE_TINT = { ...TINT, bench: '#FFE3AE', checkpoint: '#EEF2FF', feed: '#FF9BD6', underside: '#B8F53C' }; // on a map
// how far a Warden's eye or clerk sees and how wide, where its post does not say: as KINDS in cast/watch.js, which
// cannot be loaded without a ground
const EYES = { eye: { half: .45, range: 15 }, clerk: { half: .45, range: 12 } };
const WHOLE = 690; // m each way round the middle: what a map of the whole island shows

// the ground that (x, z) lies on, the one that it lies deepest in if two overlap
export function blockAt(blocks, x, z) {
  let best = null, deep = 0;
  for (const b of blocks) {
    const out = turfOut({ turn: 0, ...b }, x, z);
    if (out <= deep) [best, deep] = [b, out];
  }
  return best;
}
// the name of the place you are at, or null: the districts are wide, the rest are spots
const widthOf = id => (DISTRICTS[id] ? 90 : 45);
export function placeAt(x, z) {
  for (const [id, [px, pz]] of Object.entries(PLACES)) if (Math.hypot(x - px, z - pz) <= widthOf(id)) return id;
  return null;
}

const piece = (files, key) => Object.values(files).flatMap(place => place[key] ?? []);
// BADGE: every eye and clerk of the Wardens on their own ground, as far and as wide as it sees
export const wardenEyes = (files = PLACE_FILES) => piece(files, 'POSTS')
  .filter(q => q.by === 'wardens' && (q.kind === 'eye' || q.kind === 'clerk') && !q.beyond)
  .map(q => ({ id: q.id, kind: q.kind, x: q.x, z: q.z, path: q.path, r: q.r ?? EYES[q.kind].range, half: q.half ?? EYES[q.kind].half, yaw: (q.yaw ?? Math.PI) + (q.turn?.[0] ?? 0) }));
// TUNNELS: the holes in pairs, numbered: [{ n, a: [x, z], b: [x, z] }]
export function holePairs(files = PLACE_FILES) {
  const pairs = new Map();
  for (const t of piece(files, 'TOYS')) if (t.kind === 'hole') {
    const key = t.id.replace(/[12]$/, '');
    pairs.set(key, [...(pairs.get(key) ?? []), [t.x, t.z]]);
  }
  return [...pairs.values()].filter(ends => ends.length === 2).map(([a, b], i) => ({ n: i + 1, a, b }));
}
// EXPRESS: the lanes, from where you step on to where they set you down (yaw is a heading: 0 is north)
export const lanes = (files = PLACE_FILES) => piece(files, 'TOYS').filter(t => t.kind === 'lane').map(t => {
  const dx = -Math.sin(t.yaw) * t.length / 2, dz = -Math.cos(t.yaw) * t.length / 2;
  return { a: [t.x - dx, t.z - dz], b: [t.x + dx, t.z + dz], width: t.width };
});

// every hole, also the six that are there only while the Strays are your friends (isle/things.js, openTunnels puts them
// among the Underside's toys): a map draws them only then
const withTunnels = files => ({ ...files, underside: { ...files.underside, TOYS: [...new Set([...(files.underside?.TOYS ?? []), ...TUNNELS])] } });

// { span: [x, z, r], places, meadows, ports, blocks, eyes, holes, lanes }, made when it is first asked for
export function atlas(files = PLACE_FILES) {
  return {
    span: [0, 0, WHOLE],
    places: Object.entries(PLACES).map(([id, at]) => ({ id, name: NAMES[id], at, tint: PLACE_TINT[id], wide: widthOf(id) })),
    meadows: [],
    ports: PORTS.map(({ id, x, z, name }) => ({ id, name, at: [x, z] })),
    // a gang's own ground never changes hands; the blocks round the bench do (their holder here: while the two are even)
    blocks: [
      ...HOMES.map(h => ({ id: `home-${h.of}`, x: h.x, z: h.z, r: h.r, turn: h.turn, corner: CORNER, holder: h.of })),
      ...BLOCKS.map(({ id, x, z, r, turn, holder }) => ({ id, x, z, r, turn, corner: CORNER, holder })),
    ],
    eyes: wardenEyes(files),
    holes: holePairs(withTunnels(files)),
    lanes: lanes(files),
  };
}
