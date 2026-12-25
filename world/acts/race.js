// The activity 'race' (architecture.md, section 5; critique C3). ACTS' file. The route's points are gates; between them lie
// moving lanes (one fast, the middle one against you), hurdles and a sock balloon that throws you over a fence. By heart
// (step.line, or the step 'run') the course is the same at every try and a gold line shows the way; on foot it is new at
// every try and the next gate lights up only when you are through the one before. The clock starts as you run out of the
// start ring, and stands round your feet. Near by, you are set into that ring (ctx.warp) at every try; and running
// through the first gate starts the clock too, should you come at it from somewhere else.
import { SAY, clamp, clockText, fill, fxOf, panel, walkerOf } from './shared.js';
import { heightAt } from '../world/here.js';

export const FIELDS = { route: 'points', time: 'number', lanes: 'number', line: 'boolean', rival: 'string' };

// tune: the step's `time` is a wish of the story; this much of it is what you get, so that a first try misses by a hair
// (critique C3). A steady player on the arrows runs the course by heart in about 18 s, on foot in about 22 s
export const COURSE = { lane: 3.2, wide: 2.8, fast: 4.5, slow: -4, edge: 6, gate: 5.5, start: 4.5, hurdle: 0.95, fence: 3.2, up: 16.5, throw: 11, tune: 0.88, near: 120 };
export const limitOf = step => (step.time ?? 30) * COURSE.tune;
const BY_HEART = ['left', 'right', 'hurdle', 'balloon', 'left hurdle']; // "Left, right, jump, balloon."
const ON_FOOT = ['left', 'right', 'hurdle', 'balloon', 'right hurdle'];
export const byHeart = step => step.line ?? step.id === 'run';

// the course of one try, pure: gates [[x, z]], what is in your way (belts, bars, pads for walker.belts and so on) and the
// line that shows the way
export function layout(step, rnd = Math.random) {
  const gates = step.route, learned = byHeart(step);
  let plan = gates.slice(1).map((_, i) => (learned ? BY_HEART : ON_FOOT)[i % 5]);
  let side = () => 1;
  if (!learned) {
    for (let i = plan.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [plan[i], plan[j]] = [plan[j], plan[i]]; }
    side = () => (rnd() < 0.5 ? -1 : 1);
  }
  const belts = [], bars = [], pads = [], path = [gates[0]], C = COURSE;
  plan.forEach((what, i) => {
    const [ax, az] = gates[i], [bx, bz] = gates[i + 1], long = Math.hypot(bx - ax, bz - az), fx = (bx - ax) / long, fz = (bz - az) / long;
    const at = (d, across = 0) => [ax + fx * d - fz * across, az + fz * d + fx * across]; // across: to the right of the way
    const yaw = Math.atan2(-fx, -fz);
    const belt = (id, across, speed) => {
      const [x, z] = at(long / 2, across);
      belts.push({ id, x, z, yaw, length: long - 2 * C.edge, width: C.wide, speed });
    };
    const bar = (id, d, half, top, bottom) => {
      const [x, z] = at(d), a = at(d, -half), b = at(d, half), ground = heightAt(x, z);
      bars.push({ id, ax: a[0], az: a[1], bx: b[0], bz: b[1], top: ground + top, bottom });
    };
    const lane = what.startsWith('left') ? -1 : what.startsWith('right') ? 1 : 0;
    if (lane) {
      const s = learned ? lane : side();
      belt(`fast${i}`, s * C.lane, C.fast);
      if ((step.lanes ?? 3) > 2) belt(`slow${i}`, 0, C.slow);
      path.push(at(C.edge - 1, s * C.lane), at(long - C.edge + 1, s * C.lane));
    }
    if (what.endsWith('hurdle')) bar(`hurdle${i}`, long * (lane ? 0.78 : 0.5), 7, C.hurdle, 0.5);
    if (what === 'balloon') {
      const d = long * 0.45, [x, z] = at(d);
      pads.push({ id: 'balloon', x, z, y: heightAt(x, z), r: 1.7, up: C.up, push: [fx * C.throw, fz * C.throw] });
      bar(`fence${i}`, d + 3.4, 9, C.fence, 0.1);
      path.push([x, z]);
    }
    path.push(gates[i + 1]);
  });
  return { gates, plan, belts, bars, pads, path, learned };
}

// arrows on a moving lane, pointing the way it moves
function arrows(belt) {
  const fx = -Math.sin(belt.yaw), fz = -Math.cos(belt.yaw), way = Math.sign(belt.speed), out = [];
  for (let d = -belt.length / 2 + 1.5; d < belt.length / 2 - 0.5; d += 3.5) {
    const tip = [belt.x + fx * d, belt.z + fz * d], back = [tip[0] - fx * way * 0.9, tip[1] - fz * way * 0.9];
    out.push([[back[0] + fz * 0.85, back[1] - fx * 0.85], tip, [back[0] - fz * 0.85, back[1] + fx * 0.85]]);
  }
  return out;
}

// the sock balloon: a ball of glass in pink stripes
function balloon(ctx, pad) {
  if (!ctx.kit?.build) return null;
  const b = ctx.kit.build(), R = 1.35, BANDS = 7;
  for (let j = 0; j < BANDS; j++) {
    const points = [], radius = [];
    for (let k = 0; k <= 2; k++) {
      const a = (Math.PI * (j + k / 2)) / BANDS;
      points.push([0, -R * Math.cos(a), 0]);
      radius.push(Math.max(0.02, R * Math.sin(a)));
    }
    b.paint(j % 2 ? '#FFD6E8' : '#E0186E', '#FF9CC8', { glow: j % 2 ? 0.35 : 0.8 }).tube(points, radius, 16);
  }
  b.paint('#5A1035', '#FF9CC8').tube([[0, -R, 0], [0, -R - 0.35, 0]], [0.16, 0.28], 8);
  const mesh = b.done('race balloon', { cast: false });
  mesh.position.set(pad.x, pad.y + 1.15, pad.z);
  return mesh;
}

export function create(step, ctx) {
  const fx = fxOf(ctx), rnd = ctx.rnd ?? Math.random, course = layout(step, rnd), { gates, belts, bars, pads } = course, C = COURSE;
  const shown = panel(ctx), marks = [], limit = limitOf(step);
  const add = mark => (marks.push(mark), mark);
  const speeds = sign => belts.filter(b => Math.sign(b.speed) === sign);
  for (const [list, colour] of [[speeds(1), '#8FF5E1'], [speeds(-1), '#FF5FA8']]) {
    if (!list.length) continue;
    const middle = belt => [-0.5, 0.5].map(k => [belt.x - Math.sin(belt.yaw) * belt.length * k, belt.z - Math.cos(belt.yaw) * belt.length * k]);
    add(fx.strips(list.map(middle), C.wide, { colour, alpha: 0.14 }));
    add(fx.strips(list.flatMap(arrows), 0.34, { colour, alpha: 0.85 }));
  }
  if (course.learned) add(fx.strip(course.path, 0.4, { colour: '#FFB84D', alpha: 0.85 }));
  for (const bar of bars) {
    const fence = bar.id.startsWith('fence');
    add(fx.wall([bar.ax, bar.az], [bar.bx, bar.bz], { bottom: bar.bottom, top: bar.top - heightAt((bar.ax + bar.bx) / 2, (bar.az + bar.bz) / 2), colour: '#FF5FA8', alpha: fence ? 0.5 : 0.9 }));
  }
  for (const pad of pads) add(fx.hoop(pad.x, pad.z, pad.r, { colour: '#FF5FA8', thick: 0.18 }));
  const balloons = pads.map(pad => balloon(ctx, pad)).filter(Boolean);
  // the gates: two posts of light and a line between, across the way that leads to them
  const posts = gates.map(([x, z], i) => {
    const [px, pz] = gates[i ? i - 1 : 1], long = Math.hypot(x - px, z - pz), sx = (-(z - pz) / long) * C.gate, sz = ((x - px) / long) * C.gate;
    const list = [-1, 1].map(k => add(fx.beam({ at: [x + sx * k, heightAt(x + sx * k, z + sz * k), z + sz * k], height: 7, width: 0.7, alpha: 0 })));
    list.push(add(fx.strip([[x - sx, z - sz], [x + sx, z + sz]], 0.3, { alpha: 0 })));
    return list;
  });
  const gate = (i, alpha, colour = '#FFB84D') => posts[i].forEach(mark => mark.set({ alpha, colour }));
  const lit = next => posts.forEach((_, i) => i && gate(i, i === next ? 0.95 : i > next && course.learned ? 0.22 : 0, i === next ? '#FFB84D' : '#EAF6FF'));
  const ring = add(fx.hoop(gates[0][0], gates[0][1], C.start, { colour: '#8FF5E1', thick: 0.16, dashes: 16 }));
  lit(1);

  let me = null, state = 'wait', armed = false, next = 1, time = 0, squash = 0, clock = null;
  const [sx, sz] = gates[0], ux = gates[1][0] - sx, uz = gates[1][1] - sz, first = Math.hypot(ux, uz);
  // where you stand before the start: in the ring, a little behind its middle, facing the first gate
  const home = { x: sx - (ux / first) * 2.5, z: sz - (uz / first) * 2.5, heading: Math.atan2(-ux, -uz) };
  const you0 = walkerOf(ctx);
  if (you0 && Math.hypot(you0.x - sx, you0.z - sz) < C.near) ctx.warp?.(home);

  function off() {
    state = 'run';
    ring.set({ alpha: 0 });
    clock = add(fx.gauge(me.x, me.z, 2.1, { colour: '#8FF5E1', thick: 0.22 }));
    ctx.sound?.('chord');
  }
  return {
    course,
    home: () => home,
    get target() { const [x, z] = gates[state === 'wait' ? 0 : Math.min(next, gates.length - 1)]; return { x, z }; },
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (state !== 'done') { me.belts = belts; me.bars = bars; me.pads = pads; }
      squash = Math.max(0, squash - dt);
      for (const mesh of balloons) {
        const k = squash / 0.4, wob = Math.sin(k * 14) * k * 0.4;
        mesh.scaling.set(1 + wob, 1 - wob, 1 + wob);
      }
      if (state === 'wait') {
        const out = Math.hypot(me.x - sx, me.z - sz) > C.start;
        if (!out) armed = true;
        else if (armed) {
          armed = false;
          if ((me.x - sx) * ux + (me.z - sz) * uz > 0) off();
        }
        // through the first gate from anywhere else: the try counts, with the time that stretch takes
        if (state === 'wait' && Math.hypot(me.x - gates[1][0], me.z - gates[1][1]) < C.gate + 0.5) { off(); time = first / 10; }
        if (state === 'wait') { shown({ title: SAY.race, text: SAY.start, time: clockText(limit) }); return; }
      }
      if (state !== 'run') return;
      time += dt;
      const left = 1 - time / limit;
      clock.set({ x: me.x, z: me.z, share: clamp(left, 0, 1), colour: left > 0.35 ? '#8FF5E1' : left > 0.15 ? '#FFB84D' : '#FF5FA8' });
      const [gx, gz] = gates[next];
      if (Math.hypot(me.x - gx, me.z - gz) < C.gate + 0.5) {
        fx.burst({ at: [me.x, me.y + 1, me.z], n: 30, colour: '#FFB84D', speed: 7, up: 3 });
        ctx.sound?.('line', { step: next + 4 });
        next++;
        if (next >= gates.length) {
          state = 'done';
          lit(next);
          fx.ring({ at: [gx, me.y, gz], size: 14, colour: '#FFB84D', length: 0.8 });
          ctx.sound?.('answer');
          ctx.win({ light: 0, seen: false, seconds: time });
          return;
        }
        lit(next);
      }
      if (time > limit) {
        state = 'done';
        ctx.sound?.('dizzy');
        ctx.miss('time');
      }
      shown({ title: SAY.race, text: fill(SAY.gate, { n: next, of: gates.length - 1 }), time: clockText(limit - time) });
    },
    on(e) { if (e.type === 'bounce' && e.id === 'balloon') squash = 0.4; },
    end() {
      state = 'done';
      marks.forEach(mark => mark.off());
      balloons.forEach(mesh => mesh.dispose());
      if (me) Object.assign(me, { belts: [], bars: [], pads: [], lane: null });
      shown(null);
    },
  };
}

export function simulate(step, skill, rnd) { // how the bots play it: a try is won skill times in one
  const won = rnd() < skill, time = limitOf(step);
  return { won, seconds: won ? time * (0.82 + 0.15 * rnd()) : time, light: 0, seen: false };
}
