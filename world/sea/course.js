// The crossing (design\architecture.md, section 7). In M1 the boat sails by itself and only the glass is played: here are
// the way it takes and where the camera goes with it, as pure functions of the seconds since it left. M2's course (the
// gates, the eye, the fog), courseOf(state), is still a stand-in. HOME's file: no page, no engine.
//   boatAt(t) → { x, z, turn }                              turn: the boat's rotation.y, 0 bow north
//   shotAt(t, { calm, aspect }) → { x, y, z, tx, ty, tz, fov, k }   k: how much of it, against the camera that follows you
import { BOAT } from '../world/places.js';

export const courseOf = state => ({ gates: [], eye: null, fog: [], glass: null });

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
