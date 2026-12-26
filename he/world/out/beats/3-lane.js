// Beat 3: sixty metres of lane, and then the way to the gate. You walk; the game's own cards say what you find. The
// robot turns its head to what is worth it. OUT's file.
import { smooth } from '../actor.js';

// what catches the eye: [x, y, z, within m]
const SIGHTS = [[.62, .12, -34, 3.5], [-4.1, 1.45, -13, 5], [1.45, .05, -6, 2.6], [3.52, .8, -20, 3.5], [-3.18, 1.8, -27.15, 4.5], [1, 3.2, -54, 4], [3.9, 2.98, -41, 5]];

export default {
  cues: ['lane', 'toGate'],
  frame(w) {
    const you = w.you;
    const near = SIGHTS.find(([x, , z, r]) => Math.hypot(you.x - x, you.z - z) < r);
    if (near) w.robot.look(near[0], near[1], near[2]);
    else w.robot.look();
    w.robot.mood(near ? 'moved' : null);
    // you stood up from the lawn a moment ago
    if (w.memo.lying) {
      const k = 1 - smooth((w.t - w.memo.lying) / 1.1);
      w.robot.lie = k;
      if (k <= 0) w.memo.lying = 0;
    }
  },
};
