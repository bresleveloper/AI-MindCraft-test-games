// The activity 'go' (architecture.md, section 5): walk somewhere. ACTS' file. A gold column of light stands on the place,
// seen from far off, with a ring round it; step into the ring. target: for the arrow and the distance of NEXT.
import { fxOf, spotOf, walkerOf } from './shared.js';
import { heightAt } from '../world/here.js';

export const FIELDS = { to: 'spot', comes: 'cond' }; // what a step of this kind may say: the content test reads it (comes: the rules skip the walk)

export function create(step, ctx) {
  const fx = fxOf(ctx), at = spotOf(ctx, step.to), marks = [];
  if (at) {
    const y = heightAt(at.x, at.z);
    marks.push(fx.beam({ at: [at.x, y, at.z], height: 40, width: 1.6, alpha: 0.5 }), fx.hoop(at.x, at.z, at.r, { colour: '#FFB84D', thick: 0.16 }));
  } else console.warn(`go: no spot called ${step.to}`);
  let done = false;
  return {
    target: at && { x: at.x, z: at.z },
    update(you) {
      if (done) return;
      const me = walkerOf(ctx, you);
      if (at && Math.hypot(me.x - at.x, me.z - at.z) > at.r) return; // no such spot: never stuck, it is won
      done = true;
      if (at) fx.ring({ at: [at.x, me.y, at.z], size: at.r * 1.8, colour: '#FFB84D', length: 0.6 });
      ctx.sound?.('answer');
      ctx.win({ light: 0, seen: false });
    },
    on() {},
    end() { marks.forEach(mark => mark.off()); },
  };
}

export function simulate(step, skill, rnd) { // how the bots play it
  return { won: true, seconds: 15 + 15 * rnd(), light: 0, seen: false };
}
