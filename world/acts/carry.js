// The activity 'carry' (architecture.md, section 5; critique C3). ACTS' file. A glass ball waits at `from`; walk up to it
// and it stays in front of you on a soft spring (no free physics), and you go slower under it. The spring is between you
// and the ball, not the ground: stop, and it stops with you; turn, and it swings round. An eye that sees it move
// breaks it: stand still while it looks. It says so before it does (the cone flickers and ticks), and a ping turns it to
// where you pinged from. `eyes` says in words what there is: one, two in turn, two and one that is dark, or none. In the
// dark there may be lights to pick up on the way (`lights`).
import { SAY, clamp, fill, fxOf, panel, walkerOf } from './shared.js';
import { lightReach } from '../move/toys.js';
import { heightAt } from '../world/here.js';

export const FIELDS = { what: 'string', count: 'number', from: 'point', to: 'point', how: 'string', fragile: 'boolean', eyes: 'string', lights: 'number' };

// speed: m/s under it; ahead: m in front of you; lag: s it trails when you move; spring, damp: how softly; look, turn, away, warn: s of one
// round of an eye; range, half: of what it sees; side: m beside the way; moves: m/s that it can see
export const CARRY = { speed: 6.5, ahead: 1.7, lag: 0.05, r: 0.55, spring: 250, damp: 30, pick: 2.2, hole: 1.5, look: 2, turn: 0.45, away: 1.45, warn: 0.7,
  range: 13, half: 0.42, side: 8, moves: 0.9, grace: 0.15, pinged: 3 };
const ROUND = CARRY.look + CARRY.turn + CARRY.away + CARRY.warn;

// words about eyes → where they stand: at (share of the way), side (-1 left, 1 right), late (share of a round), dark.
// Between the two is a gap to wait in; the dark eye looks at that gap
const EYES = {
  none: [],
  one: [{ at: 0.5, side: 1 }],
  two: [{ at: 0.3, side: 1 }, { at: 0.73, side: -1, late: 0.5 }],
  dark: [{ at: 0.3, side: 1 }, { at: 0.73, side: -1, late: 0.5 }, { at: 0.52, side: 1, late: 0.25, dark: true }],
};
export function parseEyes(step) {
  const spec = step.eyes;
  if (Array.isArray(spec)) return spec;
  if (typeof spec === 'number') return EYES[['none', 'one', 'two', 'dark'][spec] ?? 'dark'];
  if (typeof spec !== 'string') return step.fragile === false ? EYES.none : EYES.one;
  return EYES[/no eye|none/i.test(spec) ? 'none' : /dark/i.test(spec) ? 'dark' : /two/i.test(spec) ? 'two' : 'one'];
}

const heading = (dx, dz) => Math.atan2(-dx, -dz); // as the walker's: 0 is north
const turnTo = (a, b) => ((b - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;

// the way, the eyes and the lights of a step, pure
export function layout(step) {
  const [ax, az] = step.from, [bx, bz] = step.to, long = Math.hypot(bx - ax, bz - az), fx = (bx - ax) / long, fz = (bz - az) / long;
  const at = (share, across = 0) => [ax + fx * long * share - fz * across, az + fz * long * share + fx * across];
  const eyes = parseEyes(step).map(eye => {
    const [x, z] = at(eye.at, eye.side * CARRY.side), [px, pz] = at(eye.at), look = heading(px - x, pz - z);
    return { x, z, y: heightAt(x, z), look, away: look + 2.6 * eye.side, late: (eye.late ?? 0) * ROUND, dark: Boolean(eye.dark) };
  });
  const lights = Array.from({ length: step.lights ?? 0 }, (_, i) => {
    const [x, z] = at((i + 1) / ((step.lights ?? 0) + 1), 1.4 * Math.sin((i + 1) * 2.4));
    return [x, heightAt(x, z) + 1, z];
  });
  return { from: [ax, az], to: [bx, bz], long, eyes, lights };
}

// where an eye looks at a time of its own: { dir, state: 'look' | 'turn' | 'away' | 'warn', sees }
export function gaze(eye, time) {
  const u = (((time + eye.late) % ROUND) + ROUND) % ROUND, swing = turnTo(eye.look, eye.away);
  if (u < CARRY.look) return { dir: eye.look, state: 'look', sees: u > CARRY.grace };
  if (u < CARRY.look + CARRY.turn) return { dir: eye.look + swing * ((u - CARRY.look) / CARRY.turn), state: 'turn', sees: false };
  if (u < CARRY.look + CARRY.turn + CARRY.away) return { dir: eye.away, state: 'away', sees: false };
  return { dir: eye.away - swing * ((u - (ROUND - CARRY.warn)) / CARRY.warn), state: 'warn', sees: false };
}
export const inCone = (eye, dir, p) => {
  const dx = p.x - eye.x, dz = p.z - eye.z, d = Math.hypot(dx, dz);
  return d <= CARRY.range && d > 0.01 && Math.abs(turnTo(dir, heading(dx, dz))) <= CARRY.half;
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

export function create(step, ctx) {
  const fx = fxOf(ctx), way = layout(step), shown = panel(ctx), count = step.count ?? 1, hang = step.how === 'hang';
  const marks = [], add = mark => (marks.push(mark), mark);
  const [ax, az] = way.from, [bx, bz] = way.to;
  add(fx.strip([way.from, way.to], 7, { colour: '#EAF6FF', alpha: 0.05 }));
  add(fx.hoop(ax, az, 1.8, { colour: '#8FF5E1', thick: 0.12, dashes: 12 }));
  add(fx.disc(bx, bz, 1.3, { colour: '#02040C', alpha: 0.92 }));
  add(fx.hoop(bx, bz, 1.4, { colour: '#FFB84D', thick: 0.16 }));
  add(fx.beam({ at: [bx, heightAt(bx, bz), bz], height: 18, width: 0.9, colour: '#FFB84D', alpha: 0.3 }));
  const cones = way.eyes.map(eye => add(fx.fan(eye.x, eye.z, eye.look, CARRY.half, CARRY.range, { colour: eye.dark ? '#6C7FA8' : '#EAF6FF', alpha: 0.1 })));
  const lights = way.lights.map(at => ({ at, lit: true })), dots = way.lights.length ? add(fx.dots(way.lights, { colour: '#FFB84D', size: 0.38 })) : null;
  const meshes = way.eyes.map(eye => eyeMesh(ctx, eye)), ball = ballMesh(ctx);
  const eyes = way.eyes.map(eye => ({ ...eye, pinged: null, now: gaze(eye, 0) }));

  const b = { x: ax, y: heightAt(ax, az) + CARRY.r, z: az, vx: 0, vz: 0 }, rel = { x: 0, z: 0, vx: 0, vz: 0 }; // rel: from you to it
  let me = null, state = 'free', time = 0, after = 0, holed = 0, got = 0, tick = 0;
  const home = () => Object.assign(b, { x: ax, z: az, y: heightAt(ax, az) + CARRY.r, vx: 0, vz: 0 });

  function follow(dt) {
    const vx = me.vx ?? 0, vz = me.vz ?? 0, trail = Math.min(CARRY.lag, 0.45 / (Math.hypot(vx, vz) || 1));
    const tx = -Math.sin(me.heading ?? 0) * CARRY.ahead - vx * trail, tz = -Math.cos(me.heading ?? 0) * CARRY.ahead - vz * trail;
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      rel.vx += ((tx - rel.x) * CARRY.spring - rel.vx * CARRY.damp) * h;
      rel.vz += ((tz - rel.z) * CARRY.spring - rel.vz * CARRY.damp) * h;
      rel.x += rel.vx * h;
      rel.z += rel.vz * h;
    }
    Object.assign(b, { x: me.x + rel.x, z: me.z + rel.z, vx: vx + rel.vx, vz: vz + rel.vz });
    b.y = hang ? me.y + 0.9 : heightAt(b.x, b.z) + CARRY.r;
  }
  function watch(dt) {
    let sees = false, warns = false;
    eyes.forEach((eye, i) => {
      if (eye.pinged) {
        eye.pinged.t -= dt;
        eye.now = { dir: heading(eye.pinged.x - eye.x, eye.pinged.z - eye.z), state: 'pinged', sees: true };
        if (eye.pinged.t <= 0) eye.pinged = null;
      } else eye.now = gaze(eye, time);
      const { dir, state: does } = eye.now;
      if (eye.now.sees && me && (inCone(eye, dir, b) || inCone(eye, dir, me))) sees = true;
      if (does === 'warn' && me && Math.hypot(me.x - eye.x, me.z - eye.z) < 24) warns = true;
      const flicker = does === 'warn' && Math.floor(time * 9) % 2 === 0;
      const alpha = does === 'look' ? (eye.dark ? 0.2 : 0.42) : does === 'pinged' ? 0.3 : does === 'warn' ? (flicker ? 0.5 : 0.12) : eye.dark ? 0.035 : 0.07;
      cones[i].set({ dir, alpha, colour: does === 'pinged' ? '#8FF5E1' : flicker ? '#FFFFFF' : eye.dark ? '#6C7FA8' : '#EAF6FF' });
      meshes[i]?.head.rotation.set(0, dir + Math.PI, 0);
    });
    tick -= dt;
    if (warns && tick <= 0) { ctx.sound?.('chip', { step: 9 }); tick = 0.23; }
    return sees;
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
    // R: behind the ball where it waits, facing the hole
    home: () => ({ x: ax - ((bx - ax) / way.long) * 3, z: az - ((bz - az) / way.long) * 3, heading: heading(bx - ax, bz - az) }),
    get target() { const [x, z] = state === 'carry' ? way.to : [b.x, b.z]; return { x, z }; },
    get ball() { return { x: b.x, y: b.y, z: b.z, state, speed: Math.hypot(b.vx, b.vz) }; },
    get eyes() { return eyes.map(eye => ({ ...eye.now, x: eye.x, z: eye.z, dark: eye.dark })); },
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (state === 'done') return;
      time += dt;
      const sees = watch(dt);
      if (state === 'free' && Math.hypot(me.x - b.x, me.z - b.z) < CARRY.pick && Math.abs(me.y - b.y) < 3) {
        state = 'carry';
        Object.assign(rel, { x: b.x - me.x, z: b.z - me.z, vx: 0, vz: 0 });
        ctx.sound?.('spark', { step: 2 });
        fx.ring({ at: [b.x, me.y, b.z], size: 2.5, colour: '#8FF5E1', length: 0.4 });
      }
      if (state === 'carry') {
        me.slow = CARRY.speed;
        follow(dt);
        const moves = Math.hypot(b.vx, b.vz) > CARRY.moves || Math.hypot(me.vx ?? 0, me.vz ?? 0) > CARRY.moves + 0.6;
        if (sees && moves && step.fragile !== false) smash();
        else if (Math.hypot(b.x - bx, b.z - bz) < CARRY.hole) {
          state = 'sink';
          after = 0;
          me.slow = 0;
          ctx.sound?.('answer');
        }
      } else if (state === 'sink') {
        after += dt;
        const k = Math.min(1, after / 0.45);
        Object.assign(b, { x: b.x + (bx - b.x) * k, z: b.z + (bz - b.z) * k, y: heightAt(bx, bz) + CARRY.r - 1.3 * k * k });
        if (k >= 1) {
          holed++;
          fx.burst({ at: [bx, heightAt(bx, bz) + 0.3, bz], n: 40, colour: '#FFB84D', speed: 3, up: 7 });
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
      if (ball) {
        ball.setEnabled(state !== 'broken' && state !== 'done');
        ball.position.set(b.x, b.y, b.z);
        ball.rotation.x += (b.vz * dt) / CARRY.r;
        ball.rotation.z -= (b.vx * dt) / CARRY.r;
      }
      if (state !== 'done') {
        shown({
          title: (step.what ?? '').toUpperCase(),
          text: state === 'free' ? SAY.walk : eyes.length ? SAY.still : way.lights.length ? SAY.take : '',
          time: way.lights.length ? (got === 1 ? SAY.light : fill(SAY.lights, { n: got })) : count > 1 ? fill(SAY.balls, { n: holed, of: count }) : '',
        });
      }
    },
    on(e) {
      if (e.type !== 'ping') return;
      for (const eye of eyes) if (Math.hypot(e.x - eye.x, e.z - eye.z) < 30) eye.pinged = { x: e.x, z: e.z, t: CARRY.pinged };
    },
    end() {
      state = 'done';
      marks.forEach(mark => mark.off());
      ball?.dispose();
      for (const mesh of meshes) { mesh?.stand.dispose(); mesh?.head.dispose(); }
      if (me) me.slow = 0;
      shown(null);
    },
  };
}

export function simulate(step, skill, rnd) { // how the bots play it: in the dark nothing can go wrong
  const won = !parseEyes(step).length || rnd() < skill;
  return { won, seconds: 16 + 20 * rnd(), light: won ? Math.round((step.lights ?? 0) * (0.6 + 0.4 * rnd())) : 0, seen: !won };
}
