// The activity 'chase' (architecture.md, section 5; critique C3 and C6). ACTS' file. The lorry goes round a ring (the route,
// made round and closed), slower uphill. From the moment you are near it you have `time` seconds to stay beside it until
// the ring round your feet is full: then its back door opens. Else it speeds up, is gone, and the step starts again.
// As you think you have it, and every few seconds after, it says something, spurts off faster than you sprint and drops
// crates behind it, which you jump or walk round. It is wide: it shoves (in front of it is not beside it), and you can cut
// across the hill to meet it.
// The art is assets/prop_lorry.glb and prop_battery.glb (art-src/world/prop_lorry.py); what stands on their blank labels
// and on the board is written here.
import { SAY, clamp, clockText, fxOf, panel, walkerOf } from './shared.js';
import { bodyMaterial, instance, loadBox } from '../view/digital.js';
import { sign, write } from '../view/text.js';
import { heightAt } from '../world/here.js';

export const FIELDS = { who: 'string', route: 'points', time: 'number', says: 'strings', speed: 'number' };

// speed, slow, fast: m/s; sorry: s it goes slowly after it bumped you; every: s between what it says; surge: s it spurts
// then; near: m beside its sides; fill, drain: s for the ring to fill and to empty; start: m at which the clock starts;
// length, width, high: the lorry; away: m/s when gone; crate: m high, row: m from the middle of the road to the row's
// ends, clear: m behind its back that somebody trailing it needs before the crates come off
export const CHASE = { speed: 8, slow: 4, fast: 17, sorry: 1, every: 8, surge: 1.6, near: 3.6, fill: 3.5, drain: 7, start: 24, length: 6.7, width: 2.9, high: 3.6, away: 19, crate: .75, row: 2, clear: 5 };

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

// how far you are from its sides
export const beside = (me, at) => {
  const dx = me.x - at.x, dz = me.z - at.z, along = dx * at.dx + dz * at.dz, across = dz * at.dx - dx * at.dz;
  return Math.hypot(Math.max(0, Math.abs(along) - CHASE.length / 2), Math.max(0, Math.abs(across) - CHASE.width / 2));
};

// words on a blank of the art: a picture that hangs on its anchor → a function that takes it away
function label(ctx, node, { width, height, lines, colour, turn = 0, back = false, off = 0 }) {
  const B = globalThis.BABYLON, w = 512, h = Math.max(64, Math.round((w * height) / width)), paper = sign(ctx.stage, w, h);
  paper.draw(g => {
    const size = Math.min((h / lines.length) * 0.86, w / 7);
    lines.forEach((text, i) => write(g, text, w / 2, (h * (i + 0.5)) / lines.length + size * 0.36, { size, weight: 700, colour, align: 'center', most: w * 0.95 }));
  });
  const X = width / 2, Y = height / 2, k = back ? -1 : 1;
  const mesh = ctx.kit.picture('chase words', [{ p: [[-X * k, -Y, 0], [X * k, -Y, 0], [X * k, Y, 0], [-X * k, Y, 0]], n: [0, 0, k] }], paper.texture,
    { glass: false, level: 1, blend: B.Constants.ALPHA_COMBINE, parent: node });
  mesh.rotation.y = turn;
  mesh.position.z = off;
  return () => {
    mesh.material.dispose();
    paper.texture.dispose();
    mesh.dispose();
  };
}

// both clips of the model move all its bones: each keeps only its own, or the wheels' clip would hold the door shut
const only = (group, keeps) => {
  const list = group?.targetedAnimations ?? [];
  for (let i = list.length - 1; i >= 0; i--) if (!keeps(list[i].target.name)) list.splice(i, 1);
};

// the lorry and the battery in it, as they are seen. They come a moment after the step begins; nothing waits for them
function model(ctx) {
  const stage = ctx.stage;
  let lorry = null, battery = null, gone = false, opened = false, out = 0;
  const words = [];
  const dress = one => one.holder.getChildMeshes(false).forEach(mesh => {
    if (!mesh.getTotalVertices()) return;
    mesh.material = bodyMaterial(stage);
    mesh.alwaysSelectAsActiveMesh = true; // longer than a body: its box would cut it off
  });
  function ready([big, small]) {
    if (gone) return;
    lorry = instance(stage, big, 'chase lorry');
    battery = instance(stage, small, 'chase battery');
    dress(lorry);
    dress(battery);
    battery.holder.parent = lorry.holder;
    battery.holder.scaling.setAll(2);
    battery.holder.rotation.y = Math.PI; // its label to the back, where you are
    battery.holder.setEnabled(false);
    const on = (name, options) => { const node = lorry.node(name); if (node && ctx.kit?.picture) words.push(label(ctx, node, options)); };
    on('at_sign', { width: 1.65, height: 0.36, lines: [SAY.sign], colour: '#7A0642' });
    on('at_sign', { width: 1.65, height: 0.36, lines: [SAY.sign], colour: '#7A0642', back: true, off: -0.13 });
    on('at_label', { width: 0.6, height: 0.34, lines: SAY.levi, colour: '#2E1A2A', back: true, turn: -0.14, off: -0.02 });
    on('at_old', { width: 0.5, height: 0.27, lines: SAY.lost, colour: '#3A3426', back: true, turn: 0.3, off: -0.02 });
    const own = battery.node('at_label');
    if (own && ctx.kit?.picture) words.push(label(ctx, own, { width: 0.32, height: 0.14, lines: [SAY.forLevi], colour: '#2E1A2A', off: 0.012 }));
    only(lorry.groups.drive, bone => bone !== 'door');
    only(lorry.groups.open, bone => bone === 'door');
    lorry.groups.drive?.start(true);
    if (opened) lorry.groups.open?.start(false);
  }
  if (stage?.scene && globalThis.BABYLON) {
    Promise.all([loadBox(stage.scene, 'prop_lorry'), loadBox(stage.scene, 'prop_battery')]).then(ready)
      .catch(e => console.warn(`chase: the lorry did not come (${e?.message ?? e})`));
  }
  return {
    put(x, y, z, yaw, pitch, speed) {
      if (!lorry) return;
      lorry.holder.position.set(x, y, z);
      lorry.holder.rotation.set(-pitch, yaw, 0);
      const drive = lorry.groups.drive;
      if (drive) drive.speedRatio = Math.max(0.001, speed / 5.8);
    },
    open() {
      opened = true;
      lorry?.groups.open?.start(false);
    },
    // the battery floats out of the back, turning: 0 to 1
    show(k) {
      if (!battery) return;
      out = k;
      battery.holder.setEnabled(k > 0);
      battery.holder.position.set(0.28, 1.6 + 1.3 * k + 0.08 * Math.sin(k * 20), -2.5 - 2.4 * k);
      battery.holder.rotation.y = Math.PI + Math.sin(out * 5) * 0.5;
    },
    dispose() {
      gone = true;
      words.forEach(off => off());
      battery?.dispose();
      lorry?.dispose();
    },
  };
}

export function create(step, ctx) {
  const fx = fxOf(ctx), ring = road(step.route), shown = panel(ctx), art = model(ctx);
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
  const won = rnd() < skill, time = step.time ?? 60;
  return { won, seconds: won ? 20 + (time - 20) * rnd() : time, light: 0, seen: false };
}
