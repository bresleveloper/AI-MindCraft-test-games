// Beat 10: the other side. First ('wave') Moti walks off with his phone, in which something small waves, and you go
// after him (the feet, between two cards). Then your photo fills the Window; small and dark against its light stand the ones who are still
// inside, and one of them comes right up to the glass. Then the end card, under the picture, never over it. TWO OF YOU
// has a second picture: later that night, the one who came on the bus stands beside you, and your eye finds you twice.
// The little one stands at the glass in the colour of whom it works for. OUT's file.
import { capture, group, LOOK, stored } from './9-photo.js';
import { along, heading, length } from '../actor.js';
import { W } from '../words.js';
import { gangOf } from '../../cast/little.js';

const YOU = [-.42, -89.2], HAT = [.66, -89.2];
const GOES = [[-.78, -87.25], [1.3, -85.9], [2.7, -85.1]]; // Moti's way with his phone, from where he took the picture
const GANG = { socks: '#FF5FA2', strays: '#C8FF5A', wardens: '#8FB8FF', own: '#FFE3A8' }; // whom the little one is with

// he walks off, his eyes on the phone, and there he turns it round to you. The others go back to where they stood
function wave(w) {
  const m = w.memo.wave ??= { t: 0 };
  m.t += w.dt;
  const p = along(GOES, Math.min(length(GOES), Math.max(0, m.t - .4) * 1.5)), there = p.done;
  const yaw = there ? heading([p.x, p.z], [w.you.x, w.you.z]) : p.yaw;
  w.moti.put(p.x, p.z, yaw);
  w.moti.walk(there ? 'idle' : 'walk', there ? 0 : 1.5);
  w.moti.arm('R', ...(there ? [1.65, .12, -.18] : [1.35, .85, .05]));
  w.moti.mood('smile');
  const hand = w.moti.node('hand.R')?.getAbsolutePosition();
  if (hand) w.props.phone(hand.x, hand.y + .05, hand.z, yaw + (there ? 0 : Math.PI), -.2);
  w.robot.look(p.x, 1.2, p.z);
  for (const q of w.crowd) if (q.shown) {
    const dx = q.hx - q.x, dz = q.hz - q.z, d = Math.hypot(dx, dz), step = Math.min(d, 1.4 * w.dt);
    if (d > .05) { q.x += (dx / d) * step; q.z += (dz / d) * step; }
    const want = d > .08 ? heading([0, 0], [dx, dz]) : q.hyaw;
    q.yaw += Math.atan2(Math.sin(want - q.yaw), Math.cos(want - q.yaw)) * Math.min(1, w.dt * 4);
    q.walking = d > .08 ? .5 : 0;
  }
}

const isTwo = o => o.card?.kind === 'end' && o.card.end?.id === 'two';
const isTruce = o => o.card?.kind === 'end' && o.card.end?.id === 'truce';

// THE TRUCE: at ten o'clock, on the garden table, the tablet against the bread; three faces that your eye takes for
// persons, and a wet napkin with a stamp on it (and Zip's copy)
const TRUCE = { x: 4.66, z: -81.93 }; // in front of the loaf on the garden table, a little to its left
function truceShot(w) {
  const { x, z } = TRUCE, y = w.props.gardenCake.y;
  w.props.truce(x, y, z);
  const faces = [-.157, 0, .157].map(dx => [W.person, { x: x + dx, y: y + .09, z }, .062, .15]);
  return capture(w, {
    keep: false, plain: true, more: faces,
    look: { x: x + .46, y: y + .66, z: z + 1.3, tx: x + .05, ty: y + .09, tz: z + .03, fov: 38 },
    draw(c, at) {
      for (const [dx, dz, turn] of [[-.08, .24, -.08], [.23, .27, .14]]) {
        const p = at({ x: x + dx, y: y + .028, z: z + dz });
        if (!p) continue;
        const size = p.per * .022;
        c.save();
        c.translate(p.x, p.y);
        c.rotate(turn);
        c.font = `700 ${size}px Bahnschrift, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const half = c.measureText(W.yes).width / 2 + size * .4;
        c.strokeStyle = c.fillStyle = '#233C9A';
        c.lineWidth = size * .14;
        c.strokeRect(-half, -size * .8, half * 2, size * 1.6);
        c.fillText(W.yes, 0, 0);
        c.restore();
      }
    },
  });
}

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
  cues: ['wave', 'window', 'end'],
  enter(w, cue) {
    if (cue === 'wave') { // a moment later: the party has moved on
      w.dom.dark(1, .01);
      requestAnimationFrame(() => w.dom.dark(0, .9));
      w.memo.wave = null;
      return;
    }
    w.photo ??= stored();
    w.memo.lastShot = w.photo ? 'done' : 'wait'; // a reload on the way: the party is staged once more, and taken again
    w.memo.frames = 0;
    if (cue === 'end') document.body.classList.add('out-ended');
  },
  frame(w, cue) {
    if (cue === 'wave') { wave(w); return; }
    const two = isTwo(w.o);
    if (two && !w.memo.two && w.memo.lastShot === 'done') twice(w);
    else group(w);
    // over the picture only while the story is at the Window: never a blind cover while it is elsewhere
    const atWindow = cue === 'end' || w.o.card?.id === 'outLittle' || w.o.card?.kind === 'result' || w.o.beat?.look === 'window';
    if (w.memo.lastShot === 'done' && atWindow) {
      const view = w.dom.window(w.photo);
      view.little.style.setProperty('--glow', GANG[gangOf(f => Boolean(w.o.climb?.[f] || w.o.flags[f]))]);
      if (w.o.card?.id === 'outLittle' || cue === 'end') view.little.classList.add('near');
      // the photo has one of you, the picture of after nine has two: they take turns, each with its time. So does the
      // picture of the truce, at ten
      if (two && w.memo.two && w.cardSince > 2.5 && w.dom.second(w.memo.two, ['20:14', '21:07'])) w.sound.play('shutter');
      if (w.memo.truce && w.cardSince > 2.5 && w.dom.second(w.memo.truce, ['20:14', '22:00'])) w.sound.play('shutter');
      if (w.o.flags.fishZero) w.dom.caption(W.emptyHands);
      w.dom.dark(0, .8);
    }
    // the way back to the Door is one of the end card's own buttons
    if (cue === 'end') document.body.classList.add('out-ended');
  },
  after(w, cue) {
    if (cue === 'wave') return;
    if (w.memo.lastShot === 'done' && !w.memo.truce && isTruce(w.o) && w.robot.mesh) {
      if ((w.memo.truceFrames = (w.memo.truceFrames ?? 0) + 1) >= 3) w.memo.truce = truceShot(w);
      return;
    }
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
  camera(w, cue) {
    return cue === 'wave' ? null : { ...LOOK, cut: true };
  },
  leave(w, next) {
    if (next !== 'window' && next !== 'end') document.body.classList.remove('out-ended');
  },
};
