// links: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// The two cables over the gaps: a tall post with a ball of light at each end so that you see where to take hold, short
// ones on the gaps' edges, the strings (move/toys.js: they hum, and fling you if you drop onto them), and a plate at
// each cable's near end. The broken bridge far off is a landmark (view/marks.js).
import { heightAt } from '../../land.js';
import * as it from '../../places/links.js';
import { plate, signs, strings } from '../toys.js';

const PALE = '#EAF6FF', SLATE = '#27305C', INK = '#1B1F3A', MINT = '#8FF5E1';
// all the words here are one table, for the Hebrew version
export const WORDS = { dead: '404', hold: 'WITH ARMS: HOLD ON' };

export function* build({ stage, kit }) {
  const Y = heightAt, b = kit.build();
  const white = () => b.paint(PALE, MINT, { glow: .14, power: 1.1 });
  const slate = () => b.paint(SLATE, MINT, { glow: .2, power: 1.2 });
  const light = (glow = 1) => b.paint(MINT, PALE, { glow, power: .8 });
  // where each cable's plate hangs: at the end you come to from the way, facing away from the string
  const plates = it.LINES.map(({ posts }) => {
    const [x, y, z] = posts[0], [x1, , z1] = posts[1], d = Math.hypot(x - x1, z - z1);
    const out = [(x - x1) / d, (z - z1) / d];
    return { x: x + out[0] * .12, y: y + 2.2, z: z + out[1] * .12, out, face: Math.atan2(-out[0], -out[1]) };
  });
  for (const p of plates) { // a back to each, or its words would be read the wrong way round from the string
    b.at(p.x - p.out[0] * .04, p.y, p.z - p.out[1] * .04, Math.atan2(p.out[0], p.out[1]));
    b.paint(INK, MINT, { glow: .1 }).box(0, 0, 0, 1.94, .76, .04, { bevel: 0 });
    b.here();
  }
  for (const { posts } of it.LINES) {
    posts.forEach(([x, y, z], i) => {
      const g = Y(x, z), end = i === 0 || i === posts.length - 1;
      slate(); b.box(x, g + .06, z, end ? .9 : .5, .12, end ? .9 : .5);
      white(); b.box(x, (g + y) / 2, z, end ? .16 : .1, y - g, end ? .16 : .1, { bevel: .03 });
      light(); b.box(x, y + .06, z, .2, .14, .2, { bevel: .04 });
      if (!end) return;
      white(); b.box(x, y + 1.5, z, .08, 2.8, .08, { bevel: .02 }); // the mast, and its lamp
      light(1.6); b.box(x, y + 3.1, z, .46, .46, .46, { bevel: .2 });
    });
  }
  const mesh = b.done('links posts', { cast: false });
  yield;
  const cords = strings(stage, 'links strings', it.TOYS, { radius: .06 });
  const index = new Map(it.TOYS.map((t, k) => [t.id, k]));
  yield;
  const words = signs(stage, kit, 'links words', plates.map(({ x, y, z, face }) => ({ x, y, z, face, w: 1.9, h: .72,
    paint: plate(INK, MINT, [[WORDS.dead, .46, PALE, .36], [WORDS.hold, .2, MINT, .76]]) })));
  let time = 0;
  return {
    update(you, dt = 1 / 60) {
      time += dt;
      // a string hums as you stand by it
      let hum = -1;
      if (you?.cable > .8) {
        let best = 2;
        it.TOYS.forEach((t, k) => {
          const ex = t.b[0] - t.a[0], ez = t.b[2] - t.a[2], u = Math.max(0, Math.min(1, ((you.x - t.a[0]) * ex + (you.z - t.a[2]) * ez) / (ex * ex + ez * ez || 1)));
          const d = Math.hypot(you.x - t.a[0] - ex * u, you.z - t.a[2] - ez * u);
          if (d < best) { best = d; hum = k; }
        });
      }
      cords.update(time, hum, hum < 0 ? 0 : (you.cable - .8) * 5);
    },
    set() {},
    handle(e) { // you touched a string, or ride it (move/toys.js)
      if (e?.type === 'cable' && index.has(e.id)) cords.pluck(index.get(e.id), time, e.twang ? .55 : .24);
    },
    dispose() {
      mesh?.dispose();
      cords.mesh.dispose();
      words.dispose();
    },
  };
}
