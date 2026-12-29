// The crossing (design\architecture.md, section 7; story-3, section 1). HOME's file: no page, no engine, no dice.
//
// M2, played: courseOf(state) makes the course of what you did on the climb. Three waters, north along -z:
//   gates   -146 → -640    your seven machines in the order of their doors. Asked: lit, and its wind blows behind it.
//                          Broken into: dark, with a chain over the left half. Opened by the tide: half lit.
//   eye     -640 → -1040   an eye's round light sweeps across your way at four lines, with five banks of fog to wait in
//                          (roniTold: it looks at the sky, and there is no light on the water)
//   glass  -1040 → -1284   no wind: you keep what speed you have
//   windAt(course, x, z) → 0 to 2    1 the night's breeze, more behind a lit gate and in a gust, 0 on the glass
//   driftAt(course, x, z) → m/s      the water sets you back in from the sides, and to the middle before the glass
//   waterAt(z) → 'gates' | 'eye' | 'glass'          startOf(course, water) → { x, z }
//   crossed(course, z0, z1) → [gates your bow went over]     through(gate, x) → 'ok' | 'chain' | 'wide'
//   spotAt(course, t, z) → { x, z, r, i } | null     the eye's light on the water, t s into the crossing, you at z
//   inFog(course, x, z) → boolean                    litAt(course, t, x, z) → in the light and not in the fog
//   restartOf(course, water, z) → { x, z }           after a miss: the last gate, or the last bank of fog
// voyage: the crossing as it is sailed. acts/sail.js writes it, sea/view.js draws it (see below).
//
// M1, sailed by itself (PLAY's game/crossing.js until it plays the three waters): the way and the camera, as pure
// functions of the seconds since it left.
//   boatAt(t) → { x, z, turn }                              turn: the boat's rotation.y, 0 bow north
//   shotAt(t, { calm, aspect }) → { x, y, z, tx, ty, tz, fov, k }   k: how much of it, against the camera that follows you
import { BOAT } from '../world/places.js';

export const DOORS = ['fridge', 'printer', 'bell', 'vacuum', 'roni', 'router', 'cloud'];
// whoever sails without having climbed (a door of the title, a test) has had an average Tuesday
const AVERAGE = { fridge: 'ask', printer: 'ask', bell: 'hack', vacuum: 'ask', roni: 'hack', router: 'tide', cloud: 'ask' };
export const WATERS = { gates: { from: BOAT.z, to: -640 }, eye: { from: -640, to: -1040 }, glass: { from: -1040, to: -1284 } };
export const HALF = 62; // m: the water is this wide to each side of the middle

const GATE_Z = [-224, -286, -348, -410, -472, -534, -596];
const GATE_X = [4, -16, 12, -10, 18, -14, 4];
const BEAM = 1.2; // m: half of what a boat needs, so that a post or a chain's end can be grazed
// five banks of fog, and between them four lines that the light sweeps, each a little faster: [z, seconds there and back, phase]
const BANKS = [[-20, -668, 18], [18, -758, 16], [-12, -846, 16], [22, -934, 16], [0, -1020, 18]];
const LINES = [[-713, 12, 0], [-802, 11, 0.35], [-890, 10.4, 0.6], [-978, 9.6, 0.15]];
const SWEEP = 52, SPOT = 12; // m: how far the light swings to each side (past HALF: there is no way round), and its half width
// the eye: this long in its light without a break, and it keeps you (s). Out of it, or in fog, the count goes back to 0
export const EYE = { catch: 0.6 };
// gusts beside the way: a reason to steer for more than the next gate [x, z, r]
const GUSTS = [[-30, -255, 13], [34, -505, 13], [-8, -690, 12], [34, -800, 12], [-34, -915, 12]];
const STREAM = { long: 46, half: 9 }; // m: the wind that blows behind a lit gate

const cap = word => word[0].toUpperCase() + word.slice(1);

export function courseOf(state) {
  const then = state?.past?.climb ?? {}, how = then.how ?? {}, flags = then.flags ?? {}, known = Object.keys(how).length > 0;
  const gates = DOORS.map((id, i) => {
    const way = known ? how[id] ?? 'tide' : AVERAGE[id];
    const kind = flags[`byItself_${id}`] ? 'half' : way === 'hack' ? 'dark' : way === 'ask' ? 'lit' : 'half';
    const x = GATE_X[i], half = i ? 10 : 12;
    return { id, x, z: GATE_Z[i], half, kind, chain: kind === 'dark' ? [x - half, x] : null, line: `gate${cap(id)}` };
  });
  const asleep = Boolean(flags.roniTold);
  return {
    half: HALF, waters: WATERS, gates,
    streams: gates.filter(g => g.kind === 'lit').map(g => ({ x: g.x, z: g.z, half: STREAM.half, long: STREAM.long })),
    gusts: GUSTS.map(([x, z, r]) => ({ x, z, r })),
    fog: BANKS.map(([x, z, r]) => ({ x, z, r })),
    lines: LINES.map(([z, period, phase]) => ({ z, period, phase })),
    eye: { x: -70, y: 50, z: -1105, asleep, weather: asleep || Boolean(flags.roniLooked) },
    glass: { x: 0, z: -1290 },
  };
}

export const waterAt = z => (z > WATERS.gates.to ? 'gates' : z > WATERS.eye.to ? 'eye' : 'glass');
export const startOf = (course, water) => (water === 'eye' ? { x: 0, z: WATERS.eye.from } : water === 'glass' ? { x: 0, z: WATERS.glass.from } : { x: BOAT.x, z: BOAT.z });

export function windAt(course, x, z) {
  if (z < WATERS.glass.from) return 0;
  if (course.streams.some(s => z < s.z && z > s.z - s.long && Math.abs(x - s.x) < s.half)) return 1.75;
  if (course.gusts.some(g => Math.hypot(x - g.x, z - g.z) < g.r)) return 1.55;
  return 1;
}
export function driftAt(course, x, z) {
  const out = Math.abs(x) - course.half;
  const back = out > 0 ? -Math.sign(x) * Math.min(14, 2 + out * 0.8) : 0;
  if (z > WATERS.glass.from) return back;
  const near = Math.min(1, (WATERS.glass.from - z) / (WATERS.glass.from - WATERS.glass.to)); // the glass draws you to its middle
  return back - x * near * near * 0.55;
}

export const crossed = (course, z0, z1) => course.gates.filter(g => z0 > g.z && z1 <= g.z);
export function through(gate, x) {
  const at = x - gate.x, most = gate.half - BEAM + 0.4;
  if (Math.abs(at) > most) return 'wide';
  return gate.chain && at < BEAM * 0.5 ? 'chain' : 'ok';
}

export const inFog = (course, x, z) => course.fog.some(f => Math.hypot(x - f.x, z - f.z) < f.r);
const triangle = u => { const k = u - Math.floor(u); return k < 0.5 ? 4 * k - 1 : 3 - 4 * k; }; // -1 → 1 → -1 once in 1
export function spotAt(course, t, z) {
  if (course.eye.asleep) return null;
  let i = course.lines.findIndex(line => z > line.z - SPOT);
  if (i < 0) i = course.lines.length - 1;
  const { z: at, period, phase } = course.lines[i];
  return { x: SWEEP * triangle(t / period + phase), z: at, r: SPOT, i };
}
export function litAt(course, t, x, z) {
  const spot = spotAt(course, t, z);
  return Boolean(spot) && Math.hypot(x - spot.x, z - spot.z) < spot.r && !inFog(course, x, z);
}

export function restartOf(course, water, z) {
  if (water === 'gates') {
    const last = [...course.gates].reverse().find(g => z < g.z - 1);
    return last ? { x: last.chain ? last.x + last.half / 2 : last.x, z: last.z - 3 } : startOf(course, water);
  }
  if (water === 'eye') {
    const bank = [...course.fog].reverse().find(f => z < f.z);
    return bank ? { x: bank.x, z: bank.z } : startOf(course, water);
  }
  return startOf(course, water);
}

// ---- the crossing as it is sailed ----
// Whoever plays it sets voyage.on as the chapter begins (else the boat sails by itself, as in M1), then writes here and
// the view reads: the boat and its events, and what the view would else have to ask the page or the game for.
export const voyage = {
  on: false,   // the crossing is played
  boat: null,  // { x, z, heading (radians, 0 north, + to the right), speed (m/s), lean, letGo (0 to 1) }; null: not sailed yet
  t: 0,        // seconds into the crossing, for the eye's sweep (spotAt)
  events: [],  // for the view, each read once: { type: 'gate', id } { type: 'miss', why: 'chain'|'wide'|'seen' } { type: 'notice' } { type: 'lose' }
  course: null, // the course of this game: the view makes it from the rules as the chapter begins
  onGate: null, // PLAY sets it: (gate) => the line of its scene (gate.line); ACTS calls it as you sail through
  // PLAY sets these four as the chapter is made (game/crossing.js); the view calls them
  rules: () => null,      // the rules' state, for the course
  card: () => null,       // the open card
  covered: () => false,   // something stands over the picture: the title, the question of your name, your menu
  white: () => {},        // the white of the fog that carries you: a model of the state `dark`, or null
};

export const SAIL = 28;                 // s from the jetty to the glass
export const SWAP = 8.5;                // s: the camera looks back, and behind it the window becomes what it is
const UP = 8, DOWN = 8;                 // s: it gets under way, and it runs out of wind
const END = { x: 0, z: -1185 };         // where it stops: 105 m short of the glass (game/data/sea.json: [0, -1290])
const SWING = 250;                      // m of the way over which it comes from the jetty to the middle

const sm = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;

const LONG = Math.hypot(END.x - BOAT.x, END.z - BOAT.z), FAST = LONG / (SAIL - (UP + DOWN) / 2);
// metres of the way behind it after t seconds
const gone = t => t <= 0 ? 0 : t < UP ? FAST * t * t / (2 * UP) : t <= SAIL - DOWN ? FAST * (t - UP / 2) : t < SAIL ? LONG - FAST * (SAIL - t) ** 2 / (2 * DOWN) : LONG;
const place = d => [mix(BOAT.x, END.x, sm(0, SWING, d)), mix(BOAT.z, END.z, d / LONG)];

export function boatAt(t) {
  const d = gone(t), [x, z] = place(d), [ax, az] = place(d - .5), [bx, bz] = place(d + .5);
  return { x, z, turn: Math.atan2(ax - bx, az - bz) };
}

// ---- the camera: behind the boat, round to look back at the island once, and to the front of the glass ----
const BLEND = 2.5;                                  // s from the camera behind you to the one behind the boat
const TURN = [3.5, 7, 10.5, 14];                    // s: it swings round, looks back, and swings on
const COME = [21, SAIL];                            // s: it comes to its place before the glass, and the boat goes on
const CHASE = { r: 22, h: 8, pitch: -.1, fov: 58 }; // m behind the boat and over the sea, radians down, degrees
const BACK = { r: 90, h: 38, pitch: -.12, fov: 50 };
const ARRIVE = { x: 0, y: 20, z: -1050, tx: 0, ty: 92, tz: -1290, fov: 60 };
const GLASS = .34;                                  // half the width of the glass and its phone, over how far it is

export function shotAt(t, { calm = false, aspect = 1.6 } = {}) {
  const b = boatAt(t);
  // back: 0 behind the boat, 1 ahead of it looking back. round: the way round it, clockwise seen from above
  const back = calm ? Number(t >= TURN[0] && t < TURN[3]) : sm(TURN[0], TURN[1], t) - sm(TURN[2], TURN[3], t);
  const round = Math.PI * (calm ? back : sm(TURN[0], TURN[1], t) + sm(TURN[2], TURN[3], t));
  const r = mix(CHASE.r, BACK.r, back), y = mix(CHASE.h, BACK.h, back);
  const pitch = mix(CHASE.pitch + .1 * sm(TURN[3], COME[0], t), BACK.pitch, back); // then level, to the glass
  const x = b.x + r * Math.sin(round), z = b.z + r * Math.cos(round), long = Math.hypot(1, Math.tan(pitch));
  const shot = { x, y, z, tx: x - 100 * Math.sin(round) / long, ty: y + 100 * Math.tan(pitch) / long, tz: z - 100 * Math.cos(round) / long, fov: mix(CHASE.fov, BACK.fov, back) };
  const come = calm ? Number(t >= COME[0]) : sm(...COME, t);
  const wide = Math.min(84, 360 / Math.PI * Math.atan(GLASS / aspect)); // a tall screen looks wider, to hold all of it
  for (const key of Object.keys(ARRIVE)) shot[key] = mix(shot[key], key === 'fov' ? Math.max(ARRIVE.fov, wide) : ARRIVE[key], come);
  shot.k = calm ? 1 : sm(0, BLEND, t);
  return shot;
}
