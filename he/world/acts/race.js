// The activity 'race' (architecture.md, section 5; critique C3). ACTS' file. The route's points are gates; between them lie
// moving lanes (one fast, the middle one against you), hurdles and a sock balloon that throws you over a fence. By heart
// (step.line, or the step 'run') the course is the same at every try and a gold line shows the way; on foot it is new at
// every try and the next gate lights up only when you are through the one before. The clock starts as you run out of the
// start ring, and stands round your feet. Near by, you are set into that ring (ctx.warp) at every try; and running
// through the first gate starts the clock too, should you come at it from somewhere else.
//
// With one lane (lanes: 1) it is a plain run over open ground: no belts, bars or pads. Who runs with you: rival 'hat' runs
// the course beside you, and the race is lost if it is up first; herd (nine Zips) follows you at your heels; pull: your
// legs pull to the left (+1), and you lean to the right. A bottle (WRITE TO TWO OTHERS) bobs ahead of you, gate by gate:
// at the end of your time it reaches the last one, and somebody reads it.
import { SAY, clamp, clockText, fill, fxOf, panel, walkerOf } from './shared.js';
import { heightAt } from '../world/here.js';

export const FIELDS = { route: 'points', time: 'number', lanes: 'number', line: 'boolean', rival: 'string', pull: 'number', herd: 'number' };
// the story's words say it where the step does not (story-4: TWO LEFT LEGS)
export const pullOf = step => step.pull ?? (/legs pull to the left/i.test(step.next ?? '') ? 1 : 0);
export const herdOf = step => step.herd ?? (/nine zips/i.test(step.next ?? '') ? 9 : 0);
export const bottleOf = step => step.job === 'bottle'; // not by its words: they are translated
// HAT: m/s on the flat, under your best so that a good run wins; slower when far ahead of you, faster when far behind
// HAT's runner keeps your pace (never under `least`, so stopping loses; never over `speed`) and dashes as you do, `copy` as
// far at `dash` m/s. It eases when it is `ahead` m in front, and pushes when you are `behind` m in front of it
export const RIVAL = { speed: 11.8, least: 10.2, copy: 0.7, dash: 70, ahead: 4, ease: 1, behind: 1, push: 1.6, wide: 2.2, pull: 3.2 };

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
  const gates = step.route, learned = byHeart(step), plain = (step.lanes ?? 3) < 2;
  let plan = gates.slice(1).map((_, i) => (plain ? 'run' : (learned ? BY_HEART : ON_FOOT)[i % 5]));
  let side = () => 1;
  if (!learned && !plain) {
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

// the bottle that bobs along the course: green glass, a note in it, a cork, and a light over it so that it is seen
function bottleMesh(ctx) {
  if (!ctx.kit?.build) return null;
  const b = ctx.kit.build();
  // upright, so that it reads as a bottle from every side; it floats leaning
  b.paint('#2FD6B0', '#C9FFE4', { glow: 0.9 }).tube([[0, -0.95, 0], [0, -0.9, 0], [0, 0.25, 0], [0, 0.55, 0], [0, 0.66, 0], [0, 1.15, 0]], [0.05, 0.46, 0.46, 0.19, 0.16, 0.16], 14);
  b.paint('#F4EBDD', '#FFFFFF', { glow: 1.2 }).tube([[0, -0.6, 0.3], [0, 0.1, 0.3]], [0.22, 0.22], 8).tube([[0, -0.6, -0.3], [0, 0.1, -0.3]], [0.22, 0.22], 8);
  b.paint('#B57C44', '#FFD9A0', { glow: 0.6 }).tube([[0, 1.12, 0], [0, 1.4, 0]], [0.18, 0.15], 8);
  const mesh = b.done('race bottle', { cast: false });
  mesh.scaling.setAll(1.3);
  return mesh;
}

// an open line through the points, smooth, sampled about every metre → { length, at(s), along(x, z, near) }
export function openLine(points) {
  const at = [], n = points.length;
  for (let i = 0; i < n - 1; i++) {
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(k => points[clamp(k, 0, n - 1)]);
    const steps = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1])));
    for (let k = i ? 1 : 0; k <= steps; k++) {
      const t = k / steps, p = [0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t));
      const last = at.at(-1);
      at.push({ x: p[0], z: p[1], s: last ? last.s + Math.hypot(p[0] - last.x, p[1] - last.z) : 0 });
    }
  }
  const length = at.at(-1).s;
  return {
    length,
    at(s) {
      let lo = 0, hi = at.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (at[mid].s <= s) lo = mid; else hi = mid; }
      const a = at[lo], b = at[hi], span = b.s - a.s || 1, u = clamp((s - a.s) / span, 0, 1), long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, tx: (b.x - a.x) / long, tz: (b.z - a.z) / long };
    },
    // how far along it you are: the nearest sample round where you were last
    along(x, z, near = 0) {
      let best = near, d = Infinity;
      for (const p of at) {
        if (Math.abs(p.s - near) > 40) continue;
        const far = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (far < d) { d = far; best = p.s; }
      }
      return best;
    },
  };
}
const faceYaw = (tx, tz) => Math.atan2(-tx, -tz);
const gait = v => (v > 7 ? 'run' : v > 0.5 ? 'walk' : 'idle');

// HAT beside you on the course: your own make, matt grey, a hat (cast has it as 'hat'; else one of your make)
function hatRunner(ctx, line) {
  const p = line.at(2), who = ctx.cast?.knows?.('hat') ? 'hat' : 'chr_you';
  let s = 2, mine = 0, off = -2.4, v = 0, hat = null, yours = 0, owed = 0;
  const pos = () => {
    const a = line.at(s), x = a.x - a.tz * off, z = a.z + a.tx * off;
    return { x, z, tx: a.tx, tz: a.tz };
  };
  const at = pos();
  hat = ctx.cast?.make?.(who, { at: [at.x, at.z], yaw: faceYaw(p.tx, p.tz) }) ?? null;
  return {
    get s() { return s; },
    get lead() { return s - mine; },
    get at() { return pos(); },
    dash(far) { owed += RIVAL.copy * far; },
    update(me, dt, running) {
      mine = line.along(me.x, me.z, mine);
      let want = 0;
      yours += (Math.min(Math.hypot(me.vx ?? 0, me.vz ?? 0), RIVAL.speed) - yours) * (1 - Math.exp(-3 * dt));
      if (running) {
        want = Math.max(RIVAL.least, yours) + (s - mine > RIVAL.ahead ? -RIVAL.ease : mine - s > RIVAL.behind ? RIVAL.push : 0);
      }
      v += clamp(want - v, -30 * dt, 14 * dt);
      const jump = running ? Math.min(owed, RIVAL.dash * dt) : 0; // its dash, after yours
      owed -= jump;
      s = Math.min(line.length, s + v * dt + jump);
      const a = line.at(s), b = line.at(s + 9), turn = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz);
      const swing = running ? clamp(-turn * v * 0.28, -RIVAL.wide, RIVAL.wide) : -2.4; // every corner a bit too wide
      off += (swing - off) * (1 - Math.exp(-3 * dt));
      const q = pos();
      hat?.place(q.x, null, q.z, faceYaw(q.tx, q.tz));
      hat?.clip(gait(v), v > 0.5 ? v : null);
    },
    end() { hat?.dispose(); },
  };
}

// those who run at your heels: each follows your own path a beat behind you, a little to one side
function zipHerd(ctx, count, home) {
  const fx = -Math.sin(home.heading), fz = -Math.cos(home.heading), past = [];
  const zips = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / 3), side = (i % 3) - 1;
    const x = home.x - fx * (3 + row * 1.6) - fz * side * 1.7, z = home.z - fz * (3 + row * 1.6) + fx * side * 1.7;
    return { x, z, side: side * 1.5 + ((i % 2) - 0.5) * 0.5, late: 0.45 + i * 0.16, yaw: home.heading, body: ctx.cast?.make?.('zip', { at: [x, z], yaw: home.heading }) ?? null };
  });
  let t = 0;
  return {
    zips,
    update(me, dt, running) {
      t += dt;
      if (running) past.push({ t, x: me.x, z: me.z });
      while (past.length > 2 && past[1].t < t - 3) past.shift();
      for (const zip of zips) {
        let tx = zip.x, tz = zip.z;
        const when = t - zip.late;
        if (past.length > 1 && past[0].t <= when) {
          let k = past.length - 1;
          while (k > 0 && past[k].t > when) k--;
          const a = past[k], b = past[Math.min(past.length - 1, k + 1)], dx = b.x - a.x, dz = b.z - a.z, long = Math.hypot(dx, dz);
          const sx = long > 0.01 ? -dz / long : 0, sz = long > 0.01 ? dx / long : 0;
          tx = a.x + sx * zip.side; tz = a.z + sz * zip.side;
        }
        const gap = Math.hypot(tx - zip.x, tz - zip.z), go = gap > 45 ? gap : Math.min(gap, 17 * dt), v = gap > 0.05 ? go / Math.max(dt, 1e-4) : 0;
        if (gap > 0.05) {
          zip.yaw = faceYaw((tx - zip.x) / gap, (tz - zip.z) / gap);
          zip.x += ((tx - zip.x) / gap) * go;
          zip.z += ((tz - zip.z) / gap) * go;
        }
        zip.body?.place(zip.x, null, zip.z, zip.yaw);
        zip.body?.clip(gait(Math.min(v, 12)), v > 0.5 ? Math.min(v, 12) : null);
      }
    },
    end() { for (const zip of zips) zip.body?.dispose(); },
  };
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
  const line = step.rival === 'hat' ? openLine(gates) : null, hat = line ? hatRunner(ctx, line) : null, title = hat ? SAY.hatRace : SAY.race;
  // the bottle: along the gates' own line, from just ahead of the start to the last gate, in the time you have
  const drift = bottleOf(step) ? openLine(gates) : null, glass = drift ? bottleMesh(ctx) : null;
  const glow = drift ? add(fx.beam({ at: [gates[0][0], heightAt(...gates[0]), gates[0][1]], height: 9, width: 0.8, colour: '#8FF5E1', alpha: 0.4 })) : null;
  let bob = 0, bottleAt = null;
  function float(dt) {
    bob += dt;
    const s = Math.min(drift.length, 9 + (drift.length - 9) * (state === 'wait' ? 0 : clamp(time / limit, 0, 1)));
    const a = drift.at(s), y = Math.max(0, heightAt(a.x, a.z)) + 1.1 + Math.sin(bob * 2.6) * 0.25;
    bottleAt = { x: a.x, z: a.z, s };
    glow.move(a.x, a.z, y - 1);
    glass?.position.set(a.x, y, a.z);
    glass?.rotation.set(Math.sin(bob * 1.7) * 0.3, faceYaw(a.tx, a.tz), 0.7 + Math.sin(bob * 2.1) * 0.25);
  }
  const herd = herdOf(step) ? zipHerd(ctx, herdOf(step), home) : null, pull = pullOf(step);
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
    get rival() { return hat; },
    get bottle() { return bottleAt; },
    get target() { const [x, z] = gates[state === 'wait' ? 1 : Math.min(next, gates.length - 1)]; return { x, z }; }, // the sign over gate 1
    get left() { return state === 'run' ? clamp(1 - time / limit, 0, 1) : null; }, // of the time, for the goal's ring
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (state !== 'done') { me.belts = belts; me.bars = bars; me.pads = pads; }
      me.pull = state === 'run' ? pull * RIVAL.pull * (1 + 0.45 * Math.sin(time * 2.7)) : 0; // two left legs never agree
      herd?.update(me, dt, state === 'run');
      hat?.update(me, dt, state === 'run');
      if (drift && state !== 'done') float(dt);
      squash = Math.max(0, squash - dt);
      for (const mesh of balloons) {
        const k = squash / 0.4, wob = Math.sin(k * 14) * k * 0.4;
        mesh.scaling.set(1 + wob, 1 - wob, 1 + wob);
      }
      if (state === 'wait') {
        const out = Math.hypot(me.x - sx, me.z - sz) > C.start;
        if (!out) armed = true;
        else if (armed) { // on whichever side you leave the ring (J2, F2-2)
          armed = false;
          off();
        }
        // through the first gate from anywhere else: the try counts, with the time that stretch takes
        if (state === 'wait' && Math.hypot(me.x - gates[1][0], me.z - gates[1][1]) < C.gate + 0.5) { off(); time = first / 10; }
        if (state === 'wait') { shown({ title, text: SAY.start, time: clockText(limit) }); return; }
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
          me.pull = 0;
          ctx.win({ light: 0, seen: false, seconds: time });
          return;
        }
        lit(next);
      }
      const beaten = hat && hat.s >= line.length - 0.5;
      if (time > limit || beaten) {
        state = 'done';
        me.pull = 0;
        ctx.sound?.('dizzy');
        ctx.miss(beaten ? 'rival' : 'time');
      }
      const count = fill(SAY.gate, { n: next, of: gates.length - 1 });
      shown({ title, text: hat ? `${count}. ${hat.lead > 0 ? SAY.hatAhead : SAY.youAhead}` : count, time: clockText(limit - time) });
    },
    on(e) {
      if (e.type === 'bounce' && e.id === 'balloon') squash = 0.4;
      if (e.type === 'dash' && state === 'run') hat?.dash(e.far ?? 14);
    },
    end() {
      state = 'done';
      marks.forEach(mark => mark.off());
      balloons.forEach(mesh => mesh.dispose());
      glass?.dispose();
      hat?.end();
      herd?.end();
      if (me) Object.assign(me, { belts: [], bars: [], pads: [], lane: null, pull: 0 });
      shown(null);
    },
  };
}

export function simulate(step, skill, rnd) { // how the bots play it: a try is won skill times in one
  const won = rnd() < skill, time = limitOf(step);
  return { won, seconds: won ? time * (0.82 + 0.15 * rnd()) : time, light: 0, seen: false };
}
