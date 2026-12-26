// lag: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// Late reeds, loading rings stuck at eleven of twelve, soft ground that dents half a second late, the lit way (bright
// once THE SCARY THING is done), two slow pools (the toy: a leap from one comes down late, and your late copy follows
// you), the bottle quest's crate and, after it, the daily bottle on its sand.
import { soundNow } from '../../../audio.js';
import { state } from '../../../view/digital.js';
import { lin } from '../../../view/shade.js';
import { heightAt } from '../../land.js';
import * as it from '../../places/lag.js';
import { bake, movers, pieces, plate, shapes, signs } from '../toys.js';

// all the words here are one table, for the Hebrew version
export const WORDS = {
  name: 'THE LAG', under: 'EVERYTHING ARRIVES A LITTLE LATE',
  pool: ['SLOW POOL', 'IN THE LAG YOU JUMP ON WEDNESDAY,', 'AND YOU LAND A LITTLE LATER.'],
};
Object.assign(WORDS, {"name":"הלאג","under":"הכול מגיע קצת באיחור","pool":["בריכה איטית","בלאג קופצים ביום רביעי,","ונוחתים קצת אחר כך."]});

const INK = '#141C3D', PALE = '#EAF6FF', BLUE = '#A9C8FF';
const LOOK = { rim: [.62, .78, 1, .4], self: .2 };
const TAU = Math.PI * 2;

export function* build({ stage, kit }) {
  const Y = heightAt, meshes = [], words = [];
  const dry = (x, z) => Math.max(Y(x, z), 0); // on the water of the swamp, not under it
  let gone = false;

  // ---- boards, the sand of the daily bottle ----
  const b = kit.build();
  const back = (x, z, y, w, h) => {
    b.paint('#3A4272', BLUE, { glow: .14 }).box(x, (Y(x, z) + y) / 2, z - .08, .14, y - Y(x, z), .14, { bevel: .03 });
    b.paint(INK, BLUE, { glow: .1 }).box(x, y, z - .08, w + .12, h + .12, .08, { bevel: .03 });
  };
  const TY = dry(it.TITLE.x, it.TITLE.z) + 3.1;
  back(it.TITLE.x, it.TITLE.z, TY, 3.9, 1.3);
  for (const n of it.NOTES) back(n.x, n.z, dry(n.x, n.z) + 2.1, 3.6, 1.15);
  const sand = dry(it.DAILY.x, it.DAILY.z);
  b.paint('#B89B63', '#FFE6B0', { glow: .12 }).round(it.DAILY.x, it.DAILY.z, 2.6, sand - .1, sand + .08, 22);
  b.paint('#D6BE85', '#FFF1D0', { glow: .18 }).round(it.DAILY.x + .4, it.DAILY.z - .3, 1.3, sand + .08, sand + .14, 16);
  meshes.push(b.done('lag boards', { cast: false }));
  yield;

  // ---- the ripples of the pools: a ring of unit size, set wide and wider; two more for your late splashes ----
  const ripple = shapes();
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU;
    ripple.box(Math.cos(a), 0, Math.sin(a), .022, .05, TAU / 24 * .82, BLUE, 3, { turn: -a, skip: [3] });
  }
  const RINGS = it.POOLS.flatMap(p => [0, 1].map(k => ({ p, k }))), SPLASH = 3;
  const rings = movers(stage, 'lag ripples', { r: ripple.geo }, [
    ...RINGS.map(({ p }) => ['r', p.x, .04, p.z, 0, 1]),
    ...Array.from({ length: SPLASH }, () => ['r', 0, -5, 0, 0, .01]),
  ], { self: .55 });
  meshes.push(rings.mesh);
  const splashes = Array.from({ length: SPLASH }, () => ({ at: -9, x: 0, z: 0 }));
  let nextSplash = 0;
  const splash = (x, z, at) => { Object.assign(splashes[nextSplash], { x, z, at }); nextSplash = (nextSplash + 1) % SPLASH; };
  // your late copy: where you were half a second ago, a ring of light (only while a leap is late)
  const late = kit.lights('lag late', [[0, -9, 0, 0, 0, 0, 0, 0]]);
  meshes.push(late.mesh);
  const past = [];
  yield;

  // ---- the pieces from prop_lag ----
  let dents = null, spins = null, planks = null, daily = null;
  pieces(stage.scene, 'prop_lag').then(parts => {
    if (gone) return;
    const list = [];
    it.REEDS.forEach(([x, z], i) => list.push([1, x, dry(x, z) - .05, z, i * 1.7, 1.35 + (i % 3) * .2]));
    it.LAMPS.forEach(l => list.push([2, l.x, dry(l.x, l.z), l.z, l.turn, 1.35]));
    list.push([8, it.CUP[0], dry(...it.CUP), it.CUP[1], .7, 1.45]);
    list.push([7, it.CRATE[0], dry(...it.CRATE), it.CRATE[1], .3, 1.25]);
    it.SPARE.forEach(([x, z], i) => list.push([6, x, dry(x, z) - .1, z, 1.2 + i * 2.1, .7, .12]));
    meshes.push(bake(stage, 'lag things', parts, list, LOOK));
    planks = bake(stage, 'lag way', parts, it.PLANKS.map(p => [3, p.x, dry(p.x, p.z) + .06, p.z, p.turn, 1]), { rim: [.6, 1, .9, .6], self: .12 });
    dents = movers(stage, 'lag dents', parts, it.DENTS.map(([x, z], i) => [4, x, dry(x, z), z, i, 1.3]), LOOK);
    spins = movers(stage, 'lag rings', parts, it.SPINNERS.map(s => [5, s.x, dry(s.x, s.z) + s.up, s.z, .6, 2]), { rim: [1, 1, 1, .7], self: .5 });
    daily = bake(stage, 'lag daily bottle', parts, [[6, it.DAILY.x, sand + .12, it.DAILY.z, 2.4, 1.05, -.08]], { rim: [1, .9, .6, .8], self: .45 });
    daily.setEnabled(false);
    meshes.push(planks, dents.mesh, spins.mesh, daily);
  }).catch(e => console.warn('lag.js: prop_lag did not come', e));
  // the lamps of the lit way, and the light in the daily bottle
  const gold = lin('#FFD166').map(v => v * 2.4), mint = lin('#8FF5E1').map(v => v * 2.2);
  const lamps = kit.lights('lag lamps', [
    ...it.LAMPS.map(l => [l.x, dry(l.x, l.z) + 4.15, l.z, .22, ...mint, .7]),
    [it.DAILY.x, sand + .75, it.DAILY.z, 0, ...gold, .9],
  ]);
  meshes.push(lamps.mesh);
  yield;

  const board = signs(stage, kit, 'lag words', [
    { x: it.TITLE.x, y: TY, z: it.TITLE.z, face: Math.PI, w: 3.9, h: 1.3, paint: plate(INK, BLUE, [[WORDS.name, .42, PALE, .36], [WORDS.under, .18, BLUE, .76]]) },
    ...it.NOTES.map(n => ({ x: n.x, y: dry(n.x, n.z) + 2.1, z: n.z, face: Math.PI, w: 3.6, h: 1.15, paint: plate(INK, BLUE, [[WORDS.pool[0], .3, BLUE, .25], [WORDS.pool[1], .16, PALE, .57], [WORDS.pool[2], .16, PALE, .81]]) })),
  ]);
  words.push(board);
  yield;

  let time = 0, lit = -1, taken = false, checked = 0;
  const press = it.DENTS.map(() => ({ on: false, since: -9, was: false }));
  return {
    update(you, dt = 1 / 60) {
      if (!you || Math.hypot(you.x + 350, you.z + 340) > 170) return; // nothing here moves for eyes farther off
      time += dt;
      past.push([time, you.x, you.y, you.z]);
      while (past.length && past[0][0] < time - .5) past.shift();
      // the pools: rings that go out slowly, one after another; your late splashes half a second late
      RINGS.forEach(({ p, k }, i) => {
        const u = (time / 4.5 + k / 2) % 1;
        rings.set(i, { scale: 1 + u * (p.r - 2), y: .04, sy: 1 - u });
      });
      splashes.forEach((s, i) => {
        const u = (time - s.at - .5) / 1.6;
        if (u < 0 || u > 1) rings.set(RINGS.length + i, { y: -5, scale: .01 });
        else rings.set(RINGS.length + i, { x: s.x, y: .08, z: s.z, scale: .4 + u * 4, sy: 1 - u });
      });
      rings.flush();
      if (you.lagged) {
        const [, x, y, z] = past[0];
        late.set(0, x, y + 1.05, z, .9, ...mint, 1);
      } else late.set(0, 0, -9, 0, 0, 0, 0, 0, 0);
      // soft ground: it goes down half a second after you step on it, and comes back half a second after you leave
      if (dents) {
        it.DENTS.forEach(([x, z], i) => {
          const p = press[i], on = Math.hypot(you.x - x, you.z - z) < 1.7 && you.ground !== false;
          if (on !== p.was) { p.was = on; p.since = time; }
          if (time - p.since > .5) p.on = p.was;
          dents.set(i, { sy: p.on ? .25 : 1 });
        });
        dents.flush();
      }
      // the loading rings: up to eleven of twelve, and there they stick a while
      if (spins) {
        it.SPINNERS.forEach((s, i) => spins.set(i, { tilt: -Math.min(Math.floor(time * 3 + i * 5) % 19, 11) / 12 * TAU }));
        spins.flush();
      }
      // the lit way
      const open = you.gifts?.scary ? 1 : 0;
      if (open !== lit && planks) {
        lit = open;
        state(planks).self = open ? .85 : .12;
        it.LAMPS.forEach((l, i) => lamps.set(i, l.x, dry(l.x, l.z) + 4.15, l.z, open ? .42 : .2, ...(open ? gold : mint), open ? 1 : .6));
      }
      // the daily bottle: what RULES says (beside.js, bottleToday), or else: after the job, until you have walked to it
      if (daily && (checked -= dt) < 0) {
        checked = .25;
        const near = Math.hypot(you.x - it.DAILY.x, you.z - it.DAILY.z) < 3;
        if (near && you.gifts?.bottle) taken = true;
        const there = you.gifts?.bottleToday ?? (Boolean(you.gifts?.bottle) && !taken);
        daily.setEnabled(Boolean(there));
        lamps.set(it.LAMPS.length, it.DAILY.x, sand + .8, it.DAILY.z, there ? .2 + .05 * Math.sin(time * 4) : 0, ...gold, .9);
      }
    },
    set() {},
    handle(e) {
      if (e.type !== 'slow') return;
      if (e.now === 'in') soundNow()?.play('slowPool');
      else if (e.now === 'leap') soundNow()?.play('slowPool', { step: 3 });
      if (e.now !== 'in') splash(e.x, e.z, time);
    },
    dispose() {
      gone = true;
      for (const one of words) one.dispose();
      for (const mesh of meshes) mesh.dispose();
    },
  };
}
