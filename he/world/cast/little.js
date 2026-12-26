// The little one (story-5, 3; plan.md, M4-4): the mind of it, without a picture. It lives on the Sill by the spot
// `little`. It watches you and does after you what you do: a jump (smaller, and every third one it lands badly), a dash
// (a very short one), a ping (a very small one). Once you have met, it follows you about its own patch, beside you, and
// goes home when you leave. Left alone it does what its gang does. It never goes where it cannot stand: not into water,
// not off an edge. Pure: no page, no engine, no chance (CAST's file).
//   gangOf(flag => bool)                 'socks' 'strays' 'wardens' 'own': by what you taught it in the climb
//   createLittle({ at, yaw }) → { x, z, y, yaw, speed, clip, hop, lean, spin, look, hear(e, me), step(dt, me, how) }
//     me: you, { x, y, z, heading, speed, ground, ride }. how: { met, talking, gang }. step → what it does now:
//     [{ type: 'ping' | 'land' | 'wobble', x, y, z }] for the picture
import { safe } from '../move/dusty.js';
import { floorAt, heightAt } from '../world/here.js';

export const LITTLE = {
  at: [-60, 498], patch: 30, near: 14, beside: 1.7, run: 6, walk: 2.2, turn: 9,
  jump: { wait: .3, time: .58, high: .8 }, dash: { wait: .3, far: 2.6, speed: 11 }, ping: { wait: .55 }, habit: 6,
};
export function gangOf(has) {
  if (has('littleSocks')) return 'socks';
  if (has('littleHacks') || has('littleFast')) return 'strays';
  if (has('littleTrue') || has('littleGood') || has('littleSlow')) return 'wardens';
  return 'own';
}

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const toward = (dx, dz) => Math.atan2(-dx, -dz); // the heading of a way: 0 is north (-z)

export function createLittle({ at = LITTLE.at, yaw = 0 } = {}) {
  const home = { x: at[0], z: at[1], yaw };
  const due = [], trail = [];
  let clock = 0, mode = 'home', stuck = 0, jump = null, dash = null, spin = null, wobble = 0, jumps = 0, idle = 0, habits = 0, habit = null, waved = 0;
  const m = {
    x: at[0], z: at[1], y: floorAt(at[0], at[1], heightAt(at[0], at[1])).y, yaw, speed: 0, clip: 'idle', hop: 0, lean: 0, spin: 0, look: null,
    get mode() { return mode; },
    // what you did: it keeps it, and does it a moment later, if you were near enough to be seen
    hear(e, me) {
      if (!e || Math.hypot(me.x - m.x, me.z - m.z) > LITTLE.near) return;
      if (e.type === 'jump') due.push({ at: clock + LITTLE.jump.wait, what: 'jump' });
      else if (e.type === 'dash') due.push({ at: clock + LITTLE.dash.wait, what: 'dash', dx: e.dx, dz: e.dz });
      else if (e.type === 'ping') due.push({ at: clock + LITTLE.ping.wait, what: 'ping' });
    },
    step(dt, me, { met = false, talking = false, gang = 'own' } = {}) {
      const out = [];
      clock += dt;
      const dMe = Math.hypot(me.x - m.x, me.z - m.z), fromHome = Math.hypot(me.x - home.x, me.z - home.z);
      crumbs(me);
      for (let i = due.length - 1; i >= 0; i--) {
        if (due[i].at > clock) continue;
        const [one] = due.splice(i, 1);
        if (one.what === 'jump' && !jump) jump = { t: 0, sloppy: ++jumps % 3 === 0 };
        else if (one.what === 'dash' && !dash) dash = { dx: one.dx, dz: one.dz, left: LITTLE.dash.far };
        else if (one.what === 'ping') out.push({ type: 'ping', x: m.x, y: m.y, z: m.z });
        idle = 0;
        habit = null;
      }

      // ---- where it wants to be ----
      if (met && !me.ride && dMe < LITTLE.near && fromHome < LITTLE.patch) mode = 'follow';
      else if (mode === 'follow' && (fromHome >= LITTLE.patch || dMe > LITTLE.near * 2 || me.ride)) {
        mode = 'back';
        waved = 1.4; // it cannot come with you: it waves, and goes home
      }
      if (mode === 'back' && Math.hypot(home.x - m.x, home.z - m.z) < .4) mode = 'home';
      let goal = null, pace = 0;
      if (talking) { // spoken to, it comes up to you: the card shows you both, wherever it was
        if (dMe > 2.6 && dMe < LITTLE.near * 2) [goal, pace] = [[me.x + (m.x - me.x) * 1.9 / dMe, me.z + (m.z - me.z) * 1.9 / dMe], LITTLE.walk * 1.8];
      }
      else if (mode === 'follow') [goal, pace] = follow(me);
      else if (waved <= 0) {
        const d = Math.hypot(home.x - m.x, home.z - m.z);
        if (d > .35) [goal, pace] = [[home.x, home.z], clamp(d * 2, .8, mode === 'back' ? LITTLE.walk * 1.4 : LITTLE.walk)];
      }
      waved = Math.max(0, waved - dt);

      // ---- its feet ----
      const ox = m.x, oz = m.z;
      if (dash) { // after your dash: a very short one, the same way
        const step = Math.min(dash.left, LITTLE.dash.speed * dt);
        dash.left -= step;
        if (!go(dash.dx * step, dash.dz * step) || dash.left <= 0) dash = null;
      } else if (goal && pace > 0) {
        const dx = goal[0] - m.x, dz = goal[1] - m.z, d = Math.hypot(dx, dz), step = Math.min(d, pace * dt);
        const want = toward(dx, dz);
        const moved = [0, .7, -.7, 1.4, -1.4].some(off => go(-Math.sin(want + off) * step, -Math.cos(want + off) * step));
        stuck = moved ? 0 : stuck + dt;
      }
      if (stuck > 5 && dMe > 10) { // nowhere to walk: it is home by another way, while you do not look
        Object.assign(m, { x: home.x, z: home.z });
        m.y = floorAt(m.x, m.z, heightAt(m.x, m.z)).y;
        mode = 'home';
        stuck = 0;
      }
      m.speed = Math.hypot(m.x - ox, m.z - oz) / Math.max(dt, 1e-4);
      const moving = m.speed > .3;

      // ---- what it looks like ----
      const facingYou = toward(me.x - m.x, me.z - m.z);
      let face = home.yaw;
      if (moving) face = toward(m.x - ox, m.z - oz);
      else if (talking || waved > 0) face = facingYou;
      else if (mode === 'follow') face = me.heading; // it stands as you stand
      else if (dMe < LITTLE.near * .7) face = facingYou;
      m.yaw = wrap(m.yaw + wrap(face - m.yaw) * (1 - Math.exp(-LITTLE.turn * dt)));
      m.clip = moving ? 'walk' : talking || waved > 0 ? 'talk' : 'idle';

      const head = [me.x, (me.y ?? m.y) + 1.6, me.z];
      m.look = dMe < LITTLE.near && !moving ? head : null;
      if (mode === 'follow' && !talking && !moving && (clock % 5) > 2.2) m.look = null; // where you look, then up at you

      // left alone, what its gang does
      idle = moving || talking || jump || dash || me.speed > 2 ? 0 : idle + dt;
      if (idle > LITTLE.habit && !habit && !spin) {
        habit = { t: 0, what: gang };
        habits++;
        idle = 0;
        if (gang === 'strays') spin = { t: 0, from: m.yaw };
      }
      if (habit) {
        habit.t += dt;
        const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw);
        if (habit.what === 'own') m.look = [m.x + fx * 3 + (habits % 2 ? 1.5 : -1.5), m.y + 6, m.z + fz * 3]; // the sky
        else if (habit.what === 'socks') { m.clip = 'talk'; m.look = head; } // it has something to sell you
        else if (habit.what === 'wardens') m.look = [m.x + fx * .5, m.y + .3 + (Math.sin(habit.t * 9) > 0 ? .25 : 0), m.z + fz * .5]; // its notes
        if (habit.t > 1.8) habit = null;
      }
      m.spin = 0;
      if (spin) { // a Stray's keys go round, and it with them
        spin.t += dt;
        const u = Math.min(1, spin.t / .8);
        m.spin = u * u * (3 - 2 * u) * Math.PI * 2;
        if (u >= 1) spin = null;
      }

      m.hop = 0;
      if (jump) {
        jump.t += dt;
        const u = jump.t / LITTLE.jump.time;
        if (u >= 1) {
          out.push({ type: 'land', x: m.x, y: m.y, z: m.z });
          if (jump.sloppy) {
            wobble = 1;
            out.push({ type: 'wobble', x: m.x, y: m.y, z: m.z });
          }
          jump = null;
        } else m.hop = 4 * LITTLE.jump.high * u * (1 - u);
      }
      wobble = Math.max(0, wobble - dt / 1.1);
      m.lean = wobble ? Math.sin((1 - wobble) * 22) * .32 * wobble : 0;
      return out;
    },
  };

  // where you walked on ground it can stand on: the way it takes after you
  function crumbs(me) {
    if (me.ground === false || me.ride) return;
    const last = trail[trail.length - 1];
    if (last && Math.hypot(me.x - last[0], me.z - last[1]) < .6) return;
    if (safe(me.x, me.z, me.y ?? m.y)) trail.push([me.x, me.z]);
    if (trail.length > 80) trail.shift();
  }
  function follow(me) {
    const d = Math.hypot(me.x - m.x, me.z - m.z), fx = -Math.sin(me.heading), fz = -Math.cos(me.heading), r = LITTLE.beside;
    if (d < 5) { // beside you and a little behind: the side it is on, else the other, else at your back
      const side = (m.x - me.x) * -fz + (m.z - me.z) * fx >= 0 ? 1 : -1;
      for (const [a, b] of [[side, -.5], [-side, -.5], [0, -1.3]]) {
        const x = me.x - fz * a * r + fx * b * r, z = me.z + fx * a * r + fz * b * r;
        if (!safe(x, z, m.y)) continue;
        const to = Math.hypot(x - m.x, z - m.z);
        return to < (m.speed > .3 ? .15 : .6) ? [null, 0] : [[x, z], clamp(to * 3, .9, Math.max(LITTLE.walk, me.speed * 1.1))];
      }
      return [null, 0];
    }
    while (trail.length > 1 && Math.hypot(trail[1][0] - m.x, trail[1][1] - m.z) <= Math.hypot(trail[0][0] - m.x, trail[0][1] - m.z)) trail.shift();
    while (trail.length && Math.hypot(trail[0][0] - m.x, trail[0][1] - m.z) < .5) trail.shift();
    return [trail[0] ?? [me.x, me.z], clamp(d * 1.3, LITTLE.walk, LITTLE.run)];
  }
  // one step, if it can stand there
  function go(dx, dz) {
    const x = m.x + dx, z = m.z + dz;
    if (!safe(x, z, m.y)) return false;
    m.x = x;
    m.z = z;
    m.y = floorAt(x, z, m.y + .1).y;
    return true;
  }
  return m;
}
