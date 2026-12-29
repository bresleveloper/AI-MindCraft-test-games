// switchboard: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// The neutral ground under the three phones. Whenever one rings, its line lights up: its cable to the exchange, the
// lamps of the sockets and the booths, the arch over the way, the calls that run along the wires, the jacks that hop.
// The phones are landmarks (view/marks.js); the cables that hum are move/toys.js's, drawn here.
import { state } from '../../../view/digital.js';
import { heightAt } from '../../land.js';
import * as it from '../../places/switchboard.js';
import { bake, handles, movers, pieces, pixels, plate, shapes, signs, strings, blocks } from '../toys.js';

const LOOK = { rim: [.5, .9, .85, .3], self: .12 };
const PALE = '#EAF6FF', SLATE = '#27305C', INK = '#1B1F3A', CORD = '#3B4A86', MINT = '#8FF5E1';
// all the words here are one table, for the Hebrew version
export const WORDS = { ringing: 'NOW RINGING', white: 'WHITE', violet: 'DARK', pink: 'PINK', line: 'LINE', hello: 'HELLO?' };
Object.assign(WORDS, {"ringing":"מצלצל עכשיו","white":"לבן","violet":"אפל","pink":"ורוד","line":"קו","hello":"הלו?"});
// a phone's calls: their light (linear), the flash of its cable, its letters
const CALL = {
  white: { lamp: [.9, 1.35, 2.8], flash: [.55, .75, 1], ink: '#BFD6FF' },
  violet: { lamp: [1.1, 2.6, .25], flash: [.45, .85, .08], ink: '#B8F53C' },
  pink: { lamp: [2.8, .7, 1.7], flash: [1, .3, .6], ink: '#FF9BD6' },
};
const QUIET = [.3, 1, .82], NONE = [0, 0, 0, 0];
const dim = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const chance = n => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

// a run of points [x, y, z] → { long, at(s) → [x, y, z] }
function path(points) {
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(...points[i].map((v, k) => v - points[i - 1][k])));
  return {
    long: at.at(-1),
    at(s) {
      let i = 1;
      while (i < at.length - 1 && at[i] < s) i++;
      const u = Math.max(0, Math.min(1, (s - at[i - 1]) / (at[i] - at[i - 1] || 1)));
      return points[i - 1].map((v, k) => v + (points[i][k] - v) * u);
    },
  };
}

export function* build({ stage, kit }) {
  const Y = heightAt, meshes = [], chains = [];
  let gone = false, time = 0, jacks = null;

  // ---- what is built of glass: the arch, the boards' posts, the strings' posts, the wires ----
  const b = kit.build();
  const white = () => b.paint(PALE, MINT, { glow: .14, power: 1.1 });
  const slate = () => b.paint(SLATE, MINT, { glow: .2, power: 1.2 });
  const light = (colour = MINT, glow = 1) => b.paint(colour, PALE, { glow, power: .8 });
  {
    const { x, z, span, high } = it.ARCH, y = Y(x, z);
    for (const s of [-1, 1]) {
      const px = x + s * span, py = Y(px, z);
      slate(); b.box(px, py + .1, z, .8, .2, .8);
      white(); b.box(px, py + (high + 1.3) / 2, z, .26, high + 1.3, .26, { bevel: .05 });
      light(); b.box(px, py + high + 1.36, z, .34, .12, .34);
    }
    white(); b.box(x, y + high + .72, z - .09, span * 2 + .3, 1.12, .1);
    light(); b.box(x, y + high + .1, z, span * 2 - .2, .05, .04, { bevel: 0 });
    slate(); b.box(x, y + high - .06, z, span * 2 - .2, .1, .14);
    for (const k of [-3, 0, 3]) { // the house of each lamp
      slate(); b.box(x + k, y + high - .6, z - .02, .9, .9, .3, { bevel: .28 });
      slate(); b.box(x + k, y + high - .13, z, .07, .1, .07);
    }
  }
  for (const bd of it.BOARDS) {
    const turn = Math.atan2(bd.to[0] - bd.x, bd.to[1] - bd.z), y = Y(bd.x, bd.z);
    b.at(bd.x, y, bd.z, turn);
    for (const k of [-1, 1]) {
      slate(); b.box(k * (bd.w / 2 - .25), bd.up / 2, -.11, .12, bd.up, .12);
      b.box(k * (bd.w / 2 - .25), .05, -.11, .42, .1, .42);
    }
    white(); b.box(0, bd.up + bd.h / 2, -.07, bd.w + .16, bd.h + .16, .08);
    light(); b.box(0, bd.up - .11, -.07, bd.w - .3, .05, .1, { bevel: 0 });
    b.here();
  }
  { // HALL 3: a floor marked out, with a way in from the west, and four short posts
    const [x0, x1] = it.HALL.x, [z0, z1] = it.HALL.z;
    const run = (ax, az, bx, bz) => {
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 2.5)), flat = az === bz;
      for (let i = 0; i < n; i++) {
        const u = (i + .5) / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u;
        light(MINT, .7); b.box(x, Y(x, z) + .02, z, flat ? (bx - ax) / n - .25 : .12, .05, flat ? .12 : (bz - az) / n - .25, { bevel: 0 });
      }
    };
    run(x0, z0, x1, z0); run(x0, z1, x1, z1); run(x1, z0, x1, z1); run(x0, z0, x0, 293.6); run(x0, 298.4, x0, z1);
    for (const x of [x0, x1]) for (const z of [z0, z1]) {
      const y = Y(x, z);
      slate(); b.box(x, y + .05, z, .34, .1, .34);
      white(); b.box(x, y + .55, z, .12, 1.1, .12, { bevel: .03 });
    }
  }
  yield;
  for (const line of it.LINES) for (const [x, y, z] of line.posts) { // a thin post under each joint of a string
    const g = Y(x, z);
    slate(); b.box(x, (g + y) / 2, z, .09, y - g + .08, .09, { bevel: .02 });
    b.box(x, g + .05, z, .34, .1, .34);
    light(); b.box(x, y + .09, z, .17, .11, .17, { bevel: .03 });
  }
  yield;
  // the telephone wires: from pole to pole, and from the first pole of each line to the phone it serves
  const wire = (a, c, sag) => b.tube(Array.from({ length: 9 }, (_, j) => {
    const u = j / 8;
    return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (c[2] - a[2]) * u];
  }), .03, 4);
  const lines = [-1, 1].map(side => it.POLES.filter(p => p.side === side));
  const calls = lines.map((poles, n) => {
    const phone = it.PHONES[n], side = n ? 1 : -1, first = poles[0];
    const end = [phone.x - side * 10.2, Y(phone.x, phone.z) + 9, phone.z + 4];
    b.paint(CORD, MINT, { glow: .35, power: 1 });
    for (const [dx, high] of [[-.83, 4.4], [.83, 4.4], [.32, 4]]) {
      for (let i = 1; i < poles.length; i++) {
        wire([poles[i - 1].x + dx, Y(poles[i - 1].x, poles[i - 1].z) + high, poles[i - 1].z], [poles[i].x + dx, Y(poles[i].x, poles[i].z) + high, poles[i].z], .32);
      }
    }
    for (const dx of [-.83, .83]) wire([first.x + dx, Y(first.x, first.z) + 4.4, first.z], [end[0], end[1], end[2] + dx * .5], 1.3);
    // the road of a call: from the far pole, pole by pole, into the phone
    return path([...[...poles].reverse().map(p => [p.x + side * .83, Y(p.x, p.z) + 4.4, p.z]), [end[0], end[1], end[2] + side * .42]]);
  });
  meshes.push(b.done('switchboard things', { cast: false }));
  yield;

  // ---- the marks the chairs leave: a row of fourteen, a circle of fourteen, and fourteen by how comfortable ----
  const marks = kit.build();
  {
    const ring = (x, z, r) => marks.tube(Array.from({ length: 13 }, (_, i) => {
      const a = i / 12 * Math.PI * 2;
      return [x + Math.cos(a) * r, Y(x, z) + .04, z + Math.sin(a) * r];
    }), .035, 4);
    marks.paint(PALE, MINT, { glow: .9 });
    for (let i = 0; i < 14; i++) ring(80.2 + i * .9, 290.8, .24);
    for (let i = 0; i < 14; i++) ring(83 + Math.cos(i / 14 * Math.PI * 2) * 2.6, 298.4 + Math.sin(i / 14 * Math.PI * 2) * 2.6, .24);
    marks.paint(MINT, PALE, { glow: .9 });
    for (let i = 0; i < 14; i++) ring(88 + (i % 7) * .76, 298 + Math.floor(i / 7) * 1.5, .1 + i * .018);
  }
  const chairMarks = marks.done('switchboard chair marks', { cast: false });
  chairMarks.setEnabled(false);
  meshes.push(chairMarks);
  yield;

  // ---- the 42 chairs, numbered on the top one of each stack; and chair number 7, going by ----
  const chair = (tint, number) => {
    const c = shapes();
    for (const [x, z] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) c.box(x, .22, z, .055, .44, .055, '#C3CEEE', 1);
    c.box(0, .46, 0, .46, .06, .46, tint, 1).box(-.19, .7, -.2, .05, .44, .05, '#C3CEEE', 1).box(.19, .7, -.2, .05, .44, .05, '#C3CEEE', 1)
      .box(0, .87, -.2, .48, .24, .045, tint, 1);
    if (number) pixels(c, number, 0, .87, -.17, .036, INK, 0, { both: false });
    return c.geo;
  };
  const chairParts = {};
  ['#5FD6C0', '#8FA6F0', '#B29CF0', '#E8C25E', '#F08CC4', '#8FD05A'].forEach((tint, k) => {
    chairParts[`c${k}`] = chair(tint);
    chairParts[`n${k}`] = chair(tint, String((k + 1) * 7));
  });
  const [mx, mz] = it.HALL.middle;
  const stacks = it.HALL.stacks.map(([x, z], k) => ({ x, z, y: Y(x, z), turn: Math.atan2(mx - x, mz - z) + (chance(k + 3) - .5) * .5, dx: 0, dz: 0, t: -9, amp: 0, moved: false }));
  const pose = (o, j, sway) => { // chair j of a stack that leans by sway: local +x is (cos, -sin), local +z is (sin, cos)
    const h = .14 * j, c = Math.cos(o.turn), s = Math.sin(o.turn), side = sway * (h + .5), fore = .014 * j; // forward: the number on top is not hidden
    return { x: o.x + o.dx + c * side + s * fore, y: o.y + h, z: o.z + o.dz - s * side + c * fore, tilt: -sway, turn: o.turn };
  };
  const chairs = movers(stage, 'switchboard chairs', chairParts, stacks.flatMap((o, k) => Array.from({ length: 7 }, (_, j) => {
    const p = pose(o, j, 0);
    return [j === 6 ? `n${k}` : `c${k}`, p.x, p.y, p.z, p.turn, 1, 0];
  })), LOOK);
  const seven = movers(stage, 'switchboard chair seven', { seven: chair('#EAF6FF', '7') }, [['seven', mx, -50, mz, 0]], { rim: [.5, .9, .85, .6], self: .2 });
  seven.mesh.setEnabled(false);
  meshes.push(chairs.mesh, seven.mesh);
  const byWay = path(it.HALL.walk.map(([x, z]) => [x, Y(x, z), z]));
  let upstairs = false;
  yield;

  // ---- the words ----
  const list = [];
  const sign = (x, y, z, face, w, h, words, back = INK, frame = MINT) => list.push({ x, y, z, face, w, h, paint: plate(back, frame, words) });
  {
    const { x, z, high } = it.ARCH, y = Y(x, z);
    sign(x, y + high + .72, z - .02, Math.PI, 8.4, .94, [[WORDS.ringing, .66, PALE]]);
    [[WORDS.white, CALL.white.ink], [WORDS.violet, CALL.violet.ink], [WORDS.pink, CALL.pink.ink]]
      .forEach(([word, ink], i) => sign(x + (i - 1) * 3, y + high - 1.3, z, Math.PI, 1.5, .36, [[word, .76, ink]], INK, null));
  }
  const INKS = { 'הקו הלבן': CALL.white.ink, 'הקו הוורוד': CALL.pink.ink, 'הקו האפל': CALL.violet.ink };
  for (const bd of it.BOARDS) {
    const turn = Math.atan2(bd.to[0] - bd.x, bd.to[1] - bd.z), y = Y(bd.x, bd.z) + bd.up + bd.h / 2;
    const [first, second] = bd.lines, accent = INKS[first] ?? PALE;
    sign(bd.x, y, bd.z, turn + Math.PI, bd.w, bd.h, second ? [[first, .4, accent, .32], [second, .25, PALE, .74]] : [[first, .52, PALE]], INK, accent === PALE ? MINT : accent);
  }
  for (const booth of it.BOOTHS) {
    const x = booth.x + Math.sin(booth.turn) * .748, z = booth.z + Math.cos(booth.turn) * .748;
    sign(x, Y(booth.x, booth.z) + 2.62, z, booth.turn + Math.PI, .92, .15, [[booth.word, .78, PALE]], INK, null);
  }
  for (const p of it.PANELS) {
    const x = p.x + Math.sin(p.turn) * .122, z = p.z + Math.cos(p.turn) * .122;
    sign(x, Y(p.x, p.z) + 2.28, z, p.turn + Math.PI, 1.36, .17, [[`${WORDS.line} ${p.line}`, .84, PALE]], INK, null);
  }
  const words = yield* signs.steps(stage, kit, 'switchboard words', list); // some 40 boards: in one step, a slow frame
  yield;

  // ---- the strings that hum ----
  const cords = strings(stage, 'switchboard strings', it.TOYS);
  const grips = handles(stage, kit, 'switchboard', it.LINES);
  const index = new Map(it.TOYS.map((t, k) => [t.id, k]));
  yield;

  // ---- small lights ----
  const all = [], lamp = (x, y, z, r, colour, halo = .8) => all.push([x, y, z, r, ...colour, halo]) - 1;
  const arch = it.PHONES.map((p, i) => lamp(it.ARCH.x + [-3, 3, 0][i], Y(it.ARCH.x, it.ARCH.z) + it.ARCH.high - .6, it.ARCH.z + .2, .1, dim(CALL[p.id].lamp, .15), 1));
  const booths = it.BOOTHS.map(o => lamp(o.x, Y(o.x, o.z) + 2.97, o.z, .14, dim(QUIET, .6), 1));
  const sockets = it.PANELS.flatMap((p, k) => it.PHONES.map((phone, c) => {
    const lx = -.84 + ((k * 2 + c * 2) % 5) * .42, ly = 1 + ((k + c) % 3) * .42, cos = Math.cos(p.turn), sin = Math.sin(p.turn);
    return { phone: phone.id, k, c, at: lamp(p.x + lx * cos + .16 * sin, Y(p.x, p.z) + ly, p.z - lx * sin + .16 * cos, .025, dim(QUIET, .4), .6) };
  }));
  const pulses = it.CHAINS.map(c => {
    const run = path(c.run.map(([x, z]) => [x, Y(x, z) + .3, z]));
    return { ...c, run, dots: Array.from({ length: c.trunk ? 4 : 6 }, () => lamp(0, -50, 0, 0, CALL[c.of].lamp, .9)) };
  });
  const packets = calls.map(run => ({ run, dots: Array.from({ length: 5 }, () => lamp(0, -50, 0, 0, QUIET, 1)) }));
  const by = Y(...it.BITE);
  const sparks = Array.from({ length: 5 }, () => lamp(it.BITE[0], by + .8, it.BITE[1], 0, CALL.violet.lamp, 1));
  for (const x of it.HALL.x) for (const z of it.HALL.z) lamp(x, Y(x, z) + 1.18, z, .09, dim(QUIET, .9), .9);
  const lamps = kit.lights('switchboard lamps', all);
  meshes.push(lamps.mesh);
  const set = (i, r, colour, x = all[i][0], y = all[i][1], z = all[i][2]) => lamps.set(i, x, y, z, r, colour[0], colour[1], colour[2], all[i][7]);
  yield;

  // ---- "HELLO?" over the booth you walk up to ----
  const hello = shapes(), wide = blocks(WORDS.hello) * .085;
  hello.box(0, 0, -.04, wide + .24, .66, .05, '#1B1F3A', 1).box(0, -.37, -.04, wide + .24, .05, .08, '#8FF5E1', 3)
    .box(0, -.47, -.04, .14, .14, .06, '#1B1F3A', 1); // a plate that speaks, its letters on the face only
  pixels(hello, WORDS.hello, 0, 0, .0, .085, '#8FF5E1', 3, { both: false });
  const pop = movers(stage, 'switchboard hello', { hello: hello.geo }, [['hello', 0, -50, 0]], { self: .3 });
  pop.mesh.setEnabled(false);
  meshes.push(pop.mesh);
  yield;

  // ---- the pieces of the prop file, when it has come ----
  pieces(stage.scene, 'prop_switchboard').then(parts => {
    if (gone) return;
    const put = [];
    const piece = (part, x, z, turn = 0, up = 0) => put.push([part, x, Y(x, z) + up, z, turn]);
    for (const d of it.DRUMS) piece(1, d.x, d.z, d.turn);
    for (const t of it.TABLES) piece(2, t.x, t.z, t.x * .37);
    for (const o of it.BOOTHS) piece(3, o.x, o.z, o.turn);
    for (const o of it.BENCHES) piece(4, o.x, o.z, o.turn);
    for (const p of it.PANELS) piece(7, p.x, p.z, p.turn);
    for (const p of it.POLES) piece(8, p.x, p.z, 0);
    meshes.push(bake(stage, 'switchboard pieces', parts, put, LOOK));

    for (const phone of it.PHONES) { // each line's ground cable, one mesh: it lights as its phone rings
      const run = [];
      for (const c of it.CHAINS.filter(one => one.of === phone.id)) {
        for (let i = 1; i < c.run.length; i++) {
          const [ax, az] = c.run[i - 1], [bx, bz] = c.run[i], long = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(long / 4));
          for (let k = 0; k < n; k++) {
            const x = ax + (bx - ax) * (k + .5) / n, z = az + (bz - az) * (k + .5) / n;
            run.push([6, x, Y(x, z), z, Math.atan2(az - bz, bx - ax), long / n / 4 * 1.02]);
          }
        }
      }
      const mesh = bake(stage, `switchboard cable ${phone.id}`, parts, run, { rim: [...CALL[phone.id].flash, .4], self: .12 });
      chains.push({ of: phone.id, mesh });
      meshes.push(mesh);
    }

    jacks = movers(stage, 'switchboard jacks', parts, it.JACKS.map(j => {
      const p = it.PHONES.find(one => one.id === j.of);
      return [5, j.x, Y(j.x, j.z), j.z, Math.atan2(p.z - j.z, j.x - p.x)];
    }), LOOK);
    meshes.push(jacks.mesh);
  }).catch(e => console.error(`isle switchboard: prop_switchboard: ${e?.message ?? e}`));

  let near = -1;
  return {
    update(you, dt) {
      time = you?.time ?? time + dt;
      const on = Object.fromEntries(it.PHONES.map(p => [p.id, it.rings(p.phase, time)]));
      for (const c of chains) state(c.mesh).flash = on[c.of] ? [...CALL[c.of].flash, .26 + .2 * Math.sin(time * 14)] : NONE;
      if (jacks) {
        it.JACKS.forEach((j, i) => jacks.set(i, { y: Y(j.x, j.z) + (on[j.of] ? Math.abs(Math.sin(time * 9 + i * 1.3)) * .45 : 0) }));
        jacks.flush();
      }
      // which line rings, over the way
      it.PHONES.forEach((p, i) => set(arch[i], on[p.id] ? .36 + .04 * Math.sin(time * 22) : .13, dim(CALL[p.id].lamp, on[p.id] ? 1 : .12)));
      // the sockets blink, the booths light
      for (const s of sockets) {
        const lit = on[s.phone] && Math.floor(time * 7 + s.k * 1.7 + s.c) % 3 !== 0;
        const idle = !on[s.phone] && chance(Math.floor(time * .8 + s.k * 3.1 + s.c) * 7 + s.at) > .82;
        set(s.at, lit ? .075 : idle ? .045 : .022, lit ? CALL[s.phone].lamp : dim(QUIET, idle ? .8 : .3));
      }
      booths.forEach((i, k) => {
        const id = it.PHONES[k % 3].id;
        set(i, k === near ? .26 : on[id] ? .22 + .05 * Math.sin(time * 20) : .13, k === near ? [2, 2.2, 2.4] : on[id] ? CALL[id].lamp : dim(QUIET, .5));
      });
      // calls on the ground: from the phone to the exchange (a trunk brings them the other way, from the poles)
      for (const c of pulses) {
        const ring = on[c.of], n = c.dots.length;
        c.dots.forEach((i, k) => {
          let s = (time * (ring ? 15 : 4) + k * c.run.long / n) % c.run.long;
          if (c.trunk) s = c.run.long - s;
          const [x, y, z] = c.run.at(s);
          set(i, ring ? .21 : c.trunk && k === 0 ? .11 : 0, ring ? CALL[c.of].lamp : QUIET, x, y, z);
        });
      }
      // and along the wires
      packets.forEach((line, n) => {
        const id = it.PHONES[n].id, ring = on[id];
        line.dots.forEach((i, k) => {
          const [x, y, z] = line.run.at((time * (ring ? 30 : 8) + k * line.run.long / 5) % line.run.long);
          set(i, ring ? .3 : k < 2 ? .14 : 0, ring ? CALL[id].lamp : QUIET, x, y, z);
        });
      });
      // the bitten cable spits
      const tick = Math.floor(time * 13);
      sparks.forEach((i, k) => {
        const u = chance(tick * 13 + k), v = chance(tick * 7 + k * 5), w = chance(tick * 3 + k * 11);
        set(i, u > (on.violet ? .3 : .72) ? .05 + u * .09 : 0, CALL.violet.lamp, it.BITE[0] + (v - .5) * 1.6, by + .4 + w * 1.3, it.BITE[1] + (u - .5) * 1.4);
      });
      // HALL 3: the chairs, or the marks they left
      const three = you?.gifts?.three, up = Boolean(three);
      if (up !== upstairs) {
        upstairs = up;
        chairs.mesh.setEnabled(!up);
        chairMarks.setEnabled(up);
        seven.mesh.setEnabled(three === 'circle');
      }
      const close = you && Math.hypot(you.x - mx, you.z - mz) < 40;
      if (close && !up) { // a stack you walk into slides off, sways, and creeps back
        stacks.forEach((o, k) => {
          const ox = o.x - you.x, oz = o.z - you.z, d = Math.hypot(ox, oz), touch = d < 1.25 && you.y < o.y + 2;
          if (touch && time - o.t > .6) { o.t = time; o.amp = .075; }
          const want = touch ? (1.25 - d) * 1.1 : 0, ease = 1 - Math.exp(-(touch ? 10 : 1.2) * dt);
          o.dx += (want * ox / (d || 1) - o.dx) * ease;
          o.dz += (want * oz / (d || 1) - o.dz) * ease;
          const sway = o.amp * Math.sin((time - o.t) * 9) * Math.exp(-(time - o.t) * 2);
          const moving = Math.abs(sway) > .002 || Math.abs(o.dx) + Math.abs(o.dz) > .004;
          if (!moving && !o.moved) return;
          if (!moving) o.dx = o.dz = 0;
          o.moved = moving;
          for (let j = 0; j < 7; j++) chairs.set(k * 7 + j, pose(o, j, moving ? sway : 0));
        });
        chairs.flush();
      }
      if (close && three === 'circle') { // on its way up; a little later, on its way down
        let s = (time * 2.6) % (byWay.long * 2);
        const down = s > byWay.long;
        if (down) s = byWay.long * 2 - s;
        const [x, y, z] = byWay.at(s), [nx, , nz] = byWay.at(Math.min(byWay.long, s + .5)), [px, , pz] = byWay.at(Math.max(0, s - .5));
        seven.set(0, { x, y: y + .65 + .1 * Math.sin(time * 7), z, turn: Math.atan2(nx - px, nz - pz) + (down ? Math.PI : 0), tilt: Math.sin(time * 7) * .08 });
        seven.flush();
      }
      // a booth says hello to whoever comes up to it (the plate turns to the picture's eye)
      const found = you ? it.BOOTHS.findIndex(o => Math.hypot(you.x - o.x, you.z - o.z) < 2.6) : -1;
      if (found !== near) { near = found; pop.mesh.setEnabled(near >= 0); }
      if (near >= 0) {
        const o = it.BOOTHS[near];
        const eye = stage.eye ?? you;
        pop.set(0, { x: o.x, y: Y(o.x, o.z) + 3.85 + .1 * Math.sin(time * 5), z: o.z, turn: Math.atan2(eye.x - o.x, eye.z - o.z) });
        pop.flush();
      }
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
      grips.update(time);
    },
    set() {},
    handle(e) { // you touched a string (move/toys.js)
      if (e?.type === 'cable' && index.has(e.id)) cords.pluck(index.get(e.id), time, e.twang ? .55 : .24);
    },
    dispose() {
      gone = true;
      for (const mesh of [...meshes, cords.mesh]) mesh?.dispose();
      grips.dispose();
      words.dispose();
    },
  };
}
