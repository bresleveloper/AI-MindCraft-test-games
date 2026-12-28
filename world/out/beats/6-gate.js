// Beat 6: Moti at the gate of number 62, one finger a centimetre from the bell. Then he comes with you into the
// garden. OUT's file.
import { heading, lerp, smooth } from '../actor.js';

// REACH: from there, turned .65 rad from the bell, the left arm raised .82 rad puts a finger on it (measured)
const MOTI = [-9.147, -69.641], BELL = [-8.59, 1.15, -69.52], YOU = [-9.72, -70.85], REACH = [-8.95, -70.14];
const IN = [-6.5, -70.3]; // through the open gate, on the garden side
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export default {
  cues: ['gate', 'toGarden'],
  enter(w, cue) {
    if (cue === 'gate') {
      w.warp(YOU[0], YOU[1], heading(YOU, [-8.9, -69.6]));
      w.memo.rung = [];
    } else {
      // at the bell you stand with the wall between you and the garden: you turn to the open gate
      const at = [w.you.x, w.you.z];
      if (Math.hypot(at[0] - YOU[0], at[1] - YOU[1]) < 1.5) w.warp(...at, heading(at, IN));
      w.memo.trail = [[w.you.x, w.you.z]];
      if (!w.moti.shown) w.moti.put(MOTI[0], MOTI[1], -Math.PI / 2);
      w.memo.moti = [w.moti.x, w.moti.z];
    }
  },
  frame(w, cue) {
    if (cue === 'toGarden') return follow(w);
    const c = w.choice(), t = w.cardSince, ring = (at, key) => { if (t > at && !w.memo.rung.includes(key)) { w.memo.rung.push(key); w.sound.play('bell'); } };
    const id = c?.scene === 'outGate' ? c.id : null;
    const step = id === 'ring' ? smooth(t / .7) : 0;
    const x = lerp(YOU[0], REACH[0], step), z = lerp(YOU[1], REACH[1], step);
    const from = heading([x, z], [-8.9, -69.6]), to = heading(REACH, [BELL[0], BELL[2]]) - .65;
    w.robot.put(x, z, from + wrap(to - from) * step);
    w.robot.walk(id === 'ring' && step < 1 ? 'walk' : 'idle', 1);
    w.robot.look(MOTI[0], 1.35, MOTI[1]);
    w.moti.put(MOTI[0], MOTI[1], -Math.PI / 2);
    w.moti.ring = .3; // the finger, one centimetre from the bell
    w.moti.look(x, 1.9, z);
    w.moti.mood(t < 3 && !id ? 'talk' : 'smile');
    if (id === 'ring') {
      const k = smooth((t - .4) / .5);
      w.robot.arm('L', .82 * k, .08 * k, .05);
      ring(.95, 'a');
      w.moti.ring = t > 1.6 ? null : .3;
      w.moti.mood('talk');
    } else if (id === 'wait') {
      w.moti.ring = .3 + .7 * smooth((t - 2.6) / 1.2);
      ring(3.3, 'a');
      if (t > 4.4) w.moti.mood('smile');
    } else if (id === 'films') {
      w.moti.flash = [1, .18, .14, .26 * smooth(t / .8)]; // red, from the tie up
      w.moti.ring = t < 1.2 ? .3 : .3 + .7 * Math.abs(Math.sin((t - 1.2) * 2.6));
      ring(1.7, 'a');
      ring(2.9, 'b');
    }
    w.robot.mood(id ? 'moved' : null);
  },
  camera(w, cue) {
    if (cue !== 'gate') return null;
    // the pavement: the bell, 62, the garden behind. A cut: you come from the yard, and a glide would fly through the posts
    return { x: -10.2, y: 1.55, z: -67.0, tx: -8.85, ty: 1.2, tz: -70.2, fov: 40, cut: true };
  },
};

// Moti walks behind you, where you walked, a little way back
function follow(w) {
  const trail = w.memo.trail ?? (w.memo.trail = [[w.you.x, w.you.z]]);
  const last = trail[trail.length - 1];
  if (Math.hypot(w.you.x - last[0], w.you.z - last[1]) > .25) trail.push([w.you.x, w.you.z]);
  if (trail.length > 200) trail.shift();
  let far = 1.35, goal = null;
  for (let i = trail.length - 1; i > 0; i--) {
    const d = Math.hypot(trail[i][0] - trail[i - 1][0], trail[i][1] - trail[i - 1][1]);
    const gap = i === trail.length - 1 ? Math.hypot(w.you.x - trail[i][0], w.you.z - trail[i][1]) : 0;
    far -= gap;
    if (far <= 0) { goal = trail[i]; break; }
    if (far <= d) { const k = far / d; goal = [lerp(trail[i][0], trail[i - 1][0], k), lerp(trail[i][1], trail[i - 1][1], k)]; break; }
    far -= d;
  }
  const at = w.memo.moti ?? (w.memo.moti = [MOTI[0], MOTI[1]]);
  let moving = 0;
  if (goal) {
    const dx = goal[0] - at[0], dz = goal[1] - at[1], d = Math.hypot(dx, dz), step = Math.min(d, 3.2 * w.dt);
    if (d > .08) {
      at[0] += (dx / d) * step;
      at[1] += (dz / d) * step;
      moving = step / Math.max(w.dt, 1e-3);
      w.memo.motiYaw = heading([0, 0], [dx, dz]);
    }
  }
  const yaw = moving > .2 ? w.memo.motiYaw : heading(at, [w.you.x, w.you.z]);
  w.moti.put(at[0], at[1], yaw);
  w.moti.walk(moving > .15 ? 'walk' : 'idle', moving);
  w.moti.mood('smile');
  w.robot.look();
}
