// ONE ATTENTION AT A TIME (docs/visual-comm/plan-b.md, 5.19). A chip, a birth, a title, the gold panel's flight and the slab
// of a lesson each ask for their turn. Two never move at once; the one that has waited longest goes first; after `wait`
// seconds a chip gives up and simply counts. What the world does by itself (grass, sea, people) does not count.
//
//   turns.ask({ name, secs, go, done, skip, wait }) → cancel()
//   go() begins the movement, done() when its secs are over, skip() in place of both when it never moved. In calm mode
//   nothing flies: skip() (or go()) and done() at once
export function createTurns({ calm = false, report = e => console.error(e) } = {}) {
  const queue = [];
  let on = null;
  const run = fn => { try { fn?.(); } catch (e) { report(e); } };
  return {
    ask(job) {
      if (calm) { run(job.skip ?? job.go); run(job.done); return () => {}; }
      const entry = { job, since: null, until: 0 };
      queue.push(entry);
      return () => {
        const i = queue.indexOf(entry);
        if (i >= 0) queue.splice(i, 1);
        else if (on === entry) on = null;
      };
    },
    frame(t) {
      if (on && t >= on.until) { const was = on; on = null; run(was.job.done); }
      for (const entry of [...queue]) {
        entry.since ??= t;
        if (entry.job.wait !== undefined && t - entry.since >= entry.job.wait) { queue.splice(queue.indexOf(entry), 1); run(entry.job.skip); }
      }
      if (!on && queue.length) {
        on = queue.shift(); // the longest waiting one
        on.until = t + (on.job.secs ?? .6);
        run(on.job.go);
      }
    },
    moving: () => (on ? [on.job.name] : []),
    idle: () => !on && !queue.length,
    clear() { queue.length = 0; on = null; },
  };
}
