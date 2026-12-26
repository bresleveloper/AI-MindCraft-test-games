// The boat of the crossing (architecture.md, section 7), pure, the same fixed step. MOVE's file.
// boat: { x, z, heading (radians, 0 north, + to the right), speed (m/s), lean, letGo (0 to 1) }, as sea/course.js has it.
// keys: { left, right, lean, letGo }. wind: windAt of the course: 1 the night's breeze, more behind a lit gate and in a
// gust, 0 on the glass. acts/sail.js adds the drift of the water, the gates and the eye.
//   sail(boat, keys, wind, dt) → events: { type: 'fast' } as you pick up real speed, { type: 'spill' } as you let go
//
// Steer and it turns, let go of the keys and it comes back to north. Lean and it runs faster but turns slower. Let go of
// the sail and you stop, so that you can wait in the fog. On the glass there is no wind: what you have runs out slowly,
// slowest if you let go of the sail and lean.
export const BOAT_SAIL = {
  cruise: 9, gust: 8, lean: 1.12,       // m/s in a wind of 1, and more for each 1 above it (1.75: 15); times with lean
  take: 1.1, lose: 0.45, brake: 6,      // 1/s it gathers way, 1/s it loses it when the wind drops, m/s² letting go
  turn: 1.5, heavy: 0.6, back: 1.1,     // rad/s of the rudder, of which leaning leaves this much; 1/s back to north
  most: 0.95, across: 8,                // rad to each side at most, and never more than this many m/s sideways
  glass: { idle: 0.22, lean: 0.17, letGo: 0.18, both: 0.12, least: 3.5 }, // m/s² on the glass, and the least you drift
  fast: 12,                             // m/s: from here it is fast
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function sail(boat, keys, wind, dt) {
  const events = [], S = BOAT_SAIL;
  const steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const v = boat.speed;
  if (keys.letGo && !boat.letting && wind > 0 && v > 3) events.push({ type: 'spill' });
  boat.letting = Boolean(keys.letGo);
  const k = Math.min(1, dt * 6);
  boat.lean = (boat.lean ?? 0) + ((keys.lean ? 1 : 0) - (boat.lean ?? 0)) * k;
  boat.letGo = (boat.letGo ?? 0) + ((keys.letGo ? 1 : 0) - (boat.letGo ?? 0)) * k;

  if (steer) boat.heading += steer * S.turn * (1 - (1 - S.heavy) * boat.lean) * dt;
  else boat.heading *= Math.exp(-S.back * dt);

  if (wind > 0) {
    if (keys.letGo) boat.speed = Math.max(0, v - S.brake * dt);
    else {
      const want = (S.cruise + S.gust * (wind - 1)) * (keys.lean ? S.lean : 1);
      boat.speed += (want - v) * (1 - Math.exp(-(want > v ? S.take : S.lose) * dt));
    }
  } else { // the glass: nothing blows
    const g = S.glass, drag = keys.lean && keys.letGo ? g.both : keys.lean ? g.lean : keys.letGo ? g.letGo : g.idle;
    boat.speed = v < g.least ? Math.min(g.least, v + 1.5 * dt) : Math.max(g.least, v - drag * dt);
  }

  const most = boat.speed > S.across ? Math.min(S.most, Math.asin(S.across / boat.speed)) : S.most;
  boat.heading = clamp(boat.heading, -most, most);
  boat.x += Math.sin(boat.heading) * boat.speed * dt;
  boat.z -= Math.cos(boat.heading) * boat.speed * dt;
  if (v < S.fast && boat.speed >= S.fast) events.push({ type: 'fast' });
  return events;
}
