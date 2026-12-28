// The activity 'carry' (architecture.md, section 5; critique C3). ACTS' file. A glass ball (or, as `what` says, the old
// model or a sleeping Zip) waits at `from`; walk up to it
// and it stays in front of you on a soft spring (no free physics), and you go slower under it. The spring is between you
// and the ball, not the ground: stop, and it stops with you; turn, and it swings round. An eye that sees it move
// breaks it: stand still while it looks. It says so before it does (the cone flickers and ticks), and a ping turns it to
// where you pinged from. `eyes` says in words what there is: one, two in turn, two and one that is dark, or none. In the
// dark there may be lights to pick up on the way (`lights`).
// Corks (the blow TWO CORKS): no eyes, two holes side by side, and whoever sits in a hole puffs a cork back up the way
// when you bring it too near at the wrong moment. The third puff is a miss. `how: 'push'` is acts/push.js.
// Resting places (`rest`, plan M4-2: DOES SHE STILL ASK?): points on a long way. Pass one with the thing and a new try
// starts there, with two eyes on each leg, and two more beside the straight line from the start to the end
import { SAY, clamp, fill, fxOf, panel, walkerOf } from './shared.js';
import { createPush } from './push.js';
import { lightReach } from '../move/toys.js';
import { heightAt } from '../world/here.js';

export const FIELDS = { what: 'string', count: 'number', from: 'point', to: 'point', how: 'string', fragile: 'boolean', eyes: 'string', lights: 'number', rest: 'points' };
// what is carried as itself, not as a ball of glass: a part of a .glb, `sink` m under the middle of the ball
// aside: it rides farther to the side than the ball, to be seen past your name
const MODELS = { 'old model': { file: 'prop_cache', part: 2, sink: 0.6, scale: 1.15, aside: 0.9, hole: 2.3 } };
// m: a resting place is passed within `at`; a new try from farther than `warp` sets you down there; from within `taken`
// of the start, the thing is taken up anew and every resting place counts again
export const REST = { at: 5, warp: 25, taken: 8 };

// speed: m/s under it; ahead: m in front of you; lag: s it trails when you move; spring, damp: how softly; look, turn, away, warn: s of one
// round of an eye; range, half: of what it sees; side: m beside the way; moves: m/s that it can see.
// ahead, aside (rad to the right) and r: the ball shows past your own light when you push it straight away from the camera;
// hole is wide enough for a ball held aside to drop in when you walk straight at it. longer: s more of warning for who
// took Tirza's offer (step.easier); it comes out of the time an eye looks away, so no round gets out of step
export const CARRY = { speed: 6.5, ahead: 2, aside: 0.65, lag: 0.05, r: 0.75, spring: 250, damp: 30, pick: 2.2, hole: 1.8, look: 2, turn: 0.45, away: 1.45, warn: 0.7,
  range: 13, half: 0.42, side: 8, moves: 0.9, grace: 0.15, pinged: 3, longer: 0.6 };
// corks. apart: m between the two holes; every: s from puff to puff (the two take turns); warn: s it shows before;
// reach: m a puff blows; blows: how many puffs end it; back: s a blown cork flies. r, ahead, aside: a cork is big, and
// rolls ahead of you and a little to the right, to be seen past your own light (it still goes into a hole you walk at)
export const CORK = { apart: 10, every: 4, warn: 1, reach: 8, blows: 3, back: 0.75, r: 0.78, ahead: 3, aside: 0.45 };
const isCork = step => /cork/i.test(step.english?.what ?? step.what ?? '');
const ROUND = CARRY.look + CARRY.turn + CARRY.away + CARRY.warn;

// words about eyes → where they stand: at (share of the way), side (-1 left, 1 right), late (share of a round), dark.
// Between the two is a gap to wait in; the dark eye looks at that gap
const EYES = {
  none: [],
  one: [{ at: 0.5, side: 1 }],
  two: [{ at: 0.3, side: 1 }, { at: 0.73, side: -1, late: 0.5 }],
  dark: [{ at: 0.3, side: 1 }, { at: 0.73, side: -1, late: 0.5 }, { at: 0.52, side: 1, late: 0.25, dark: true }],
};
// on a way with resting places, for whoever heads straight for the end and passes them by
const STRAIGHT = [{ at: 0.4, side: 1, late: 0.25 }, { at: 0.72, side: -1, late: 0.6 }];
export function parseEyes(step) {
  const spec = step.eyes;
  if (spec === undefined && isCork(step)) return EYES.none;
  if (Array.isArray(spec)) return spec;
  if (typeof spec === 'number') return EYES[['none', 'one', 'two', 'dark'][spec] ?? 'dark'];
  if (typeof spec !== 'string') return step.fragile === false ? EYES.none : EYES.one;
  return EYES[/no eye|none/i.test(spec) ? 'none' : /dark/i.test(spec) ? 'dark' : /two/i.test(spec) ? 'two' : 'one'];
}

const heading = (dx, dz) => Math.atan2(-dx, -dz); // as the walker's: 0 is north
const turnTo = (a, b) => ((b - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;

// a point a share of the way along a line of points, `across` m to the side of it (positive: the way's right)
function on(points, share, across = 0) {
  const long = points.map((p, i) => (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0));
  let left = share * long.reduce((a, b) => a + b, 0), i = 1;
  while (i < points.length - 1 && left > long[i]) left -= long[i++];
  const [ax, az] = points[i - 1], [bx, bz] = points[i], d = long[i] || 1, fx = (bx - ax) / d, fz = (bz - az) / d;
  return [ax + fx * left - fz * across, az + fz * left + fx * across];
}
// with resting places: the stops, the way through them, and where each stop is along it. The legs are straight: a player
// heads for what NEXT shows and for what can be seen, not along a planned way (along one, no eye was ever met)
function walked(step) {
  const stops = [step.from, ...step.rest, step.to];
  return { stops, path: stops, at: stops.map((_, i) => i) };
}

// the way, the eyes and the lights of a step, pure
export function layout(step) {
  const [ax, az] = step.from, [bx, bz] = step.to, long = Math.hypot(bx - ax, bz - az);
  const legs = step.rest ? walked(step) : null;
  const eyeAt = (eye, line, late) => {
    const [x, z] = on(line, eye.at, eye.side * CARRY.side), [px, pz] = on(line, eye.at), look = heading(px - x, pz - z);
    return { x, z, y: heightAt(x, z), look, away: look + 2.6 * eye.side, late, dark: Boolean(eye.dark), ...(step.easier ? { warn: CARRY.warn + CARRY.longer } : {}) };
  };
  // two eyes to each leg of a long way, the data's own where it names them; a short way has its one set over the whole
  const set = legs && step.eyes === undefined ? EYES.two : parseEyes(step);
  const whole = (list) => list.map(eye => eyeAt(eye, [step.from, step.to], (eye.late ?? 0) * ROUND));
  const eyes = legs
    ? [
      ...legs.stops.slice(1).flatMap((_, i) => set.map(eye => eyeAt(eye, legs.path.slice(legs.at[i], legs.at[i + 1] + 1), ((eye.late ?? 0) + i / 3) * ROUND))),
      ...whole(step.eyes === undefined ? STRAIGHT : []),
    ]
    : whole(set);
  const lights = Array.from({ length: step.lights ?? 0 }, (_, i) => {
    const [x, z] = on([step.from, step.to], (i + 1) / ((step.lights ?? 0) + 1), 1.4 * Math.sin((i + 1) * 2.4));
    return [x, heightAt(x, z) + 1, z];
  });
  return { from: [ax, az], to: [bx, bz], long, eyes, lights, ...(legs ? { path: legs.path, at: legs.at } : {}) };
}

// where an eye looks at a time of its own: { dir, state: 'look' | 'turn' | 'away' | 'warn', sees }
export function gaze(eye, time) {
  const u = (((time + eye.late) % ROUND) + ROUND) % ROUND, swing = turnTo(eye.look, eye.away), warn = eye.warn ?? CARRY.warn;
  if (u < CARRY.look) return { dir: eye.look, state: 'look', sees: u > CARRY.grace };
  if (u < CARRY.look + CARRY.turn) return { dir: eye.look + swing * ((u - CARRY.look) / CARRY.turn), state: 'turn', sees: false };
  if (u < ROUND - warn) return { dir: eye.away, state: 'away', sees: false };
  return { dir: eye.away - swing * ((u - (ROUND - warn)) / warn), state: 'warn', sees: false };
}
export const inCone = (eye, dir, p, range = CARRY.range, half = CARRY.half) => {
  const dx = p.x - eye.x, dz = p.z - eye.z, d = Math.hypot(dx, dz);
  return d <= range && d > 0.01 && Math.abs(turnTo(dir, heading(dx, dz))) <= half;
};

// ---- what is seen ----
const sphere = (b, r, y, colours, sides) => {
  for (let j = 0; j < colours.length; j++) {
    const points = [], radius = [];
    for (let k = 0; k <= 2; k++) {
      const a = (Math.PI * (j + k / 2)) / colours.length;
      points.push([0, y - r * Math.cos(a), 0]);
      radius.push(Math.max(0.02, r * Math.sin(a)));
    }
    const [body, rim, glow] = colours[j];
    b.paint(body, rim, { glow }).tube(points, radius, sides);
  }
};
function ballMesh(ctx) {
  if (!ctx.kit?.build) return null;
  const b = ctx.kit.build(), glass = ['#0C3A52', '#8FF5E1', 0.25];
  sphere(b, CARRY.r, 0, [glass, glass, ['#B07A2A', '#FFD9A0', 0.9], glass, glass], 14);
  return b.done('carried ball', { cast: false });
}
// a cork on its side: a short fat barrel with the grain round it, its axis along its own x
function corkMesh(ctx) {
  if (!ctx.kit?.build) return null;
  const b = ctx.kit.build();
  b.paint('#B57C44', '#FFD9A0', { glow: 0.3 }).tube([[-1.05, 0, 0], [-1.02, 0, 0], [-0.96, 0, 0], [0.96, 0, 0], [1.02, 0, 0], [1.05, 0, 0]], [0.02, 0.6, 0.7, 0.8, 0.66, 0.02], 16);
  for (const x of [-0.48, 0.38]) b.paint('#7A4E27', '#E0AE72', { glow: 0.2 }).tube([[x, 0, 0], [x + 0.12, 0, 0]], [0.79, 0.8], 16);
  return b.done('cork', { cast: false });
}
const SLEEPER = 0.85; // rad to the right: a small thin thing rides farther aside than the ball, to be seen past your name
// a small Zip fast asleep, as his thousand are drawn (isle/view/places/underside.js): the hood and two eyes, shut, and
// the z of its snores above. It faces +z, its feet R under the middle of the thing
function sleeperMeshes(ctx) {
  if (!ctx.kit?.build) return null;
  const k = 2.7, y = up => up * k - CARRY.r, b = ctx.kit.build(), z = ctx.kit.build();
  b.paint('#3B1C70', '#9A6BFF', { glow: 0.35 }).tube([[0, y(0), 0], [0, y(0.3), 0]], [0.15 * k, 0.09 * k], 12);
  b.paint('#4A2A8C', '#B89CFF', { glow: 0.3 }).tube([[0, y(0.28), 0], [0, y(0.42), 0], [0, y(0.62), -0.05 * k]], [0.05 * k, 0.14 * k, 0.01 * k], 12);
  b.paint('#B8F53C', '#F2FFC9', { glow: 1.6 });
  for (const e of [-0.065 * k, 0.065 * k]) b.tube([[e - 0.05 * k, y(0.425), 0.14 * k], [e, y(0.4), 0.15 * k], [e + 0.05 * k, y(0.425), 0.14 * k]], 0.014 * k, 5); // shut: two lids that sag
  z.paint('#E8FFB8', '#FFFFFF', { glow: 1.4 }); // up and to the right as you look at it, away from your own light
  for (const [cx, cy, half] of [[0.55, 1.1, 0.13], [0.98, 1.55, 0.2]]) z.tube([[cx - half, cy + half, 0], [cx + half, cy + half, 0], [cx - half, cy - half, 0], [cx + half, cy - half, 0]], 0.036, 5);
  const body = b.done('sleeping Zip', { cast: false }), snore = z.done('snore', { cast: false });
  snore.parent = body;
  return { body, snore };
}
function eyeMesh(ctx, eye) {
  if (!ctx.kit?.build) return null;
  const pole = ctx.kit.build();
  pole.paint('#141C36', '#6C7FA8').tube([[0, 0, 0], [0, 4.3, 0]], [0.28, 0.14], 7);
  const stand = pole.done('eye pole', { cast: false });
  stand.position.set(eye.x, eye.y, eye.z);
  const b = ctx.kit.build(), white = eye.dark ? ['#1C2240', '#6C7FA8', 0.05] : ['#C9D3EE', '#FFFFFF', 0.45];
  sphere(b, 0.68, 0, [white, white, white, white], 14);
  b.paint(eye.dark ? '#0A0D1C' : '#10172E', eye.dark ? '#46507A' : '#FFB84D', { glow: 0.3 }).box(0, 0, 0.66, 0.46, 0.46, 0.14, { bevel: 0.12 });
  const head = b.done('eye', { cast: false });
  head.position.set(eye.x, eye.y + 4.85, eye.z);
  return { stand, head };
}

// the eyes of an activity: their cones, their heads, the warning before a look, and a ping that turns them.
// list: [{ x, z, y, look, away, late, dark }] as layout() gives them. A watcher of another kind brings its own
// gaze(time), may move itself in gaze (x, z), and stands without a pole (bare: true)
export function createEyes(ctx, fx, list, { range = CARRY.range, half = CARRY.half } = {}) {
  const eyes = list.map(eye => ({ ...eye, pinged: null }));
  for (const eye of eyes) eye.now = eye.gaze ? eye.gaze(0) : gaze(eye, 0); // (called on it: a walker moves itself)
  const cones = eyes.map(eye => fx.fan(eye.x, eye.z, eye.now.dir, half, range, { colour: eye.dark ? '#6C7FA8' : '#EAF6FF', alpha: 0.1 }));
  const meshes = eyes.map(eye => (eye.bare ? null : eyeMesh(ctx, eye)));
  let time = 0, tick = 0;
  return {
    eyes,
    get time() { return time; },
    // → the eyes that look at one of the points now
    update(dt, me, points = []) {
      time += dt;
      const seeing = [];
      let warns = false;
      eyes.forEach((eye, i) => {
        const own = eye.gaze ? eye.gaze(time) : gaze(eye, time); // (a walker among them moves itself here)
        if (eye.pinged) {
          eye.pinged.t -= dt;
          eye.now = { dir: heading(eye.pinged.x - eye.x, eye.pinged.z - eye.z), state: 'pinged', sees: true };
          if (eye.pinged.t <= 0) eye.pinged = null;
        } else eye.now = own;
        const { dir, state: does } = eye.now;
        if (eye.now.sees && points.some(p => inCone(eye, dir, p, range, half))) seeing.push(eye);
        if (does === 'warn' && me && Math.hypot(me.x - eye.x, me.z - eye.z) < range + 11) warns = true;
        const flicker = does === 'warn' && Math.floor(time * 9) % 2 === 0;
        const alpha = does === 'look' ? (eye.dark ? 0.2 : 0.42) : does === 'pinged' ? 0.3 : does === 'warn' ? (flicker ? 0.5 : 0.12) : eye.dark ? 0.035 : 0.07;
        cones[i].set({ x: eye.x, z: eye.z, dir, alpha, colour: does === 'pinged' ? '#8FF5E1' : flicker ? '#FFFFFF' : eye.dark ? '#6C7FA8' : '#EAF6FF' });
        meshes[i]?.head.rotation.set(0, dir + Math.PI, 0);
      });
      tick -= dt;
      if (warns && tick <= 0) { ctx.sound?.('chip', { step: 9 }); tick = 0.23; }
      return seeing;
    },
    // a ping turns an eye to where you pinged from
    ping(e) {
      for (const eye of eyes) if (Math.hypot(e.x - eye.x, e.z - eye.z) < 30) eye.pinged = { x: e.x, z: e.z, t: CARRY.pinged };
    },
    off() {
      cones.forEach(cone => cone.off());
      for (const mesh of meshes) { mesh?.stand.dispose(); mesh?.head.dispose(); }
    },
  };
}

export function create(step, ctx) {
  if (step.how === 'push') return createPush(step, ctx);
  const fx = fxOf(ctx), way = layout(step), shown = panel(ctx), count = step.count ?? 1, hang = step.how === 'hang';
  const marks = [], add = mark => (marks.push(mark), mark), cork = isCork(step), R = cork ? CORK.r : CARRY.r, AHEAD = cork ? CORK.ahead : CARRY.ahead;
  const [ax, az] = way.from, [bx, bz] = way.to;
  const across = [-(bz - az) / way.long, (bx - ax) / way.long]; // to the side of the way
  add(fx.strip(way.path ?? [way.from, way.to], 7, { colour: '#EAF6FF', alpha: 0.05 }));
  // where you rested last: a new try starts there, until the thing is taken up at its first place again
  const key = `${step.job ?? ''}.${step.id}`, who = walkerOf(ctx);
  let passed = step.rest ? who?.memo?.rest?.[key] ?? -1 : -1;
  if (passed >= 0 && Math.hypot(who.x - ax, who.z - az) < REST.taken) { delete who.memo.rest[key]; passed = -1; }
  const [sx, sz] = passed >= 0 ? step.rest[passed] : way.from;
  const next = () => step.rest?.[passed + 1] ?? way.to; // the resting place ahead of you, else the end
  // where a try starts: behind the last resting place (or the start), looking the way ahead along the walked way
  const spot = () => {
    const [x, z] = passed >= 0 ? step.rest[passed] : way.from;
    const [ahx, ahz] = way.path?.slice(passed >= 0 ? way.at[passed + 1] : 0).find(p => Math.hypot(p[0] - x, p[1] - z) > 4) ?? way.to;
    const h = heading(ahx - x, ahz - z);
    return { x: x + Math.sin(h) * 3, z: z + Math.cos(h) * 3, heading: h };
  };
  const rests = (step.rest ?? []).map(([x, z], k) => {
    const colour = k <= passed ? '#FFB84D' : '#8FF5E1';
    return {
      x, z, k, y: heightAt(x, z),
      hoop: add(fx.hoop(x, z, REST.at - 1.5, { colour, thick: 0.22, dashes: 10 })),
      beam: add(fx.beam({ at: [x, heightAt(x, z), z], height: 9, width: 1.2, colour, alpha: 0.35 })),
      sign: ctx.sign?.(SAY.restSign),
    };
  });
  add(fx.hoop(sx, sz, 1.8, { colour: '#8FF5E1', thick: 0.12, dashes: 12 }));
  const holes = (cork && count > 1 ? [-0.5, 0.5] : [0]).map((share, k) => {
    const x = bx + across[0] * share * CORK.apart, z = bz + across[1] * share * CORK.apart;
    const hole = { x, z, k, full: false, u: (k * CORK.every) / 2 };
    hole.disc = add(fx.disc(x, z, cork ? 1.7 : 1.3, { colour: '#02040C', alpha: 0.92 }));
    add(fx.hoop(x, z, cork ? 1.8 : 1.4, { colour: '#FFB84D', thick: 0.16 }));
    hole.beam = add(fx.beam({ at: [x, heightAt(x, z), z], height: 18, width: 0.9, colour: '#FFB84D', alpha: 0.3 }));
    if (cork) hole.ring = add(fx.hoop(x, z, CORK.reach, { colour: '#8FB4FF', alpha: 0.2, dashes: 24, thick: 0.1 }));
    if (cork) hole.cheeks = add(fx.hoop(x, z, 1.8, { colour: '#EAF6FF', alpha: 0, thick: 0.4 })); // they fill before it blows
    return hole;
  });
  const watch = createEyes(ctx, fx, way.eyes);
  const lights = way.lights.map(at => ({ at, lit: true })), dots = way.lights.length ? add(fx.dots(way.lights, { colour: '#FFB84D', size: 0.38 })) : null;
  const sleeper = step.what === 'sleeping copy' ? sleeperMeshes(ctx) : null;
  const ball = cork ? corkMesh(ctx) : sleeper?.body ?? ballMesh(ctx), eyes = watch.eyes;
  let blows = 0, blown = null, spin = 0, hole = holes[0];

  const b = { x: sx, y: heightAt(sx, sz) + R, z: sz, vx: 0, vz: 0 }, rel = { x: 0, z: 0, vx: 0, vz: 0 }; // rel: from you to it
  let me = null, state = 'free', time = 0, after = 0, holed = 0, got = 0, model = null;
  const home = () => Object.assign(b, { x: ax, z: az, y: heightAt(ax, az) + R, vx: 0, vz: 0 });
  // the thing itself instead of the ball, when its file is in
  const spec = MODELS[step.english?.what ?? step.what];
  if (spec && ctx.kit?.build && ctx.stage?.scene) {
    import('../isle/view/toys.js').then(async m => {
      const parts = await m.pieces(ctx.stage.scene, spec.file);
      if (state !== 'done' && parts[spec.part]) model = m.bake(ctx.stage, 'carried thing', parts, [[spec.part, 0, 0, 0, 0, spec.scale]]);
    }).catch(e => console.warn(`acts/carry.js: ${step.what} stays a ball of glass`, e));
  }
  // a new try from the last resting place: you are set down behind it, unless you are there (the panel says why)
  if (passed >= 0 && who && Math.hypot(who.x - sx, who.z - sz) > REST.warp) ctx.warp?.(spot());

  function follow(dt) {
    const vx = me.vx ?? 0, vz = me.vz ?? 0, trail = Math.min(CARRY.lag, 0.45 / (Math.hypot(vx, vz) || 1));
    const toward = (me.heading ?? 0) - (cork ? CORK.aside : spec?.aside ?? (sleeper ? SLEEPER : CARRY.aside));
    const tx = -Math.sin(toward) * AHEAD - vx * trail, tz = -Math.cos(toward) * AHEAD - vz * trail;
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      rel.vx += ((tx - rel.x) * CARRY.spring - rel.vx * CARRY.damp) * h;
      rel.vz += ((tz - rel.z) * CARRY.spring - rel.vz * CARRY.damp) * h;
      rel.x += rel.vx * h;
      rel.z += rel.vz * h;
    }
    Object.assign(b, { x: me.x + rel.x, z: me.z + rel.z, vx: vx + rel.vx, vz: vz + rel.vz });
    b.y = hang ? me.y + 0.9 : heightAt(b.x, b.z) + R;
  }
  const open = () => holes.filter(h => !h.full);
  const nearest = () => open().reduce((best, h) => (!best || Math.hypot(b.x - h.x, b.z - h.z) < Math.hypot(b.x - best.x, b.z - best.z) ? h : best), null) ?? holes[0];
  // whoever sits in a hole: it shows when it is about to puff, and what is near it then flies back
  function puffs(dt) {
    for (const h of holes) {
      if (!cork || h.full) continue;
      const u = (time + (h.k * CORK.every) / 2) % CORK.every, fires = u < h.u, warns = u > CORK.every - CORK.warn;
      h.u = u;
      const flicker = warns && Math.floor(time * 10) % 2 === 0;
      h.ring.set({ alpha: warns ? (flicker ? 0.75 : 0.35) : 0.16, colour: warns ? '#EAF6FF' : '#8FB4FF' });
      h.warn = warns;
      const full = warns ? (u - (CORK.every - CORK.warn)) / CORK.warn : 0;
      h.cheeks.set({ radius: 1.8 + 1.6 * full, alpha: warns ? 0.25 + 0.55 * full : 0 });
      if (warns && !h.hissed) { h.hissed = true; if (Math.hypot(me.x - h.x, me.z - h.z) < 30) ctx.sound?.('chip', { step: 7 }); }
      if (!warns) h.hissed = false;
      if (warns && Math.random() < dt * 14) fx.burst({ at: [h.x, heightAt(h.x, h.z) + 0.3, h.z], n: 2, colour: '#BFD8FF', speed: 0.8, up: 2.2, gravity: -1, length: 0.5 });
      if (!fires) continue;
      fx.ring({ at: [h.x, heightAt(h.x, h.z) + 0.2, h.z], size: CORK.reach, colour: '#EAF6FF', length: 0.45, start: 1.2, thick: 0.3 });
      fx.burst({ at: [h.x, heightAt(h.x, h.z) + 0.4, h.z], n: 34, colour: '#BFD8FF', speed: 7, up: 3, gravity: 2, length: 0.6 });
      if (Math.hypot(me.x - h.x, me.z - h.z) < 30) ctx.sound?.('shove');
      if ((state === 'carry' || state === 'free') && Math.hypot(b.x - h.x, b.z - h.z) < CORK.reach) blow(h);
    }
  }
  function blow(h) {
    if (Math.hypot(b.x - ax, b.z - az) < 2) return;
    blows++;
    blown = { x: b.x, y: b.y, z: b.z, t: 0 };
    state = 'blown';
    me.slow = 0;
    fx.screen({ shake: 0.07, length: 0.22 });
    if (blows < CORK.blows) ctx.line?.(step.miss ?? '');
  }
  function smash() {
    state = 'broken';
    after = 0;
    me.slow = 0;
    (me.memo ??= {})[step.id] = true;
    fx.burst({ at: [b.x, b.y, b.z], n: 70, colour: '#CFF8FF', speed: 6, up: 5, gravity: 16, kind: 1, size: 0.11, length: 1 });
    fx.ring({ at: [b.x, b.y, b.z], size: 5, colour: '#FFFFFF', length: 0.45 });
    fx.screen({ shake: 0.1, length: 0.25 });
    ctx.sound?.('shove');
    ctx.sound?.('dizzy');
  }

  return {
    way,
    get rested() { return passed; }, // the last resting place passed, -1 before the first
    // R: behind the ball where it waits, facing the way
    home: () => (way.path ? spot() : { x: ax - ((bx - ax) / way.long) * 3, z: az - ((bz - az) / way.long) * 3, heading: heading(bx - ax, bz - az) }),
    get target() {
      if (state !== 'carry') return { x: b.x, z: b.z };
      if (step.rest && passed < step.rest.length - 1) { const [x, z] = next(); return { x, z }; }
      const h = nearest();
      return { x: h.x, z: h.z };
    },
    get holes() { return holes.map(h => ({ x: h.x, z: h.z, full: h.full, warns: Boolean(h.warn), next: CORK.every - h.u })); },
    get blows() { return blows; },
    get ball() { return { x: b.x, y: b.y, z: b.z, state, speed: Math.hypot(b.vx, b.vz) }; },
    get eyes() { return eyes.map(eye => ({ ...eye.now, x: eye.x, z: eye.z, dark: eye.dark })); },
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (state === 'done') return;
      time += dt;
      const sees = watch.update(dt, me, [b, me]).length > 0;
      puffs(dt);
      if (state === 'free' && Math.hypot(me.x - b.x, me.z - b.z) < (cork ? CORK.ahead : CARRY.pick) && Math.abs(me.y - b.y) < 3) {
        state = 'carry';
        Object.assign(rel, { x: b.x - me.x, z: b.z - me.z, vx: 0, vz: 0 });
        ctx.sound?.('spark', { step: 2 });
        fx.ring({ at: [b.x, me.y, b.z], size: 2.5, colour: '#8FF5E1', length: 0.4 });
      }
      if (state === 'carry') for (const r of rests) {
        if (r.k <= passed || Math.hypot(me.x - r.x, me.z - r.z) > REST.at) continue;
        passed = r.k;
        ((me.memo ??= {}).rest ??= {})[key] = r.k;
        r.hoop.set({ colour: '#FFB84D' });
        r.beam.set({ colour: '#FFB84D' });
        fx.burst({ at: [r.x, r.y + 1.2, r.z], n: 30, colour: '#FFB84D', speed: 3, up: 4 });
        ctx.sound?.('answer');
        ctx.line?.(SAY.rest);
      }
      for (const r of rests) if (r.sign) ctx.hang?.(r.sign, r.x, r.y + 3.2, r.z);
      if (state === 'carry') {
        me.slow = CARRY.speed;
        follow(dt);
        const moves = Math.hypot(b.vx, b.vz) > CARRY.moves || Math.hypot(me.vx ?? 0, me.vz ?? 0) > CARRY.moves + 0.6;
        const near = nearest();
        if (state !== 'carry') { /* a puff took it just now */ } else if (sees && moves && step.fragile !== false && !cork) smash();
        else if (Math.hypot(b.x - near.x, b.z - near.z) < (spec?.hole ?? CARRY.hole)) {
          state = 'sink';
          hole = near;
          after = 0;
          me.slow = 0;
          ctx.sound?.('answer');
        }
      } else if (state === 'blown') { // it sails back to where it started, over your head
        blown.t += dt;
        const k = Math.min(1, blown.t / CORK.back), y = heightAt(ax, az) + R;
        Object.assign(b, { x: blown.x + (ax - blown.x) * k, z: blown.z + (az - blown.z) * k, y: blown.y + (y - blown.y) * k + 6 * k * (1 - k), vx: 0, vz: 0 });
        if (k >= 1) {
          fx.burst({ at: [b.x, b.y, b.z], n: 12, colour: '#FFD9A0', speed: 2, up: 2 });
          ctx.sound?.('chip', { step: 1 });
          if (blows >= CORK.blows) { state = 'done'; ctx.miss('puff'); } else { state = 'free'; home(); }
        }
      } else if (state === 'sink') {
        after += dt;
        const k = Math.min(1, after / 0.45);
        Object.assign(b, { x: b.x + (hole.x - b.x) * k, z: b.z + (hole.z - b.z) * k, y: heightAt(hole.x, hole.z) + R - (R + 0.75) * k * k });
        if (k >= 1) {
          holed++;
          if (me.memo?.rest) delete me.memo.rest[key];
          fx.burst({ at: [hole.x, heightAt(hole.x, hole.z) + 0.3, hole.z], n: 40, colour: '#FFB84D', speed: 3, up: 7 });
          if (cork) { // a cork stays in: that hole puffs no more
            hole.full = true;
            hole.disc.set({ colour: '#8A5A30', alpha: 0.95 });
            hole.beam.set({ alpha: 0 });
            hole.ring?.set({ alpha: 0 });
            hole.cheeks?.set({ alpha: 0 });
          }
          if (holed >= count) {
            state = 'done';
            const broke = Boolean(me.memo?.[step.id]);
            if (me.memo) delete me.memo[step.id];
            ctx.win({ light: got, seen: false, broke, seconds: time });
          } else { state = 'free'; home(); }
        }
      } else if (state === 'broken') {
        after += dt;
        if (after >= 0.8) { state = 'done'; ctx.miss('seen'); }
      }
      // the lights in the dark
      lights.forEach((one, i) => {
        if (!one.lit || Math.hypot(me.x - one.at[0], me.z - one.at[2]) > lightReach(me) || Math.abs(me.y + 1 - one.at[1]) > 3) return;
        one.lit = false;
        got++;
        dots.hide(i);
        fx.burst({ at: one.at, n: 10, colour: '#FFB84D', speed: 2.5, up: 2.5 });
        ctx.sound?.('spark', { step: got });
      });
      if (model) { // the thing as it is: it does not roll, it looks the way it goes
        ball?.setEnabled(false);
        model.setEnabled(state !== 'broken' && state !== 'done');
        model.position.set(b.x, b.y - spec.sink, b.z);
        if (Math.hypot(b.vx, b.vz) > 0.6) model.rotation.y = heading(b.vx, b.vz) + Math.PI;
      } else if (ball) {
        ball.setEnabled(state !== 'broken' && state !== 'done');
        ball.position.set(b.x, b.y, b.z);
        if (cork) { // it rolls across the way it goes
          const v = Math.hypot(b.vx, b.vz);
          if (v > 0.3) ball.rotation.y = heading(b.vx, b.vz);
          ball.rotation.x = spin -= (state === 'blown' ? 14 : v / R) * dt;
        } else if (sleeper) { // it does not roll: it hangs, turned to you, and snores very fast
          if (Math.hypot(me.x - b.x, me.z - b.z) > 0.5) ball.rotation.y = Math.atan2(me.x - b.x, me.z - b.z);
          ball.rotation.z = 0.14 * Math.sin(time * 1.7);
          ball.scaling.y = 1 + 0.035 * Math.sin(time * 9);
          sleeper.snore.position.y = 0.07 * Math.sin(time * 9);
        } else {
          ball.rotation.x += (b.vz * dt) / CARRY.r;
          ball.rotation.z -= (b.vx * dt) / CARRY.r;
        }
      }
      if (state !== 'done') {
        const named = Boolean(spec) || step.what === 'sleeping copy'; // a thing with a name is "it", not "the ball"
        shown({
          title: cork && count > 1 ? step.many ?? step.what : step.what ?? '',
          text: cork ? (state === 'free' ? SAY.push : SAY.puff) : state === 'free' ? (passed >= 0 ? SAY.rested : named ? SAY.walkIt : SAY.walk) : eyes.length ? (named ? SAY.stillIt : SAY.stillBall) : way.lights.length ? SAY.take : '',
          time: cork ? fill(SAY.corks, { n: holed, of: count }) : rests.length ? fill(SAY.rests, { n: passed + 1, of: rests.length }) : way.lights.length ? (got === 1 ? SAY.light : fill(SAY.lights, { n: got })) : count > 1 ? fill(SAY.balls, { n: holed, of: count }) : '',
        });
      }
    },
    on(e) {
      if (e.type === 'ping') watch.ping(e);
    },
    end() {
      state = 'done';
      marks.forEach(mark => mark.off());
      watch.off();
      ball?.dispose();
      model?.dispose();
      for (const r of rests) r.sign?.dispose();
      if (me) me.slow = 0;
      shown(null);
    },
  };
}

export function simulate(step, skill, rnd) { // how the bots play it: in the dark nothing can go wrong
  const won = isCork(step) ? rnd() < clamp(skill * 0.9, 0.05, 0.97) : !parseEyes(step).length || rnd() < skill;
  return { won, seconds: 16 + 20 * rnd(), light: won ? Math.round((step.lights ?? 0) * (0.6 + 0.4 * rnd())) : 0, seen: !won };
}
