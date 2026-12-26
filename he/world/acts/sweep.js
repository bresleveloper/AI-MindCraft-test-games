// The activity 'sweep' (architecture.md, section 5). ACTS' file. Touch every one of them in one run: the clock starts
// with the first you touch. `what` says what they are: price tags flutter round and up and down; loudspeakers stand on
// poles with their horns a hop up; pages blow about. Time out and they are all back.
import { SAY, clamp, clockText, fill, fxOf, panel, walkerOf } from './shared.js';
import { heightAt } from '../world/here.js';

export const FIELDS = { what: 'string', at: 'points', time: 'number' };

// reach: m across and `tall` m up or down from your heart that touches; warn: s left when the clock starts to tick.
// A kind: r: m it goes round, spin: rad/s, low, high: m over the ground, bob: rad/s up and down
export const SWEEP = { reach: 1.8, tall: 1.3, warn: 8, heart: 1.15 };
export const KINDS = {
  tag: { r: 2.4, spin: 1.9, low: 1.3, high: 3.1, bob: 2.1, colour: '#FFD66B' },
  speaker: { r: 0, spin: 0, low: 3.1, high: 3.1, bob: 0, colour: '#FF9CC8' },
  page: { r: 4, spin: 0.9, low: 1, high: 2.6, bob: 1.3, colour: '#EAF6FF' },
  light: { r: 1.5, spin: 1, low: 1.2, high: 2.2, bob: 1.5, colour: '#FFB84D' },
};
export const kindOf = what => (/tag/i.test(what) ? 'tag' : /speaker/i.test(what) ? 'speaker' : /page|paper/i.test(what) ? 'page' : 'light');

// where the i-th one is at a time of its own
export function where(kind, [x, z], i, t) {
  const k = KINDS[kind], a = k.spin * t + i * 2.1;
  const px = x + Math.cos(a) * k.r, pz = z + Math.sin(a) * k.r;
  return { x: px, z: pz, y: heightAt(px, pz) + k.low + (k.high - k.low) * (0.5 + 0.5 * Math.sin(k.bob * t + i * 1.3)) };
}
const touches = (me, p) => Math.hypot(me.x - p.x, me.z - p.z) < SWEEP.reach && Math.abs(me.y + SWEEP.heart - p.y) < SWEEP.tall;

function mesh(ctx, kind, at) {
  if (!ctx.kit?.build) return [];
  const b = ctx.kit.build(), made = [];
  if (kind === 'tag') {
    b.paint('#FFD66B', '#FFF0C0', { glow: 0.7 }).box(0, 0, 0, 0.9, 1.15, 0.1, { bevel: 0.1 });
    b.paint('#141C36', '#6C7FA8').box(0, 0.38, 0, 0.18, 0.18, 0.14, { bevel: 0.08 });
    b.paint('#B0205A', '#FF9CC8', { glow: 0.5 }).box(0, -0.12, 0, 0.6, 0.14, 0.13, { bevel: 0 });
    b.paint('#EAF6FF', '#FFFFFF', { glow: 0.3 }).tube([[0, 0.45, 0], [0.25, 0.95, 0]], [0.025, 0.02], 5);
    made.push(b.done('price tag', { cast: false }));
  } else if (kind === 'page') {
    b.paint('#E6ECF8', '#FFFFFF', { glow: 0.55 }).box(0, 0, 0, 0.85, 1.1, 0.04, { bevel: 0 });
    for (let j = 0; j < 4; j++) b.paint('#3A4468', '#6C7FA8').box(0, 0.3 - j * 0.2, 0, 0.6, 0.06, 0.07, { bevel: 0 });
    made.push(b.done('page', { cast: false }));
  } else if (kind === 'speaker') {
    const [x, z] = at, y = heightAt(x, z);
    b.paint('#141C36', '#6C7FA8').tube([[0, 0, 0], [0, KINDS.speaker.low - 0.4, 0]], [0.2, 0.12], 7);
    const pole = b.done('speaker pole', { cast: false });
    pole.position.set(x, y, z);
    const h = ctx.kit.build();
    for (const side of [1, -1]) h.paint('#E0447F', '#FFD0E4', { glow: 0.35 }).tube([[0, 0, 0], [0, 0, 0.35 * side], [0, 0, 0.75 * side]], [0.18, 0.22, 0.55], 12);
    h.paint('#FFF4DA', '#FFFFFF', { glow: 0.8 }).box(0, 0, 0, 0.36, 0.36, 0.36, { bevel: 0.12 });
    made.push(h.done('speaker horn', { cast: false }), pole);
  } else {
    b.paint('#FFB84D', '#FFD9A0', { glow: 1 }).box(0, 0, 0, 0.6, 0.6, 0.6, { bevel: 0.28 });
    made.push(b.done('sweep light', { cast: false }));
  }
  if (kind === 'tag' || kind === 'page') made[0]?.scaling?.set?.(1.5, 1.5, 1.5); // seen from across the square
  return made;
}

export function create(step, ctx) {
  const fx = fxOf(ctx), shown = panel(ctx), kind = kindOf(step.english?.what ?? step.what ?? ''), limit = step.time ?? 45, k = KINDS[kind];
  const things = (step.at ?? []).map((at, i) => {
    const p = where(kind, at, i, 0);
    return {
      at, i, got: false, p, mesh: mesh(ctx, kind, at), ring: 1 + i * 0.3,
      beam: fx.beam({ at: [p.x, p.y, p.z], height: 14, width: 0.5, colour: k.colour, alpha: 0.28 }),
    };
  });
  let me = null, state = 'run', time = 0, left = null, got = 0, tick = 0;
  const nearest = () => things.filter(t => !t.got).reduce((best, t) => (!best || Math.hypot(t.p.x - me.x, t.p.z - me.z) < Math.hypot(best.p.x - me.x, best.p.z - me.z) ? t : best), null);

  function take(t) {
    t.got = true;
    got++;
    if (left === null) left = limit; // the clock starts with the first
    fx.burst({ at: [t.p.x, t.p.y, t.p.z], n: 40, colour: k.colour, speed: 5, up: 4, gravity: 10, length: 0.8 });
    fx.ring({ at: [t.p.x, t.p.y, t.p.z], size: 3.5, colour: '#FFFFFF', length: 0.4 });
    fx.screen?.({ freeze: 0.04, zoom: 3, length: 0.2 });
    ctx.sound?.('spark', { step: got * 2 });
    t.beam.set({ alpha: 0 });
    if (kind !== 'speaker') t.mesh.forEach(m => m.setEnabled(false)); // it is yours; a loudspeaker only falls quiet
  }

  return {
    get things() { return things.map(t => ({ ...t.p, got: t.got, ground: heightAt(t.p.x, t.p.z) })); },
    get left() { return left; },
    get target() { const t = me && state === 'run' ? nearest() : things[0]; return t ? { x: t.p.x, z: t.p.z } : null; },
    home: () => null,
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (state !== 'run') return;
      time += dt;
      if (left !== null) left = Math.max(0, left - dt);
      for (const t of things) {
        t.p = where(kind, t.at, t.i, time);
        if (!t.got && touches(me, t.p)) take(t);
        if (t.got) continue;
        t.beam.move(t.p.x, t.p.z, t.p.y);
        if (kind === 'speaker' && (t.ring -= dt) <= 0) { // it sings
          t.ring = 1.6;
          fx.ring({ at: [t.p.x, t.p.y, t.p.z], size: 3, colour: k.colour, length: 0.8, thick: 0.08 });
        }
        const [first] = t.mesh;
        if (!first) continue;
        first.position.set(t.p.x, t.p.y, t.p.z);
        if (kind === 'tag') first.rotation.set(0.25 * Math.sin(time * 3 + t.i), time * 1.4 + t.i, 0.3 * Math.sin(time * 2.3 + t.i));
        else if (kind === 'page') first.rotation.set(time * 2 + t.i, time * 1.3, Math.sin(time + t.i));
        else if (kind === 'speaker') first.rotation.set(0, time * 0.8 + t.i, 0);
        else first.rotation.set(time, time * 1.3, 0);
      }
      if (got >= things.length) {
        state = 'done';
        ctx.sound?.('chord');
        fx.ring({ at: [me.x, me.y + 0.5, me.z], size: 9, colour: '#8FF5E1', length: 0.8 });
        ctx.win({ light: 0, seen: false, seconds: time });
        return;
      }
      if (left !== null) {
        if (left <= 0) {
          state = 'done';
          ctx.sound?.('dizzy');
          ctx.miss('time');
          return;
        }
        if (left < SWEEP.warn && (tick -= dt) <= 0) { tick = left < 3 ? 0.35 : 1; ctx.sound?.('chip', { step: left < 3 ? 10 : 6 }); }
      }
      shown({
        title: (step.what ?? '').toUpperCase(),
        text: left === null ? SAY.first : SAY.run,
        time: `${fill(SAY.count, { n: got, of: things.length })}   ${clockText(left ?? limit)}`,
      });
    },
    on() {},
    end() {
      state = 'done';
      for (const t of things) { t.beam.off(); t.mesh.forEach(m => m.dispose()); }
      shown(null);
    },
  };
}

export function simulate(step, skill, rnd) { // how the bots play it
  const won = rnd() < clamp(skill * 0.9, 0.05, 0.97), limit = step.time ?? 45;
  return { won, seconds: won ? limit * (0.5 + 0.4 * rnd()) : limit, light: 0, seen: false };
}
