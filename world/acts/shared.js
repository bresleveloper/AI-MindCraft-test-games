// What the activities share (no step names this file). ACTS' file.
//
// ctx: { stage, kit, ground, walker, line(text), sound(name), hud(piece, model), win(result), miss(why) }, and if the page
// has them: spot(name) → { at: [x, z], r } for the spots of the job data, effects (else one is made for the stage),
// card(scene, done), rnd() for a course or a test, warp(spot) to set the walker down. walker: its state, or { state }.
import { createEffects } from '../view/effects.js';
import { SPOTS } from '../world/here.js';

// words of our own: no straight quotes and no dashes (the content test's rules)
export const SAY = {
  race: 'THE COURSE', gate: 'Gate {n} of {of}', start: 'Run out of the ring to start.',
  chase: 'THE LORRY', stay: 'Stay next to it.', jump: 'Stay next to it. Jump what falls off.', sorry: 'SORRY.',
  sign: 'MEGA SOCKS', levi: ['MR. S. LEVI, 84', 'SCOOTER BATTERY'], lost: ['LOST SINCE 2019', 'NOBODY ASKED'], forLevi: 'S. LEVI',
  still: 'Stand still while a light is on you.', stillBall: 'Stand still while a light is on you or the ball.', stillRoll: 'Stand still while a light is on you or the banner.',
  walk: 'Walk up to the ball.', take: 'Take the lights on your way.', light: '1 light', lights: '{n} lights', balls: '{n} of {of}',
  belt: 'THE BELT', card: 'Card {n} of {of}', row: '{n} in a row', hold: 'HOLD THE BELT', space: 'Space', fell: 'It fell off the belt.', cork: 'CORK', corks: '{n} of {of} in', puff: 'Wait for the puff, then push.', push: 'Walk up to the cork.',
  shove: 'Walk into it and it rolls.', metres: '{n} m to go',
  quietly: 'QUIETLY', press: 'Press Space while nobody looks.', swapping: 'Swapping. Hold still.',
  first: 'Touch one, and the clock starts.', run: 'All of them in one run.', count: '{n} of {of}',
  lock: 'THE LOCK', again: 'Walk into the ring to try again.',
  steer: 'steer', lean: 'lean', letGo: 'let go', knots: '{n} knots', crossed: 'The crossing took you {time}.',
  chain: 'Chain on the left. Go to the right.', lit: 'Through it. Its wind is yours.', half: 'Through the middle.', onward: 'Straight on.',
  cross: 'Cross when the light is away.', fogHold: 'Hold the down arrow to wait in the fog.', hidden: 'In the fog it cannot see you.',
  seenYou: 'It sees you! Get away!', asleep: 'It looks at the weather. Sail on.', glassRun: 'No wind. Let go, lean, and let it run.',
  spin: 'Round and round you go.', still2: 'Look about you. Then press an arrow.',
  catchWho: 'CATCH {who}', yourself: 'YOURSELF', theRing: 'THE RING', hush: 'It is quiet. Ping it with Q.', near: 'Go closer.', breath: 'Out of breath. Now!', heels: 'Stay on their heels.',
};
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
export const clockText = left => {
  const s = Math.max(0, Math.ceil(left - 1e-6));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const walkerOf = (ctx, you) => ctx.walker?.state ?? ctx.walker ?? you;
export const fxOf = ctx => ctx.effects ?? createEffects(ctx.stage, ctx.kit);

// a place by name or as [x, z] → { x, z, r }, or null
export function spotOf(ctx, to) {
  if (Array.isArray(to)) return { x: to[0], z: to[1], r: 4 };
  const spot = ctx.spot?.(to) ?? ctx.ground?.SPOTS?.[to] ?? SPOTS[to];
  if (!spot) return null;
  const [x, z] = spot.at ?? [spot.x, spot.z];
  return { x, z, r: spot.r ?? 4 };
}

// the panel over the picture, written only when it changes
export function panel(ctx) {
  let drawn = '';
  return model => {
    const key = JSON.stringify(model);
    if (key === drawn) return;
    drawn = key;
    ctx.hud?.('job', model);
  };
}

// the ring through the points, sampled about every metre → { length, at(s, out), nearest(x, z) }
export function road(points) {
  const n = points.length, samples = [];
  const spline = (i, t) => [0, 1].map(k => {
    const [a, b, c, d] = [-1, 0, 1, 2].map(o => points[(i + o + n) % n][k]);
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  });
  let length = 0, before = spline(0, 0);
  for (let i = 0; i < n; i++) {
    const steps = Math.ceil(Math.hypot(points[(i + 1) % n][0] - points[i][0], points[(i + 1) % n][1] - points[i][1]));
    for (let k = 1; k <= steps; k++) {
      const p = spline(i, k / steps);
      samples.push({ s: length, x: before[0], z: before[1] });
      length += Math.hypot(p[0] - before[0], p[1] - before[1]);
      before = p;
    }
  }
  const wrapped = s => ((s % length) + length) % length;
  function at(s, out = {}) {
    s = wrapped(s);
    let lo = 0, hi = samples.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (samples[mid].s <= s) lo = mid; else hi = mid - 1; }
    const a = samples[lo], b = samples[(lo + 1) % samples.length], span = (lo + 1 < samples.length ? b.s : length) - a.s || 1;
    const k = (s - a.s) / span, ex = b.x - a.x, ez = b.z - a.z, long = Math.hypot(ex, ez) || 1;
    return Object.assign(out, { x: a.x + ex * k, z: a.z + ez * k, dx: ex / long, dz: ez / long });
  }
  const nearest = (x, z) => samples.reduce((best, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(best.x - x, best.z - z) ? p : best));
  return { length, at, nearest };
}

export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Keys an activity takes for itself while it runs (by place on the board): the walker and the view do not get them, for
// this listens before input.js does. down(code) is called once a press. Call tick() every update: when the activity
// waits under a card or a show, the keys go through again. In a test there is no page, and nothing listens
export function keys(codes, down) {
  const held = new Set();
  if (typeof addEventListener !== 'function' || typeof document === 'undefined') return { held, tick() {}, off() {} };
  let live = 0;
  const mine = e => codes.includes(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey && e.target?.type !== 'text';
  const press = e => {
    if (!mine(e) || performance.now() - live > 250) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    held.add(e.code);
    if (!e.repeat) down?.(e.code);
  };
  const lift = e => held.delete(e.code), blur = () => held.clear();
  addEventListener('keydown', press, true);
  addEventListener('keyup', lift, true);
  addEventListener('blur', blur);
  return {
    held,
    tick() { live = performance.now(); },
    off() { removeEventListener('keydown', press, true); removeEventListener('keyup', lift, true); removeEventListener('blur', blur); held.clear(); },
  };
}

// a page element: el('div', 'name', child or text …). Null where there is no page
export function el(tag, className = '', ...inside) {
  if (typeof document === 'undefined') return null;
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...inside.flat().filter(x => x !== null && x !== undefined && x !== false && x !== ''));
  return node;
}

// one sheet of looks, put in the page once
export function looks(id, css) {
  if (typeof document === 'undefined' || document.getElementById(id)) return;
  document.head.append(Object.assign(document.createElement('style'), { id, textContent: css }));
}
