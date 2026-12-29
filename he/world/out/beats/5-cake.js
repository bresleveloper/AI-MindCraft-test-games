// Beat 5: eleven steps from the kitchen to the table in the garden, with sixty candles in your hands. How it ends is
// what you chose. OUT's file.
import { along, groundAt, heading, length, lerp, smooth } from '../actor.js';
import { wobbleOf } from '../party.js';
import { hands, HERE } from './4-kitchen.js';

// it ends at the table's east end, more than 6 m from the middle of the garden: the garden's card would open there
const PATH = [HERE, [5.4, -66.1], [3.9, -67.3], [3.0, -69.4], [3.15, -73.6], [4.0, -77.3], [5.3, -79.4], [6.6, -80.25], [7.6, -80.15]];
const LONG = length(PATH), END = PATH[PATH.length - 1];

// how far along the path (x, z) lies, if it is near it: you have carried the cake there on your own (4-kitchen.js)
function from(x, z) {
  let best = 0, near = 3, s = 0;
  for (let i = 1; i < PATH.length; i++) {
    const [ax, az] = PATH[i - 1], [bx, bz] = PATH[i], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (len * len || 1))), d = Math.hypot(x - ax - dx * k, z - az - dz * k);
    if (d < near) { near = d; best = s + len * k; }
    s += len;
  }
  return best;
}

export default {
  cues: ['cake'],
  enter(w) {
    w.memo.carried = true;
    w.memo.walk = { s: from(w.you.x, w.you.z), id: null, t: 0 };
    w.tell.dark('sun', .85, .01, true); // an hour has gone by: the rain has stopped
    requestAnimationFrame(() => w.tell.dark('sun', 0, 1.2, true));
  },
  frame(w) {
    const m = w.memo.walk ?? (w.memo.walk = { s: 0, id: null, t: 0 }), c = w.choice(), THROWN = w.props.thrownCake;
    if (c?.scene === 'outCake' && !m.id) {
      m.id = c.id;
      m.t = 0;
      // the picture cuts to the last steps, so that what the card tells happens while you read it
      if (m.s < LONG - 2.2) {
        m.s = LONG - 2.2;
        w.tell.dark('sleep', .92, .01);
        requestAnimationFrame(() => w.tell.dark('sleep', 0, .6));
      }
      // your feet go to where it ends, under the card: when the card closes you are there, and no spot opens again
      w.warp(END[0], END[1], heading(END, [7, -81.9]));
    }
    const speed = !m.id ? (m.s < LONG * .6 ? 1 : 0) : m.id === 'hand' ? 1.8 : m.id === 'slow' ? 1.15 : 1.55;
    const end = !m.id ? LONG * .6 : m.id === 'under' ? LONG - .3 : m.id === 'let' ? LONG - .5 : LONG;
    m.s = Math.min(end, m.s + speed * w.dt);
    const moving = m.s < end - .01 && speed > 0;
    if (m.id && !moving) m.t += w.dt;
    const p = along(PATH, m.s);
    // the floors you did not practise on the treadmill: you stagger, and the cake with you (a quarter less each)
    const shake = moving ? wobbleOf(w.o.flags) : 0, stagger = Math.sin(w.t * 3.3) * shake;
    const sway = (m.id === 'hand' && moving ? Math.sin(w.t * 5) * .28 : 0) + stagger * .2;
    const side = [Math.cos(p.yaw), -Math.sin(p.yaw)];
    const x = p.x + side[0] * sway, z = p.z + side[1] * sway;
    let yaw = p.yaw + (m.id === 'hand' && moving ? Math.sin(w.t * 5) * .2 : 0);
    if (!moving && (m.id === 'slow' || m.id === 'hand')) { // turn to the table
      const to = heading([x, z], [w.props.gardenCake.x, w.props.gardenCake.z]);
      yaw = p.yaw + Math.atan2(Math.sin(to - p.yaw), Math.cos(to - p.yaw)) * smooth(m.t / .5);
    }
    w.robot.put(x, z, yaw, groundAt(x, z));
    w.robot.walk(moving ? 'walk' : 'idle', moving ? speed : 0);
    w.robot.tilt = (moving && m.id === 'hand' ? Math.sin(w.t * 5) * .09 : 0) + stagger * .1;
    w.robot.both(.62, 1.05, -.04);
    w.robot.look();
    w.roni.put(8.9, -80.5, heading([8.9, -80.5], [x, z])); // she waits at the table, holding her breath
    w.roni.mood('closed');
    const h = hands(w);
    const wobble = moving ? Math.sin(w.t * 7) * (.02 + .11 * shake) : Math.sin(w.t * 2.2) * .025;
    w.props.hold(h.x, h.y + (m.id === 'hand' ? .12 : 0), h.z, 0, wobble);
    if (!m.id || moving) return;

    if (m.id === 'slow' || m.id === 'hand') { // onto the table
      const k = smooth(m.t / .9), to = w.props.gardenCake;
      w.props.hold(lerp(h.x, to.x, k), lerp(h.y, to.y, k) + Math.sin(k * Math.PI) * .25, lerp(h.z, to.z, k), 0, wobble * (1 - k));
      w.robot.both(.62 * (1 - k) + .4 * k, 1.05 * (1 - k), -.04);
      w.roni.mood(k >= 1 ? 'smile' : 'closed');
    } else if (m.id === 'under') { // down on your back, and the cake lands on your chest
      const k = smooth(m.t / .75), f = [-Math.sin(p.yaw), -Math.cos(p.yaw)];
      w.robot.lie = k;
      w.memo.lie = true;
      w.robot.both(lerp(.62, 1.35, k), lerp(1.05, .5, k), -.04);
      const chest = { x: x - f[0] * 1.35, y: groundAt(x, z) + .5, z: z - f[1] * 1.35 };
      w.props.hold(lerp(h.x, chest.x, k), lerp(h.y, chest.y, k) + Math.sin(k * Math.PI) * .5, lerp(h.z, chest.z, k), 0, 0);
      if (k > .9 && !m.landed) { m.landed = true; w.sound.play('pop'); }
      w.roni.mood('open');
      w.dog.put(6.4, -78.6, heading([6.4, -78.6], [x, z]));
      w.dog.walk('idle');
    } else if (m.id === 'let') { // you stand; the cake does not
      const k = smooth(m.t / .8);
      w.robot.both(lerp(.62, .1, smooth(m.t / .4)), lerp(1.05, 0, smooth(m.t / .4)));
      w.props.hold(lerp(h.x, THROWN.x, k), lerp(h.y, THROWN.y, k) + Math.sin(k * Math.PI) * .7, lerp(h.z, THROWN.z, k), k * 1.5, Math.PI * .92 * k);
      if (k >= 1 && !m.landed) { m.landed = true; w.sound.play('pop'); w.confetti.burst([THROWN.x, -1.7, THROWN.z], w.stage.now.time); }
      const run = smooth((m.t - .6) / 1.0);
      w.dog.put(lerp(3.0, THROWN.x - .55, run), lerp(-79.3, THROWN.z + .5, run), heading([3.0, -79.3], [THROWN.x, THROWN.z]));
      w.dog.walk(run > 0 && run < 1 ? 'walk' : 'idle', 2);
      w.robot.look(THROWN.x, .3, THROWN.z);
      if (m.t > 1.7) w.props.second();
      w.roni.mood(m.t > 1.7 ? 'smile' : 'open');
    }
  },
  camera(w) {
    const m = w.memo.walk, r = w.robot;
    if (m?.id === 'under' && m.t > 0) return { x: r.x - 1.9, y: 3.2, z: r.z + 2.9, tx: r.x - .1, ty: .3, tz: r.z + .55, fov: 46, glide: 1.3, key: 'under' };
    if (m?.id === 'let' && m.t > 0) return { x: 3.6, y: 2.1, z: -76.4, tx: 8.0, ty: .55, tz: -80.2, fov: 46, glide: 1.0, key: 'let' };
    if (m && (m.id === 'slow' || m.id === 'hand') && m.t > 0) return { x: 3.9, y: 2.15, z: -78.2, tx: 7.35, ty: .95, tz: -81.3, fov: 44, glide: 1.4, key: 'table' };
    return { x: r.x - 3.7, y: 2.1, z: r.z + 2.4, tx: r.x + .65, ty: 1.05, tz: r.z - .85, fov: 46, glide: 1.0, key: 'walk' };
  },
  // you are where the robot is now (your feet went there when you chose), and you look the way to go on: from behind
  // you, a lantern post would stand in the middle of the picture if you faced the gate itself
  leave(w) {
    const m = w.memo.walk;
    if (m?.id === 'under') w.memo.lying = w.t;
    w.warp(END[0], END[1], heading(END, [END[0] - 10, END[1] + 1]));
    w.memo.carried = false;
  },
};
