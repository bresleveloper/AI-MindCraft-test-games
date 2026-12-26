// What the makers built, acted out at the party (plan.md, M3-10): walk up to whoever has one of the makers' strings
// (game/core.js seats them as party:part:<part>), and your body does it, facing you. OUT's file.
//   start(w, part)  → begins the act of the maker of that part, if it is not on already
//   act(w)          → called by the party beat every frame after it has placed everybody; poses your robot over that
//   shot(w)         → the camera while an act is on (a step closer, from the same side), or null
import ground from './ground.js';
import { groundAt, heading, lerp, smooth } from './actor.js';

const TURN = a => Math.atan2(Math.sin(a), Math.cos(a));
// the right of the picture, seen from the follow camera
const rightOf = (eye, you) => { const fx = you.x - eye.x, fz = you.z - eye.z, l = Math.hypot(fx, fz) || 1; return [-fz / l, fx / l]; };
// is the way from you, k metres to that side, free all along
const free = (you, [rx, rz], k) => [.25, .5, .75, 1].every(s => ground.inside(you.x + rx * k * s, 0, you.z + rz * k * s) === null);

// each act: how long it takes, its sounds [when, which], and its pose. a: { t, x, z (where you are), yaw (to the
// camera), rx, rz (right of the picture), far (how far to the side there is room) }
export const ACTS = {
  // MEGA LEGS: in socks on Roni's smooth floor, you cross it very fast, once
  'legs socks': { long: 3.4, near: .1, sounds: [[.05, 'zoom'], [1.35, 'pop']], pose(w, a) {
    const t = a.t, out = a.far * (t < 1.3 ? 1 - (1 - t / 1.3) ** 3 : t < 1.8 ? 1 : 1 - smooth((t - 1.8) / 1.4));
    const x = a.x + a.rx * out, z = a.z + a.rz * out, back = t > 1.8 && t < 3.2;
    w.robot.put(x, z, back ? heading([a.x + a.rx * a.far, a.z + a.rz * a.far], [a.x, a.z]) : a.yaw, groundAt(x, z));
    w.robot.walk(back ? 'walk' : 'idle', back ? 1.4 : 0);
    const k = smooth(t / .2) * (1 - smooth((t - 1.6) / .3));
    w.robot.arm('L', .25 * k, .1 * k, 1.35 * k);
    w.robot.arm('R', .25 * k, .1 * k, 1.35 * k);
    w.robot.tilt = .14 * k * Math.sin(t * 9);
  } },
  // LEFT AND LEFT: the music starts, and so does your other left leg. People make room, then they clap
  'legs strays': { long: 4.4, sounds: [[.05, 'tune'], [3.5, 'clap']], pose(w, a) {
    const t = a.t, on = smooth(t / .3) * (1 - smooth((t - 3.9) / .4)), side = Math.sin(t * 7) * on, hop = Math.abs(Math.sin(t * 7)) * .22 * on;
    const x = a.x + a.rx * side * .42, z = a.z + a.rz * side * .42, spin = smooth((t - 2.9) / .9) * Math.PI * 2;
    w.robot.put(x, z, a.yaw + spin, groundAt(x, z));
    w.robot.walk('walk', 2.2);
    w.robot.hop = hop;
    w.robot.tilt = .2 * side;
    w.robot.arm('L', on * (1.3 + 1.2 * Math.max(0, side)), .5 * on, .5 * on);
    w.robot.arm('R', on * (1.3 + 1.2 * Math.max(0, -side)), .5 * on, .5 * on);
  } },
  // CHECKED ARMS: they lift nothing without a signature. Roni signs a napkin, in two copies
  'arms wardens': { long: 3.8, sounds: [[.6, 'pop'], [1.3, 'sign'], [2.1, 'sign']], pose(w, a) {
    const t = a.t, k = smooth(t / .35) * (1 - smooth((t - 3.4) / .4));
    w.robot.arm('L', 1.3 * k, .15 * k, -.1 * k);
    w.robot.arm('R', 1.3 * k, .15 * k, -.1 * k);
    const f = [-Math.sin(a.yaw), -Math.cos(a.yaw)], y = groundAt(a.x, a.z);
    const at = (u, high) => [a.x + f[0] * .85 - f[1] * u, y + high, a.z + f[1] * .85 + f[0] * u];
    if (t > .5 && t < 3.5) w.props.toy('napkin', ...at(t > 1.9 ? -.2 : 0, lerp(2.6, 1.42, smooth((t - .5) / .55))), a.yaw + Math.PI, -.5 + .1 * Math.sin(t * 5) * (1 - smooth(t - 1)), 1.25);
    if (t > 1.9 && t < 3.5) w.props.toy('napkin2', ...at(.24, lerp(2.3, 1.45, smooth((t - 1.9) / .35))), a.yaw + Math.PI + .12, -.5, 1.25);
    w.robot.look(a.x + f[0] * .9, y + 1.3, a.z + f[1] * .9);
    if (t > 1.35 && t < 1.5 || t > 2.15 && t < 2.3) w.robot.flash = [.35, .55, 1, .35];
  } },
  // HELPING HANDS: your left hand waves at everybody. That is Kevin, on his break. Is that CAKE?
  'arms socks': { long: 4, sounds: [[.3, 'kevin'], [2.5, 'pop']], pose(w, a) {
    const t = a.t, cake = w.props.gardenCake, to = heading([a.x, a.z], [cake.x, cake.z]);
    const point = smooth((t - 2.35) / .3), k = smooth(t / .3) * (1 - smooth((t - 3.6) / .4));
    w.robot.put(a.x, a.z, a.yaw + TURN(to - a.yaw) * point * k, groundAt(a.x, a.z));
    w.robot.walk('idle');
    const wave = Math.sin(t * 11) * (1 - point);
    w.robot.arm('L', lerp(2.55, 1.45, point) * k, (.45 + .55 * wave) * k, (.35 + .15 * wave) * (1 - point) * k);
    if (point < .5) w.robot.look(a.x + Math.cos(a.yaw) * .9, groundAt(a.x, a.z) + 2.6, a.z - Math.sin(a.yaw) * .9); // what is my hand doing
  } },
  // A WARM ONE: your heart hums the second part. Nobody has taught it that
  'heart strays': { long: 4.2, sounds: [[.2, 'hum']], pose(w, a) {
    const t = a.t, y = groundAt(a.x, a.z), f = [-Math.sin(a.yaw), -Math.cos(a.yaw)];
    w.robot.tilt = .07 * Math.sin(t * 3) * smooth(t / .5);
    w.robot.flash = [1, .55, .18, (.22 + .14 * Math.sin(t * 6)) * smooth(t / .4) * (1 - smooth((t - 3.6) / .6))];
    w.robot.both(.25, .9, .15);
    ['note', 'note2', 'note3'].forEach((name, i) => {
      const k = (t - .3 - i * .55) / 2.2;
      if (k <= 0 || k >= 1) return;
      const u = .35 * (i - 1) + .16 * Math.sin(t * 4 + i * 2);
      w.props.toy(name, a.x + f[0] * .45 - f[1] * u, y + 1.35 + 1.35 * k, a.z + f[1] * .45 + f[0] * u, a.yaw + Math.PI, .15 * Math.sin(t * 5 + i), 1.4);
    });
  } },
  // A CHECKED ONE: in the middle of the song it stops, and asks for a signature. Moti signs, with a fish
  'heart wardens': { long: 3.9, sounds: [[.5, 'stop'], [1.45, 'sign'], [2.75, 'wake']], pose(w, a) {
    const t = a.t, y = groundAt(a.x, a.z), f = [-Math.sin(a.yaw), -Math.cos(a.yaw)], stopped = t > .5 && t < 2.75;
    w.robot.put(a.x, a.z, a.yaw, y);
    w.robot.walk('idle', stopped ? 0 : null);
    if (stopped) {
      w.robot.look(a.x + f[0] * .7, y + .2, a.z + f[1] * .7);
      w.robot.tilt = .09 * smooth((t - .5) / .25);
      w.robot.flash = [1, .18, .14, .3 + .12 * Math.sin(t * 8)];
    } else if (t >= 2.75) {
      w.robot.hop = .25 * Math.sin(Math.PI * Math.min(1, (t - 2.75) / .45));
      w.robot.flash = [.45, 1, .5, .4 * (1 - smooth((t - 2.75) / .8))];
    }
    if (t > 1.4 && t < 3.6) w.props.toy('fish', a.x + f[0] * .42, y + 1.36 + .02 * Math.sin(t * 3), a.z + f[1] * .42, a.yaw + Math.PI, 0, smooth((t - 1.4) / .3) * 1.25);
  } },
};

// from: [x, z] of the guest whose string it is, if you walked up to one: you do not slide into them
export function start(w, part, from = null) {
  const key = `${part} ${w.o.made?.[part]}`, def = ACTS[key];
  if (!def || w.memo.act?.key === key) return false;
  const you = w.you, eye = w.memo.follow ?? w.stage.eye, right = rightOf(eye, you);
  const away = from && (from[0] - you.x) * right[0] + (from[1] - you.z) * right[1] > 0 ? -1 : 1;
  const ways = [away, -away].map(k => [right[0] * k, right[1] * k]);
  const way = ways.find(d => free(you, d, 2.6));
  const [rx, rz] = way ?? ways[0];
  w.memo.act = { key, def, t: 0, x: you.x, z: you.z, rx, rz, far: way ? 2.4 : .9, said: new Set() };
  return true;
}

export function act(w) {
  const a = w.memo.act;
  if (!a) return;
  a.t += w.dt;
  const you = w.you;
  if (a.t > a.def.long || Math.hypot(you.x - a.x, you.z - a.z) > 1.7) { w.memo.act = null; return; } // done, or you walked off
  const eye = w.memo.follow ?? w.stage.eye;
  a.yaw = heading([a.x, a.z], [eye.x, eye.z]); // your front to the camera: the piece that acts is seen
  w.robot.put(a.x, a.z, a.yaw, groundAt(a.x, a.z));
  w.robot.walk('idle');
  w.robot.mood('moved');
  a.def.pose(w, a);
  for (const [at, name] of a.def.sounds) if (a.t >= at && !a.said.has(`${at}${name}`)) { a.said.add(`${at}${name}`); w.sound.play(name); }
}

export function shot(w) {
  w.memo.follow = { ...w.stage.eye }; // at this moment main.js has aimed: this is the follow camera
  const a = w.memo.act;
  if (!a) return null;
  const e = w.memo.follow, you = w.you, k = a.def.near ?? .36, y = groundAt(you.x, you.z); // near: the slide needs the room
  return { x: lerp(e.x, you.x, k), y: lerp(e.y, y + 1.9, k * .6), z: lerp(e.z, you.z, k), tx: you.x, ty: y + 1.35, tz: you.z, fov: e.fov ?? 46, glide: .6, key: 'act' };
}
