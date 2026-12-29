// THE WAY IN THE WORLD (docs/visual-comm/plan-b.md 5.6, 5.9): mark('goal') asks for the ring, the beam and the arrowheads, and
// in the race the game's tune plays under your feet while you follow them: whoever leaves the way hears it stop. The
// arrowheads go in a talk, a film, a sheet or an activity, stop 3 m short of the ring, and fade in the air, in water and when
// you walk away; to a light of the lessons they lead all the way. goal.left (0 to 1 of a job's time) goes with the mark, so
// that the ring empties with the clock. A film that wants your feet (its goal is named show:…) keeps the way. Round
// Roni's wall (goal.lap) the arrowheads alone: the lap is the goal, not the place a ring would stand at (J2, F1-7).
// Packet B1.
export const TUNE_ON_LINE = true; // judge J1: in the race only
export const NOTES = [13, 15, 14, 13, 11, 12, 13, 10]; // the game's tune: the eight notes the old phone hums (audio.js RINGTONE)
const EVERY = 3.6;                // m of the way to a note: every second arrowhead
const RING = 1.3, MEADOW = 8;     // m: the radius of the ring at the goal, and round a meadow of lights
const FREE = 3, AWAY = 3;         // m before the ring · s of walking away before the arrowheads fade

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// the way up to where it comes within `stop` of the goal
export function trim(path, at, stop) {
  const out = [];
  for (const p of path) {
    if (far(p, at) > stop) { out.push(p); continue; }
    if (out.length) { // where this piece goes into the circle
      const [ax, az] = out.at(-1), dx = p[0] - ax, dz = p[1] - az, fx = ax - at[0], fz = az - at[1];
      const a = dx * dx + dz * dz, b = 2 * (fx * dx + fz * dz), root = Math.sqrt(Math.max(0, b * b - 4 * a * (fx * fx + fz * fz - stop * stop)));
      const k = a ? (-b - root) / (2 * a) : 0;
      out.push([ax + dx * k, az + dz * k]);
    }
    break;
  }
  return out.length > 1 ? out : [];
}

// the point of the way `m` metres along it
function along(path, m) {
  for (let i = 1; i < path.length; i++) {
    const d = far(path[i - 1], path[i]);
    if (d >= m) return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * m / d, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * m / d];
    m -= d;
  }
  return path.at(-1);
}

export function create(glass) {
  const { link } = glass;
  let goal = null, card = null, film = null, desk = null, boat = null, sprint = null, sent = '', spec = null;
  let me = null, was = null, away = 0, since = 0, walked = 0, note = 0, off = 0;

  link.on('goal', m => { if (m?.id !== goal?.id) { was = null; away = 0; note = 0; walked = 0; } goal = m; });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('desk', m => { desk = m; });
  link.on('boat', m => { boat = m; });
  link.on('sprint', m => { sprint = m; });

  const mark = next => {
    const key = JSON.stringify(next);
    if (key === sent) return;
    sent = key;
    link.mark('goal', next);
  };

  function frame(t, dt) {
    const you = link.you();
    if (!goal?.at || !you) { spec = null; mark(null); me = null; return; }
    const to = [goal.at[0], goal.at.length > 2 ? goal.at[2] : goal.at[1]], r = goal.lights ? MEADOW : RING;
    const feet = Boolean(film && goal.id?.startsWith('show:'));
    const busy = card || (film && !feet) || desk || boat || sprint?.state === 'run' || (glass.quiet && !feet);

    since += dt; // walking away from the goal: looked at four times a second
    if (since >= .25) {
      const d = far([you.x, you.z], to);
      if (was !== null) away = you.speed > .5 && d > was + .2 ? away + since : d < was - .2 || you.speed <= .5 ? 0 : away;
      was = d;
      since = 0;
    }
    const faint = Boolean(you.air) || away >= AWAY; // in water the floor itself decides: deep water hides them (J2, F1-1)
    const near = goal.id === 'light'; // a few steps away: the arrowheads go right up to it
    spec = goal.lap !== undefined ? { path: busy ? [] : goal.path, faint: Boolean(you.air) }
      : { path: busy ? [] : near ? goal.path : trim(goal.path, to, r + FREE), ring: [to[0], to[1], r], beam: true, faint };
    if (near) Object.assign(spec, { free: 0, high: 1.1 }); // round the light itself, which floats over the grass
    if (Number.isFinite(goal.left)) spec.left = Math.round(Math.max(0, Math.min(1, goal.left)) * 200) / 200; // the share of the ring
    mark(spec);

    // the tune: a note for every other arrowhead you walk over
    const vx = me ? you.x - me.x : 0, vz = me ? you.z - me.z : 0, moved = Math.hypot(vx, vz);
    me = { x: you.x, z: you.z };
    if (!TUNE_ON_LINE || goal.id !== 'race') return; // on other walks the eight notes came round too often
    let on = false;
    if (!faint && spec.path.length > 1 && you.speed > 1 && moved > .001 && moved < 4) {
      const p = spec.path[0], q = along(spec.path, 3), dx = q[0] - p[0], dz = q[1] - p[1];
      on = (vx * dx + vz * dz) / (moved * (Math.hypot(dx, dz) || 1)) > .7;
    }
    if (on) {
      off = 0;
      for (walked += moved; walked >= EVERY; walked -= EVERY) link.sound('line', { step: NOTES[note++ % NOTES.length], loud: .5 });
    } else if ((off += dt) > 4) { note = 0; walked = 0; } // long off it: the tune starts again
  }

  return {
    wants: () => [],
    put() {},
    frame,
    probe: () => ({}),
    end() { if (sent) link.mark('goal', null); },
  };
}
