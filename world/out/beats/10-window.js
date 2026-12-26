// Beat 10: the other side. Your photo fills the Window; small and dark against its light stand the ones who are still
// inside, and one of them comes right up to the glass. Then the end card, under the picture, never over it. TWO OF YOU
// has a second picture: later that night, the one who came on the bus stands beside you, and your eye finds you twice.
// OUT's file.
import { capture, group, LOOK, stored } from './9-photo.js';
import { heading } from '../actor.js';
import { W } from '../words.js';

const YOU = [-.42, -89.2], HAT = [.66, -89.2];

const isTwo = o => o.card?.kind === 'end' && o.card.end?.id === 'two';

// you and VERSION 2 in the front, a plate each, and it points at you: that's me
function twice(w) {
  group(w);
  const lens = [LOOK.x, LOOK.z], { robot, hat, props } = w;
  const stand = (a, at, turn = 0) => { a.put(...at, heading(at, lens) + turn); a.walk('idle'); };
  stand(robot, YOU, -.1);
  robot.arm('R', .55, 1.1, .05);
  hat.solid(true);
  stand(hat.actor, HAT, .12);
  hat.actor.arm('L', .55, 1.1, .05);
  hat.actor.arm('R', 1.3, .1, .9);
  hat.actor.look(lens[0], 1.6, lens[1]);
  // nobody stands behind the two of you, and the dog can be seen
  stand(w.roni, [2.05, -90.1]);
  stand(w.shula, [-2.1, -90.6]);
  w.dog.put(1.75, -88.6, heading([1.75, -88.6], lens));
  for (const [name, a, hand] of [['plate', robot, 'R'], ['plate2', hat.actor, 'L']]) {
    const p = a.node(`hand.${hand}`)?.getAbsolutePosition();
    if (p) props.toy(name, p.x, p.y + .07, p.z + .08, a.yaw, -.2, 1.6);
  }
}

export default {
  cues: ['window', 'end'],
  enter(w, cue) {
    w.photo ??= stored();
    w.memo.lastShot = w.photo ? 'done' : 'wait'; // a reload on the way: the party is staged once more, and taken again
    w.memo.frames = 0;
    if (cue === 'end') document.body.classList.add('out-ended');
  },
  frame(w, cue) {
    const two = isTwo(w.o);
    if (two && !w.memo.two && w.memo.lastShot === 'done') twice(w);
    else group(w);
    // over the picture only while the story is at the Window: never a blind cover while it is elsewhere
    const atWindow = cue === 'end' || w.o.card?.id === 'outLittle' || w.o.card?.kind === 'result' || w.o.beat?.look === 'window';
    if (w.memo.lastShot === 'done' && atWindow) {
      const view = w.dom.window(w.photo);
      if (w.o.card?.id === 'outLittle' || cue === 'end') view.little.classList.add('near');
      // the photo has one of you, the picture of after nine has two: they take turns, each with its time
      if (two && w.memo.two && w.cardSince > 2.5 && w.dom.second(w.memo.two, ['20:14', '21:07'])) w.sound.play('shutter');
      w.dom.dark(0, .8);
    }
    // the way back to the Door is one of the end card's own buttons
    if (cue === 'end') document.body.classList.add('out-ended');
  },
  after(w) {
    if (w.memo.lastShot === 'done' && !w.memo.two && isTwo(w.o) && w.hat.head && w.robot.mesh) {
      if ((w.memo.twoFrames = (w.memo.twoFrames ?? 0) + 1) < 12) return; // the arms and the plates have to be there
      const at = { x: w.hat.actor.x, y: 0, z: w.hat.actor.z };
      w.memo.two = capture(w, { more: [[W.you, at, .46, 2.3, true]], keep: false });
      return;
    }
    if (w.memo.lastShot !== 'wait' || !w.robot.mesh || ++w.memo.frames < 3) return;
    w.memo.lastShot = 'done';
    w.photo = capture(w);
  },
  camera() {
    return { ...LOOK, cut: true };
  },
  leave(w, next) {
    if (next !== 'window' && next !== 'end') document.body.classList.remove('out-ended');
  },
};
