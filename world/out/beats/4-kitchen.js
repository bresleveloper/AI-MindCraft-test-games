// Beat 4: Roni's kitchen. She is much smaller than her voice, and on the table stands the cake. Then you carry it, on
// your own feet, to the step, where you wait for the rain to stop ('carry'; no more cards in a row). OUT's file.
import { heading, lerp, smooth } from '../actor.js';
import { wobbleOf } from '../party.js';

export const HERE = [7.0, -64.95];
const RONI = [9.55, -66.75];

// where the cake is in your two hands, as you stand
export const hands = w => {
  const r = w.robot, f = [-Math.sin(r.yaw), -Math.cos(r.yaw)];
  return { x: r.x + f[0] * .48, y: r.y + .98 + r.hop, z: r.z + f[1] * .48 };
};

// sixty candles in your hands: the floors that you did not practise on the treadmill shake the cake (party.js, wobbleOf),
// and Roni does not breathe until you are there
function carry(w) {
  const r = w.robot, moving = Math.hypot(w.you.vx ?? 0, w.you.vz ?? 0) > .15, shake = moving ? wobbleOf(w.o.flags) : 0;
  r.both(.62, 1.05, -.04);
  r.mood('moved');
  const h = hands(w);
  w.props.hold(h.x, h.y, h.z, 0, moving ? Math.sin(w.t * 7) * (.02 + .11 * shake) : Math.sin(w.t * 2.2) * .025);
  r.look(h.x, h.y + .25, h.z);
  w.roni.look(h.x, h.y, h.z);
  w.roni.mood('closed');
}

export default {
  cues: ['kitchen', 'carry'],
  enter(w, cue) {
    if (cue === 'carry') { w.memo.carried = true; return; } // also after a reload on the way
    const yaw = heading(HERE, [8.4, -66.5]);
    w.warp(HERE[0], HERE[1], yaw);
    w.memo.carried = false;
  },
  frame(w, cue) {
    if (cue === 'carry') { carry(w); return; }
    const yaw = heading(HERE, [8.4, -66.5]);
    w.robot.put(HERE[0], HERE[1], yaw);
    w.robot.walk('idle');
    w.roni.look(w.robot.x, 1.85, w.robot.z);
    w.roni.mood(w.cardSince < 3 ? 'talk' : 'smile');
    w.robot.look(RONI[0], 1.35, RONI[1]);
    const c = w.choice();
    if (c?.scene !== 'outKitchen') {
      if (w.since > 2.4) w.robot.look(8.2, 1.1, -66.6); // the cake
      return;
    }
    const k = smooth(w.cardSince / 1.1);
    w.memo.carried = true;
    w.robot.both(.62 * k, 1.05 * k, -.04);
    if (w.once('nod')) w.roni.nod();
    const from = w.props.kitchenCake, to = hands(w);
    w.props.hold(lerp(from.x, to.x, k), lerp(from.y, to.y, k) + Math.sin(k * Math.PI) * .15, lerp(from.z, to.z, k), 0, .03 * Math.sin(w.t * 6) * k);
    w.robot.look(to.x, to.y + .2, to.z);
    w.robot.mood('moved');
  },
  camera(w, cue) {
    if (cue === 'carry') return null; // your own view, from behind you
    return { x: 4.2, y: 2.45, z: -68.1, tx: 8.0, ty: 1.05, tz: -65.95, fov: 50, glide: 1.1 }; // from the open side: you, the cake, Roni
  },
};
