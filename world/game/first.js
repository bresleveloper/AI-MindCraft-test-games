// game/first.js: day one begins with a race. Two of you woke up, and there is one ENTER key. Pure: no page, no engine.
export const TUNE = {
  pace: 10.6, ahead: 1, pull: 1.4, slow: 6, fast: 17, // m/s; it wants to be `ahead` m in front of you, so that you see it
  behind: 6, front: 4,                                // m: never farther behind you, never farther in front
  last: 25, sprint: 8.8,                              // m before the key it stops being kind, and runs its own race
  polite: 8, late: 45, astray: 70,                    // s of your standing still; s and m until it was there without you
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createFirst({ path, tune = TUNE }) { // path: [[x, z], …] from where you wake to the middle of the key
  const T = tune, at = [0];
  for (let i = 1; i < path.length; i++) at.push(at[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const L = at.at(-1);
  const point = s => {
    const i = Math.max(1, at.findIndex(a => a >= s)), k = (s - at[i - 1]) / (at[i] - at[i - 1] || 1), [a, b] = [path[i - 1], path[i]];
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, heading: Math.atan2(a[0] - b[0], a[1] - b[1]) }; // as the walker counts it
  };
  function along(x, z) { // how far off the path you are, and how far along it
    let best = [Infinity, 0];
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], dx = path[i][0] - ax, dz = path[i][1] - az, n = at[i] - at[i - 1];
      const k = clamp(((x - ax) * dx + (z - az) * dz) / (n * n), 0, 1), d = Math.hypot(x - ax - dx * k, z - az - dz * k);
      if (d < best[0]) best = [d, at[i - 1] + n * k];
    }
    return best;
  }
  let mine = 0, its = 0, t = 0, still = 0, going = false, over = false;
  const said = new Set(), once = id => !said.has(id) && said.add(id);
  return {
    get over() { return over; },
    get view() { return { ...point(its), going }; },
    get gap() { return its - mine; },
    // you: { x, z, speed } of the walker; touched: ENTER, by foot or in a leap, softly or hard
    step(dt, you, touched = false) { // → [{ type: 'go', early } | { type: 'line', id } | { type: 'over', won, t }]
      if (over) return [];
      const out = [], [off, s] = along(you.x, you.z);
      mine = Math.max(mine, s);
      if (!going) {
        still += dt;
        if (you.speed < 1.5 && !touched) return still > T.polite && once('polite') ? [{ type: 'line', id: 'polite' }] : out;
        going = true;
        out.push({ type: 'go', early: still < 3.5 });
      }
      t += dt;
      const own = L - its < T.last;
      const v = own ? T.sprint : clamp(T.pace + (mine + T.ahead - its) * T.pull, T.slow, T.fast), next = its + v * dt;
      its = Math.min(L, own ? next : Math.max(its, clamp(next, mine - T.behind, mine + T.front)));
      if (mine > L * .5 && once('half')) out.push({ type: 'line', id: its > mine ? 'ahead' : 'behind' });
      const lost = its >= L || t > T.late || off > T.astray;
      if (touched || lost) { over = true; out.push({ type: 'over', won: touched, t }); }
      return out;
    },
  };
}
