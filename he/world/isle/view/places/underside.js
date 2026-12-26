// underside: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// A gorge under the broken slab (art-direction.md, 4: triangles, wedges, crates, heaps of pale arms and heads; holes with
// a lime rim; eyes that open when you stand still). Jagged pieces of the slab stand all round, more hang above and grate.
// What the story promises (lorry.json, lorryPlan): under a broken slab sit about a thousand of the same person. That slab
// is two pieces of dark violet with a crack between them, high at the front so that you look under it.
import { heightAt } from '../../land.js';
import { dice } from '../../map.js';
import * as it from '../../places/underside.js';
import { bake, movers, pieces, plate, shapes, signs } from '../toys.js';

const ROWS = 20, IN_ROW = 50; // a thousand
const LEAN = .31; // rad: the slab rises to the front, towards you
const TAU = Math.PI * 2;
const LIME = '#B8F53C', PALELIME = '#E8FFB8', VIOLET = '#32165E', MID = '#5A3A9C', DEEP = '#1B0D38';
const LIMELIGHT = [1.1, 2.6, .35], VIOLETLIGHT = [1.2, .6, 2.6];
const LOOK = { rim: [.72, .96, .25, .3], self: .12 };
const MIDDLE = [0, -300];
// all the words here are one table, for the Hebrew version
export const WORDS = {
  boards: [['HOLES', 'THEY ALL GO SOMEWHERE'], ['STAND STILL', 'WE DARE YOU'], ['PRIVATE', 'ZIP’S. ALL OF IT.']],
};
Object.assign(WORDS, {"boards":[["חורים","כולם מובילים לאנשהו"],["לעמוד בלי לזוז","נראה אותך"],["פרטי","של זיפ. הכול."]]});

// how far (x, z) is from the line a..b
export function* build({ stage, kit }) {
  const rnd = dice(1000), Y = heightAt, { DEN } = it, y = Y(DEN.x, DEN.z), meshes = [];
  let gone = false, time = 0, still = 0, was = null;

  // ---- the slab over the thousand, broken in two; the east piece sags a little ----
  const b = kit.build(), z = DEN.z - .6, high = y + 3;
  const piece = (x, w, roll, colour, rim) => {
    b.push([x, high + roll * 2, z], [-LEAN, 0, roll]);
    b.paint(colour, rim, { power: 1.3, glow: .2 }).box(0, 0, 0, w, .9, 9.6, { bevel: .3, foot: .8 });
    for (let i = 0; i < 7; i++) b.box((rnd() - .5) * w * .85, -.75, (rnd() - .5) * 8, .7 + rnd() * 1.4, .6 + rnd() * .7, .7 + rnd() * 1.4, { bevel: .15, taper: .3 });
    b.pop();
  };
  piece(DEN.x - 5.3, 9.6, -.02, '#2B1454', LIME);
  piece(DEN.x + 5.1, 9.2, -.09, '#341760', '#9A6BFF');
  meshes.push(b.done('den slab', { cast: true }));
  yield;

  // ---- the thousand: the same small one, a hood, two lime eyes, all turned to you ----
  const c = kit.build(), dx = DEN.w / IN_ROW, dz = DEN.d / ROWS;
  for (let row = 0; row < ROWS; row++) {
    for (let i = 0; i < IN_ROW; i++) {
      const x = DEN.x - DEN.w / 2 + (i + .5 + (row % 2) * .5 - .25) * dx + (rnd() - .5) * .08, at = DEN.z + DEN.d / 2 - (row + .5) * dz + (rnd() - .5) * .08;
      const up = .82 + rnd() * .36, turn = (rnd() - .5) * .7, s = Math.sin(turn), o = Math.cos(turn), foot = Y(x, at);
      const p = (px, py, pz) => [x + px * o + pz * s, foot + py * up, at - px * s + pz * o];
      c.paint(rnd() < .5 ? VIOLET : '#3B1C70', '#9A6BFF', { glow: .22 }).tube([p(0, 0, 0), p(0, .3, 0)], [.15, .09], 5);
      c.paint('#4A2A8C', '#B89CFF', { glow: .2 }).tube([p(0, .28, 0), p(0, .42, 0), p(0, .62, -.04)], [.05, .14, .01], 5);
      c.paint(LIME, '#F2FFC9', { glow: 1.8 });
      for (const e of [-.06, .06]) c.quad(p(e - .034, .39, .145), p(e + .034, .39, .145), p(e + .034, .46, .145), p(e - .034, .46, .145), { rim: false });
    }
    if (row % 5 === 4) yield;
  }
  meshes.push(c.done('the thousand', { cast: false }));
  yield;

  // ---- the gorge: clusters of spikes, leaning to the middle, their edges lit lime ----
  const g = kit.build(), eyeSpots = [];
  const tones = [DEEP, VIOLET, DEEP, '#24104A', MID];
  // a broken piece: three uneven rounds, the base round (bx, bz), the last one small and over (tx, tz)
  const spike = (bx, bz, r, high, tx, tz, turn, sides) => {
    const foot = Y(bx, bz) - .3;
    const ring = (u, rr, lift) => Array.from({ length: sides }, (_, k) => {
      const a = turn + k / sides * TAU + (rnd() - .5) * .5, m = rr * (.7 + rnd() * .6);
      return [bx + (tx - bx) * u + Math.cos(a) * m, foot + high * u + (rnd() - .5) * lift, bz + (tz - bz) * u + Math.sin(a) * m];
    });
    const rings = [ring(0, r, 0), ring(.3 + rnd() * .15, r * .72, high * .1), ring(.64 + rnd() * .12, r * .34, high * .14)];
    const tip = [tx, foot + high, tz];
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      for (let m = 0; m < 3; m++) {
        const low = rings[m], top = rings[m + 1];
        g.paint(tones[(k * 3 + m * 2 + sides) % 5], LIME, { glow: .14, power: .35 }).quad(low[n], low[k], top ? top[k] : tip, top ? top[n] : tip, { rim: false });
      }
      if (k % 2 === 0) g.paint(LIME, LIME, { glow: .9 }).tube([...rings.map(one => one[k]), tip], [.09, .065, .045, .02], 3);
      else if (k === 1) g.paint(LIME, LIME, { glow: .7 }).tube([rings[1][k], rings[1][n]], .035, 3);
    }
  };
  it.WALLS.forEach(([x, z, h0, r], n) => {
    const high = h0 * it.HIGHER;
    const d = Math.hypot(MIDDLE[0] - x, MIDDLE[1] - z) || 1, ix = (MIDDLE[0] - x) / d, iz = (MIDDLE[1] - z) / d, sx = -iz, sz = ix;
    const lean = r * .9;
    spike(x, z, r, high, x + ix * lean, z + iz * lean, n * 1.3, 5);
    spike(x + sx * r * .95 - ix * .6, z + sz * r * .95 - iz * .6, r * .55, high * .62, x + sx * (r * 1.5) + ix * r * .3, z + sz * (r * 1.5) + iz * r * .3, n * 2.1, 4);
    spike(x - sx * r * .9 + ix * .3, z - sz * r * .9 + iz * .3, r * .45, high * .4, x - sx * (r * 1.3), z - sz * (r * 1.3), n * .7, 3);
    for (const [h, k] of [[.16, .8], [.34, -.6], [.55, .15]]) { // eyes before its face that looks in
      const off = r * (1 - h * .7) * 1.02 + lean * h + .2;
      eyeSpots.push({ x: x + ix * off + sx * k * r * (1 - h) * .6, y: Y(x, z) + high * h, z: z + iz * off + sz * k * r * (1 - h) * .6, size: 1 + h * 1.6 });
    }
  });
  meshes.push(g.done('underside gorge', { cast: true }));
  yield;

  // ---- on the ground: the holes' dark mouths (the gang's own pattern is turf's: LAND) ----
  const f = kit.build(), up = [0, 1, 0], flat = (x, z, lift = .05) => [x, Y(x, z) + lift, z];
  const mouths = it.HOLES.flatMap(([, a, c]) => [a, c]);
  for (const [x, z] of mouths) {
    const n = 24, at = (k, r) => flat(x + Math.cos(k / n * TAU) * r, z + Math.sin(k / n * TAU) * r, .06);
    for (let k = 0; k < n; k++) {
      f.paint('#050108', '#050108', { glow: .02, power: 0 }).quad(at(k, 1.45), at(k + 1, 1.45), at(k + 1, 0), at(k, 0), { rim: false, n: up });
      f.paint(VIOLET, VIOLET, { glow: .5, power: 0 }).quad(at(k, 1.05), at(k + 1, 1.05), at(k + 1, .86), at(k, .86), { rim: false, n: up });
      f.paint(LIME, LIME, { glow: 1.2, power: 0 }).quad(at(k, 1.55), at(k + 1, 1.55), at(k + 1, 1.42), at(k, 1.42), { rim: false, n: up });
    }
  }
  meshes.push(f.done('underside ground', { cast: false }));
  yield;

  // ---- boards with words, and their posts ----
  const p = kit.build();
  const list = [];
  it.BOARDS.forEach(([x, z, turn], i) => {
    const y0 = Y(x, z), cos = Math.cos(turn), sin = Math.sin(turn), w = 3.4, h = 1.25;
    for (const k of [-1, 1]) p.paint(MID, LIME, { glow: .25 }).box(x + cos * k * (w / 2 - .2), y0 + 1.1, z - sin * k * (w / 2 - .2), .14, 2.2, .14, { bevel: .03 });
    p.at(x, y0 + 2.2, z, turn).paint(DEEP, LIME, { glow: .12, power: 1.2 }).box(0, 0, -.04, w + .24, h + .2, .12, { bevel: .05 }).here();
    const [top, under] = WORDS.boards[i];
    list.push({ x: x + sin * .04, y: y0 + 2.2, z: z + cos * .04, face: turn + Math.PI, w, h, paint: plate(DEEP, LIME, [[top, .42, LIME, .34], [under, .25, '#E6D8FF', .74]]) });
  });
  meshes.push(p.done('underside posts', { cast: false }));
  const words = signs(stage, kit, 'underside words', list, { level: 1 });
  yield;

  // ---- the pieces that hang over the gorge and grate against each other ----
  const chunk = shapes();
  { // a sharp lump: two square pyramids, foot to foot, of two violets, one edge lime
    const tri = (a2, b2, c2, colour, kind) => {
      const one = { p: [], n: [], uv: [], c: [], i: [] };
      const u = [b2[0] - a2[0], b2[1] - a2[1], b2[2] - a2[2]], v = [c2[0] - a2[0], c2[1] - a2[1], c2[2] - a2[2]];
      const nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...nn) || 1;
      const col = [parseInt(colour.slice(1, 3), 16), parseInt(colour.slice(3, 5), 16), parseInt(colour.slice(5, 7), 16)].map(q => (q / 255) ** 2.2);
      for (const q of [a2, b2, c2]) { one.p.push(...q); one.n.push(nn[0] / len, nn[1] / len, nn[2] / len); one.uv.push(kind, 1); one.c.push(...col, 1); }
      one.i.push(0, 1, 2);
      chunk.add(one);
    };
    const top = [.1, .8, 0], low = [-.15, -.55, .1], ring = [[1, 0, .1], [0, .1, .8], [-.9, -.05, 0], [.1, 0, -.7]];
    for (let k = 0; k < 4; k++) {
      const a = ring[k], c2 = ring[(k + 1) % 4];
      tri(top, c2, a, k % 2 ? VIOLET : MID, 1);
      tri(low, a, c2, k === 1 ? LIME : DEEP, k === 1 ? 3 : 1);
    }
  }
  const hung = [];
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU + rnd() * .3, d = 26 + rnd() * 38, x = MIDDLE[0] + Math.cos(a) * d, z = MIDDLE[1] + Math.sin(a) * d * .9;
    hung.push({ x, y: Y(x, z) + (i % 2 ? 9 : 16) + rnd() * 2.5, z, size: .8 + rnd() * 1.5, phase: rnd() * TAU, turn: rnd() * TAU });
  }
  const floats = movers(stage, 'underside chunks', { c: chunk.geo }, hung.map(o => ['c', o.x, o.y, o.z, o.turn, o.size, 0]), { rim: LOOK.rim, self: .2 });
  meshes.push(floats.mesh);
  yield;

  // ---- small lights: down every hole a turning stair of them, and sparks that rise from it ----
  const all = [], lamp = (x, yy, z, r, colour, halo = .9) => all.push([x, yy, z, r, ...colour, halo]) - 1;
  const swirl = mouths.map(([x, z], n) => ({
    x, z, y: Y(x, z), n,
    down: Array.from({ length: 12 }, () => lamp(x, -90, z, 0, n % 2 ? VIOLETLIGHT : LIMELIGHT, .8)),
    rise: Array.from({ length: 7 }, () => lamp(x, -90, z, 0, LIMELIGHT, 1)),
  }));
  const lamps = kit.lights('underside lamps', all);
  meshes.push(lamps.mesh);
  const set = (i, r, x, yy, z) => lamps.set(i, x, yy, z, r, ...all[i].slice(4, 7), all[i][7]);
  yield;

  // ---- ART's pieces (crates, heaps, hole rims, tins, shards) and the eyes, when the file has come ----
  let eyes = null;
  pieces(stage.scene, 'prop_underside').then(parts => {
    if (gone) return;
    const put = [];
    const piece = (part, x, z, turn = 0, up = 0, scale = 1) => put.push([part, x, Y(x, z) + up, z, turn, scale]);
    DEN.props.forEach(([x, z], i) => piece(7, x, z, i ? -.5 : .5, 0, 1.35));
    piece(2, DEN.x - DEN.w / 2 - 1.4, DEN.z - 1, .4, 0, 1.5);
    piece(2, DEN.x + DEN.w / 2 + 1.6, DEN.z + .6, -.7, 0, 1.3);
    piece(6, DEN.x + DEN.w / 2 + .5, DEN.z + DEN.d / 2 + 1, 1.2, 0, 1.4);
    it.CRATES.forEach(([x, z], i) => piece(1, x, z, i * .7));
    it.STACKS.forEach(([x, z], i) => piece(2, x, z, i * 1.9));
    it.HEAPS.forEach(([x, z, part], i) => piece(part, x, z, i * 2.3));
    it.TINS.forEach(([x, z], i) => piece(6, x, z, i * 1.1));
    it.SHARDS.forEach(([x, z], i) => piece(7, x, z, i * 2.9, 0, 1 + (i % 3) * .25));
    for (const [x, z] of mouths) piece(5, x, z, x * .3);
    meshes.push(bake(stage, 'underside pieces', parts, put, LOOK));

    // eyes: on the walls, on crates, on heaps, and low in the dark
    it.CRATES.forEach(([x, z], i) => { if (i % 2 === 0) eyeSpots.push({ x, y: Y(x, z) + 1.42, z, size: .8 }); });
    it.STACKS.forEach(([x, z]) => eyeSpots.push({ x, y: Y(x, z) + 2.5, z, size: .9 }));
    it.HEAPS.forEach(([x, z], i) => { if (i % 2) eyeSpots.push({ x: x + .3, y: Y(x, z) + 1.35, z: z - .2, size: .75 }); });
    const rand = dice(41);
    for (let n = 0; n < 24; n++) {
      const a = rand() * TAU, d = 14 + rand() * 52, x = MIDDLE[0] + Math.cos(a) * d, z = MIDDLE[1] + Math.sin(a) * d;
      eyeSpots.push({ x, y: Y(x, z) + .35 + rand() * .7, z, size: .65 + rand() * .5 });
    }
    const eye = parts[8];
    if (!eye) return;
    let wide = 0;
    for (let i = 0; i < eye.p.length; i += 3) wide = Math.max(wide, Math.abs(eye.p[i]) * 2);
    const unit = .9 / (wide || .9);
    eyes = eyeSpots.map((o, i) => ({ ...o, size: o.size * unit, open: 0, wait: .7 + (i * 37 % 23) * .13, blink: 2 + (i * 13 % 7) }));
    eyes.mesh = movers(stage, 'underside eyes', parts, eyes.map(o => [8, o.x, o.y, o.z, 0, o.size, 0, 0]), { self: .9 });
    meshes.push(eyes.mesh.mesh);
  }).catch(e => console.warn(`underside: ART's pieces did not come (${e?.message ?? e})`));

  return {
    update(you, dt) {
      time = you?.time ?? time + dt;
      if (!you) return;
      // standing still: for how long
      const moved = was ? Math.hypot(you.x - was[0], you.z - was[1]) : 0;
      was = [you.x, you.z];
      still = (you.speed ?? moved / (dt || 1)) < .4 && moved < .05 ? still + dt : 0;
      if (eyes && Math.hypot(you.x - MIDDLE[0], you.z - MIDDLE[1]) < 160) {
        eyes.forEach((o, i) => {
          const want = still > o.wait && Math.hypot(o.x - you.x, o.z - you.z) > 3 ? 1 : 0;
          if (!want && !o.open) return; // shut, and staying shut: nothing to move
          o.open = want ? Math.min(1, o.open + dt * 5) : Math.max(0, o.open - dt * 11);
          const blink = (time + i * .71) % o.blink < .13 ? .1 : 1;
          eyes.mesh.set(i, { sy: o.open * blink, scale: o.open ? o.size : 0, turn: Math.atan2(you.x - o.x, you.z - o.z) });
        });
        eyes.mesh.flush();
      }
      hung.forEach((o, i) => floats.set(i, { y: o.y + Math.sin(time * .45 + o.phase) * .7, turn: o.turn + time * (i % 2 ? .07 : -.05), tilt: Math.sin(time * .31 + o.phase) * .22 }));
      floats.flush();
      for (const o of swirl) {
        if (Math.hypot(you.x - o.x, you.z - o.z) > 90) continue;
        const gush = Math.max(0, 1 - (time - (o.gushed ?? -9)) / 1.1); // you have just gone in here, or come out
        o.down.forEach((i, j) => {
          const u = ((time * .45 + j / 12) % 1), r = 1.35 * (1 - u) + .12, a = u * TAU * 2.2 + j * .5 + o.n;
          set(i, .09 * (1 - u * .6) * (1 + 1.6 * gush), o.x + Math.cos(a) * r * (1 + gush), o.y + .1 + (1 - u) * .12, o.z + Math.sin(a) * r * (1 + gush));
        });
        o.rise.forEach((i, j) => {
          const u = ((time * .6 + j / 7 + o.n * .13) % 1), a = j * 2.4 + o.n;
          set(i, .075 * Math.sin(Math.PI * u) * (1 + 2.2 * gush), o.x + Math.cos(a) * .55 * (1 - u * .5), o.y + .2 + u * (4.2 + 5 * gush), o.z + Math.sin(a) * .55 * (1 - u * .5));
        });
      }
    },
    set() {},
    handle(e) { // a hole took you (move/toys.js): both mouths flare up
      if (e?.type !== 'hole') return;
      for (const o of swirl) if (Math.hypot(o.x - e.x, o.z - e.z) < 2 || Math.hypot(o.x - e.to[0], o.z - e.to[1]) < 2) o.gushed = time;
    },
    dispose() {
      gone = true;
      meshes.forEach(mesh => mesh.dispose());
      words.dispose();
    },
  };
}
