// The library (docs/plan-babylon-digital.md, 2.4): a round tower of ten shelves of lit books, and a ramp of glass with lit
// edges and ruled treads that winds up it. The shelves turn gold as you climb past them, and fade back after you have gone.
// On the ground: the two library steps at the pad, a footing with small lights, circles engraved in the floor, books left
// lying about, and two ladders close to the wall; on the roof a great open book in the middle of an engraved floor.
// None of it stops your feet: what lies in the open is low.
//   createLibrary(stage, kit, { calm }) → { awake(v), update(state, dt) }
import { LIBRARY, PLINTHS } from '../world/places.js';
import { along, CIRCLES, PADS, shown, TREES, WAYS } from '../world/net.js';

const TAU = Math.PI * 2;
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const PAD = [-54, -36]; // the pad at the foot of the library, where the little one waits
// what glows here (books, ramp lights, footlights): dimmer while the place sleeps, gold below uReach. The ramp's lights
// (glow 2) carry a pulse up the ramp
const GOLDEN = {
  uniforms: ['uReach', 'uWake', 'uRun'],
  heads: 'uniform float uReach, uWake, uRun;',
  body: 'float book=step(.1,vC.a), gold=book*smoothstep(0.,1.5,uReach-vP.y); own*=mix(1.,.55+.45*uWake,book); own=mix(own,GOLD*(.25+.8*min(vC.a,1.6)),gold*.85); body=mix(body,GOLD*.3,gold*.7); own*=1.+1.6*uRun*step(1.85,vC.a)*pow(.5+.5*sin(vP.y*1.7-uTime*3.2),12.);',
};
const COVERS = ['#2F62C8', '#4A86E0', '#3A4FB0', '#6A62C8', '#2C8C9C', '#7FA8EE', '#B4618F', '#3F9E7A'];

// a flat ring round (cx, cz), or a piece of one: from r0 to r1, from y0 up to y1, between the angles a0 and a1
function band(b, cx, cz, r0, r1, y0, y1, a0 = 0, a1 = TAU, n = Math.max(2, Math.ceil((a1 - a0) * r1 / .9))) {
  const at = (a, r, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
  const w = (r1 - r0) / 2, h = (y1 - y0) / 2;
  const top = [[-w, 0, w, 99], [w, 0, w, 99], [w, 0, w, 99], [-w, 0, w, 99]];
  const side = [[0, -h, 99, h], [0, -h, 99, h], [0, h, 99, h], [0, h, 99, h]];
  for (let i = 0; i < n; i++) {
    const p = a0 + (a1 - a0) * i / n, q = a0 + (a1 - a0) * (i + 1) / n;
    const np = [Math.cos(p), 0, Math.sin(p)], nq = [Math.cos(q), 0, Math.sin(q)];
    b.quad(at(p, r0, y1), at(p, r1, y1), at(q, r1, y1), at(q, r0, y1), { n: [0, 1, 0], q: top });
    b.quad(at(p, r1, y0), at(q, r1, y0), at(q, r1, y1), at(p, r1, y1), { n: [np, nq, nq, np], q: side });
    b.quad(at(p, r0, y0), at(q, r0, y0), at(q, r0, y1), at(p, r0, y1), { n: [np.map(v => -v), nq.map(v => -v), nq.map(v => -v), np.map(v => -v)], q: side });
  }
  if (a1 - a0 < TAU - 1e-3) {
    for (const [a, way] of [[a0, -1], [a1, 1]]) b.quad(at(a, r0, y0), at(a, r1, y0), at(a, r1, y1), at(a, r0, y1), { n: [-Math.sin(a) * way, 0, Math.cos(a) * way] });
  }
}

// a flat strip on a floor, from p to q ([x, z]), w wide, at height y
function strip(b, p, q, w, y) {
  const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), ox = -dz / l * w / 2, oz = dx / l * w / 2;
  const top = [[-w / 2, 0, w / 2, 99], [w / 2, 0, w / 2, 99], [w / 2, 0, w / 2, 99], [-w / 2, 0, w / 2, 99]];
  b.quad([p[0] - ox, y, p[1] - oz], [p[0] + ox, y, p[1] + oz], [q[0] + ox, y, q[1] + oz], [q[0] - ox, y, q[1] - oz], { n: [0, 1, 0], q: top });
}

// a few books left lying one on the other, their pages showing
function stack(b, x, y, z, count, turn, rnd) {
  let top = y;
  for (let i = 0; i < count; i++) {
    const t = .11 + .06 * rnd(), w = .62 + .24 * rnd(), d = .44 + .12 * rnd(), a = turn + (rnd() - .5) * .9;
    b.paint(COVERS[Math.floor(rnd() * COVERS.length)], '#DCEBFF', { glow: .3, power: .8 }).at(x, top, z, a);
    for (const h of [.016, t - .016]) b.box(0, h, 0, w, .032, d, { bevel: .008 }); // its boards
    b.box(.018 - w / 2, t / 2, 0, .036, t, d, { bevel: .008 }); // and its spine
    b.paint('#AFC4EE', '#FFFFFF', { glow: .1, power: 0 }).box(.012, t / 2, 0, w - .06, t - .064, d - .05, { bevel: 0, rim: false });
    top += t + .004;
  }
  b.here();
}

// a book left open: two pages rising from the spine, with their lines. s: its size
function openBook(b, x, y, z, turn, s) {
  b.push([x, y, z], [0, turn, 0], s);
  b.paint('#1D3468', '#CFE1FF', { power: 1.2, glow: .1 }).box(0, .02, 0, .1, .04, .7, { bevel: .012 });
  for (const side of [-1, 1]) {
    b.push([side * .25, .075, 0], [0, 0, side * .17]);
    b.paint('#23478F', '#CFE1FF', { power: 1.2, glow: .12 }).box(0, -.022, 0, .52, .03, .72, { bevel: .008 });
    b.paint('#C6D8FF', '#FFFFFF', { glow: .36, power: .5 }).box(-side * .006, .004, 0, .47, .022, .66, { bevel: .006 });
    for (let k = 0; k < 7; k++) {
      const wide = k === 6 ? .2 : .36 - (k % 3) * .02;
      b.paint('#5CA8FF', '#FFFFFF', { glow: 1.1, power: 0 }).box(-side * .02 - (.36 - wide) / 2, .02, -.24 + k * .08, wide, .004, .022, { bevel: 0, rim: false });
    }
    b.pop();
  }
  b.pop();
}

// a small lamp with a lit shade of seven sides
function lamp(b, x, y, z) {
  b.paint('#1D3468', '#CFE1FF', { power: 1, glow: .1 }).round(x, z, .2, y, y + .06, 9, { bevel: .015 });
  b.paint('#2B4890', '#E6F0FF', { glow: .12, power: 1 }).box(x, y + .26, z, .05, .44, .05, { bevel: .01 });
  b.paint('#BFD4FF', '#FFFFFF', { glow: 1.3, power: .5 }).round(x, z, .17, y + .46, y + .6, 7, { bevel: .03, bottom: true });
  b.paint('#1D3468', '#E6F0FF', { power: 1.2 }).round(x, z, .07, y + .6, y + .65, 7, { bevel: .012 });
}

export function createLibrary(stage, kit, { calm = stage.calm } = {}) {
  const { x, z, r, out, base, top, from, turns, thick, head } = LIBRARY, b = kit.build(), rnd = dice(41);
  b.paint('#0A1634', '#3F6FC4', { power: .2 }).round(x, z, r - 1.15, base - .4, top - .1, 48);
  for (let i = 0; i <= 10; i++) b.paint(i === 10 ? '#2B4F92' : '#1D3468', '#CFE1FF', { power: 1.25 }).round(x, z, r + .12, base + i * 2.8 - .16, base + i * 2.8 + .1, 72, { bottom: true, foot: .5 });
  b.paint('#1D3468', '#CFE1FF', { power: 1 }).round(x, z, r + 1.3, base - .9, base - .1, 72);
  const BAYS = 24, IN = r - .42;
  for (let level = 0; level < 10; level++) {
    for (let bay = 0; bay < BAYS; bay++) {
      const a0 = (bay + .5 * (level % 2)) / BAYS * TAU, y = base + level * 2.8 + .1, a1 = a0 + TAU / BAYS;
      b.paint('#17305F', '#9CC2FF', { power: .8 }).at(x + Math.cos(a0) * (r - .35), y, z + Math.sin(a0) * (r - .35), Math.PI / 2 - a0).box(0, 1.27, 0, .16, 2.54, .8, { bevel: 0, skip: 'N' });
      for (let a = a0 + .016; a < a1 - .03;) {
        const w = .2 + .26 * rnd(), h = 1.35 + .95 * rnd() * rnd() + .1 * rnd(), q = rnd(), mid = a + w / 2 / IN;
        if (rnd() < .07) { a += (w + .15) / IN; continue; }
        if (q < .60) b.paint(['#23478F', '#2F5FB4', '#1C3A7C', '#3A74C9'][Math.floor(rnd() * 4)], '#7FB4FF', { glow: .22, power: .5 });
        else if (q < .86) b.paint(['#7FA8EE', '#9CC2FF', '#8FF5E1'][Math.floor(rnd() * 3)], '#DCEBFF', { glow: .42, power: .5 });
        else if (q < .965) b.paint('#F4F0FF', '#FFFFFF', { glow: 1.7, power: .4 });
        else b.paint(['#B79CFF', '#FF8FB3', '#5CF2A5'][Math.floor(rnd() * 3)], '#FFFFFF', { glow: .9, power: .3 }); // never gold: that is you
        const deep = r - .55 + .16 * rnd();
        b.at(x + Math.cos(mid) * deep, y, z + Math.sin(mid) * deep, Math.PI / 2 - mid).box(0, h / 2, 0, w * .92, h, .7, { bevel: 0, skip: 'ND', foot: .7 });
        a += (w + .012) / IN;
      }
    }
  }
  b.here();

  // ---- the ramp: a band of glass that winds up it, with a light every two metres on its outer edge ----
  const steps = 200, span = turns * TAU, last = steps + Math.round(head * steps / span);
  const step = i => { const a = from + i / steps * span, y = base + (top - base) * Math.min(1, i / steps) + .02; return { c: Math.cos(a), s: Math.sin(a), y }; };
  const p = (v, out_, dy) => [x + v.c * out_, v.y + dy, z + v.s * out_];
  b.paint('#2C4F96', '#DCEBFF', { power: 2.2 });
  const wide = (out - r) / 2;
  const tread = [[-wide, 0, wide, 99], [wide, 0, wide, 99], [wide, 0, wide, 99], [-wide, 0, wide, 99]];
  const lip = [[0, -thick / 2, 99, thick / 2], [0, -thick / 2, 99, thick / 2], [0, thick / 2, 99, thick / 2], [0, thick / 2, 99, thick / 2]];
  for (let i = 0; i < last; i++) {
    const a = step(i), c = step(i + 1), na = [a.c, 0, a.s], nb = [c.c, 0, c.s];
    b.quad(p(a, r, 0), p(a, out, 0), p(c, out, 0), p(c, r, 0), { n: [0, 1, 0], q: tread });
    b.quad(p(a, out, -thick), p(c, out, -thick), p(c, out, 0), p(a, out, 0), { n: [na, nb, nb, na], q: lip });
    b.quad(p(a, r, -thick), p(a, out, -thick), p(c, out, -thick), p(c, r, -thick), { n: [0, -1, 0], q: tread, shades: [.5, .7, .7, .5] });
  }
  b.paint('#CFE1FF', '#FFFFFF', { glow: .09, power: 0 }); // the treads, ruled across it
  for (let i = 3; i < steps; i += 3) {
    const a = step(i), c = step(i + .14);
    b.quad(p(a, r + .4, .014), p(a, out - .55, .014), p(c, out - .55, .014), p(c, r + .4, .014), { n: [0, 1, 0], rim: false });
  }
  for (const [i, way] of [[0, -1], [last, 1]]) { // its two ends, closed
    const v = step(i);
    b.quad(p(v, r, -thick), p(v, out, -thick), p(v, out, 0), p(v, r, 0), { n: [-v.s * way, 0, v.c * way] });
  }
  b.paint('#F4F8FF', '#FFFFFF', { glow: 2, power: 0 });
  for (let i = 2; i < last; i += 4) {
    const v = step(i);
    b.at(...p(v, out - .22, .09), Math.atan2(v.c, v.s)).box(0, 0, 0, .16, .18, .16, { bevel: 0, rim: false });
  }
  b.here();

  const polar = (a, d) => [x + Math.cos(a) * d, z + Math.sin(a) * d];
  // ---- where you start up: a post with a light at each side ----
  for (const d of [r + .24, out + .2]) {
    const [px, pz] = polar(from - .02, d), y = shown(px, pz);
    b.paint('#1D3468', '#CFE1FF', { power: 1.1 }).at(px, y, pz, Math.PI / 2 - from).box(0, .05, 0, .34, .1, .34, { bevel: .02 }).box(0, .48, 0, .12, .8, .12, { bevel: .015 });
    b.paint('#F4F8FF', '#FFFFFF', { glow: 1.3, power: .4 }).box(0, .98, 0, .2, .2, .2, { bevel: .03 });
  }
  b.here();

  // ---- the footing: two low lit rings round the tower, with footlights (they are the first to turn gold) ----
  const ground = shown(...polar(0, r + 1)), past = from + .05, before = from - .03 + TAU;
  b.paint('#1D3468', '#CFE1FF', { power: 1.3 });
  band(b, x, z, r + .12, r + .74, ground - .35, ground + .16, past, before, 90);
  b.paint('#16295A', '#9CC2FF', { power: 1 });
  band(b, x, z, r + .74, r + 1.2, ground - .35, ground + .07, past, before, 90);
  b.paint('#CFE1FF', '#FFFFFF', { glow: 1.2, power: 0 });
  for (let i = 0; i < 30; i++) {
    const a = past + (before - past) * (i + .5) / 30, [px, pz] = polar(a, r + .6);
    b.at(px, ground + .18, pz, Math.PI / 2 - a).box(0, .025, 0, .3, .05, .09, { bevel: 0, rim: false });
  }
  const mesh = b.here().done('library', { more: GOLDEN });

  // ---- on the ground and on the roof: all of one glass, apart, so that it does not turn gold ----
  const g = kit.build(), pa = Math.atan2(PAD[1] - z, PAD[0] - x);
  // the library steps: two, low and wide, behind the pad
  g.paint('#2B4F92', '#E6F0FF', { power: 1.6, glow: .06 });
  band(g, x, z, 20.35, 21.4, ground - .35, ground + .17, pa - .155, pa + .155, 16);
  g.paint('#34609F', '#FFFFFF', { power: 1.5, glow: .08 });
  band(g, x, z, 19.3, 20.35, ground - .35, ground + .34, pa - .135, pa + .135, 16);
  g.paint('#CFE1FF', '#FFFFFF', { glow: 1.1, power: 0 }); // a light at each end of each step
  for (const [d, h, a] of [[21.1, .17, .147], [20.05, .34, .127]]) {
    for (const side of [-1, 1]) {
      const [px, pz] = polar(pa + side * a, d);
      g.at(px, ground + h, pz, Math.PI / 2 - pa - side * a).box(0, .025, 0, .09, .05, .5, { bevel: 0, rim: false });
    }
  }
  g.here();
  // the way from the steps to the foot of the ramp: two lines of the library's blue
  const A = polar(pa, 19.2), B = polar(from + .1, out + .35), dx = B[0] - A[0], dz = B[1] - A[1], run = Math.hypot(dx, dz), ox = -dz / run * .7, oz = dx / run * .7;
  g.paint('#2C4F96', '#A9C8FF', { power: 1.4, glow: .28 });
  for (const s of [-1, 1]) strip(g, [A[0] + ox * s, A[1] + oz * s], [B[0] + ox * s, B[1] + oz * s], .09, ground + .016);
  for (let d = .7; d < run - .5; d += 1.05) { // chevrons towards the ramp
    const cx = A[0] + dx / run * d, cz = A[1] + dz / run * d, back = [cx - dx / run * .32, cz - dz / run * .32];
    for (const s of [-1, 1]) strip(g, [back[0] + ox * s * .5, back[1] + oz * s * .5], [cx, cz], .08, ground + .018);
  }
  // circles engraved in the floor round the tower, and marks between them, like the spines of books
  const mark = dice(17);
  g.paint('#2C4F96', '#9CC2FF', { power: 1.2, glow: .2 });
  band(g, x, z, 13.6, 13.69, ground, ground + .014, from + .03, from - .02 + TAU, 100);
  for (let a = .3; a < TAU + .2;) { // the outer circle is broken into arcs
    const long = .2 + .55 * mark();
    band(g, x, z, 17.3, 17.4, ground, ground + .013, a, a + long);
    band(g, x, z, 17.62, 17.66, ground, ground + .012, a + .06, a + long * .6);
    a += long + .07 + .09 * mark();
  }
  for (let a = 0; a < TAU - .05; a += .085 + .1 * mark()) {
    const inner = 14.25 + .2 * mark(), long = .25 + 1.6 * mark() * mark() + .3 * mark();
    if (Math.abs(Math.atan2(Math.sin(a - from - .25), Math.cos(a - from - .25))) < .34) continue; // the foot of the ramp
    strip(g, polar(a, inner), polar(a, inner + long), .05 + .12 * mark() * mark(), ground + .015);
  }

  // books left lying about, clear of the ways, the pad, the plinths, what you come here for and the way onto the ramp
  const far = (px, pz, [ax, az], [bx, bz]) => { const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * ux + (pz - az) * uz) / (ux * ux + uz * uz))); return Math.hypot(px - ax - ux * t, pz - az - uz * t); };
  const lay = dice(59), placed = [];
  const may = (px, pz, d, a) => {
    const u = ((a - from) % TAU + TAU) % TAU; // how far round from the foot of the ramp
    return !(d < out + .7 && (u < .95 || u > TAU - .2)) && far(px, pz, A, B) > 1.5 && Math.hypot(px - PAD[0], pz - PAD[1]) > 4.4
      && WAYS.every(w => along(w.way, px, pz).d > w.w + .8) && PADS.every(q => Math.hypot(px - q[0], pz - q[1]) > q[2] + .8)
      && PLINTHS.every(q => Math.hypot(px - q.x, pz - q.z) > 2.2) && CIRCLES.every(c => Math.hypot(px - c.x, pz - c.z) > c.r + .8)
      && TREES.every(t => Math.hypot(px - t.x, pz - t.z) > 1.5) && placed.every(o => Math.hypot(px - o[0], pz - o[1]) > 2.9);
  };
  for (let tries = 0; tries < 900 && placed.length < 26; tries++) {
    const a = lay() * TAU, d = 12.3 + 6.6 * lay(), [px, pz] = polar(a, d);
    if (!may(px, pz, d, a)) continue;
    const y = shown(px, pz) - .005;
    if (placed.length % 5 === 2) openBook(g, px, y, pz, lay() * TAU, .95 + .35 * lay());
    else {
      stack(g, px, y, pz, 2 + Math.floor(lay() * 3), lay() * TAU, lay);
      if (lay() < .5) stack(g, px + .75 * Math.cos(a * 7), y, pz + .75 * Math.sin(a * 7), 1 + Math.floor(lay() * 2), lay() * TAU, lay);
    }
    placed.push([px, pz]);
  }
  for (const side of [-1, 1]) { const [px, pz] = polar(pa + side * .2, 19.6); lamp(g, px, ground, pz); }

  // two library ladders, steep, from the footing to the third shelf, where the ramp leaves room
  for (const a of [.34, 3.5]) {
    const foot = r + .62, lean = r + .18, from_ = ground + .16, high = base + 5.65 - from_, c = Math.cos(a), s = Math.sin(a);
    const at = (side, t) => { const d = foot + (lean - foot) * t; return [x + c * d - s * side * .36, from_ + high * t, z + s * d + c * side * .36]; };
    g.paint('#5C86D8', '#E6F0FF', { glow: .3, power: 1 });
    for (const side of [-1, 1]) g.tube([at(side, 0), at(side, 1)], .055, 6);
    g.paint('#7FA8EE', '#FFFFFF', { glow: .42, power: 1 });
    for (let t = .07; t < .97; t += .074) g.tube([at(-1, t), at(1, t)], .034, 5);
  }

  // the roof (its floor is at top + .1): a low rim, open where the ramp comes up, an engraved floor and a great open book
  const roof = top + .1, up = from + span;
  g.paint('#1D3468', '#E6F0FF', { power: 1.5, glow: .08 });
  band(g, x, z, r - .42, r - .05, roof - .02, roof + .2, up + head + .14, up - .2 + TAU, 80);
  g.paint('#CFE1FF', '#FFFFFF', { glow: 1.2, power: 0 });
  for (let i = 0; i < 22; i++) {
    const a = up + head + .3 + (TAU - head - .64) * i / 21, [px, pz] = polar(a, r - .235);
    g.at(px, roof + .2, pz, Math.PI / 2 - a).box(0, .025, 0, .34, .05, .1, { bevel: 0, rim: false });
  }
  g.here().paint('#3A64B4', '#BFD4FF', { power: 1.2, glow: .2 });
  band(g, x, z, 2.35, 2.45, roof, roof + .014, 0, TAU, 48);
  band(g, x, z, 3.1, 3.16, roof, roof + .012, 0, TAU, 56);
  band(g, x, z, 7.5, 7.6, roof, roof + .014, 0, TAU, 80);
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * TAU, long = i % 4 === 0 ? 1.7 : i % 2 === 0 ? 1.05 : .55;
    strip(g, polar(a, 7.85), polar(a, 7.85 + long), i % 4 === 0 ? .12 : .06, roof + .015);
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + .2;
    strip(g, polar(a, 3.35), polar(a, 7.3), .05, roof + .013);
  }
  openBook(g, x + .2, roof, z + .1, .35, 2.7);
  for (const [a, d, n] of [[.35, 8.9, 4], [.55, 9.35, 2], [1.45, 8.6, 3], [2.0, 9.0, 2], [3.25, 9.1, 3], [5.15, 8.8, 4], [5.35, 9.3, 2], [5.9, 6.0, 1]]) {
    const [px, pz] = polar(a, d);
    stack(g, px, roof, pz, n, a * 3, mark);
  }
  for (const [a, d] of [[-.6, 2.7], [2.1, 5.2], [3.6, 6.2]]) {
    const [px, pz] = polar(a, d);
    lamp(g, px, roof, pz);
  }
  g.done('library-ground');

  let awake = .15, reach = -99;
  const say = () => {
    mesh.material?.setFloat('uReach', reach);
    mesh.material?.setFloat('uWake', awake);
    mesh.material?.setFloat('uRun', calm ? 0 : 1);
  };
  say();
  return {
    awake(v) { awake = v; }, // .15 asleep to 1 awake, with a flash on the way
    update(state, dt) {
      const here = Math.hypot(state.x - x, state.z - z) < out + 1.5 && state.y > base + .5;
      reach = here ? Math.max(state.y + 1.5, reach - dt * .7) : reach - dt * .7;
      say();
    },
  };
}
