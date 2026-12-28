// The first island as the ground of a page (world/here.js): the land, what stops you, the ways, what your feet can set
// off and what the shared shaders must know of it. HOME's file. No engine, no page.
import { coast, heightAt, HOLLOW } from './land.js';
import { ARRIVE, BELL, BOAT, DOORS, FIREWALL, FLOCKS, JETTY, KEYS, LIBRARY, PLACES, SPARKS, SPOTS, START } from './places.js';
import { PADS, shown, TINT, TOUR, WAYS } from './net.js';
import { addSolids, blocked, ceilingAt, clear, crowded, floorAt, inside, openUp, pushOut, slopeAt } from './solids.js';
import { way } from './ways.js';

// what the feet can set off (move/walk.js and toys.js). ramp: the one that turns you as you climb (surface 'ramp')
const TOUCH = {
  arrive: ARRIVE, boat: BOAT, jetty: JETTY, ramp: LIBRARY, keys: KEYS, sparks: SPARKS, bell: BELL, doors: DOORS,
  places: PLACES, firewall: FIREWALL,
};

const LOOK = {
  tints: TINT, // { place: '#hex' }: the order of uWays[] and of uLead
  window: { x: 0, y: 0, z: -1300, w: 124, h: 250, frame: true }, // frame: view/sky.js builds it here
  dark: [{ x: HOLLOW[0], z: HOLLOW[1], in: 24, out: 60 }],
  sun: { from: 322, up: 27 }, // degrees: the low sun stands on the Window's side
  follow: false, // one shadow map over the whole island, and a trail that does not wrap
  // the line of the shore, as shader text: the numbers of coast() in world/land.js
  shore: {
    middle: [0, 24],
    glsl: 'float coast(vec2 p){ float a=atan(p.y-24.,p.x); return 168.+34.*sin(a)+10.*sin(3.*a+1.)+6.*sin(5.*a+2.)-length(p-vec2(0.,24.)); }',
  },
  panes: { at: [-1, 82], y: 16, reach: 0 }, // where the hill stands in a pane of the Window's light; reach 0: everywhere
  meadows: FLOCKS,
  // the light on the ground, painted once from above (view/shade.js): the lanes and these spots [x, z, r, '#hex', much]
  pools: {
    size: 400, at: [0, 20], px: 512, ways: WAYS,
    spots: [
      [50, -10, 36, '#2FE08C', .72], [50, 4, 22, '#2FE08C', .34], [-72, -50, 38, '#6F9CFF', .74], [122, -36, 62, '#8FB4FF', .66],
      [-108, 38, 46, '#FF3E7E', .55], [12, 170, 34, '#7A3CFF', .5], [16, -112, 16, '#5FD4FF', .4], [-84, 122, 26, '#8FF5E1', .22],
      [92, 82, 18, '#FFB070', .28],
      // the light Roni's fire throws on the ground round her gutter, on the side you come from
      [-76, 38, 21, '#FF7AAE', 1], [-80, 20, 21, '#FF7AAE', 1], [-80, 56, 21, '#FF7AAE', 1],
      [18, -90, 24, '#3F7FFF', .45], // the sea's blue on the wet sand west of Tirza
      ...FLOCKS.map(([x, z]) => [x, z, 9, '#FFA437', .85]),
      ...PADS.map(([x, z, r]) => [x, z, r * 2.2, '#8FF5E1', z > 80 ? .05 : .14]),
    ],
  },
  tour: TOUR, // the long walk of the checks
};

export default {
  heightAt, shown, coast, slopeAt, floorAt, ceilingAt, pushOut, clear, blocked, crowded, inside, addSolids, openUp, way,
  START, SPOTS, ARRIVE, TOUCH, LOOK,
};
