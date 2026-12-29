// links: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// The two cables over the gaps: a tall post with a ball of light at each end so that you see where to take hold, short
// ones on the gaps' edges, the strings (move/toys.js: they hum, and fling you if you drop onto them), and a plate at
// each cable's near end. The broken bridge far off is a landmark (view/marks.js). M4: the 404 hole and its board,
// cable ends, pages in the wind, a hand that points; README's bridge (its middle there once you have read him: dashes
// until then).
import { openUp } from '../../../world/here.js';
import { lin } from '../../../view/shade.js';
import { heightAt } from '../../land.js';
import * as it from '../../places/links.js';
import { bake, handles, movers, pieces, plate, signs, strings } from '../toys.js';

const PALE = '#EAF6FF', SLATE = '#27305C', INK = '#1B1F3A', MINT = '#8FF5E1';
// all the words here are one table, for the Hebrew version
export const WORDS = {
  dead: '404', hold: 'WITH ARMS: HOLD ON', name: 'DEAD LINKS', under: 'SOMETHING WAS HERE',
  hole: ['404', 'THE GROUND YOU ASKED FOR', 'WAS NOT FOUND.'],
  bridge: ['THIS BRIDGE HOLDS', 'FOR WHOEVER HAS READ HIM.'],
};
Object.assign(WORDS, {"dead":"404","hold":"עם ידיים: להחזיק חזק","name":"קישורים שבורים","under":"פה היה משהו","hole":["404","הקרקע המבוקשת","לא נמצאה."],"bridge":["הגשר הזה מחזיק","את מי שקרא את קרא־אותי."]});
const LOOK = { rim: [.66, .78, 1, .4], self: .16 };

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
  // the backs of the M4 boards, on their posts
  const TY = Y(it.SIGNS.title.x, it.SIGNS.title.z) + 3.1, boards = [
    [it.SIGNS.title, TY, 4, 1.3, 0], [it.SIGNS.hole, Y(it.SIGNS.hole.x, it.SIGNS.hole.z) + 1.9, 2.8, 1.2, 2.26],
    [it.SIGNS.bridge, Y(it.SIGNS.bridge.x, it.SIGNS.bridge.z) + 1.9, 2.9, 1, Math.atan2(it.BRIDGE.way[0], it.BRIDGE.way[1]) + Math.PI],
  ];
  for (const [p, y, w, h, turn] of boards) { // turn: the front (+z) looks this way
    b.at(p.x, Y(p.x, p.z), p.z, turn);
    slate(); b.box(0, (y - Y(p.x, p.z)) / 2, -.1, .14, y - Y(p.x, p.z), .14, { bevel: .03 });
    b.paint(INK, MINT, { glow: .1 }).box(0, y - Y(p.x, p.z), -.06, w + .16, h + .16, .08, { bevel: .03 });
    b.here();
  }
  const mesh = b.done('links posts', { cast: false });
  yield;
  // README's bridge: the middle that holds later (planks and two rails), and until then its dashes
  const B = it.BRIDGE, side = [-B.way[1], B.way[0]];
  const on = (s, off, up) => { const [x, z] = B.at(s); return [x + side[0] * off, B.top + up, z + side[1] * off]; };
  const whole = kit.build();
  whole.paint('#8FA6DA', '#E6EFFF', { power: 1.2, glow: .2 });
  for (let s = B.stub - .2; s < B.long - B.stub; s += 1.15) {
    whole.at(...on(s + .55, 0, -.11), Math.atan2(B.way[0], B.way[1])).box(0, 0, 0, B.wide, .22, 1, { bevel: .05 });
    whole.here();
  }
  whole.paint('#A9C8FF', '#FFFFFF', { glow: .45 });
  for (const off of [-1.35, 1.35]) {
    whole.tube([on(B.stub - .3, off, 1), on(B.long - B.stub + .3, off, 1)], .07, 4);
    for (let s = B.stub + 1.5; s < B.long - B.stub; s += 3.4) whole.tube([on(s, off, -.1), on(s, off, 1)], .06, 4);
  }
  const holding = whole.done('links bridge', { cast: false });
  holding.setEnabled(false);
  const thinner = kit.build();
  thinner.paint('#A9C8FF', '#FFFFFF', { glow: .7 });
  for (const off of [-1.3, 1.3]) for (let s = B.stub + .3; s < B.long - B.stub - .2; s += 1.1) thinner.tube([on(s, off, -.05), on(s + .6, off, -.05)], .08, 4);
  const dashes = thinner.done('links dashes', { cast: false });
  yield;
  const CABLES = it.TOYS.filter(t => t.kind === 'cable');
  const cords = strings(stage, 'links strings', CABLES, { radius: .06 });
  const grips = handles(stage, kit, 'links', it.LINES);
  const index = new Map(CABLES.map((t, k) => [t.id, k]));
  yield;
  const words = signs(stage, kit, 'links words', plates.map(({ x, y, z, face }) => ({ x, y, z, face, w: 1.9, h: .72,
    paint: plate(INK, MINT, [[WORDS.dead, .46, PALE, .36], [WORDS.hold, .2, MINT, .76]]) })));
  const paints = [plate(INK, MINT, [[WORDS.name, .44, PALE, .36], [WORDS.under, .18, MINT, .76]]),
    plate(INK, MINT, [[WORDS.hole[0], .38, PALE, .28], [WORDS.hole[1], .14, MINT, .62], [WORDS.hole[2], .14, MINT, .82]]),
    plate(INK, MINT, [[WORDS.bridge[0], .22, PALE, .33], [WORDS.bridge[1], .2, MINT, .7]])];
  const said = signs(stage, kit, 'links boards', boards.map(([p, y, w, h, turn], i) => ({ x: p.x, y, z: p.z, face: turn + Math.PI, w, h, paint: paints[i] })));
  yield;
  // the pieces from prop_links
  let gone = false, pages = null, under = null;
  const extra = [];
  pieces(stage.scene, 'prop_links').then(parts => {
    if (gone) return;
    const stub = (s, turn) => { const [x, z] = B.at(s); return [1, x, B.top - .8 * 1.3, z, turn, 1.3]; };
    extra.push(bake(stage, 'links things', parts, [...it.PIECES.map(p => [p.part, p.x, Y(p.x, p.z) - .02, p.z, p.turn, p.size]),
      [5, it.HOLE.x, Y(it.HOLE.x, it.HOLE.z) + .02, it.HOLE.z, -.26, 1], stub(3, B.turn), stub(B.long - 3, B.turn + Math.PI)], LOOK));
    pages = movers(stage, 'links pages', parts, it.PAGES.map(([x, z], i) => [6, x, Y(x, z) + .4, z, i, 1.3]), { rim: [1, 1, 1, .6], self: .35 });
    under = bake(stage, 'links under', parts, [0, 1, 2].map(i => { const [x, z] = B.at(B.stub + 1.9 + i * 4.6); return [4, x, B.top - .5, z, B.turn, .7]; }), LOOK);
    under.setEnabled(false);
    extra.push(pages.mesh, under);
  }).catch(e => console.warn('links.js: prop_links did not come', e));
  // the broken ends blink; once it holds they are steady
  const red = lin('#FF7FB5').map(v => v * 2.6), green = lin('#8FF5E1').map(v => v * 2.2);
  const ends = [B.stub, B.long - B.stub].flatMap(s => [-1.3, 1.3].map(off => on(s, off, 1.15)));
  const lamps = kit.lights('links ends', ends.map(([x, y, z]) => [x, y, z, .16, ...red, .9]));
  let time = 0, held = null;
  return {
    update(you, dt = 1 / 60) {
      time += dt;
      const is = Boolean(you?.gifts?.readme);
      if (you && is !== held) {
        held = is;
        openUp('readmeBridge', !is);
        holding.setEnabled(is);
        dashes.setEnabled(!is);
      }
      under?.setEnabled(Boolean(held));
      ends.forEach(([x, y, z], i) => {
        const r = held ? .14 : .08 + .1 * Math.max(0, Math.sin(time * 3.1 + i * 2));
        lamps.set(i, x, y, z, r, ...(held ? green : red), held ? .8 : 1);
      });
      if (pages && you && Math.hypot(you.x - 350, you.z + 330) < 90) { // the wind has them: round and round, and up
        it.PAGES.forEach(([x, z], i) => {
          const a = time * (.5 + (i % 3) * .17) + i * 2.1;
          pages.set(i, { x: x + Math.cos(a) * 1.6, z: z + Math.sin(a) * 1.6, y: Y(x, z) + .7 + .55 * Math.sin(a * 1.7), turn: -a * 1.4, tilt: .35 * Math.sin(a * 2.3) });
        });
        pages.flush();
      }
      // a string hums as you stand by it
      let hum = -1;
      if (you?.cable > .8) {
        let best = 2;
        CABLES.forEach((t, k) => {
          const ex = t.b[0] - t.a[0], ez = t.b[2] - t.a[2], u = Math.max(0, Math.min(1, ((you.x - t.a[0]) * ex + (you.z - t.a[2]) * ez) / (ex * ex + ez * ez || 1)));
          const d = Math.hypot(you.x - t.a[0] - ex * u, you.z - t.a[2] - ez * u);
          if (d < best) { best = d; hum = k; }
        });
      }
      cords.update(time, hum, hum < 0 ? 0 : (you.cable - .8) * 5);
      grips.update(time);
    },
    set() {},
    handle(e) { // you touched a string, or ride it (move/toys.js)
      if (e?.type === 'cable' && index.has(e.id)) cords.pluck(index.get(e.id), time, e.twang ? .55 : .24);
    },
    dispose() {
      gone = true;
      mesh?.dispose();
      cords.mesh.dispose();
      grips.dispose();
      words.dispose();
      said.dispose();
      for (const one of [holding, dashes, lamps.mesh, ...extra]) one.dispose();
    },
  };
}
