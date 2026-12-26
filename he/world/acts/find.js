// The activity 'find' (architecture.md, section 5; plan.md, M3-2). ACTS' file. Follow a trail of small signs from point to
// point: the last point is what you look for. The next leg's prints show dimly, and clearly near your feet; a ping (or a
// call) lights the whole leg for a while and shows where it ends. Each point you reach says its line. It cannot be lost.
import { SAY, fill, fxOf, panel, settle, walkerOf } from './shared.js';
import { heightAt, pushOut } from '../world/here.js';

export const FIELDS = { what: 'string', trail: 'points', says: 'strings' };

// reach: m from a point and it is found; see: prints this near show of themselves; lit: s a ping holds them; step: m from
// print to print; help: s on one leg before NEXT points at its end
export const FIND = { reach: 2.8, see: 10, lit: 6, step: 0.95, chunk: 5, help: 30 };
const GOLD = '#FFB84D', PALE = '#EAF6FF';

// the prints from a to b, left and right in turn, in chunks → [{ lines, x, z }]; none inside a wall
export function prints(a, b) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), out = [];
  if (long < 2) return out;
  const fx = (b[0] - a[0]) / long, fz = (b[1] - a[1]) / long;
  let lines = [], mid = [0, 0];
  const close = () => { if (lines.length) out.push({ lines, x: mid[0] / lines.length, z: mid[1] / lines.length }); lines = []; mid = [0, 0]; };
  for (let k = 0, d = 1.2; d < long - 1.2; d += FIND.step, k++) {
    const side = k % 2 ? 0.26 : -0.26, x = a[0] + fx * d - fz * side, z = a[1] + fz * d + fx * side;
    if (pushOut(x, z, heightAt(x, z)).hits.length) continue;
    lines.push([[x - fx * 0.28, z - fz * 0.28], [x + fx * 0.28, z + fz * 0.28]]);
    mid[0] += x; mid[1] += z;
    if (lines.length === FIND.chunk) close();
  }
  close();
  return out;
}

export function create(step, ctx) {
  const fx = fxOf(ctx), shown = panel(ctx), points = step.trail.map(([x, z]) => settle(x, z)), says = step.says ?? [];
  let me = null, next = 0, from = null, leg = [], beam = null, lit = 0, onLeg = 0, done = false;
  const clear = () => {
    for (const c of leg) c.mark.off();
    leg = [];
    beam?.off();
    beam = null;
  };
  function lay(a) {
    clear();
    from = a;
    onLeg = 0;
    lit = 0;
    leg = prints(a, points[next]).map(c => ({ ...c, alpha: -1, mark: fx.strips(c.lines, 0.34, { colour: PALE, alpha: 0.15 }) }));
  }
  function light() {
    const [x, z] = points[next];
    lit = FIND.lit;
    fx.ring({ at: [x, heightAt(x, z) + 0.3, z], size: 6, colour: GOLD, length: 0.9, thick: 0.18 });
    beam ??= fx.beam({ at: [x, heightAt(x, z), z], height: 14, width: 0.9, colour: GOLD, alpha: 0.5 });
  }
  function found() {
    const [x, z] = points[next], y = heightAt(x, z);
    fx.burst({ at: [x, y + 0.8, z], n: 26, colour: GOLD, speed: 4, up: 4, gravity: 7, length: 0.7 });
    fx.ring({ at: [x, y + 0.2, z], size: 5, colour: GOLD, length: 0.6 });
    ctx.sound?.('spark', { step: 3 + next * 2 });
    if (says[next]) ctx.line(says[next]);
    next++;
    if (next < points.length) return lay(points[next - 1]);
    done = true;
    clear();
    ctx.sound?.('answer');
    ctx.win({ light: 0, seen: false });
  }

  return {
    points,
    get state() { return { next, lit }; },
    home: () => { const [x, z] = from ?? points[0]; return { x, z, heading: Math.atan2(-(points[Math.min(next, points.length - 1)][0] - x), -(points[Math.min(next, points.length - 1)][1] - z)) }; },
    // NEXT stays where this leg began, so that you look about you; after a while it gives the leg's end away
    get target() {
      const i = Math.min(next, points.length - 1), [x, z] = onLeg > FIND.help || !from ? points[i] : from;
      return { x, z };
    },
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (done) return;
      if (!from) lay([me.x, me.z]); // the first leg runs from where you stand
      onLeg += dt;
      lit = Math.max(0, lit - dt);
      if (beam && !lit) { beam.off(); beam = null; }
      for (const c of leg) {
        const near = Math.hypot(c.x - me.x, c.z - me.z) < FIND.see, alpha = lit ? Math.min(1, 0.35 + lit / 3) : near ? 0.55 : 0.12;
        const step10 = Math.round(alpha * 10);
        if (step10 !== c.alpha) { c.alpha = step10; c.mark.set({ alpha: step10 / 10, colour: lit || near ? GOLD : PALE }); }
      }
      const [x, z] = points[next];
      if (Math.hypot(me.x - x, me.z - z) < FIND.reach) return found();
      shown({ title: ctx.title ?? SAY.find, text: fill(SAY.findGo, { what: step.one ?? (step.what ?? 'sign').replace(/s$/, '') }), time: fill(SAY.findCount, { n: next, of: points.length }) });
    },
    on(e) {
      if (done || !from || next >= points.length || (e.type !== 'ping' && e.type !== 'call')) return;
      const [x, z] = points[next];
      if (Math.hypot(e.x - x, e.z - z) > (e.r ?? 25) + 35) return; // too far off: nothing answers
      light();
      if (e.type === 'call') ctx.sound?.('squeak');
    },
    end() {
      done = true;
      clear();
      shown(null);
    },
  };
}

export function simulate(step) { // how the bots play it: nobody loses a trail, it only takes the walk
  const long = step.trail.reduce((n, p, i) => (i ? n + Math.hypot(p[0] - step.trail[i - 1][0], p[1] - step.trail[i - 1][1]) : n), 0);
  return { won: true, seconds: long / 8 + step.trail.length * 2, light: 0, seen: false };
}
