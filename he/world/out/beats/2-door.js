// Beat 2: the roller door goes up, slat by slat, and the light and the rain are behind it. On the threshold you stop:
// it is wet, and it has no end. OUT's file.
import { heading, smooth } from '../actor.js';

const SHULA = [1.32, .95];

export default {
  cues: ['door', 'wish'],
  enter(w, cue) {
    if (cue !== 'door') return;
    if (w.memo.woke) { w.dom.dark(.9, .01, true); requestAnimationFrame(() => w.dom.dark(0, 1.1, true)); }
    else w.dom.dark(0, .4);
    if (w.door < 1) w.sound.play('door');
    w.g.words?.woke?.(); // the first walking moment: the keys, once
  },
  frame(w, cue) {
    const you = w.you;
    w.shula.put(SHULA[0], SHULA[1], heading(SHULA, [you.x, you.z]));
    if (cue === 'door') {
      w.setDoor(Math.min(1, Math.max(0, w.door) + w.dt / 2.5));
      if (w.since < 3.2) w.shula.arm('R', 2.55 + .22 * Math.sin(w.t * 7), .35, .35); // go on
      return;
    }
    // on the threshold
    w.robot.put(you.x, you.z, .05, you.y);
    w.robot.walk('idle');
    const c = w.choice();
    if (c?.scene === 'outWish' && c.id === 'go') {
      w.shula.mood('talk');
      w.shula.arm('R', 2.4 + .3 * Math.sin(w.t * 8), .4, .45);
      w.robot.look(w.shula.x, 1.7, w.shula.z);
    } else {
      w.shula.mood('smile');
      w.robot.look(you.x - 3.5, 6.5, you.z - 12); // the sky
      w.robot.mood('moved');
      if (w.o.flags.wishRain || c?.id === 'stay') {
        const k = smooth((w.since - .7) / 1.2);
        w.robot.arm('R', .85 * k, .7 * k, .6 * k); // a hand held out into the rain
      }
    }
  },
  camera(w, cue) {
    const you = w.you;
    if (cue === 'door') {
      const still = Math.hypot(you.x, you.z - 8.2) < .25;
      if (w.since > 3.8 || !still) return null;
      return { x: 1.25, y: 2.05, z: 11.9, tx: -.05, ty: 1.25, tz: 2, fov: 54, glide: 1.4 };
    }
    const c = w.choice(), rise = c?.id === 'stay' ? smooth(w.cardSince / 5) * .35 : 0;
    if (c?.id === 'go') return { x: you.x - 2.6, y: 1.9, z: you.z - 1.9, tx: you.x + 1.0, ty: 1.45, tz: you.z + 2.4, fov: 52, glide: 1.4, key: 'go' };
    return { x: you.x - 1.55, y: 1.2 + rise, z: you.z + 2.75, tx: you.x + .5, ty: 2.0 + rise, tz: you.z - 8, fov: 56, glide: 1.6 };
  },
};
