// What the ground of the outer places does to your feet (plan, M4-1). DRESS's file, run by MOVE's touch() (toys.js).
// Toys, from the place files:
//   deep { id, x, z, r, length: 2r }   wade into it                        'deep' { now: 'in' | 'out' }
//   slow { id, x, z, r }               a leap from inside it falls slowly  'slow' { now: 'in' | 'leap' | 'land' }
//   warm { id, x, z, r }               stand on it, and stay a moment      'warm' { now: 'on' | 'sit' | 'off' }
import { TUNE as T } from '../tune.js';

export const LAG = { fall: 2.6 }; // m/s: the fall of a leap taken from a slow pool
export const SIT = .9;            // s standing still on a warm stone

export function wade(s, events, toys, dt) {
  let deep = null, slow = null, warm = null;
  for (const t of toys) {
    if (t.kind !== 'deep' && t.kind !== 'slow' && t.kind !== 'warm') continue;
    if (Math.hypot(s.x - t.x, s.z - t.z) > t.r) continue;
    if (t.kind === 'deep' && s.depth > T.wadeDepth) deep = t.id;
    else if (t.kind === 'slow' && s.ground) slow = t.id;
    else if (t.kind === 'warm' && s.ground) warm = t.id;
  }
  const say = (type, id, now) => events.push({ type, id, now, x: s.x, y: s.y, z: s.z });
  if (deep !== (s.deep ?? null)) {
    say('deep', deep ?? s.deep, deep ? 'in' : 'out');
    s.deep = deep;
  }
  if (s.ground) {
    if (s.lagged) { say('slow', s.lagged, 'land'); s.lagged = null; }
    if (slow !== (s.inSlow ?? null)) { if (slow) say('slow', slow, 'in'); s.inSlow = slow; }
  } else if (s.inSlow && !s.lagged && s.vy > 0) { // you leapt from it: you come down when it gets round to it
    s.lagged = s.inSlow;
    say('slow', s.lagged, 'leap');
  }
  if (s.lagged && s.vy < -LAG.fall) s.vy = -LAG.fall;
  if (warm !== (s.warm ?? null)) {
    if (s.warm) say('warm', s.warm, 'off');
    if (warm) say('warm', warm, 'on');
    Object.assign(s, { warm, sat: false, warmFor: 0 });
  } else if (warm && !s.sat) {
    s.warmFor = s.speed < .4 ? s.warmFor + dt : 0;
    if (s.warmFor >= SIT) { s.sat = true; say('warm', warm, 'sit'); }
  }
}
