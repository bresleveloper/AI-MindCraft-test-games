// The big island as the ground of a page (world/here.js). LAND's file, pure. So far the prototype's land with no solids
// but what the places list, and no ways but the straight one.
import { coast, heightAt, shown } from './land.js';
import { LOOKS, LOOP, PADS, PLACES, TINT, WAYS } from './map.js';
import { NAMES } from './say.js';
import { island, PLACE_FILES } from './solids.js';
import { LIGHTS, TOYS } from './things.js';
import { way } from './ways.js';

const START = { x: 0, z: 540, heading: 0 }; // on the ledge, facing north
// the Door stands on its place: you are set down before it
const AT = { ...PLACES, door: [0, -540] };
const SPOTS = {
  start: START,
  ...Object.fromEntries(Object.entries(AT).map(([id, [x, z]]) => [id, { x, z, heading: 0 }])),
  ...Object.assign({}, ...Object.values(PLACE_FILES).map(p => p.SPOTS)),
};
// first arrival shows the name
const ARRIVE = Object.entries(PLACES).map(([id, [x, z]]) => ({ id, name: NAMES[id], x, z, r: 30 }));

// sparks: the lights that lie in trails (things.js), which the walker takes. toys: what stands in the places and answers
// (move/toys.js): queue gates, lanes, bounce pads, holes, cables
const TOUCH = { arrive: ARRIVE, boat: null, jetty: null, ramp: null, keys: [], sparks: LIGHTS, bell: null, doors: {}, places: [], firewall: null,
  toys: [...TOYS, ...Object.values(PLACE_FILES).flatMap(p => p.TOYS ?? [])] };

const LOOK = {
  tints: TINT,
  window: { x: 0, y: 20, z: 612, w: 124, h: 250, frame: false }, // behind the ledge; drawn by isle/view/window.js
  dark: [],
  sun: { from: 322, up: 27 }, // it may stay north-west (art direction, 3): the ground's lightness does not hang on it
  follow: true, // the box of the shadows and the trail go with you
  shore: {
    middle: [0, 0],
    glsl: 'float coast(vec2 p){ float a=atan(p.y,p.x); return 648.+22.*sin(2.*a+1.)+12.*sin(5.*a)+7.*sin(9.*a+2.)-length(p); }',
  },
  panes: { at: [0, 540], y: 20, reach: 300 },
  meadows: [],
  pools: {
    size: 1408, at: [0, 0], px: 1024, ways: WAYS,
    spots: [...Object.entries(AT).map(([id, [x, z]]) => [x, z, 46, TINT[id], .2]), ...PADS.map(([x, z, r]) => [x, z, r * 2.2, '#8FF5E1', .1])],
  },
  tour: LOOP.map(id => AT[id]),
  shots: LOOKS,
};

export default {
  heightAt, shown, coast, slopeAt: island.slopeAt, floorAt: island.floorAt, ceilingAt: island.ceilingAt, pushOut: island.pushOut,
  clear: island.clear, blocked: island.blocked, crowded: island.crowded, inside: island.inside, addSolids: island.add, openUp: island.openUp,
  way, START, SPOTS, ARRIVE, TOUCH, LOOK,
};
