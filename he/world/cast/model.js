// What cast.wear() says and what comes of it, and where a head turns. Pure: test/model.test.js. CAST's file.
export const PARTS = ['eye', 'legs', 'arms', 'heart', 'voice', 'switch'];
// the first six as they are numbered in npc_guests, from 1; then the ten of M2 (story-3, 4) in the order of
// island/guests.json, each in one of the six outlines (FITTED, as assets/prop_things.glb says)
export const GUESTS = ['benny', 'rivka', 'noa', 'peleg', 'shalom', 'driver',
  'yossi', 'mira', 'zvi', 'ziv', 'librarian', 'neighbour', 'printerman', 'girl', 'thumb', 'plumber',
  // the eighteen of M4, in the order of island/guests-more.json: fourteen with their things, four with none
  'taxi', 'birdseed', 'chess', 'cousin', 'tailor', 'umbrella', 'hairdresser', 'baker', 'stars', 'locksmith', 'silent',
  'pianist', 'postman', 'doctor', 'lottery', 'upstairs', 'dance', 'namesake'];
// the outline of each after the first six: 1 bean 2 pear 3 reed 4 pin 5 ball 6 block (2 and 3 are the women's)
export const FITTED = [1, 2, 4, 6, 2, 3, 6, 3, 5, 1, 6, 5, 6, 1, 4, 2, 3, 5, 3, 6, 4, 4, 4, 2, 2, 1, 3, 5];
// whose a part is: the colour of its line (art-direction.md, 7)
export const MAKERS = { own: [.80, .97, .93], wardens: [.62, .78, 1], strays: [.62, 1, .10], socks: [1, .42, .72] };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// model: as the body of the hud takes it (screens/today/hud/body.js): { legs: ['socks', .5] | { by, drawn } | true | null }, or { parts: { ... } }. You have
// had your eye all along unless it says eye: null. → { legs: { by, drawn }, ... } for every part
export function worn(model) {
  const parts = model ? model.parts ?? model : {};
  return Object.fromEntries(PARTS.map(id => {
    const v = parts[id] === undefined && id === 'eye' && model ? ['own', 1] : parts[id];
    const [by, drawn] = Array.isArray(v) ? v : v ? [v.by ?? 'own', v.drawn ?? 1] : [null, 0];
    const maker = MAKERS[by] ? by : MAKERS[`${by}s`] ? `${by}s` : 'own';
    return [id, { by: maker, drawn: by ? clamp(drawn ?? 1, 0, 1) : 0 }];
  }));
}

// the heart shrinks and rises as the body comes (art-direction.md, 7). drawn: { legs, arms, heart }, 0 to 1
export function ball({ legs = 0, arms = 0, heart = 0 }) {
  return {
    r: mix(mix(mix(.7, .5, legs), .42, arms), .27, heart),
    h: mix(mix(1.15, 1.44, Math.max(legs, arms)), 1.86, heart),
  };
}

// which way a head at (x, y, z) turns to see (tx, ty, tz), from a body that faces as the walker's heading says (0 is
// north): yaw to its own left (+), pitch down (+), both never more than `most`
export function aim(x, y, z, heading, tx, ty, tz, most = 1.22) {
  const dx = tx - x, dz = tz - z;
  return {
    yaw: clamp(wrap(Math.atan2(dx, dz) - heading - Math.PI), -most, most),
    pitch: clamp(-Math.atan2(ty - y, Math.hypot(dx, dz)), -.6, .6),
  };
}
