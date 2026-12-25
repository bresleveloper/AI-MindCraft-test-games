// The Plates (docs/plan-babylon-digital.md, 2.4): eight seven-sided sheets of mint glass, thick and bevelled, each with an
// engraved ring and a gap of light under it, and on top a big notification bell in a frame. Strike it and it swings, rings
// of light go out and sparks fly. Round their foot lie notifications that fell off it, and the way ends in stepping plates.
//   createTerraces(stage, kit, { calm }) → { ring(), update(state, dt) }
import { CHIPS, CIRCLES, meadowAt, PADS, POSTS, shown, TREES, wayAt } from '../world/net.js';
import { BELL, PLATES, PLINTHS } from '../world/places.js';
import { lin } from './shade.js';

const TAU = Math.PI * 2;
const MINT = '#8FF5E1', PALE = '#E8FFF6';
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// the corners of a plate, as world/solids.js has them; k: drawn in towards the middle
const sides = (p, k = 1) => Array.from({ length: 7 }, (_, j) => {
  const a = j / 7 * TAU + p.rot;
  return [p.x + p.r * k * Math.sin(a), p.z + p.r * k * Math.cos(a)];
});
const loop = (r, y, n = 48, x = 0, z = 0) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * TAU) * r, y, z + Math.sin(i / n * TAU) * r]);

// a surface turned round the middle, with smooth normals: profile [[r, y], …] from the top down
function turned(b, profile, around = 36, cx = 0, cz = 0) {
  const normals = profile.map((p, i) => {
    const a = profile[Math.max(0, i - 1)], c = profile[Math.min(profile.length - 1, i + 1)];
    const dr = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dr, dy) || 1;
    return [-dy / l, dr / l];
  });
  for (let k = 0; k < around; k++) {
    const [c0, s0, c1, s1] = [k, k, k + 1, k + 1].map((v, i) => (i % 2 ? Math.sin : Math.cos)(v / around * TAU));
    for (let i = 0; i + 1 < profile.length; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1], [n0, m0] = normals[i], [n1, m1] = normals[i + 1];
      b.quad([cx + r0 * c0, y0, cz + r0 * s0], [cx + r0 * c1, y0, cz + r0 * s1], [cx + r1 * c1, y1, cz + r1 * s1], [cx + r1 * c0, y1, cz + r1 * s0],
        { n: [[n0 * c0, m0, n0 * s0], [n0 * c1, m0, n0 * s1], [n1 * c1, m1, n1 * s1], [n1 * c0, m1, n1 * s0]], rim: false });
    }
  }
}

// ---- the eight sheets, their gaps of light and what is engraved on them ----
function stack(b, rnd) {
  PLATES.forEach((p, level) => {
    const glass = level % 2 ? '#17525A' : '#1F656B', y0 = p.bottom + .3, y1 = p.top;
    b.paint(glass, MINT, { power: 1.15 }).sheet(sides(p), y0, y1, { bevel: .18, foot: .5, bottom: true });
    // the gap: a soft column of light, drawn in, a bright line under the sheet above, and pegs at the corners
    b.paint('#1B6E62', MINT, { glow: .32, power: 0 }).sheet(sides(p, .955), p.bottom - (level ? 0 : .6), y0, { bevel: .01, foot: 1 });
    const edge = sides(p, .988);
    b.paint('#BFFFEF', PALE, { glow: 1.25, power: 0 });
    edge.forEach(([ax, az], j) => {
      const [bx, bz] = edge[(j + 1) % 7], n = [(ax + bx) / 2 - p.x, 0, (az + bz) / 2 - p.z];
      b.quad([ax, y0 - .075, az], [bx, y0 - .075, bz], [bx, y0 - .02, bz], [ax, y0 - .02, az], { n, rim: false });
    });
    b.paint('#14404A', MINT, { power: 1 });
    for (const [x, z] of sides(p, .972)) b.round(x, z, .2, p.bottom - .02, y0, 10, { bevel: .03 });
    engraveTop(b, p, level);
    engraveSides(b, rnd, p, y0, y1);
  });
}

// the ring on the ledge of a sheet, with the ticks of a dial; the top sheet has two round the bell
function engraveTop(b, p, level) {
  const y = p.top + .006, band = (r0, r1) => {
    const a = sides({ ...p, r: r0 }), c = sides({ ...p, r: r1 });
    for (let j = 0; j < 7; j++) {
      const k = (j + 1) % 7;
      b.quad([a[j][0], y, a[j][1]], [c[j][0], y, c[j][1]], [c[k][0], y, c[k][1]], [a[k][0], y, a[k][1]], { n: [0, 1, 0], rim: false });
    }
  };
  for (const r of level < 7 ? [p.r - 1.2] : [p.r * .78, p.r * .5]) {
    b.paint('#8FF5E1', PALE, { glow: .7, power: 0 });
    band(r - .055, r + .055);
    b.paint('#8FF5E1', PALE, { glow: .2, power: 0 });
    band(r - .42, r - .39);
    const a = sides({ ...p, r: r - .06 }), c = sides({ ...p, r: r - .39 });
    for (let j = 0; j < 7; j++) {
      for (let i = 1; i < 5; i++) {
        const t = i / 5, k = (j + 1) % 7;
        const x0 = a[j][0] + (a[k][0] - a[j][0]) * t, z0 = a[j][1] + (a[k][1] - a[j][1]) * t;
        const x1 = c[j][0] + (c[k][0] - c[j][0]) * t, z1 = c[j][1] + (c[k][1] - c[j][1]) * t;
        const l = Math.hypot(x1 - x0, z1 - z0) || 1, u = -(z1 - z0) / l * .022, v = (x1 - x0) / l * .022;
        b.quad([x0 + u, y, z0 + v], [x1 + u, y, z1 + v], [x1 - u, y, z1 - v], [x0 - u, y, z0 - v], { n: [0, 1, 0], rim: false });
      }
    }
  }
}

// each side is the front of a board: a groove along the middle, tracks that leave it with a bend and end in a pad, a port
function engraveSides(b, rnd, p, y0, y1) {
  const corners = sides(p), lo = y0 + .14, hi = y1 - .24, mid = (lo + hi) / 2;
  corners.forEach(([ax, az], j) => {
    const [bx, bz] = corners[(j + 1) % 7], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    let nx = (ax + bx) / 2 - p.x, nz = (az + bz) / 2 - p.z;
    const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl;
    const at = (s, y, off = .012) => [ax + ux * s + nx * off, y, az + uz * s + nz * off];
    const line = (s0, v0, s1, v1, w) => {
      const dx = s1 - s0, dy = v1 - v0, l = Math.hypot(dx, dy) || 1, px = -dy / l * w / 2, py = dx / l * w / 2;
      b.quad(at(s0 + px, v0 + py), at(s1 + px, v1 + py), at(s1 - px, v1 - py), at(s0 - px, v0 - py), { n: [nx, 0, nz], rim: false });
    };
    const pad = (s, y, a) => line(s - a, y, s + a, y, a * 2);
    b.paint('#8FF5E1', PALE, { glow: .42, power: 0 });
    line(.55, mid, L - .55, mid, .04);
    for (const s of [.55, L - .55]) pad(s, mid, .07);
    const tracks = Math.max(2, Math.round(L / 2.4));
    for (let i = 0; i < tracks; i++) {
      const s = .9 + (i + rnd() * .7) * (L - 1.8) / tracks, up = rnd() < .5 ? 1 : -1, way = rnd() < .5 ? 1 : -1;
      const rise = (hi - mid) * (.35 + .35 * rnd()), run = rise * (.7 + .3 * rnd()), far = .25 + .9 * rnd();
      const s1 = Math.max(.3, Math.min(L - .3, s + way * run)), s2 = Math.max(.25, Math.min(L - .25, s1 + way * far));
      b.paint('#8FF5E1', PALE, { glow: i % 3 ? .26 : .55, power: 0 });
      line(s, mid, s, mid + up * rise * .4, .034);
      line(s, mid + up * rise * .4, s1, mid + up * rise, .034);
      line(s1, mid + up * rise, s2, mid + up * rise, .034);
      pad(s2 + way * .06, mid + up * rise, .065);
    }
    if (L > 3) { // a port: a dark mouth with a lit frame
      const s = 1 + rnd() * (L - 2.6), y = rnd() < .5 ? lo + .14 : hi - .14, w = .6 + rnd() * .5;
      b.paint('#04121A', MINT, { power: 0 });
      line(s, y, s + w, y, .2);
      b.paint('#8FF5E1', PALE, { glow: .6, power: 0 });
      for (const k of [-1, 1]) line(s - .02, y + k * .12, s + w + .02, y + k * .12, .026);
      for (const k of [s - .02, s + w + .02]) line(k, y - .13, k, y + .13, .026);
      for (let i = 0; i < 4; i++) pad(s + .1 + i * (w - .2) / 3, y, .028);
    }
  });
}

// ---- the frame of the bell ----
function frame(b) {
  const { x, z, y, h } = BELL, ground = PLATES[7].top, beam = y + h + .55, H = 2.4;
  for (const [u, v] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
    const px = x + u * H, pz = z + v * H;
    b.paint('#12463F', MINT, { power: 1.2 }).box(px, (ground + beam) / 2, pz, .28, beam - ground, .28, { bevel: .04, foot: .8 });
    b.box(px, ground + .12, pz, .6, .24, .6, { bevel: .05 }).box(px, beam + .2, pz, .42, .16, .42, { bevel: .04 });
    b.paint('#BFFFEF', PALE, { glow: 1.3, power: 0 }).box(px, beam + .36, pz, .16, .16, .16, { bevel: .03, rim: false });
    b.paint('#14404A', MINT, { power: .8 }).tube([[px, beam - 1.3, pz], [px - u * 1.3, beam - .1, pz]], .06, 6).tube([[px, beam - 1.3, pz], [px, beam - .1, pz - v * 1.3]], .06, 6);
  }
  b.paint('#12463F', MINT, { power: 1.2 });
  for (const v of [-H, H]) b.box(x, beam, z + v, H * 2 + .6, .3, .3, { bevel: .05 }).box(x + v, beam, z, .3, .3, H * 2 + .6, { bevel: .05 });
  b.box(x, beam, z, .24, .24, H * 2, { bevel: .03 });
}

// ---- the bell: it hangs from its crown, so that it can swing; the clapper swings in it ----
const BIG = 1.18; // the bell, a size up from its solid
function makeBell(stage, kit, pivot, clapper) {
  const bell = kit.build();
  const PROFILE = [[.001, -.12], [.26, -.16], [.47, -.3], [.6, -.55], [.66, -.95], [.76, -1.3], [.93, -1.58], [1.12, -1.74], [1.16, -1.82], [1.08, -1.88]];
  bell.push([0, 0, 0], [0, 0, 0], BIG);
  bell.paint('#2E9A86', PALE, { glow: .1, power: 0 });
  turned(bell, PROFILE);
  bell.paint('#0C3A36', PALE, { power: 0 });
  turned(bell, [[.001, -.22], [.2, -.26], [.44, -.5], [.56, -1], [.72, -1.4], [.98, -1.74], [1.08, -1.88]]);
  bell.paint(PALE, '#FFFFFF', { glow: 1.1, power: 0 }).tube(loop(1.14, -1.82), .055, 6);
  bell.paint('#8FF5E1', '#FFFFFF', { glow: .75, power: 0 }).tube(loop(.63, -.66), .026, 5).tube(loop(.86, -1.48), .022, 5);
  // the crown it hangs by
  bell.paint('#14584C', MINT, { power: 1 }).tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [Math.cos(a) * .24, -.14 + Math.sin(a) * .3, 0]; }), .07, 8);
  // one new notification
  bell.push([.72, -.42, .42], [0, .5, 0]);
  bell.paint('#D63A2F', '#FFFFFF', { glow: .55, power: 0 });
  turned(bell, [[.001, .26], [.14, .22], [.23, .12], [.27, 0], [.23, -.12], [.14, -.22], [.001, -.26]], 18);
  bell.paint('#FFFFFF', '#FFFFFF', { glow: 1, power: 0 }).tube(loop(.3, 0), .022, 5);
  bell.pop().pop();
  bell.done('bell', { parent: pivot, cast: false });

  const c = kit.build();
  c.push([0, 0, 0], [0, 0, 0], BIG);
  c.paint('#14584C', MINT, { power: 1 }).tube([[0, 0, 0], [0, -1.5, 0]], .045, 6);
  c.paint('#BFFFEF', PALE, { glow: 1.2, power: 0 });
  turned(c, [[.001, -1.44], [.14, -1.52], [.19, -1.66], [.14, -1.8], [.001, -1.88]], 16);
  c.pop().done('bell clapper', { parent: clapper, cast: false });
}

// ---- round their foot: stepping plates where the way ends, and notifications that fell off the bell ----
function foot(b, rnd) {
  const p = PLATES[0];
  const steps = [[24.9, .7], [23.2, .85]].map(([d, r]) => [p.x + .878 * d, p.z - .479 * d, r]);
  for (const [x, z, r] of steps) {
    const y = shown(x, z), tile = (k, a) => Array.from({ length: 7 }, (_, j) => [x + Math.sin(j / 7 * TAU + a) * k, z + Math.cos(j / 7 * TAU + a) * k]);
    b.paint('#113D43', MINT, { power: 1.1 }).sheet(tile(r, .3), y - .3, y + .1, { bevel: .06 });
    b.paint('#8FF5E1', PALE, { glow: .65, power: 0 });
    const a = tile(r * .55, .3), c = tile(r * .63, .3);
    for (let j = 0; j < 7; j++) {
      const k = (j + 1) % 7;
      b.quad([a[j][0], y + .104, a[j][1]], [c[j][0], y + .104, c[j][1]], [c[k][0], y + .104, c[k][1]], [a[k][0], y + .104, a[k][1]], { n: [0, 1, 0], rim: false });
    }
  }
  const things = [...steps, ...CHIPS.map(c => [c.x, c.z, Math.hypot(c.w, c.d) / 2]), ...TREES.map(t => [t.x, t.z, .5]), ...POSTS.map(q => [q.x, q.z, .4]),
    ...PADS, ...CIRCLES.map(c => [c.x, c.z, c.r]), ...PLINTHS.map(q => [q.x, q.z, 1.4])];
  const laid = [];
  const flat = (x, z, r) => { // on one sheet of the land, free of everything
    const y = shown(x, z);
    if ([[r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, -r * .7]].some(([u, v]) => Math.abs(shown(x + u, z + v) - y) > .01)) return null;
    if (wayAt(x, z, 6).d < 1.1 + r || meadowAt(x, z) > .25 || y < 1) return null;
    if (things.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + r) || laid.some(([ox, oz]) => Math.hypot(x - ox, z - oz) < 2.2)) return null;
    return y;
  };
  // most lie on the side you come from (the way ends at -.5 rad), a few all round
  for (let i = 0, tries = 0; i < 22 && tries < 600; tries++) {
    const a = i < 15 ? -.5 + (rnd() - .5) * 2.1 : rnd() * TAU, d = 23.2 + rnd() * (i < 15 ? 10 : 6);
    const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = flat(x, z, .8);
    if (y === null) continue;
    laid.push([x, z]);
    i++;
    // turned so that it reads as a message to someone on the way to the stack
    b.push([x, y + .06, z], [(rnd() - .5) * .1, Math.atan2(Math.cos(a), Math.sin(a)) + (rnd() - .5) * .8, (rnd() - .5) * .1], .75 + rnd() * .5);
    b.paint(i % 4 ? '#0C2E3A' : '#12424A', MINT, { power: .95 });
    b.sheet([[-.66, -.42], [-.56, -.5], [.56, -.5], [.66, -.42], [.66, .42], [.56, .5], [-.56, .5], [-.66, .42]], -.05, .035, { bevel: .025, foot: .7 });
    const badge = i % 3 === 0 ? '#E0483A' : i % 3 === 1 ? '#8FF5E1' : '#E8FFF6';
    b.paint(badge, '#FFFFFF', { glow: .9, power: 0 }).round(-.4, -.2, .13, .03, .052, 12, { bevel: .008 });
    const rows = 2 + Math.floor(rnd() * 2);
    for (let k = 0; k < rows; k++) {
      const len = (k ? .95 : .66) * (.7 + .3 * rnd()), from = k ? -.52 : -.18;
      b.paint('#DFFFF6', '#FFFFFF', { glow: k ? .28 : .8, power: 0 }).box(from + len / 2, .042, -.2 + k * .22, len, .008, k ? .055 : .085, { bevel: 0, rim: false });
    }
    b.pop();
  }
}

export function createTerraces(stage, kit, { calm = false } = {}) {
  const B = globalThis.BABYLON, rnd = dice(77);
  const b = kit.build();
  stack(b, rnd);
  frame(b);
  b.done('plates');
  const ground = kit.build();
  foot(ground, dice(53));
  ground.done('plates foot', { cast: false });

  const { x, z, y, h } = BELL, mint = lin(MINT), pale = lin(PALE);
  // a small light at every corner, and on the posts of the frame
  kit.lights('plate lights', PLATES.flatMap((p, level) => sides(p, .995).map(([px, pz], j) => [px, p.top + .02, pz, .055, ...((j + level) % 3 ? mint : pale), .7])));

  const pivot = new B.TransformNode('bell pivot', stage.scene);
  pivot.position.set(x, y + h + .5, z);
  const clapper = new B.TransformNode('clapper pivot', stage.scene);
  clapper.parent = pivot;
  clapper.position.y = -.2;
  makeBell(stage, kit, pivot, clapper);

  // when it rings: three waves of light in the air, and sparks
  const waves = [0, 1, 2].map(i => {
    const w = kit.build();
    w.paint('#BFFFEF', PALE, { glow: 1.6, power: 0 }).tube(loop(1, 0, 42), .018, 4);
    const mesh = w.done(`bell wave ${i}`, { cast: false });
    mesh.position.set(x, y + .7, z);
    mesh.setEnabled(false);
    return mesh;
  });
  const sparks = Array.from({ length: 40 }, (_, i) => {
    const a = i * 2.39996, up = -.2 + .9 * ((i * 7) % 11) / 11, speed = 4 + 5 * ((i * 5) % 9) / 9;
    return { dx: Math.cos(a) * speed, dy: up * speed, dz: Math.sin(a) * speed, colour: i % 5 ? mint : pale };
  });
  const burst = kit.lights('bell sparks', sparks.map(s => [x, y + .7, z, 0, ...s.colour, .8]));
  burst.count(0);

  let since = 99;
  return {
    ring() {
      since = 0;
      if (!calm) burst.count(sparks.length);
    },
    update(state, dt) {
      if (since > 7) return;
      since += dt;
      const fade = Math.exp(-1.1 * since), swing = calm ? .12 : .5;
      pivot.rotation.z = swing * Math.sin(since * 7.4) * fade;
      clapper.rotation.z = -swing * .7 * Math.sin(since * 7.4 - 1) * fade;
      if (calm) return;
      waves.forEach((mesh, i) => {
        const t = (since - i * .28) / 1.3;
        mesh.setEnabled(t > 0 && t < 1);
        if (t > 0 && t < 1) {
          const k = 1.3 + 6.5 * Math.sqrt(t);
          mesh.scaling.set(k, 1 - .85 * t, k);
          mesh.position.y = y + .7 - t * .8;
        }
      });
      if (since < 1.8) {
        const t = since, left = 1 - t / 1.8, k = (1 - Math.exp(-1.8 * t)) / 1.8;
        sparks.forEach((s, i) => burst.set(i, x + s.dx * k, y + .7 + s.dy * k - 1.6 * t * t, z + s.dz * k, .1 * left, ...s.colour, .8));
      } else burst.count(0);
    },
  };
}
