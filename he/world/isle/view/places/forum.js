// forum: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// Upright speech bubbles with old posts in them, the dashed bubble of an answer never given, M.'s question (when you come
// near it, somebody starts typing, and stops), the four answers where the quest looks for them, and the two warm stones
// with a question pressed into them (the toy: stop on one and sit). Flowers when the question has its fifth answer.
import { soundNow } from '../../../audio.js';
import { state } from '../../../view/digital.js';
import { lin } from '../../../view/shade.js';
import { heightAt } from '../../land.js';
import * as it from '../../places/forum.js';
import { bake, pieces, plate, shapes, signs } from '../toys.js';

// all the words here are one table, for the Hebrew version
export const WORDS = {
  name: 'THE OLD FORUM', under: 'EVERY QUESTION IS STILL HERE',
  // [who wrote it and when, then what they wrote]
  first: ['xX_speedy_Xx  2009', 'FIRST!'],
  same: ['kettle42  2011', 'SAME PROBLEM', 'HERE'],
  anyone: ['lost_in_menu  2012', 'DID THIS WORK', 'FOR ANYONE?'],
  fixed: ['mr_closed  2010', 'NEVER MIND,', 'FIXED IT'],
  plus: ['also_me  2014', '+1'],
  bump: ['still_here  2019', 'BUMP'],
  question: ['M.  2009', 'HOW DO YOU SAY SORRY TO SOMEBODY', 'WHOM YOU DID NOT CALL BACK?', '11,403 PEOPLE HAVE READ THIS'],
  warm: ['YOU SIT DOWN ON A QUESTION.', 'IT IS STILL WARM.'],
};
Object.assign(WORDS, {"name":"הפורום הישן","under":"כל השאלות עדיין כאן","first":["*~הבזק~*  2009","ראשון!"],"same":["קומקום42  2011","גם אצלי","אותה בעיה"],"anyone":["אבוד_בתפריט  2012","זה עבד","למישהו?"],"fixed":["מר_סגור  2010","לא משנה,","הסתדר"],"plus":["גם_אני  2014","+1"],"bump":["עדיין_פה  2019","הקפצה"],"question":["מ׳  2009","איך מבקשים סליחה ממי","שלא החזרת לו טלפון?","11,403 אנשים קראו את זה"],"warm":["התיישבת על שאלה.","היא עוד חמה."]});

const INK = '#1C1430', PALE = '#FFF1E2', MUTED = '#C9B2A4', FRAME = '#FFB070';
const LOOK = { rim: [1, .75, .54, .35], self: .12 };
const QMARK = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'];

export function* build({ stage, kit }) {
  const Y = heightAt, meshes = [], words = [];
  let gone = false;
  const b = kit.build();

  // ---- the bubbles: a round slab on a tail that steps down to the ground, or only its dashes ----
  const bubble = ({ x, z, w, h, turn }, face) => {
    b.paint(face, '#FFC08A', { glow: .14 }).push([x, Y(x, z) + 1.1 + h / 2, z], [0, turn, 0]);
    b.box(0, 0, 0, w, h, .7, { bevel: .35 });
    for (const [dx, dy, s] of [[-.2, -.18, .95], [-.25, -.54, .62], [-.29, -.9, .34]]) b.box(w * dx, -h / 2 + dy, 0, s, .4, .5, { bevel: .08 });
    b.pop();
  };
  const dashes = ({ x, z, w, h, turn }) => {
    const y = Y(x, z) + 1.1 + h / 2, c = Math.cos(turn), s = Math.sin(turn), r = .5, pts = [];
    const arc = (u, v, a0) => { for (let i = 0; i <= 3; i++) { const a = a0 + i / 3 * Math.PI / 2; pts.push([u + Math.cos(a) * r, v + Math.sin(a) * r]); } };
    arc(w / 2 - r, h / 2 - r, 0); arc(-w / 2 + r, h / 2 - r, Math.PI / 2); arc(-w / 2 + r, -h / 2 + r, Math.PI);
    pts.push([-w * .22, -h / 2], [-w * .3, -h / 2 - 1.05], [-w * .06, -h / 2]);
    arc(w / 2 - r, -h / 2 + r, Math.PI * 1.5);
    pts.push(pts[0]);
    const at = ([u0, v0], [u1, v1], k) => { const u = u0 + (u1 - u0) * k, v = v0 + (v1 - v0) * k; return [x + c * u, y + v, z - s * u]; };
    b.paint('#FFB070', '#FFE3C4', { glow: .6 });
    for (let i = 1, run = 0; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      for (let t = -(run % .62); t < l; t += .62) {
        const from = Math.max(t, 0), to = Math.min(t + .38, l);
        if (to - from > .05) b.tube([at(pts[i - 1], pts[i], from / l), at(pts[i - 1], pts[i], to / l)], .08, 4);
      }
      run += l;
    }
  };
  it.BUBBLES.forEach((one, i) => (one.words ? bubble(one, i % 2 ? '#857A9E' : '#9B8DAC') : dashes(one)));
  bubble(it.QUESTION, '#B7938E');
  yield;

  // ---- the two warm stones, a question pressed into each; the boards ----
  for (const s of it.WARM) {
    const turn = it.toward(s.x, s.z, ...it.MIDDLE);
    b.paint('#A8603F', '#FFC08A', { glow: .32 }).push([s.x, Y(s.x, s.z), s.z], [0, turn, 0]);
    b.box(0, it.SLAB.top / 2 - .05, 0, it.SLAB.w, it.SLAB.top + .1, it.SLAB.d, { bevel: .16 });
    b.paint('#FFD8B0', '#FFFFFF', { glow: .5 });
    QMARK.forEach((row, j) => [...row].forEach((cell, i) => { if (cell === '#') b.box((i - 2) * .23, it.SLAB.top + .02, (j - 3) * .23, .2, .04, .2, { bevel: 0 }); }));
    b.pop();
  }
  const board = (x, z, y, w, h, turn) => {
    b.paint('#4A3A58', '#FFB070', { glow: .14 }).push([x, Y(x, z), z], [0, turn, 0]);
    b.box(0, (y - Y(x, z)) / 2, -.1, .16, y - Y(x, z), .16, { bevel: .03 });
    b.box(0, y - Y(x, z), -.06, w + .16, h + .16, .08, { bevel: .03 });
    b.pop();
  };
  const TY = Y(it.TITLE.x, it.TITLE.z) + 3, WY = Y(it.WARM_BOARD.x, it.WARM_BOARD.z) + 1.9;
  board(it.TITLE.x, it.TITLE.z, TY, 4.4, 1.35, Math.PI + .25);
  board(it.WARM_BOARD.x, it.WARM_BOARD.z, WY, 2.9, 1, it.WARM_BOARD.turn);
  meshes.push(b.done('forum bubbles', { cast: false }));
  yield;

  // ---- what they wrote ----
  const post = ([who, ...lines], wide) => plate(INK, FRAME, [[who, .12, MUTED, .17],
    ...lines.map((t, i) => [t, lines.length === 1 ? .34 : wide ? .15 : .22, PALE, lines.length === 1 ? .6 : wide ? .4 + i * .2 : .48 + i * .27])]);
  const on = (one, paint) => ({
    x: one.x + Math.sin(one.turn) * .37, y: Y(one.x, one.z) + 1.1 + one.h / 2, z: one.z + Math.cos(one.turn) * .37,
    face: one.turn + Math.PI, w: one.w - .5, h: one.h - .42, paint,
  });
  const [who, q1, q2, read] = WORDS.question;
  words.push(signs(stage, kit, 'forum words', [
    ...it.BUBBLES.filter(one => one.words).map(one => on(one, post(WORDS[one.words]))),
    on(it.QUESTION, plate(INK, FRAME, [[who, .11, MUTED, .14], [q1, .13, PALE, .37], [q2, .13, PALE, .57], [read, .1, FRAME, .84]])),
    { x: it.TITLE.x - Math.sin(.25) * .02, y: TY, z: it.TITLE.z - Math.cos(.25) * .02, face: .25, w: 4.4, h: 1.35, paint: plate(INK, FRAME, [[WORDS.name, .4, PALE, .36], [WORDS.under, .17, FRAME, .76]]) },
    { x: it.WARM_BOARD.x, y: WY, z: it.WARM_BOARD.z, face: it.WARM_BOARD.turn + Math.PI, w: 2.9, h: 1, paint: plate(INK, FRAME, [[WORDS.warm[0], .2, PALE, .34], [WORDS.warm[1], .2, FRAME, .7]]) },
  ]));
  yield;

  // ---- the pieces from prop_forum ----
  let answers = null, flowers = null;
  pieces(stage.scene, 'prop_forum').then(parts => {
    if (gone) return;
    meshes.push(bake(stage, 'forum things', parts, it.PIECES.map(p => [p.part, p.x, Y(p.x, p.z) - .05, p.z, p.turn, p.size]), LOOK));
    answers = bake(stage, 'forum answers', parts, it.ANSWERS.map(a => [2, a.x, Y(a.x, a.z) - .05, a.z, a.turn, 1.35]), { rim: [1, .8, .6, .7], self: .2 });
    flowers = bake(stage, 'forum flowers', parts, it.FLOWERS.map(([x, z, size], i) => [6, x, Y(x, z), z, i * 2.1, size * 1.25]), { rim: [1, 1, 1, .5], self: .3 });
    flowers.setEnabled(false);
    meshes.push(answers, flowers);
  }).catch(e => console.warn('forum.js: prop_forum did not come', e));

  // ---- the warm lights of the stones, what rises when you sit, and somebody typing ----
  const EDGE = 10, MOTES = 7, gold = lin('#FFC27A').map(v => v * 2.6), rose = lin('#FFD8C4').map(v => v * 2.2);
  const lamps = kit.lights('forum lights', Array.from({ length: it.WARM.length * (EDGE + MOTES) + 3 }, () => [0, -9, 0, 0, 0, 0, 0, 0]));
  meshes.push(lamps.mesh);
  const DOTS = it.WARM.length * (EDGE + MOTES);
  const rim = Array.from({ length: EDGE }, (_, i) => { const a = i / EDGE * Math.PI * 2; return [Math.cos(a) * it.SLAB.w * .58, Math.sin(a) * it.SLAB.d * .6]; });
  const warm = it.WARM.map(s => ({ now: 0, glow: .2, sat: -9, turn: it.toward(s.x, s.z, ...it.MIDDLE) }));
  let time = 0, done = null, typing = 9, armed = true;
  return {
    update(you, dt = 1 / 60) {
      if (!you || Math.hypot(you.x - it.MIDDLE[0], you.z - it.MIDDLE[1]) > 170) return;
      time += dt;
      it.WARM.forEach((s, k) => {
        const w = warm[k], y = Y(s.x, s.z) + it.SLAB.top, c = Math.cos(w.turn), sn = Math.sin(w.turn), first = k * (EDGE + MOTES);
        w.glow += ((w.now === 2 ? 1 : w.now ? .65 : .22) - w.glow) * Math.min(1, dt * 8);
        rim.forEach(([u, v], i) => {
          const r = w.glow * (.12 + .02 * Math.sin(time * 3 + i));
          lamps.set(first + i, s.x + c * u + sn * v, y + .05, s.z - sn * u + c * v, r, ...gold, w.glow);
        });
        for (let i = 0; i < MOTES; i++) {
          const u = (time * .35 + i / MOTES) % 1, up = w.now === 2 ? Math.min(1, (time - w.sat) * 1.5) : 0;
          lamps.set(first + EDGE + i, s.x + Math.sin(i * 2.4) * 1.1, y + u * 2.4, s.z + Math.cos(i * 2.4) * .8, up * .1 * (1 - u), ...rose, .8);
        }
      });
      // M.'s question: come near and somebody starts typing; after five seconds they stop, and nothing comes
      const near = Math.hypot(you.x - it.QUESTION.x, you.z - it.QUESTION.z);
      if (near < 9 && armed && done !== 1) { typing = 0; armed = false; }
      if (near > 20) armed = true;
      typing += dt;
      const Q = it.QUESTION, qc = Math.cos(Q.turn), qs = Math.sin(Q.turn);
      for (let i = 0; i < 3; i++) {
        const u = (i - 1) * .55, on = typing < 5 ? Math.max(0, Math.sin(time * 6 - i * 1.1)) : 0;
        lamps.set(DOTS + i, Q.x + qc * u + qs * .4, Y(Q.x, Q.z) + 1.5 + Q.h, Q.z - qs * u + qc * .4, typing < 5 ? .13 + .1 * on : 0, ...rose, .9);
      }
      const is = you.gifts?.forum ? 1 : 0;
      if (answers && is !== done) {
        done = is;
        flowers.setEnabled(Boolean(is));
        state(answers).self = is ? .65 : .2;
      }
    },
    set() {},
    handle(e) {
      if (e.type !== 'warm') return;
      const k = it.WARM.findIndex(s => s.id === e.id);
      if (k < 0) return;
      warm[k].now = e.now === 'off' ? 0 : e.now === 'sit' ? 2 : 1;
      if (e.now === 'sit') { warm[k].sat = time; soundNow()?.play('warmStone'); }
    },
    dispose() {
      gone = true;
      for (const one of words) one.dispose();
      for (const mesh of meshes) mesh.dispose();
    },
  };
}
