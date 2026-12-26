// CARRY by pushing (a step with how: 'push'; acts/carry.js hands it here). ACTS' file. A roll lies across your way at
// `from`. Walk into it and it rolls: in the middle it goes straight, near an end it turns. It rolls only across its own
// length, and a slope takes it a little. The eyes are carry's: one that sees it move unrolls it, and so does a dash or a
// run into it. It is home at `to`.
import { createEyes, layout } from './carry.js';
import { SAY, clamp, fill, fxOf, panel, walkerOf } from './shared.js';
import { heightAt, pushOut } from '../world/here.js';
import { BODY } from '../world/shapes.js';

// long, r: the roll; speed: m/s you go beside it (within near m); roll, drag, spin: how it slows (rolling, along itself,
// turning); slope: m/s2 for a slope of one; hole: m round `to` that takes it; hard: m/s into it that unrolls it
export const PUSH = { long: 4.4, r: 0.6, speed: 5.5, near: 2.6, roll: 4, drag: 9, spin: 3.5, slope: 12, hole: 3, hard: 9, moves: 0.9 };
const I = (PUSH.long * PUSH.long) / 12, HALF = PUSH.long / 2;

// move the point of the roll `s` m along it from its middle by `by` m along (mx, mz): part moves it, part turns it
function shove(b, s, mx, mz, by) {
  const mn = -Math.sin(b.a) * mx + Math.cos(b.a) * mz, l = by / (1 + (s * mn) ** 2 / I);
  b.x += mx * l;
  b.z += mz * l;
  b.a += (l * s * mn) / I;
}
// and the same for its speed there: at least `want` m/s along (mx, mz)
function hurry(b, s, mx, mz, want) {
  const nx = -Math.sin(b.a), nz = Math.cos(b.a), mn = nx * mx + nz * mz;
  const more = want - ((b.vx + nx * s * b.w) * mx + (b.vz + nz * s * b.w) * mz);
  if (more <= 0) return;
  const j = more / (1 + (s * mn) ** 2 / I);
  b.vx += mx * j;
  b.vz += mz * j;
  b.w += (j * s * mn) / I;
}
// the point of the roll nearest (x, z): how far along it, where, and how far off
export function nearest(b, x, z) {
  const ux = Math.cos(b.a), uz = Math.sin(b.a), s = clamp((x - b.x) * ux + (z - b.z) * uz, -HALF, HALF);
  const px = b.x + ux * s, pz = b.z + uz * s;
  return { s, x: px, z: pz, d: Math.hypot(px - x, pz - z) };
}

// one step of the roll, pure: `me` walks into it, it slows, a slope takes it, walls stop it → 'hit' if it was hit hard
export function roll(b, me, dt) {
  let hit = null;
  const y = heightAt(b.x, b.z), at = nearest(b, me.x, me.z), min = PUSH.r + BODY.r;
  if (at.d < min && me.y < y + 2 * PUSH.r) { // (a jump goes over it)
    const mx = at.d > 1e-6 ? (at.x - me.x) / at.d : -Math.sin(me.heading), mz = at.d > 1e-6 ? (at.z - me.z) / at.d : -Math.cos(me.heading);
    const nx = -Math.sin(b.a), nz = Math.cos(b.a);
    const into = (me.vx - b.vx - nx * at.s * b.w) * mx + (me.vz - b.vz - nz * at.s * b.w) * mz;
    if (me.dash || into > PUSH.hard) hit = 'hard';
    shove(b, at.s, mx, mz, min - at.d);
    hurry(b, at.s, mx, mz, me.vx * mx + me.vz * mz);
  }
  const ux = Math.cos(b.a), uz = Math.sin(b.a), nx = -uz, nz = ux;
  let vn = b.vx * nx + b.vz * nz, vu = b.vx * ux + b.vz * uz;
  const gx = heightAt(b.x + 0.5, b.z) - heightAt(b.x - 0.5, b.z), gz = heightAt(b.x, b.z + 0.5) - heightAt(b.x, b.z - 0.5);
  vn = (vn - PUSH.slope * (gx * nx + gz * nz) * dt) * Math.exp(-PUSH.roll * dt);
  vu *= Math.exp(-PUSH.drag * dt);
  b.w *= Math.exp(-PUSH.spin * dt);
  b.vx = nx * vn + ux * vu;
  b.vz = nz * vn + uz * vu;
  const bx = b.x, bz = b.z;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  b.a += b.w * dt;
  for (const s of [0, -HALF, HALF]) { // walls, at its middle and its ends
    const px = b.x + Math.cos(b.a) * s, pz = b.z + Math.sin(b.a) * s, out = pushOut(px, pz, heightAt(px, pz));
    const ox = out.x - px, oz = out.z - pz, by = Math.hypot(ox, oz);
    if (by > 1e-4) { shove(b, s, ox / by, oz / by, by); hurry(b, s, ox / by, oz / by, 0); }
  }
  if (heightAt(b.x, b.z) < -0.3) Object.assign(b, { x: bx, z: bz, vx: 0, vz: 0 }); // not into the water
  b.spin += ((b.vx * -Math.sin(b.a) + b.vz * Math.cos(b.a)) * dt) / PUSH.r;
  return hit;
}

// the roll: a length of cloth in two colours, its axis its own x, with a loose end that shows it turning
function rollMesh(ctx) {
  if (!ctx.kit?.build) return null;
  const b = ctx.kit.build(), r = PUSH.r;
  b.paint('#E0447F', '#FFD0E4', { glow: 0.35 }).tube([[-HALF, 0, 0], [-HALF + 0.03, 0, 0], [-HALF + 0.1, 0, 0], [HALF - 0.1, 0, 0], [HALF - 0.03, 0, 0], [HALF, 0, 0]], [0.02, r * 0.75, r, r, r * 0.75, 0.02], 16);
  for (const x of [-1.3, -0.25, 0.8]) b.paint('#FFD66B', '#FFF0C0', { glow: 0.6 }).tube([[x, 0, 0], [x + 0.45, 0, 0]], [r + 0.012, r + 0.012], 16);
  b.paint('#FFF4DA', '#FFFFFF', { glow: 0.5 }).box(0, r + 0.02, 0.18, PUSH.long - 0.6, 0.05, 0.34, { bevel: 0 });
  return b.done('banner roll', { cast: false });
}

export function createPush(step, ctx) {
  const fx = fxOf(ctx), way = layout(step), shown = panel(ctx), marks = [], add = m => (marks.push(m), m);
  const [ax, az] = way.from, [bx, bz] = way.to, along = Math.atan2(bz - az, bx - ax);
  add(fx.strip([way.from, way.to], 7, { colour: '#EAF6FF', alpha: 0.05 }));
  add(fx.hoop(bx, bz, PUSH.hole, { colour: '#FFB84D', thick: 0.18, dashes: 16 }));
  add(fx.beam({ at: [bx, heightAt(bx, bz), bz], height: 22, width: 1, colour: '#FFB84D', alpha: 0.3 }));
  const watch = createEyes(ctx, fx, way.eyes), mesh = rollMesh(ctx);
  const b = { x: ax, z: az, a: along + Math.PI / 2, vx: 0, vz: 0, w: 0, spin: 0 }; // it lies across the way
  let me = null, state = 'push', after = 0, time = 0, hinted = false;
  const rest = () => Object.assign(b, { x: ax, z: az, a: along + Math.PI / 2, vx: 0, vz: 0, w: 0 });

  function unroll(why) {
    state = 'flat';
    after = 0;
    me.slow = 0;
    const nx = -Math.sin(b.a), nz = Math.cos(b.a), ux = Math.cos(b.a), uz = Math.sin(b.a), out = (b.vx * nx + b.vz * nz >= 0 ? 1 : -1) * 9;
    const line = k => [[b.x + ux * k, b.z + uz * k], [b.x + ux * k + nx * out, b.z + uz * k + nz * out]];
    add(fx.strips([line(-1.5), line(0), line(1.5)], 1.3, { colour: '#FF5FA8', alpha: 0.8 }));
    add(fx.strips([line(-0.75), line(0.75)], 0.6, { colour: '#FFD66B', alpha: 0.9 }));
    fx.burst({ at: [b.x, heightAt(b.x, b.z) + 1, b.z], n: 50, colour: '#FF9CC8', speed: 5, up: 4, gravity: 8, length: 0.9 });
    fx.screen({ shake: 0.08, length: 0.25 });
    ctx.sound?.('shove');
    ctx.sound?.('dizzy');
    after = why === 'seen' ? -0.3 : 0; // a moment to read who saw it
  }

  return {
    way,
    home: () => (rest(), { x: ax - ((bx - ax) / way.long) * 4, z: az - ((bz - az) / way.long) * 4, heading: Math.atan2(-(bx - ax), -(bz - az)) }),
    get target() { return { x: state === 'push' ? b.x : bx, z: state === 'push' ? b.z : bz }; },
    get roll() { return { x: b.x, z: b.z, a: b.a, speed: Math.hypot(b.vx, b.vz), state }; },
    get eyes() { return watch.eyes.map(eye => ({ ...eye.now, x: eye.x, z: eye.z })); },
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (state === 'done') return;
      time += dt;
      let hit = null;
      if (state === 'push') {
        for (let left = dt; left > 1e-6; left -= 1 / 120) hit = roll(b, me, Math.min(left, 1 / 120)) ?? hit;
        const close = nearest(b, me.x, me.z).d < PUSH.near;
        me.slow = close ? PUSH.speed : 0;
        if (close && !hinted) { hinted = true; ctx.sound?.('spark', { step: 2 }); }
      }
      const nx = Math.cos(b.a) * HALF * 0.9, nz = Math.sin(b.a) * HALF * 0.9;
      const seen = watch.update(dt, me, [b, { x: b.x + nx, z: b.z + nz }, { x: b.x - nx, z: b.z - nz }, me]).length > 0;
      const moving = Math.hypot(b.vx, b.vz) > PUSH.moves || Math.hypot(me.vx, me.vz) > PUSH.moves + 0.6;
      if (state === 'push') {
        if (hit) unroll('hard');
        else if (seen && moving) unroll('seen');
        else if (Math.hypot(b.x - bx, b.z - bz) < PUSH.hole) {
          state = 'home';
          after = 0;
          me.slow = 0;
          b.vx = b.vz = b.w = 0;
          add(fx.wall([b.x + Math.cos(b.a) * HALF, b.z + Math.sin(b.a) * HALF], [b.x - Math.cos(b.a) * HALF, b.z - Math.sin(b.a) * HALF], { bottom: 0.5, top: 7, colour: '#FF5FA8', alpha: 0.55 }));
          fx.burst({ at: [b.x, heightAt(b.x, b.z) + 2, b.z], n: 60, colour: '#FFD66B', speed: 5, up: 7, kind: 1, size: 0.12, length: 1.2 });
          ctx.sound?.('answer');
        }
      } else if (state === 'flat') {
        after += dt;
        if (after >= 1.2) { state = 'done'; ctx.miss('unrolled'); }
      } else if (state === 'home') {
        after += dt;
        if (after >= 1.6) { state = 'done'; ctx.win({ light: 0, seen: false, seconds: time }); }
      }
      if (mesh) {
        mesh.setEnabled(state === 'push' || state === 'home');
        mesh.position.set(b.x, heightAt(b.x, b.z) + PUSH.r, b.z);
        mesh.rotation.x = b.spin;
        mesh.rotation.y = -b.a;
      }
      if (state !== 'done') shown({ title: (step.what ?? '').toUpperCase(), text: watch.eyes.length ? SAY.stillRoll : SAY.shove, time: fill(SAY.metres, { n: Math.round(Math.hypot(b.x - bx, b.z - bz)) }) });
    },
    on(e) { if (e.type === 'ping') watch.ping(e); },
    end() {
      state = 'done';
      marks.forEach(m => m.off());
      watch.off();
      mesh?.dispose();
      if (me) me.slow = 0;
      shown(null);
    },
  };
}
