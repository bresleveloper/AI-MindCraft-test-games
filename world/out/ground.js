// The ground of the world outside: the garage, the lane, number 62's kitchen and garden, as the sets of art-src\world\
// are built. OUT's file. x is east, z is south (north is -z), metres. No engine, no page (the tests read it too); only
// in a page the feet and the camera of main.js are tuned for a man-sized robot that walks.
import { createShapes } from '../world/shapes.js';
import { TUNE } from '../tune.js';
import { way } from './ways.js';

export const START = { x: 0, z: 8.2, heading: 0 }; // on the wake plate, facing the roller door

// where the story goes: inside the circles that game/data/outside.json draws, and free to stand on (test/out.test.js)
export const SPOTS = {
  start: START,
  threshold: { x: 0, z: -4, heading: 0 },
  lane: { x: 0, z: -20, heading: 0 },
  kitchen: { x: 8, z: -64.5, heading: 0 },
  gate62: { x: -9.4, z: -70.2, heading: 0 },
  garden: { x: 2, z: -84, heading: 0 },
  photoSpot: { x: 0, z: -92, heading: 0 },
};

const floor = () => 0;
const shapes = createShapes({ heightAt: floor });

// whoever stands at the party (view.js says who): a soft push round each, so that you do not walk through them
const ROUND = .6;
let people = [];
export function stand(list) { people = list; }
function softly(out) {
  for (const q of people) {
    const dx = out.x - q.x, dz = out.z - q.z, d = Math.hypot(dx, dz);
    if (d >= ROUND || d < 1e-4) continue;
    const by = (ROUND - d) * .35;
    out.x += (dx / d) * by;
    out.z += (dz / d) * by;
  }
  return out;
}

// a box by its edges; a floor to stand on (the camera passes), and a wall
const box = (id, x0, x1, z0, z1, top, more = {}) => ({ id, x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, bottom: -1, top, stand: false, ...more });
const ground = (id, x0, x1, z0, z1, top) => box(id, x0, x1, z0, z1, top, { stand: true, cam: false });
const post = (id, x, z, r, top, more = {}) => ({ id, x, z, r, bottom: -1, top, stand: false, ...more });
const unseen = { cam: false }; // an edge of the play that nobody sees

const FLOORS = [
  ground('garage', -3.35, 3.35, -.15, 15.85, .02),
  ground('pave-w', -3.8, -2.3, -57, 0, .09), ground('pave-e', 2.3, 3.8, -57, 0, .09),
  ground('terrace', 3.8, 12.2, -62, -57, .10),
  ground('side-pave', -10.1, -8.3, -80.2, -61.2, .09),
  ground('front-pave', -8.3, 3.8, -62, -61.2, .09),
  ground('step', 3.4, 3.8, -70, -63, .09),
  ground('kitchen-floor', 3.8, 12.2, -70.4, -62, .12),
  ground('lawn', -8.15, 16, -98.2, -62.2, .06),
];

const GARAGE = [
  box('gar-w', -3.65, -3.35, -.15, 16.15, 3.9), box('gar-e', 3.35, 3.65, -.15, 16.15, 3.9), box('gar-back', -3.65, 3.65, 15.85, 16.15, 3.9),
  box('front-w', -3.65, -1.6, -.15, .15, 3.9), box('front-e', 1.6, 3.65, -.15, .15, 3.9),
  box('lintel', -1.6, 1.6, -.15, .15, 3.9, { bottom: 2.95 }),
  box('gar-roof', -3.5, 3.5, 0, 16, 4.2, { bottom: 3.75 }),
  box('door', -1.6, 1.6, .1, .35, 2.95, { bottom: 0 }), // opens (openUp) when it has rolled up
  box('bench', -3.35, -2.4, 7.4, 11, 1, { cam: false }), box('shelves', 2.75, 3.35, 8.6, 12.2, 2.2),
  box('toolbox', 1.94, 2.66, 7.8, 8.2, .6, { cam: false }), post('stool', -1.7, 8.3, .22, .6, { cam: false }),
  box('parcels', 2.1, 2.95, 4.7, 6.7, 1.1, { cam: false }), box('parcel-back', -3.25, -2.35, 13.15, 14.05, .9, { cam: false }),
  post('tyres', -2.75, 2.3, .42, .8, { cam: false }), post('pot-door', -2.55, -.62, .22, .6, { cam: false }),
];

const LANE = [
  box('lane-w', -4.55, -4.3, -57, .2, 3, unseen), box('lane-e', 4.3, 4.55, -57, .2, 3, unseen),
  box('side-w', -4.55, -3.6, -.15, .2, 3, unseen), box('side-e', 3.6, 4.55, -.15, .2, 3, unseen),
  box('bicycle', 3.3, 3.8, -20.9, -19.1, 1, { cam: false }), post('letterbox', -2.92, -47, .2, 1.4, { cam: false }),
  post('flour', -3.45, -25.3, .3, .6, { cam: false }),
  // the end of the lane: the cross street, the side street to the gate, number 62
  box('cross-s', -13.2, -4.3, -57, -56.6, 2, unseen), box('terrace-s', 4.3, 12.6, -57, -56.6, 2, unseen),
  box('terrace-e', 12.3, 12.6, -62, -56.6, 2, unseen),
  box('far-w', -13.2, -12.9, -80.4, -56.6, 1.1), box('far-end', -13.2, -8.3, -80.5, -80.2, 1.6),
  box('wall62', -8.45, 3.6, -62.13, -61.87, .98, { cam: false }),
  box('gw-1', -8.45, -8.15, -68.85, -62, 1, { cam: false }), box('gw-2', -8.45, -8.15, -80.2, -71.55, 1, { cam: false }),
];

const KITCHEN = [
  box('k-south-w', 3.8, 5.95, -62.25, -61.95, 1.05, { cam: false }), box('k-south-e', 10.05, 12.3, -62.25, -61.95, 1.05, { cam: false }),
  box('k-north', 3.8, 12.3, -70.65, -70.35, 3), box('k-east', 12.2, 12.45, -70.65, -62, 3),
  post('k-post-s', 3.9, -62.15, .12, 3), post('k-post-n', 3.9, -70.45, .12, 3),
  box('herbs', 3.81, 4.15, -70.3, -68.3, .6, { cam: false }), box('counter', 5.6, 9.4, -70.4, -69.75, 1, { cam: false }),
  box('fridge', 11.5, 12.2, -69.65, -68.75, 2), box('stove', 11.54, 12.2, -67.6, -66.7, 1, { cam: false }),
  box('k-table', 7.3, 9.1, -67.15, -66.05, .9, { cam: false }),
  post('k-chair-w', 6.85, -66.75, .24, .9, { cam: false }), post('k-chair-n', 8.55, -67.72, .24, .9, { cam: false }),
];

const GARDEN = [
  box('hedge-n', -8.6, 16.6, -99.3, -98.2, 1.5, { cam: false }), box('hedge-e', 16, 16.6, -98.2, -85.6, 1.5, { cam: false }),
  box('house', 13.4, 18.4, -84.4, -72.8, 4), box('lawn-e', 16, 16.4, -72.8, -61.9, 1.2, { cam: false }),
  box('lawn-s', 12.3, 16.4, -62.2, -61.9, 1.2, { cam: false }), box('stones-w', -8.6, -8.3, -98.2, -80.5, .9, { cam: false }),
  box('table', 3.7, 8.3, -82.65, -81.35, .9, { cam: false }),
  ...[4.05, 4.85, 7.2, 7.95].flatMap((x, i) => [post(`chair-s${i}`, x, -80.95, .26, .9, { cam: false }), post(`chair-n${i}`, x, -83.05, .26, .9, { cam: false })]),
  post('chair-end', 2.6, -81.9, .26, .9, { cam: false }),
  post('lemon-tree', 8.6, -89.2, .4, 4, { cam: false }), post('big-tree', -6.3, -94.6, .5, 4, { cam: false }),
  ...[[-6.4, -76, .9], [-6.6, -83.6, 1], [-4.6, -97, .85], [5.4, -96.8, .95], [12.3, -87.6, .9], [11.2, -71.9, .7], [-6.9, -65.2, .7], [13.9, -96.4, 1.05]]
    .map(([x, z, r], i) => post(`bush${i}`, x, z, r, 1.3, { cam: false })),
  ...[[-6.9, -73.2], [-2.3, -76.3], [11.6, -76.2], [-7.2, -89.4], [-2.9, -97.2], [11.4, -93.8], [-4.6, -84], [11.5, -82.4], [-2.1, -96.3], [2.1, -96.3], [14.17, -86.6], [14.17, -93]]
    .map(([x, z], i) => post(`pole${i}`, x, z, .12, 3.2, { cam: false })),
  box('kennel', 10.35, 11.65, -96, -94.8, .9, { cam: false }), box('sign', -2.65, -1.95, -78.7, -78.5, .8, { cam: false }),
];

shapes.add([...FLOORS, ...GARAGE, ...LANE, ...KITCHEN, ...GARDEN]);

export default {
  heightAt: floor,
  shown: floor,
  coast: () => 1000, // no sea here
  slopeAt: () => 0,
  floorAt: shapes.floorAt,
  ceilingAt: shapes.ceilingAt,
  pushOut: (...at) => softly(shapes.pushOut(...at)),
  clear: shapes.clear,
  blocked: shapes.blocked,
  crowded: shapes.crowded,
  inside: shapes.inside,
  addSolids: shapes.add,
  openUp: shapes.openUp,
  way,
  START,
  SPOTS,
  // main.js plays a place's music by its name (music.js): Moti's tune in the garden, roaming on the way
  ARRIVE: [{ id: 'sill', x: 2, z: -84, r: 16, name: 'THE GARDEN' }],
  TOUCH: { arrive: [], boat: null, jetty: null, ramp: null, keys: [], sparks: [], bell: null, doors: {}, places: [], firewall: null },
  LOOK: {
    tints: {},
    window: { x: 0, y: 0, z: -100000, w: 0, h: 0, frame: false },
    dark: [],
    sun: { from: 237, up: 25.5 }, // the low golden sun of the garden; out/view.js turns it for the rain and the dusk
    follow: false,
    shore: { middle: [0, 0], glsl: 'float coast(vec2 p){ return 1000.; }' },
    panes: null,
    meadows: [],
    pools: { size: 100, at: [0, 0], px: 64, ways: [], spots: [] },
    tour: [],
    shots: {},
  },
};

// in the page only: the feet of a robot that has just learned to walk, and a camera close behind it and low
if (typeof document !== 'undefined') {
  Object.assign(TUNE, {
    run: 2.5, sprint: 3.7, sprintAfter: 2.2, maxSpeed: 4.6, accel: 9, brake: 14, turnDamp: 9, jumpSpeed: 3.4,
    camDist: 6.2, camMin: 3.6, camMax: 10, camUp: 1.45, camPitch: 11, camPitchMin: 1, camPitchMax: 40,
    fovSlow: 48, fovFast: 52, swing: 1.1, idleAfter: 1e9, idleSpin: 0, camSide: 9, camVert: 6,
  });
}
