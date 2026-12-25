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
  still: 'Stand still when it looks.', walk: 'Walk up to the ball.', take: 'Take the lights on your way.', light: '1 light', lights: '{n} lights', balls: '{n} of {of}',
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

export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
