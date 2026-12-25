// Beat 10: the other side. Your photo fills the Window; small and dark against its light stand the ones who are still
// inside, and one of them comes right up to the glass. Then the end card, under the picture, never over it. OUT's file.
import { capture, group, LOOK, stored } from './9-photo.js';

export default {
  cues: ['window', 'end'],
  enter(w, cue) {
    w.photo ??= stored();
    w.memo.lastShot = w.photo ? 'done' : 'wait'; // a reload on the way: the party is staged once more, and taken again
    w.memo.frames = 0;
    if (cue === 'end') document.body.classList.add('out-ended');
  },
  frame(w, cue) {
    group(w);
    // over the picture only while the story is at the Window: never a blind cover while it is elsewhere
    const atWindow = cue === 'end' || w.o.card?.id === 'outLittle' || w.o.card?.kind === 'result' || w.o.beat?.look === 'window';
    if (w.memo.lastShot === 'done' && atWindow) {
      const view = w.dom.window(w.photo);
      if (w.o.card?.id === 'outLittle' || cue === 'end') view.little.classList.add('near');
      w.dom.dark(0, .8);
    }
    // the way back to the Door is one of the end card's own buttons
    if (cue === 'end') document.body.classList.add('out-ended');
  },
  after(w) {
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
