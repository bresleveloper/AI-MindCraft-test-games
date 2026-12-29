// Beat 1: it is dark, something hums; then all the light at once, and your eye names what it sees. You lie on the
// plate where you were charged, and look up at Shula. OUT's file.
import { heading, lerp, smooth } from '../actor.js';
import { W } from '../words.js';

const SHULA = [.55, 7.15], DOG = [-.72, 7.3];
// points round a thing in its bone's own measure, from the models (art-src\cast): the spanner is in Shula's LEFT hand,
// the hat is a cone on the dog's head (its rim left and right, and the pom-pom)
const SPANNER = [[.016, -.046, -.115], [-.011, .439, .003]], HAT = [[-.068, .2, -.026], [.084, .2, -.026], [.031, .45, -.055]];
// the eye's box round them on the screen, wherever the bone is now. pad: m
function boxOn(w, node, round, key, label, pad, more) {
  if (!node) return;
  const B = globalThis.BABYLON, m = node.getWorldMatrix();
  w.boxes.push({ key, label, pad, points: round.map(p => B.Vector3.TransformCoordinates(new B.Vector3(...p), m)), ...more });
}
const head = (from, to) => heading(from, to);

// how high your eye is, in the seconds after you chose to get up: up, the floor comes to meet you twice, up
function getUp(t) {
  const keys = [[0, .46], [.9, 1.72], [1.15, 1.7], [1.45, .5], [1.9, .56], [2.55, 1.6], [2.8, 1.62], [3.05, .62], [3.5, .66], [4.6, 1.95]];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
    const [a, ya] = keys[i - 1], [b, yb] = keys[i];
    return lerp(ya, yb, smooth((t - a) / (b - a)));
  }
  return 1.95;
}

export default {
  cues: ['dark', 'boot'],
  enter(w, cue) {
    if (cue === 'dark') w.tell.dark('wake', 1, .01);
    if (cue === 'boot') { w.tell.dark('wake', 1, .01, true); requestAnimationFrame(() => w.tell.dark('wake', 0, 2.4, true)); }
  },
  frame(w, cue) {
    w.robot.hide(); // you look through its eyes
    w.shula.put(SHULA[0], SHULA[1], head(SHULA, [0, 8.9]));
    w.shula.look(0, .8, 8.9);
    w.shula.mood(w.cardSince < 3.5 ? 'talk' : 'smile');
    w.dog.put(DOG[0], DOG[1], head(DOG, [0, 8.9]));
    w.dog.look(0, .6, 8.9);
    const c = w.choice();
    if (c?.scene === 'outBoot' && c.id === 'sit') {
      const k = smooth(w.cardSince / .9);
      w.shula.arm('R', 1.3 * k, .25 * k, .1);
    } else if (cue === 'boot' && !c && w.since > .7) w.shula.arm('R', .55, 1.25, .12); // the spanner
    if (cue !== 'boot' || c) return;
    // what your eye makes of it, one after the other
    const t = w.since;
    if (t > 1.0) boxOn(w, w.shula.node('hand.L'), SPANNER, 'wrench', `${W.wrench} 0.93`, .06, { below: true });
    if (t > 1.45) w.box('person', `${W.person} 0.98`, w.shula.x, .72, w.shula.z, .36, 1.2);
    if (t > 1.9) w.box('dog', `${W.dog} 0.99`, w.dog.x, .12, w.dog.z, .24, .82);
    if (t > 2.35) boxOn(w, w.dog.node('head'), HAT, 'hat', `${W.hat} 0.71`, .012);
  },
  camera(w, cue) {
    let y = .46, look = 1.42;
    const c = w.choice();
    if (c?.scene === 'outBoot') {
      if (c.id === 'up') y = w.g.calm ? 1.8 : getUp(w.cardSince);
      else y = lerp(.46, 1.75, smooth((w.cardSince - .5) / 2.2));
      look = lerp(1.42, 1.3, smooth(y - .46));
    }
    return { x: .05, y, z: 8.95, tx: .12, ty: look - (c ? 0 : .02 * Math.sin(w.t * 1.4)), tz: 7.1, fov: 62, cut: true };
  },
  leave(w, next) {
    w.memo.woke = true;
    if (next !== 'boot' && next !== 'door') w.tell.dark('wake', 0, .6); // a reload further on: the day must not stay dark
  },
};
