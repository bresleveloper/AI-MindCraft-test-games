// The activity 'chase' (architecture.md, section 5; critique C3 and C6). ACTS' file. The lorry goes round a ring (the route,
// made round and closed), slower uphill. From the moment you are near it you have `time` seconds to stay beside it until
// the ring round your feet is full: then its back door opens. Else it speeds up, is gone, and the step starts again.
// As you think you have it, and every few seconds after, it says something, spurts off faster than you sprint and drops
// crates behind it, which you jump or walk round. It is wide: it shoves (in front of it is not beside it), and you can cut
// across the hill to meet it.
// The lorry is drawn by acts/lorryview.js. Anybody else (who: 'zip') runs on foot: acts/runner.js.
import { SAY, clamp, clockText, fxOf, panel, road, walkerOf } from './shared.js';
import { createRunner } from './runner.js';
import { createLorry } from './lorryview.js';
import { heightAt } from '../world/here.js';

export const FIELDS = { who: 'string', route: 'points', time: 'number', says: 'strings', speed: 'number' };
export { road };
const onFoot = step => Boolean(step.who) && step.who !== 'lorry';

// speed, slow, fast: m/s; sorry: s it goes slowly after it bumped you; every: s between what it says; surge: s it spurts
// then; near: m beside its sides; fill, drain: s for the ring to fill and to empty; start: m at which the clock starts;
// length, width, high: the lorry; away: m/s when gone; crate: m high, row: m from the middle of the road to the row's
// ends, clear: m behind its back that somebody trailing it needs before the crates come off
export const CHASE = { speed: 8, slow: 4, fast: 17, sorry: 1, every: 8, surge: 1.6, near: 3.6, fill: 3.5, drain: 7, start: 24, length: 6.7, width: 2.9, high: 3.6, away: 19, crate: .75, row: 2, clear: 5 };

// how far you are from its sides
export const beside = (me, at) => {
  const dx = me.x - at.x, dz = me.z - at.z, along = dx * at.dx + dz * at.dz, across = dz * at.dx - dx * at.dz;
  return Math.hypot(Math.max(0, Math.abs(along) - CHASE.length / 2), Math.max(0, Math.abs(across) - CHASE.width / 2));
};

export function create(step, ctx) {
  if (onFoot(step)) return createRunner(step, ctx);
  const fx = fxOf(ctx), ring = road(step.route), shown = panel(ctx), art = createLorry(ctx);
  const base = step.speed ?? CHASE.speed, limit = step.time ?? 60, says = step.says ?? [];
  const pos = {}, ahead = {}, bumper = { x: 0, z: 0, yaw: 0, length: CHASE.length, width: CHASE.width, top: 0, vx: 0, vz: 0 };
  const halo = fx.hoop(0, 0, 5.4, { colour: '#FF5FA8', thick: 0.14, dashes: 18, alpha: 0 });
  const flag = fx.beam({ at: [0, 0, 0], height: 30, width: 1.3, colour: '#FF5FA8', alpha: 0.3 });
  let meter = null, me = null, s = null, v = base, phase = 'round', time = 0, gauge = 0, slow = 0, speak = CHASE.every, said = 0, bumped = 0, after = 0;
  let won = false, surge = 0, crates = [], drops = 0, spurted = false, loading = false;
  const [cx, cz] = step.route.reduce(([x, z], [px, pz]) => [x + px / step.route.length, z + pz / step.route.length], [0, 0]); // the ring's middle

  const say = text => text && ctx.line?.(text);
  function begin() {
    const near = ring.nearest(me.x, me.z), far = Math.hypot(near.x - me.x, near.z - me.z);
    s = near.s - Math.max(40, (far / 8.5) * base + 14); // it comes by about when you get to the road
  }
  // crates off the back: a row across the road, solid a moment after it starts to fall
  function drop() {
    const at = ring.at(s - CHASE.length / 2 - 1.2), y = heightAt(at.x, at.z), across = CHASE.row;
    const b = ctx.kit.build().paint('#8E3A66', '#FFC0DA', { power: 1.4, glow: .3 });
    for (const x of [-1.35, 0, 1.35]) b.box(x, CHASE.crate / 2, (x * .2) % .3, 1.15, CHASE.crate, .9, { bevel: .08 });
    b.paint('#FFE3F0', '#FFFFFF', { glow: .9 });
    for (const x of [-1.35, 0, 1.35]) b.box(x, CHASE.crate + .02, (x * .2) % .3, .22, .04, .92, { bevel: 0 });
    const mesh = b.done('chase crates', { cast: false });
    mesh.position.set(at.x, y + 2.2, at.z);
    mesh.rotation.y = Math.atan2(at.dx, at.dz);
    const bar = { id: `crates${drops++}`, ax: at.x + at.dz * across, az: at.z - at.dx * across, bx: at.x - at.dz * across, bz: at.z + at.dx * across, top: y + CHASE.crate, bottom: y - 1 };
    crates.push({ mesh, bar, x: at.x, y, z: at.z, age: 0 });
  }
  function fall(dt) {
    for (const c of crates) {
      if (c.age >= .35) continue;
      c.age += dt;
      const k = Math.min(1, c.age / .35);
      c.mesh.position.set(c.x, c.y + 2.2 * (1 - k * k), c.z);
      if (k === 1) { fx.burst({ at: [c.x, c.y + .2, c.z], n: 14, colour: '#FF9CC8', speed: 3, up: 2 }); ctx.sound?.('thump'); }
    }
    me.bars = crates.filter(c => c.age >= .2).map(c => c.bar);
  }
  // the crates of a spurt come off when whoever trails it is far enough back to see them fall; never at their feet
  function unload() {
    const behind = -((me.x - pos.x) * pos.dx + (me.z - pos.z) * pos.dz) - CHASE.length / 2;
    if (behind >= CHASE.clear || (surge <= 0 && behind < 0)) drop();
    else if (surge > 0) return;
    loading = false;
  }
  function clearCrates() {
    for (const c of crates) c.mesh.dispose();
    crates = [];
    if (me) me.bars = [];
  }
  function drive(dt) {
    ring.at(s, pos);
    ring.at(s + 3, ahead);
    const slope = (heightAt(ahead.x, ahead.z) - heightAt(pos.x, pos.z)) / 3;
    const want = phase === 'open' ? 0 : phase === 'gone' ? CHASE.away : (slow > 0 ? CHASE.slow : surge > 0 ? CHASE.fast : base) * clamp(1 - 0.6 * slope, 0.75, 1.1);
    slow = Math.max(0, slow - dt);
    surge = Math.max(0, surge - dt);
    v += clamp(want - v, -12 * dt, (surge > 0 ? 30 : 7) * dt); // a spurt is a spurt
    s += v * dt;
    ring.at(s, pos);
    const front = heightAt(pos.x + pos.dx * 2.4, pos.z + pos.dz * 2.4), back = heightAt(pos.x - pos.dx * 2.4, pos.z - pos.dz * 2.4);
    pos.y = (front + back) / 2;
    art.put(pos.x, pos.y, pos.z, Math.atan2(pos.dx, pos.dz), Math.atan2(front - back, 4.8), v);
    Object.assign(bumper, { x: pos.x, z: pos.z, yaw: Math.atan2(-pos.dx, -pos.dz), top: pos.y + CHASE.high, vx: pos.dx * v, vz: pos.dz * v });
    halo.move(pos.x, pos.z);
    flag.move(pos.x, pos.z, pos.y + 4.2);
  }

  return {
    road: ring,
    // R: where you are if the road is near, else beside its nearest point, on the inside of the ring, facing it
    home() {
      const p = ring.nearest(me?.x ?? 0, me?.z ?? 0), at = ring.at(p.s), far = me ? Math.hypot(me.x - p.x, me.z - p.z) : Infinity;
      if (far < CHASE.start) return { x: me.x, z: me.z, heading: me.heading };
      const side = at.dz * (cx - at.x) - at.dx * (cz - at.z) > 0 ? 1 : -1, x = at.x + at.dz * 8 * side, z = at.z - at.dx * 8 * side;
      return { x, z, heading: Math.atan2(-(at.x - x), -(at.z - z)) };
    },
    get target() { return s === null ? null : { x: pos.x, z: pos.z }; },
    get left() { return phase === 'chase' ? clamp(1 - time / limit, 0, 1) : null; }, // of the time, for the goal's ring
    get lorry() { return { x: pos.x, y: pos.y, z: pos.z, dx: pos.dx, dz: pos.dz, s, v, phase, gauge, time, crates: crates.map(c => c.bar) }; },
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (phase === 'done') return;
      if (s === null) begin();
      drive(dt);
      me.bumpers = [bumper];
      const gap = beside(me, pos), level = Math.abs(me.y - pos.y) < 4;
      bumped = Math.max(0, bumped - dt);
      if (gap < 0.9 && level && v > 2 && !bumped && phase !== 'gone') { say(SAY.sorry); bumped = 5; slow = 1; }
      if (phase === 'round' && gap < CHASE.start) {
        phase = 'chase';
        meter = fx.gauge(me.x, me.z, 2.2, { colour: '#FF5FA8', thick: 0.3 });
        halo.set({ alpha: 0.6 });
        say(says[0]);
        said = 1;
        ctx.sound?.('bell');
      }
      if (phase === 'chase') {
        time += dt;
        speak -= dt;
        if (!spurted && gauge >= .35) speak = 0; // it notices you just as you think you have it
        if (speak <= 0 && says.length) {
          say(says[said++ % says.length]);
          spurted = loading = true;
          surge = CHASE.surge;
          slow = 0;
          speak = CHASE.every;
          ctx.sound?.('squeak');
        }
        if (loading) unload();
        fall(dt);
        const ahead_ = (me.x - pos.x) * pos.dx + (me.z - pos.z) * pos.dz > CHASE.length / 2 + .2; // shoved along in front
        const next = gap <= CHASE.near && level && !ahead_;
        gauge = clamp(gauge + (next ? dt / CHASE.fill : me.parts?.arms ? 0 : -dt / CHASE.drain), 0, 1);
        meter.set({ x: me.x, z: me.z, share: gauge, colour: next ? '#FFB84D' : '#FF5FA8' });
        if (gauge >= 1) {
          phase = 'open';
          after = 0;
          surge = 0;
          loading = false;
          clearCrates(); // nothing in the way to the open back
          meter.off(); // full: the door says the rest
          art.open();
          fx.burst({ at: [pos.x - pos.dx * 3.6, pos.y + 2.2, pos.z - pos.dz * 3.6], n: 80, colour: '#FF9CC8', speed: 6, up: 5, kind: 1, size: 0.14, length: 1.1 });
          ctx.sound?.('chord');
        } else if (time >= limit) {
          phase = 'gone';
          after = 0;
          meter.off();
          say(SAY.sorry);
          ctx.sound?.('dizzy');
        }
        shown({ title: SAY.chase, text: crates.length ? SAY.jump : SAY.stay, time: clockText(limit - time) });
      } else if (phase === 'round') shown({ title: SAY.chase, text: SAY.stay, time: clockText(limit) });
      if (phase === 'gone') {
        after += dt;
        if (after >= 3.5) { phase = 'done'; ctx.miss('gone'); }
      } else if (phase === 'open') {
        const was = after;
        after += dt;
        art.show(clamp((after - 0.7) / 1.1, 0, 1));
        if (was < 1.8 && after >= 1.8) { // there it is, out of the back
          const at = [pos.x - pos.dx * 4.9 + pos.dz * 0.28, pos.y + 2.9, pos.z - pos.dz * 4.9 - pos.dx * 0.28];
          fx.ring({ at, size: 2.4, colour: '#FFB84D', length: 0.7 });
          fx.burst({ at, n: 24, colour: '#FFB84D', speed: 2.5, up: 2 });
          ctx.sound?.('answer');
        }
        if (after >= 2.6) { phase = 'done'; won = true; ctx.win({ light: 0, seen: false, seconds: time }); }
      }
    },
    on() {},
    // after a win the lorry stays, its door open, until you walk away: → { view, update(you, taken) → still there? }
    end() {
      phase = 'done';
      clearCrates();
      halo.off();
      flag.off();
      meter?.off();
      if (me) me.bumpers = [];
      shown(null);
      if (!won) { art.dispose(); return null; }
      const still = { ...bumper, vx: 0, vz: 0 }, behind = (d, side, up) => [pos.x - pos.dx * d + pos.dz * side, pos.y + up, pos.z - pos.dz * d - pos.dx * side];
      return {
        view: { from: behind(12, 4.5, 5), to: behind(3.5, 0, 2.3), fov: 40 }, // into the open back, for the card
        update(you, taken) {
          if (taken) art.show(0);
          if (Math.hypot(you.x - pos.x, you.z - pos.z) < 70) { you.bumpers = [still]; return true; }
          you.bumpers = [];
          art.dispose();
          return false;
        },
      };
    },
  };
}

export function simulate(step, skill, rnd) { // how the bots play it
  const won = rnd() < (onFoot(step) ? clamp(skill * 0.9, 0.05, 0.97) : skill), time = step.time ?? 60;
  return { won, seconds: won ? 20 + (time - 20) * rnd() : time, light: 0, seen: false };
}
