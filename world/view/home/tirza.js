// From game/tirza.js (docs/visual-comm/plan-b.md, packet A5): the first island, which is linked, builds this one.
// The old file goes in A9.
// Tirza and her friends (docs/plan-babylon-digital.md, 2.5): the old flip phone who sits in the beach, the heap of forty
// lost things, the man with stories (no body: a portrait screen in a hat on a folding chair), the spare-parts machine
// and the three customers of the lemonade stall. Each is (m, w) as in BUILD of machines.js, which imports them: m is the
// thing as the game says it is (its node m.root, at m.x, m.ground, m.z, turned by m.facing), w the workshop, of which
// only w.kit and w.stage are used. What comes back has anim(), and set(flags), leave(), stands(), sits() as machines.js
// calls them. All of it is glass (view/kit.js). None of it throws a shadow: it turns, comes and goes, and the one shadow
// map is drawn only once.
import { ring } from '../light.js';
import { lin } from '../shade.js';
import { SAY, sign, write } from '../text.js';
import { shown } from '../../world/net.js';

const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same every time
const RING_EVERY = 8, RING_LONG = 1.21, EARSHOT = 45; // as audio.js and play.js ring her phone
const TURN_FROM = 45;                                // m: from here on she, and the parts machine, turn to you

// ================================================================================================ where things stand
// a point of a thing's own metres in the world, and how high the drawn land is there, over its root
const inWorld = (m, x, z) => { const c = Math.cos(m.facing), s = Math.sin(m.facing); return [m.x + x * c + z * s, m.z - x * s + z * c]; };
const land = (m, x, z) => shown(...inWorld(m, x, z)) - m.ground;
function node(stage, name, parent, [x, y, z] = [0, 0, 0]) {
  const n = new globalThis.BABYLON.TransformNode(name, stage.scene);
  n.parent = parent;
  n.position.set(x, y, z);
  return n;
}
// slowly round to `want`: never faster than 2 radians a second
const turned = (now, want, dt) => now + clamp(wrap(want - now) * (1 - Math.exp(-3 * dt)), -2 * dt, 2 * dt);
const towards = (m, s) => wrap(Math.atan2(s.x - m.x, s.z - m.z) - m.facing);

// ================================================================================================ shapes of glass
// what comes next: dark in its own colour, that colour bright on its edges, and a little of it given off
const dress = (b, hex, { k = .34, glow = .12, power = 1, rim = hex } = {}) => b.paint(hex, rim, { k, glow, power });
const col = (hex, k = 1) => lin(hex).map(v => v * k);
// one small light for kit.lights: where, how big, its colour and how much halo
const spot = ([x, y, z], r, hex, k = 1, halo = .5) => [x, y, z, r, ...col(hex, k), halo];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

// a box with its under side too (the kit leaves it out unless asked): for what flies, tips or is seen from below
const box = (b, x, y, z, w, h, d, opts) => b.box(x, y, z, w, h, d, { foot: .62, ...opts });

// a rounded slab standing in x and y, d thick, its front +z; p: its middle; turn: [rx, ry, rz] about it
function slab(b, p, [w, h, d], { r = Math.min(w, h) * .2, bevel = Math.min(d * .3, .05), steps = 4, turn = [0, 0, 0], foot = .8 } = {}) {
  const rr = Math.max(.001, Math.min(r, w / 2 - .001, h / 2 - .001)), outline = [];
  [[w / 2 - rr, h / 2 - rr], [rr - w / 2, h / 2 - rr], [rr - w / 2, rr - h / 2], [w / 2 - rr, rr - h / 2]].forEach(([cx, cy], q) => {
    for (let i = 0; i <= steps; i++) { const a = (q + i / steps) * PI / 2; outline.push([cx + rr * Math.cos(a), -(cy + rr * Math.sin(a))]); }
  });
  b.push(p, turn);
  b.push([0, 0, 0], [PI / 2, 0, 0]); // the kit's sheets lie flat: this one is set upright
  b.sheet(outline, -d / 2, d / 2, { bevel, bottom: true, foot });
  b.pop();
  return b.pop();
}
// a ball, or an egg: r one number or [rx, ry, rz]
function ball(b, [x, y, z], r, seg = 10) {
  const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r], rows = Math.max(4, Math.round(seg * .6));
  const at = (i, j) => {
    const a = i / seg * TAU, t = j / rows * PI, n = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)];
    return { p: [x + n[0] * rx, y + n[1] * ry, z + n[2] * rz], n: unit([n[0] / rx, n[1] / ry, n[2] / rz]) };
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    b.quad(q[0].p, q[1].p, q[2].p, q[3].p, { rim: false, n: q.map(v => v.n) });
  }
  return b;
}
// a ring, or a part of one: its axis 'y' lies flat, 'z' faces you, 'x' faces sideways
function torus(b, [x, y, z], R, r, { axis = 'y', seg = 24, sides = 6, from = 0, span = TAU } = {}) {
  const [u, v, w] = axis === 'y' ? [[1, 0, 0], [0, 0, 1], [0, 1, 0]] : axis === 'z' ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : [[0, 0, 1], [0, 1, 0], [1, 0, 0]];
  const at = (i, k) => {
    const a = from + span * i / seg, p = k / sides * TAU, c = Math.cos(a), s = Math.sin(a);
    const out = [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s];
    const n = [0, 1, 2].map(j => out[j] * Math.cos(p) + w[j] * Math.sin(p));
    return { p: [x + out[0] * R + n[0] * r, y + out[1] * R + n[1] * r, z + out[2] * R + n[2] * r], n };
  };
  for (let i = 0; i < seg; i++) for (let k = 0; k < sides; k++) {
    const q = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)];
    b.quad(q[0].p, q[1].p, q[2].p, q[3].p, { rim: false, n: q.map(c => c.n) });
  }
  return b;
}
// a flat round face, looking along `dir`
function disc(b, c, dir, r, sides = 12) {
  const t = unit(dir), s = unit(cross(t, Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), u = cross(s, t);
  const at = i => { const a = i / sides * TAU; return [0, 1, 2].map(j => c[j] + (s[j] * Math.cos(a) + u[j] * Math.sin(a)) * r); };
  for (let i = 0; i < sides; i++) b.quad(c, at(i), at(i + 1), c, { rim: false, n: t });
  return b;
}
// a straight round stick, thinner at its end if asked, closed at both ends
function rod(b, from, to, r0, { r1 = r0, sides = 8, caps = true } = {}) {
  b.tube([from, to], [r0, r1], sides);
  if (caps) { disc(b, from, sub(from, to), r0, sides); disc(b, to, sub(to, from), r1, sides); }
  return b;
}
// the dark that lies under what turns or goes, as it throws no shadow: a soft spot laid along the land it stands on
const DARK = 'vec2 q = (vU - .5) * 2.; float a = 1. - smoothstep(.2, 1., length(q)); gl_FragColor = vec4(0., .004, .012, .55 * a);';
function shade(m, kit, name, wide, deep, z0 = 0) {
  const B = globalThis.BABYLON, N = 10, mesh = kit.mark(name, wide, deep, DARK, { parent: m.root }), P = [], U = [], I = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const x = (i / N - .5) * wide, z = z0 + (.5 - j / N) * deep;
    P.push(x, land(m, x, z) + .03, z);
    U.push(i / N, j / N);
    if (i < N && j < N) { const a = j * (N + 1) + i; I.push(a, a + 1, a + N + 2, a, a + N + 2, a + N + 1); }
  }
  const data = new B.VertexData();
  Object.assign(data, { positions: P, uvs: U, indices: I });
  data.applyToMesh(mesh);
  return mesh;
}

// ================================================================================================ lost things
// one lost thing of coloured glass, standing at the origin, about half a metre; hex: its colour
const HUES = ['#FF6B6B', '#5FA8FF', '#5CF2A5', '#FF9F6B', '#B27BFF', '#E6F4FF', '#FF7FCF', '#8FF5E1'];
const glassy = (b, hex, opts) => dress(b, hex, { k: .38, glow: .22, power: 1.1, ...opts });
const lit = (b, hex, glow = 1.1) => dress(b, hex, { k: .6, glow, power: 0 });
const JUNK = {
  boot(b, c) {
    glassy(b, c);
    b.round(0, -.03, .1, .1, .42, 14, { bevel: .025 });
    slab(b, [0, .095, .065], [.23, .17, .42], { r: .07, bevel: .05 });
    glassy(b, '#2B1B3C', { glow: .05, rim: c });
    box(b, 0, .012, .065, .255, .032, .45, { bevel: .01 });
    lit(b, '#FFFFFF', .7);
    torus(b, [0, .42, -.03], .1, .02, { seg: 16 });
    for (const y of [.2, .26, .32]) box(b, 0, y, .075, .1, .014, .012, { bevel: 0, rim: false });
  },
  key(b, c = '#DDE8FF') {
    glassy(b, c, { glow: .5 });
    torus(b, [0, .05, 0], .09, .025, { seg: 18 });
    torus(b, [0, .05, 0], .045, .01, { seg: 14 });
    rod(b, [.09, .05, 0], [.36, .05, 0], .02, { sides: 8 });
    torus(b, [.13, .05, 0], .025, .01, { axis: 'x', seg: 12 });
    box(b, .29, .05, .035, .035, .025, .06, { bevel: .006 });
    box(b, .345, .05, .045, .03, .025, .08, { bevel: .006 });
  },
  umbrella(b, c) {
    glassy(b, c, { glow: .3 });
    rod(b, [0, .2, 0], [0, .74, 0], .1, { r1: .012, sides: 10, caps: false });
    disc(b, [0, .2, 0], [0, -1, 0], .1, 10);
    lit(b, '#FFFFFF', .7);
    for (let i = 0; i < 6; i++) { // the folds, as lines of light
      const a = i / 6 * TAU;
      b.tube([[Math.cos(a) * .101, .2, Math.sin(a) * .101], [Math.cos(a) * .014, .74, Math.sin(a) * .014]], .008, 4);
    }
    glassy(b, c, { k: .5 });
    rod(b, [0, .02, 0], [0, .92, 0], .016, { sides: 7 });
    torus(b, [.07, .02, 0], .07, .017, { axis: 'z', from: PI, span: PI, seg: 12 });
    ball(b, [0, .94, 0], .028, 8);
  },
  book(b, c) {
    glassy(b, c);
    box(b, -.01, .012, 0, .34, .025, .45, { bevel: .008 });
    box(b, -.01, .112, 0, .34, .025, .45, { bevel: .008 });
    box(b, -.165, .062, 0, .045, .125, .45, { bevel: .012 });
    lit(b, '#F7F2FF', .45);
    box(b, .012, .062, 0, .3, .08, .42, { bevel: .006 });
    lit(b, '#FF7FCF', 1);
    box(b, .06, .062, .235, .035, .006, .06, { bevel: 0, rim: false });
    lit(b, c, .9);
    for (const z of [-.12, .12]) box(b, -.19, .062, z, .008, .1, .03, { bevel: 0, rim: false });
  },
  hat(b, c) {
    glassy(b, c);
    b.round(0, 0, .22, 0, .032, 24, { bevel: .01, bottom: true });
    rod(b, [0, .03, 0], [0, .2, 0], .125, { r1: .108, sides: 18, caps: false });
    b.round(0, 0, .108, .18, .205, 18, { bevel: .02 });
    lit(b, '#F4EEFF', .8);
    torus(b, [0, .06, 0], .128, .016, { seg: 24 });
    torus(b, [0, .016, 0], .222, .008, { seg: 28, sides: 4 });
  },
  cup(b, c) {
    glassy(b, c);
    rod(b, [0, .012, 0], [0, .17, 0], .066, { r1: .084, sides: 16, caps: false });
    b.round(0, 0, .066, 0, .014, 16, { bevel: .004, bottom: true });
    lit(b, c, .9);
    torus(b, [0, .17, 0], .084, .011, { seg: 22 });
    torus(b, [.095, .09, 0], .045, .013, { axis: 'z', from: -PI * .6, span: PI * 1.2, seg: 12 });
    lit(b, '#FFB38A', .55);
    disc(b, [0, .14, 0], [0, 1, 0], .072, 16);
  },
  sock(b, c) { // lying flat: the leg, the foot at a right angle to it, a white cuff, heel and toe
    const flat = [PI / 2, 0, 0];
    glassy(b, c, { glow: .28 });
    slab(b, [-.045, .048, 0], [.35, .14, .09], { r: .06, bevel: .03, turn: flat });
    slab(b, [.085, .05, .1], [.14, .34, .094], { r: .07, bevel: .03, turn: flat });
    lit(b, '#F4F0FF', .75);
    slab(b, [-.195, .052, 0], [.075, .158, .104], { r: .02, bevel: .02, turn: flat });
    slab(b, [.085, .053, .236], [.146, .086, .1], { r: .05, bevel: .03, turn: flat });
    disc(b, [.108, .098, -.022], [0, 1, 0], .048, 14);
    glassy(b, c, { glow: .5 });
    for (const x of [-.21, -.18]) box(b, x, .106, 0, .011, .006, .14, { bevel: 0, rim: false });
  },
  glasses(b, c = '#8FF5E1') {
    glassy(b, c, { glow: .7 });
    for (const x of [-.1, .1]) torus(b, [x, .085, 0], .075, .012, { axis: 'z', seg: 20 });
    rod(b, [-.028, .1, 0], [.028, .1, 0], .009, { sides: 5 });
    for (const x of [-.175, .175]) b.tube([[x, .1, 0], [x * 1.04, .09, -.14], [x * 1.05, .04, -.19]], .009, 5);
    lit(b, '#FFFFFF', .9);
    for (const x of [-.1, .1]) box(b, x - .025, .11, 0, .028, .008, .006, { bevel: 0, rim: false });
  },
  clock(b, c = '#E6F4FF') {
    glassy(b, c, { glow: .2 });
    b.push([0, .17, 0], [PI / 2, 0, 0]);
    b.round(0, 0, .15, -.045, .045, 24, { bevel: .014, bottom: true });
    b.pop();
    lit(b, '#F7FBFF', .5);
    disc(b, [0, .17, .047], [0, 0, 1], .118, 24);
    glassy(b, '#20184A', { glow: 0 });
    box(b, 0, .2, .052, .012, .075, .006, { bevel: 0, rim: false });
    box(b, .025, .17, .052, .06, .012, .006, { bevel: 0, rim: false });
    lit(b, c, .9);
    torus(b, [0, .17, .048], .14, .012, { axis: 'z', seg: 28 });
    ball(b, [0, .34, 0], .03, 8);
    for (const x of [-.08, .08]) rod(b, [x, .06, 0], [x * 1.25, 0, 0], .016, { sides: 6 });
  },
  ball(b, c) {
    glassy(b, c, { glow: .3 });
    ball(b, [0, .15, 0], .15, 14);
    lit(b, '#F4F0FF', .7);
    torus(b, [0, .15, 0], .151, .014, { axis: 'z', seg: 30, sides: 4 });
    torus(b, [0, .15, 0], .151, .014, { axis: 'y', seg: 30, sides: 4 });
  },
  bag(b, c) {
    glassy(b, c);
    slab(b, [0, .17, 0], [.42, .32, .19], { r: .1, bevel: .05 });
    slab(b, [0, .27, .005], [.44, .14, .205], { r: .05, bevel: .03 });
    lit(b, c, .9);
    torus(b, [0, .31, 0], .12, .016, { axis: 'z', from: 0, span: PI, seg: 14 });
    ball(b, [0, .22, .108], [.028, .028, .016], 8);
  },
  letter(b) {
    lit(b, '#F4EEFF', .35);
    box(b, 0, .014, 0, .34, .022, .23, { bevel: .006 });
    lit(b, '#C9B4FF', .9);
    b.tube([[-.165, .027, -.11], [0, .027, .015], [.165, .027, -.11]], .005, 4);
    lit(b, '#FF5C7A', .9);
    b.round(0, .02, .032, .02, .04, 12, { bevel: .008 });
  },
  bear(b) {
    const fur = '#D08A5C', cream = '#FFE6C9', ink = '#24140C';
    glassy(b, fur, { glow: .2 });
    ball(b, [0, .25, 0], [.21, .23, .18], 14);
    ball(b, [0, .6, .02], .17, 14);
    for (const s of [-1, 1]) {
      glassy(b, fur, { glow: .2 });
      ball(b, [s * .14, .76, 0], .07, 10);
      b.tube([[s * .15, .38, .03], [s * .25, .28, .09], [s * .3, .2, .13]], [.02, .068, .05], 9);
      b.tube([[s * .1, .1, .06], [s * .18, .07, .2], [s * .2, .07, .3]], [.05, .085, .04], 9);
      glassy(b, cream, { glow: .3 });
      ball(b, [s * .14, .76, .058], [.04, .04, .022], 8);
      ball(b, [s * .2, .075, .335], [.058, .058, .022], 8);
      glassy(b, ink, { glow: 0 });
      ball(b, [s * .065, .64, .175], .022, 8);
      lit(b, '#FFFFFF', 1.2);
      ball(b, [s * .06, .65, .196], .007, 5);
    }
    glassy(b, cream, { glow: .3 });
    ball(b, [0, .23, .16], [.12, .14, .05], 10);
    ball(b, [0, .555, .16], [.085, .068, .065], 10);
    glassy(b, ink, { glow: 0 });
    ball(b, [0, .58, .225], [.03, .023, .022], 8);
  },
};

// ================================================================================================ Tirza
// an old flip phone as big as a beach hut: she sits in the sand up to her hinge, her keys lit on a little dune, lost
// things round her and at her foot the tin she keeps for you. She turns to you from 45 m on. set(flags): how full she
// is, and how many strings are still round the tin
export function phone(m, w) {
  const { kit, stage } = w;
  const turner = node(stage, 'tirza:turn', m.root, [0, land(m, 0, 0), 0]), shake = node(stage, 'tirza:shake', turner);

  // the hinge; the lower half lies back from it, the upper one stands up from it
  const H = [0, 1.42, -.3], A = 52 * PI / 180, L = 6 * PI / 180, LOW = 2.14, UP = 1.92;
  const low = [0, H[1] - Math.sin(A) * LOW / 2, H[2] + Math.cos(A) * LOW / 2];
  const up = [0, H[1] + Math.cos(L) * UP / 2, H[2] - Math.sin(L) * UP / 2];
  // a point of the upper half (x across, y up from its middle, z towards you), in the phone's metres
  const lid = (x, y, z) => [x, up[1] + y * Math.cos(L) + z * Math.sin(L), up[2] - y * Math.sin(L) + z * Math.cos(L)];

  const b = kit.build();
  // ---- the lower half: lilac glass, a darker face plate, the lit keys ----
  b.push(low, [A - PI / 2, 0, 0]);
  dress(b, '#A885F5', { k: .28, glow: .08, power: 1.15, rim: '#E6D8FF' });
  slab(b, [0, 0, 0], [1.62, LOW, .3], { r: .38, bevel: .085, steps: 5 });
  dress(b, '#54409A', { k: .4, glow: .06, power: .55, rim: '#C3ACFF' });
  slab(b, [0, .03, .156], [1.36, 1.86, .02], { r: .24, bevel: .008 });
  const key = (x, y, sx, sy, hex, { glow = .55, k = .6, rim = '#FFFFFF' } = {}) => {
    dress(b, hex, { k, glow, power: .75, rim });
    slab(b, [x, y, .19], [sx, sy, .075], { r: sy * .46, bevel: .028, steps: 3 });
  };
  key(-.45, .8, .34, .11, '#A993EA', { glow: .25 });
  key(.45, .8, .34, .11, '#A993EA', { glow: .25 });
  key(-.47, .6, .3, .18, '#5CF2A5', { glow: .85, k: .45 }); // call her
  key(.47, .6, .3, .18, '#FF5C7A', { glow: .85, k: .45 });  // or not
  dress(b, '#EFE6FF', { k: .55, glow: .75, power: .6 });
  torus(b, [0, .66, .2], .18, .042, { axis: 'z', seg: 30 });
  ball(b, [0, .66, .19], [.088, .088, .05], 14);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { // the numbers, with one to three dots as on an old phone
    const x = (c - 1) * .43, y = .34 - r * .25, n = (r * 3 + c) % 3 + 1;
    key(x, y, .34, .18, '#C9B4FF', { glow: .5 });
    dress(b, '#1C1436', { k: 1, glow: 0, power: 0 });
    for (let d = 0; d < n; d++) b.box(x + (d - (n - 1) / 2) * .07, y, .231, .034, .05, .012, { bevel: 0, rim: false });
  }
  lit(b, '#E6D8FF', .9);
  for (const x of [-.1, 0, .1]) ball(b, [x, -.86, .165], [.02, .02, .012], 6); // where she speaks from
  b.pop();

  // ---- the hinge: a barrel with rings of light ----
  dress(b, '#6E55C8', { k: .4, glow: .12, power: 1, rim: '#E6D8FF' });
  rod(b, [-.88, H[1], H[2]], [.88, H[1], H[2]], .168, { sides: 18 });
  lit(b, '#F1EAFF', .9);
  for (const x of [-.8, .8]) torus(b, [x, H[1], H[2]], .173, .022, { axis: 'x', seg: 24 });
  for (const x of [-.3, .3]) torus(b, [x, H[1], H[2]], .17, .012, { axis: 'x', seg: 24 });

  // ---- the upper half: the frame of her screen, where she hears, her eye, her feeler ----
  b.push(up, [-L, 0, 0]);
  dress(b, '#BA9DFF', { k: .28, glow: .08, power: 1.2, rim: '#F2ECFF' });
  slab(b, [0, 0, 0], [1.62, UP, .26], { r: .38, bevel: .085, steps: 5 });
  dress(b, '#1A1236', { k: .9, glow: 0, power: .75, rim: '#C9A2FF' });
  slab(b, [0, -.08, .13], [1.38, 1.18, .035], { r: .1, bevel: .012 });
  dress(b, '#0C0818', { k: 1, glow: 0, power: .95, rim: '#D9C8FF' });
  for (let i = 0; i < 3; i++) box(b, 0, .66 + i * .085, .133, .44 - i * .1, .036, .024, { bevel: .008 });
  dress(b, '#0C0818', { k: 1, glow: 0, power: 0 });
  ball(b, [.45, .72, .128], [.056, .056, .03], 12);
  lit(b, '#C9A2FF', 1);
  torus(b, [.45, .72, .136], .068, .012, { axis: 'z', seg: 22, sides: 5 });
  lit(b, '#FFFFFF', 1.4);
  ball(b, [.432, .742, .158], [.014, .014, .008], 6);
  dress(b, '#8E6BE0', { k: .42, glow: .2, power: .8, rim: '#E6D8FF' });
  rod(b, [.54, .9, -.03], [.63, 1.38, -.05], .058, { r1: .036 });
  lit(b, '#E6D8FF', .8);
  for (const k of [.25, .5, .75]) torus(b, [.54 + .09 * k, .9 + .48 * k, -.03 - .02 * k], .058 - .02 * k, .008, { seg: 14, sides: 4 });
  lit(b, '#F5F0FF', 1.3);
  ball(b, [.64, 1.45, -.052], .085, 12);
  dress(b, '#C9A2FF', { k: .45, glow: .35, power: 1 });
  for (const [y, h] of [[.34, .2], [.04, .32]]) box(b, -.83, y, -.02, .06, h, .12, { bevel: .025 });
  torus(b, [-.86, .6, .03], .062, .018, { axis: 'z', seg: 18 }); // the loop for her charm
  b.pop();
  const body = b.done('machine:phone', { parent: shake, cast: false });

  // ---- her display ----
  const glass = sign(stage, 384, 320);
  const corners = [lid(-.62, -.59, .1495), lid(.62, -.59, .1495), lid(.62, .43, .1495), lid(-.62, .43, .1495)];
  const screen = kit.picture('machine:display', [{ p: corners, n: [0, Math.sin(L), Math.cos(L)] }], glass.texture, // view/moti.js
    { level: 1.25, parent: shake });                                                             // finds it by this name, for his glow
  function paint(percent) {
    glass.draw(g => {
      const W = 384, H = 320;
      if (percent == null) { // dark: her light has gone out
        g.fillStyle = '#05040C';
        g.fillRect(0, 0, W, H);
        g.fillStyle = 'rgba(190, 176, 255, .08)';
        g.beginPath();
        g.moveTo(40, 0); g.lineTo(150, 0); g.lineTo(40, H); g.lineTo(0, H); g.lineTo(0, 90);
        g.fill();
        // and the last thing on it, faintly (the card says it: 1 CALL)
        write(g, SAY.oneCall, W / 2, H / 2 + 20, { size: 62, weight: 700, colour: 'rgba(214, 200, 255, .5)', align: 'center', most: W - 40 });
        return;
      }
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#17103A');
      sky.addColorStop(1, '#2C2064');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(214, 200, 255, .16)'; // the dots of an old screen
      for (let x = 14; x < W; x += 24) for (let y = 74; y < 210; y += 24) g.fillRect(x, y, 3, 3);
      g.fillStyle = '#DCCBFF';
      for (let i = 0; i < 4; i++) g.fillRect(22 + i * 18, 50 - i * 9, 11, 10 + i * 9);
      g.strokeStyle = '#DCCBFF';
      g.lineWidth = 4;
      g.strokeRect(286, 22, 70, 40);
      g.beginPath();
      g.moveTo(286, 22); g.lineTo(321, 46); g.lineTo(356, 22);
      g.stroke();
      const tone = percent <= 10 ? '#FF6B7D' : percent <= 35 ? '#FF9F6B' : '#7CF2A0';
      g.lineWidth = 10;
      g.strokeStyle = '#EFE6FF';
      g.beginPath();
      g.roundRect(70, 88, 222, 104, 16);
      g.stroke();
      g.fillStyle = '#EFE6FF';
      g.fillRect(298, 118, 20, 44);
      g.fillStyle = tone;
      g.fillRect(84, 102, Math.max(12, 194 * percent / 100), 76);
      write(g, SAY.battery.replace('{n}', percent), W / 2, 258, { size: 50, weight: 700, colour: percent <= 10 ? '#FFC2C8' : '#EFE6FF', align: 'center', most: W - 28 });
      g.fillStyle = 'rgba(239, 230, 255, .4)';
      g.fillRect(30, 292, 90, 7);
      g.fillRect(W - 120, 292, 90, 7);
    });
  }

  // ---- a charm on a string, at her ear ----
  const charm = node(stage, 'tirza:charm', shake, lid(-.9, .56, .04));
  const c = kit.build();
  lit(c, '#E6D8FF', .5);
  rod(c, [0, 0, 0], [0, -.48, 0], .011, { sides: 5, caps: false });
  dress(c, '#FF8FD8', { k: .5, glow: .8, power: 0 });
  ball(c, [-.056, -.54, 0], .072, 12);
  ball(c, [.056, -.54, 0], .072, 12);
  rod(c, [0, -.555, 0], [0, -.69, 0], .112, { r1: .004, sides: 14, caps: false });
  lit(c, '#FFFFFF', 1.6);
  ball(c, [-.075, -.515, .065], .017, 6);
  c.done('machine:charm', { parent: charm, cast: false });

  // ---- lines that show she is ringing, for who has the sound off ----
  const n = kit.build();
  lit(n, '#F4EEFF', 2.2);
  for (const s of [-1, 1]) for (const [r, x] of [[.2, .98], [.34, 1.1]]) torus(n, lid(s * x, .3, .06), r, .028, { axis: 'z', from: s > 0 ? -.8 : PI - .8, span: 1.6, seg: 12 });
  const notes = n.done('machine:notes', { parent: shake, cast: false });
  notes.setEnabled(false);
  const lamps = kit.lights('tirza lamps', [spot(lid(-.53, .6, .16), .03, '#7CF2A0', 1, .7), spot(lid(.64, 1.45, .04), .045, '#E6D8FF', 1, .9)], { parent: shake });

  // ---- the sand she sits in: the beach, heaped up to her hinge under her keys, in the beach's own colours. It turns with her
  const under = z => .72 - 1.28 * z; // just below the keys, which lie back from the hinge
  const dune = (x, z) => {
    const w = Math.abs(x), across = 1 - sm(.55, 2.05, w), along = z < -.36 ? sm(-2.4, -.36, z) : 1 - sm(-.36, 1.3, z);
    const lip = .15 * (1 - sm(.6, 1.25, w)) * Math.exp(-(((z - 1.04) / .16) ** 2)); // what her lower end has pushed up
    return Math.min(1.12 * across * along, Math.max(0, under(z)) + 1.2 * sm(.82, 1.5, w)) + lip;
  };
  // its skirt goes deep, for the beach slopes by half a metre under her and she turns: and it is lit as if it did not
  const sunk = (x, z) => { const h = dune(x, z); return h - .55 * (1 - sm(0, .42, h)); };
  const d = kit.build(), pale = random(5);
  dress(d, '#A89F86', { k: 1, glow: 0, power: 0 });
  const NX = 34, NZ = 38, X = i => -2.15 + 4.3 * i / NX, Z = j => -2.45 + 3.8 * j / NZ;
  const points = [];
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const x = X(i), z = Z(j), e = .05, [wx, wz] = inWorld(m, x, z), k = Math.hypot(wx, wz - 24) * 4.6 + 2.2 * Math.sin(wx * 1.3) + 1.6 * Math.sin(wz * 2.1 + wx);
    const slope = [(dune(x - e, z) - dune(x + e, z)) / (2 * e), 1, (dune(x, z - e) - dune(x, z + e)) / (2 * e)];
    points.push({
      p: [x, sunk(x, z), z], n: unit([slope[0] + .2 * (pale() - .5), 1, slope[2] + .2 * (pale() - .5)]), // grainy, not glossy
      tone: 1 + .1 * Math.cos(k + .6 * Math.sin(k)) + .2 * (pale() - .5), // ripples and grain, as on the beach
    });
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, q = [points[a], points[a + 1], points[a + NX + 2], points[a + NX + 1]];
    d.quad(q[0].p, q[1].p, q[2].p, q[3].p, { rim: false, n: q.map(v => v.n), shades: q.map(v => v.tone) });
  }
  dress(d, '#DFF7EC', { k: .8, glow: .35, power: 0 }); // the tide marks of the beach go round it
  for (const level of [.3, .62, .94]) {
    let far = .5;
    while (far < 2.05 && dune(far, -.36) >= level) far += .01;
    const edge = (x, a, z1) => { let lo = a, hi = z1; for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if ((dune(x, mid) >= level) === (dune(x, lo) >= level)) lo = mid; else hi = mid; } return (lo + hi) / 2; };
    const xs = Array.from({ length: 29 }, (_, i) => -far + 2 * far * i / 28), full = x => dune(x, -.36) >= level;
    const loop = [...xs.map(x => [x, level + .01, full(x) ? edge(x, -2.4, -.36) : -.36]), ...xs.map(x => [x, level + .01, full(x) ? edge(x, -.36, .9) : -.36]).reverse()]
      .filter((v, i, all) => !i || Math.hypot(v[0] - all[i - 1][0], v[2] - all[i - 1][2]) > .004);
    if (Math.hypot(loop[0][0] - loop.at(-1)[0], loop[0][2] - loop.at(-1)[2]) > .004) loop.push(loop[0]);
    d.tube(loop, .009, 4);
  }
  d.done('machine:dune', { parent: turner, cast: false });
  const rnd = random(31), grains = [];
  while (grains.length < 44) {
    const x = (rnd() - .5) * 3, z = -1.9 + rnd() * 2.4, h = dune(x, z);
    if (h > .08) grains.push(spot([x, h + .012, z], .005 + rnd() * .007, rnd() < .25 ? '#C9A2FF' : '#F6FFF9', .7, .2));
  }
  kit.lights('tirza grains', grains, { parent: turner });

  // ---- lost things round her, each in its own colour: they lie where they fell, and do not turn ----
  const j = kit.build(), sparkle = [], jitter = random(77);
  const lie = (kind, x, z, turn, hex, tip = 0, size = 1) => {
    const y = land(m, x, z) - .015;
    j.push([x, y, z], [tip, turn, jitter() * .24 - .12], size);
    JUNK[kind](j, hex);
    j.pop();
    sparkle.push(spot([x + .1, y + .46 * size, z + .05], .016, hex === undefined ? '#E6F4FF' : hex, 1, .7));
  };
  lie('boot', 1.8, .92, -.7, '#FF9F6B', 0, 1.25);
  lie('key', 1.5, 2.02, .9, '#DDE8FF', 0, 1.35);
  lie('book', -1.72, 1.05, .5, '#5FA8FF', .15, 1.3);
  lie('cup', -1.08, 1.68, 1.1, '#E6F4FF', 0, 1.3);
  lie('hat', -2.2, -.1, 0, '#FF6B6B', .3, 1.3);
  lie('sock', 2.14, -.35, 2.4, '#5CF2A5', 0, 1.4);
  lie('letter', .32, 2.02, -.4, undefined, 0, 1.35);
  lie('glasses', -.36, 1.86, .2, '#8FF5E1', -.3, 1.35);
  lie('umbrella', -1.95, -1.2, .4, '#FF7FCF', 1.2, 1.2);
  lie('ball', 1.7, -1.35, 0, '#B27BFF', 0, 1.1);
  const lost = j.done('machine:lost', { parent: m.root, cast: false });
  const glints = kit.lights('tirza glints', sparkle, { parent: m.root });
  shade(m, kit, 'tirza shade', 5, 4.6, -.1);

  // ---- the tin she keeps for you, at her foot: a string for each errand. The last one off, it stands open ----
  const TIN = [.9, 1.4], tin = node(stage, 'tirza:tin', turner, [TIN[0], 0, TIN[1]]);
  tin.rotation.y = .22;
  const tn = kit.build();
  dress(tn, '#7E93C8', { k: .5, glow: .1, power: 1.2, rim: '#E6F0FF' });
  slab(tn, [0, .13, 0], [.66, .26, .42], { r: .05, bevel: .03 });
  dress(tn, '#1B1240', { k: 1, glow: 0, power: 0 });
  box(tn, 0, .262, 0, .58, .008, .34, { bevel: 0, rim: false }); // its inside, seen when the lid is up
  lit(tn, '#F4F0FF', .8);
  slab(tn, [-.04, .28, .01], [.36, .26, .016], { r: .01, bevel: .004, turn: [-PI / 2 + .12, .2, 0] }); // the rest of your note
  tn.done('machine:tin', { parent: tin, cast: false });
  const tinLid = node(stage, 'tirza:lid', tin, [0, .27, -.21]), tl = kit.build(); // hinged at the back
  dress(tl, '#93A7D8', { k: .5, glow: .12, power: 1.2, rim: '#F4F8FF' });
  box(tl, 0, .035, .21, .7, .07, .46, { bevel: .022 });
  lit(tl, '#F4F0FF', .75);
  box(tl, 0, .072, .21, .42, .006, .24, { bevel: 0, rim: false }); // your name, in your own handwriting
  dress(tl, '#2B1F5C', { k: 1, glow: 0, power: 0 });
  for (const [z, w, lift] of [[.16, .3, 0], [.25, .22, 2.1]]) {
    tl.tube(Array.from({ length: 15 }, (_, i) => [-w / 2 + w * i / 14, .08, z + .022 * Math.sin(i * 1.9 + lift) * Math.cos(i * .7)]), .007, 4);
  }
  tl.done('machine:tinlid', { parent: tinLid, cast: false });
  const strings = [-.25, 0, .25].map((x, i) => {
    const sb = kit.build();
    lit(sb, '#FF8FB0', .85);
    sb.tube([[x, .004, .24], [x, .352, .24], [x, .356, -.24], [x, .004, -.24]], .015, 5);
    for (const side of [-1, 1]) torus(sb, [x + side * .042, .372, .02 * (i - 1)], .038, .013, { seg: 14, sides: 5 }); // the knot
    ball(sb, [x, .378, .02 * (i - 1)], .028, 8);
    return sb.done('machine:knot', { parent: tin, cast: false });
  });
  const fifteen = kit.lights('tirza fifteen', Array.from({ length: 15 }, (_, i) => spot(
    [-.2 + (i % 5) * .1 + .02 * Math.sin(i * 3), .34 + .1 * ((i * 7) % 5) / 5, -.08 + Math.floor(i / 5) * .08], .02, '#FFF3DC', 1.3, .8)), { parent: tin });

  // ---- an umbrella over her, when her light has gone out: planted beside her, its cloth above the screen ----
  const u = kit.build();
  const foot = [1.7, land(m, 1.7, -.6) - .1, -.6], top = [.72, 4.62, -.32]; // the pole clears her, however she turns
  lit(u, '#C9A2FF', .45);
  rod(u, foot, top, .042, { sides: 8 });
  u.push(top, [.2, 0, .12]);
  const gore = (i, t, k) => { // one of eight cloths, from the tip down to the rim, which sags between the ribs
    const a = (i + k / 2) / 8 * TAU, sag = k === 1 && t === 1, r = 1.7 * t * (sag ? .95 : 1);
    return [r * Math.cos(a), -.42 + .52 * (1 - t * t) + (sag ? .09 : 0), r * Math.sin(a)];
  };
  for (let i = 0; i < 8; i++) {
    dress(u, i % 2 ? '#C9A2FF' : '#F2ECFF', { k: i % 2 ? .42 : .34, glow: .1, power: 0 });
    for (const [t0, t1] of [[0, .55], [.55, 1]]) for (let k = 0; k < 2; k++) {
      const a = (i + (k + .5) / 2) / 8 * TAU, n = unit([.5 * Math.cos(a), 1, .5 * Math.sin(a)]);
      u.quad(gore(i, t0, k), gore(i, t1, k), gore(i, t1, k + 1), gore(i, t0, k + 1), { rim: false, n });
    }
    lit(u, '#F4EEFF', .9);
    u.tube([0, .55, 1].map(t => gore(i, t, 0)), .014, 4);
    u.tube([0, 1, 2].map(k => gore(i, 1, k)), .014, 4);
    ball(u, gore(i, 1, 0), .045, 6);
  }
  lit(u, '#F4EEFF', 1);
  rod(u, [0, .08, 0], [0, .28, 0], .045, { r1: .008 });
  u.pop();
  const brolly = u.done('machine:brolly', { parent: m.root, cast: false });
  brolly.setEnabled(false);

  // ---- what she shows, and how she moves ----
  let flags = {}, newer = false, painted, rang = -99, next = 0, clock = 0, gain = 0, led = '', reunited = null, warm = 0;
  let untied = 3, stood = null; // the fewest strings a card has shown; the turn the tin was last put down at
  // strings on the tin: one comes off with each card, and stays off
  const tied = (calm, dt) => {
    const card = stage.now.card;
    untied = Math.min(untied, card === 'tirKnot' ? 2 : card === 'tirRing' ? 1 : card === 'tirBatt' ? 0 : 3);
    const knots = Math.min(untied, flags.tinOpen ? 0 : flags.partGo ? 1 : flags.tellGo ? 2 : 3);
    strings.forEach((one, i) => one.setEnabled(i < knots));
    const open = knots ? 0 : -1.9;
    tinLid.rotation.x = calm ? open : tinLid.rotation.x + (open - tinLid.rotation.x) * (1 - Math.exp(-5 * dt));
    fifteen.mesh.setEnabled(!knots && !flags.tinOpen);
    const turn = turner.rotation.y;
    if (turn !== stood) { // it lies on the sand, wherever she has turned to
      stood = turn;
      const c = Math.cos(turn), sn = Math.sin(turn);
      tin.position.y = land(m, TIN[0] * c + TIN[1] * sn, TIN[1] * c - TIN[0] * sn) - .02;
    }
  };
  const percent = () => {
    if (flags.faked) return null;
    if ((newer || flags.tinOpen) && flags.wiped) return 100;
    if ((newer || flags.tinOpen) && flags.battReal) return 61;
    if ((newer || flags.tinOpen) && flags.battLight) return 29;
    return flags.did_tell ? 3 : 4;
  };
  const show = () => { const p = percent(); if (p !== painted) paint((painted = p)); m.percent = p; };
  return {
    set(next_) {
      flags = next_;
      if (!(flags.battReal || flags.battLight || flags.battFake || flags.wiped)) newer = false; // a game begun again
      if (!(flags.heapGo || flags.tellGo || flags.partGo || flags.tinOpen)) untied = 3;
      if (reunited === false && flags.reunited) warm = 60; // Moti is talking to her: her screen glows
      reunited = Boolean(flags.reunited);
      m.quiet = Boolean(flags.faked || flags.ringLost);
      brolly.setEnabled(Boolean(flags.faked));
      show();
    },
    anim({ s, t, dt, calm, far, near, held, carded }) {
      if (stage.now.card === 'tirBatt') newer = true; // the new battery shows from this card on
      show();
      // she turns to you, slowly
      const want = Math.hypot(s.x - m.x, s.z - m.z) < TURN_FROM ? towards(m, s) : 0;
      turner.rotation.y = calm ? want : turned(turner.rotation.y, want, dt);
      tied(calm, dt);
      // and rings
      clock += dt;
      const ringable = !m.quiet && near < EARSHOT && !carded && !held;
      if (ringable && clock >= next) {
        rang = clock;
        next = clock + RING_EVERY;
        if (!calm) ring(m.x, m.z, 9, m.time);
      }
      const p = (clock - rang) / RING_LONG, ringing = ringable && p < 1;
      const sway = ringing && !calm ? Math.sin(PI * p) : 0;
      shake.rotation.z = .028 * sway * Math.sin(clock * 52);
      shake.position.x = .022 * sway * Math.sin(clock * 47);
      charm.rotation.z = .5 * sway * Math.sin(clock * 21) + (calm ? 0 : .07 * Math.sin(t * 1.3));
      notes.setEnabled(ringing && (calm || (clock * 5) % 1 < .65));
      // the little light by her screen: red and blinking when she is nearly empty
      const pc = percent(), on = pc != null && (pc > 10 || calm || (clock * 1.6) % 1 < .55);
      const tone = pc == null || !on ? '' : pc <= 10 ? '#FF5C7A' : pc <= 35 ? '#FF9F6B' : '#7CF2A0';
      if (tone !== led) { led = tone; lamps.set(0, ...spot(lid(-.53, .6, .16), tone ? .032 : 0, tone || '#000000', 1.4, .7)); }
      // Moti's light on her screen
      warm = Math.max(0, warm - dt);
      const g = 1.25 + (warm > 0 ? .55 + (calm ? 0 : .15 * Math.sin(t * 3)) : 0);
      if (Math.abs(g - gain) > .02) { gain = g; screen.material.setFloat('uGain', g); }
      lost.setEnabled(far < 90);
      glints.mesh.setEnabled(far < 90);
      charm.setEnabled(far < 70);
      tin.setEnabled(far < 70);
    },
  };
}

// ================================================================================================ the heap
// forty lost things of coloured glass in a socket in the ground. When they are gone home, a stick is left if you made
// that the rule. machines.js calls stands(here, stick, going), leave() and anim(), which says true while they fly
export function heap(m, w) {
  const { kit, stage } = w, rnd = random(4242);
  let top = -Infinity, low = Infinity;
  for (const x of [-1.8, 0, 1.8]) for (const z of [-1.8, 0, 1.8]) { const g = land(m, x, z); top = Math.max(top, g); low = Math.min(low, g); }
  top += .03;

  // ---- the socket: a plate with cut corners, rows of copper contacts round it, a lit line inside ----
  const s = kit.build(), S = 1.8, N = .36;
  dress(s, '#14324C', { k: .7, glow: .02, power: .95, rim: '#C9A2FF' });
  s.sheet([[-S + N, -S], [S - N, -S], [S, -S + N], [S, S - N], [S - N, S], [-S + N, S], [-S, S - N], [-S, -S + N]], low - .35, top, { bevel: .06 });
  dress(s, '#B8735A', { k: .5, glow: .06, power: .5 });
  for (let i = -4; i <= 4; i++) {
    for (const side of [-1, 1]) {
      box(s, i * .3, top - .02, side * (S + .1), .15, .035, .28, { bevel: .01 });
      box(s, side * (S + .1), top - .02, i * .3, .28, .035, .15, { bevel: .01 });
    }
  }
  lit(s, '#C9A2FF', .65);
  const R = S - .3;
  for (const side of [-1, 1]) {
    box(s, 0, top + .004, side * R, 2 * R - .5, .008, .028, { bevel: 0, rim: false });
    box(s, side * R, top + .004, 0, .028, .008, 2 * R - .5, { bevel: 0, rim: false });
    for (const other of [-1, 1]) { s.tube([[side * R, top + .006, other * (R - .25)], [side * (R - .25), top + .006, other * R]], .014, 4); disc(s, [side * (R - .1), top + .007, other * (R - .1)], [0, 1, 0], .05, 10); }
  }
  const socket = s.done('machine:socket', { parent: m.root, cast: false });

  // ---- the forty ----
  const holder = node(stage, 'heap:pile', m.root, [0, top, 0]);
  const b = kit.build(), sparkle = [];
  dress(b, '#332466', { k: .8, glow: .1, power: 0 });
  ball(b, [0, -.02, -.05], [1.16, .5, 1.06], 18); // what you do not see: the bulk of it. The things lie all over it
  const bulk = (x, z) => -.02 + .5 * Math.sqrt(Math.max(0, 1 - (x / 1.16) ** 2 - ((z + .05) / 1.06) ** 2));
  const kinds = ['bag', 'bag', 'boot', 'boot', 'boot', 'boot', 'boot', 'book', 'book', 'book', 'book', 'book', 'book', 'ball', 'ball', 'clock',
    'boot', 'boot', 'boot', 'book', 'book', 'umbrella', 'umbrella', 'umbrella', 'umbrella', 'umbrella', 'hat', 'hat', 'hat', 'cup', 'cup', 'sock',
    'sock', 'glasses', 'letter', 'key', 'key', 'key', 'key']; // 39, and the bear: forty
  kinds.forEach((kind, i) => {
    const u = (i + .6) / kinds.length, r = 1.14 * Math.sqrt(u), a = i * 2.39996 + .7;
    const x = r * Math.cos(a), z = r * Math.sin(a) * .92, lean = .6 * u + .15, upright = kind === 'umbrella' ? (i % 2 ? .5 : -.5) : 0;
    const at = [x, bulk(x, z) + .03 + rnd() * .1, z];
    b.push(at, [Math.sin(a) * lean + (rnd() - .5) * .5, rnd() * TAU, -Math.cos(a) * lean + upright + (rnd() - .5) * .5], 1.1);
    JUNK[kind](b, HUES[(i * 5 + 3) % HUES.length]);
    b.pop();
    if (i % 3 === 0) sparkle.push(spot([at[0] * 1.06, at[1] + .36, at[2] * 1.06], .016, HUES[(i * 5 + 3) % HUES.length], 1, .7));
  });
  b.push([.02, .54, .12], [-.1, -.15, .06], 1.15);
  JUNK.bear(b);
  b.pop();
  for (const [x, z, turn] of [[1.14, .84, -.6], [-1.27, .62, 1.3], [.5, -1.22, 2.4], [-.34, 1.3, .2], [1.08, -.62, 4]]) { // some rolled off
    b.push([x, .01, z], [0, turn, 0]);
    JUNK[x > .9 ? 'key' : z > 1 ? 'book' : 'boot'](b, HUES[Math.floor(rnd() * HUES.length)]);
    b.pop();
  }
  b.done('machine:heap', { parent: holder, cast: false });
  const glints = kit.lights('heap glints', sparkle, { parent: holder });

  // ---- the stick with its board ----
  const stick = node(stage, 'heap:stick', m.root, [0, top, 0]);
  const k = kit.build();
  dress(k, '#8E6BE0', { k: .42, glow: .28, power: 1, rim: '#E6D8FF' });
  rod(k, [0, 0, 0], [-.02, 1.2, 0], .058, { r1: .045, sides: 10 });
  k.round(0, 0, .2, 0, .09, 12, { bevel: .025 });
  dress(k, '#2B1F5C', { k: .85, glow: .08, power: 1.3, rim: '#C9A2FF' });
  slab(k, [-.02, 1.3, .02], [1.1, .52, .09], { r: .08, bevel: .022, turn: [0, 0, -.05] });
  lit(k, '#E6D8FF', 1);
  for (const x of [-.44, .4]) ball(k, [x, 1.14, .07], [.028, .028, .016], 8);
  k.done('machine:stick', { parent: stick, cast: false });
  const board = sign(stage, 512, 440);
  board.draw(g => { // two faces, the front above the back: she is to your right from one and to your left from the other
    for (const y0 of [0, 220]) {
      g.save();
      g.translate(0, y0);
      g.fillStyle = '#1B1240';
      g.fillRect(0, 0, 512, 220);
      g.strokeStyle = 'rgba(201, 162, 255, .5)';
      g.lineWidth = 4;
      g.strokeRect(14, 14, 484, 192);
      write(g, SAY.askTirza, 256, 104, { size: 86, weight: 700, colour: '#F4EEFF', align: 'center', most: 460 });
      g.fillStyle = '#C9A2FF';
      if (y0) { g.translate(512, 0); g.scale(-1, 1); }
      g.beginPath(); // the way to her
      g.moveTo(150, 142); g.lineTo(316, 142); g.lineTo(316, 124); g.lineTo(380, 160); g.lineTo(316, 196); g.lineTo(316, 178); g.lineTo(150, 178);
      g.fill();
      g.restore();
    }
  });
  const c = Math.cos(-.05), sn = Math.sin(-.05), corner = (x, y, z) => [-.02 + x * c - y * sn, 1.3 + x * sn + y * c, z];
  kit.picture('machine:board', [
    { p: [corner(-.52, -.235, .067), corner(.52, -.235, .067), corner(.52, .235, .067), corner(-.52, .235, .067)], n: [0, 0, 1], uv: [[0, .5], [1, .5], [1, 1], [0, 1]] },
    { p: [corner(.52, -.235, -.027), corner(-.52, -.235, -.027), corner(-.52, .235, -.027), corner(.52, .235, -.027)], n: [0, 0, -1], uv: [[0, 0], [1, 0], [1, .5], [0, .5]] },
  ], board.texture, { level: 1.25, parent: stick });
  stick.setEnabled(false);
  stick.rotation.y = -m.facing; // it faces south, so that the arrows point east from the front and from the back

  // a burst of light as they go
  const burst = kit.lights('heap burst', Array.from({ length: 30 }, () => spot([0, top + .6, 0], 0, '#E9D8FF')), { parent: m.root });
  burst.mesh.setEnabled(false);
  let went = 0, flying = 0;
  return {
    stick,
    leave() { went = .001; flying = .001; burst.mesh.setEnabled(true); },
    stands(here, stickToo, going) {
      holder.setEnabled(here || going);
      stick.setEnabled(stickToo);
      socket.setEnabled(here || stickToo || going);
      if (here) {
        went = 0;
        socket.position.y = 0;
        holder.position.y = top;
        holder.rotation.y = 0;
        holder.scaling.setAll(1);
      }
    },
    anim({ dt, calm }) {
      if (flying) {
        flying = calm ? 99 : flying + dt;
        const out = 1.6 * (1 - Math.exp(-5 * flying)), k2 = Math.max(0, 1 - flying / 1.1);
        for (let i = 0; i < 30; i++) {
          const up = 1 - 2 * (i + .5) / 30, r = Math.sqrt(1 - up * up), a = i * 2.39996;
          burst.set(i, ...spot([out * r * Math.cos(a), top + .6 + out * up * .8 + 1.2 * flying, out * r * Math.sin(a)], .05 * k2, HUES[i % HUES.length], 1.3, .8));
        }
        if (flying > 1.1) { flying = 0; burst.mesh.setEnabled(false); }
      }
      if (!went) return Boolean(flying);
      went = calm ? 1 : Math.min(1, went + dt / 1.3);
      const q = went * went;
      holder.setEnabled(went < 1);
      holder.position.y = top + 3.2 * q;
      holder.rotation.y = 4 * q;
      holder.scaling.setAll(Math.max(.02, 1 - q));
      if (!stick.isEnabled()) { // no rule, no stick: the socket goes down after them
        socket.position.y = -.5 * sm(.55, 1, went);
        socket.setEnabled(went < 1);
      }
      if (went >= 1) went = 0;
      return went > 0 || Boolean(flying);
    },
  };
}

// ================================================================================================ the man with stories
// no body: a portrait screen in a hat on a folding chair, whose smile never moves. The teapot pours by itself. When he
// has your story the screen goes dark, the chair folds up and walks off on its own legs. machines.js calls sits(),
// leave() and anim(), which says false once he is gone
export function teller(m, w) {
  const { kit, stage } = w;
  const base = land(m, 0, 0), SEAT = .48, CORAL = '#FF8A5C';

  // ---- a round rug of glass, with its foot, and his book on it ----
  const r = kit.build();
  dress(r, '#7A2E4E', { k: .45, glow: .03, power: .8, rim: CORAL });
  r.round(0, 0, 1.32, base - .35, base + .025, 44, { bevel: .02 });
  dress(r, '#B24A5C', { k: .3, glow: .04, power: .5, rim: '#FFC2A6' });
  r.round(0, 0, 1.08, base, base + .032, 40, { bevel: .01 });
  dress(r, '#3E1E46', { k: .55, glow: .02, power: .4, rim: CORAL });
  r.round(0, 0, .9, base, base + .039, 40, { bevel: .006 });
  lit(r, '#FFB59A', .5);
  for (let i = 0; i < 16; i++) { // a border of little diamonds
    const a = i / 16 * TAU, x = Math.cos(a) * 1.2, z = Math.sin(a) * 1.2;
    r.at(x, base + .03, z, -a);
    r.quad([-.06, 0, 0], [0, 0, -.035], [.06, 0, 0], [0, 0, .035], { rim: false, n: [0, 1, 0] });
    r.here();
  }
  r.push([.72, base + .04, .22], [0, -.5, 0]);
  JUNK.book(r, '#5FA8FF');
  r.pop();
  r.done('machine:rug', { parent: m.root, cast: false });

  // ---- the folding chair ----
  const chair = node(stage, 'teller:chair', m.root, [0, base + .04, -.3]);
  const seat = node(stage, 'teller:seat', chair, [0, SEAT, 0]);
  const sb = kit.build();
  dress(sb, CORAL, { k: .28, glow: .1, power: 1 });
  box(sb, 0, 0, 0, .66, .07, .5, { bevel: .025 });
  dress(sb, '#FFC2A6', { k: .25, glow: .2, power: .4 });
  for (const z of [-.12, 0, .12]) box(sb, 0, .042, z, .52, .012, .05, { bevel: .004 });
  sb.done('machine:seat', { parent: seat, cast: false });
  // its legs are two frames, crossed as those of a folding chair: they fold, and it walks on them
  const LEG = Math.hypot(.4, SEAT), LEAN = Math.atan2(.4, SEAT);
  const legs = [[.2, 1, 0], [-.2, -1, PI]].map(([z, dir, step]) => {
    const hip = node(stage, 'teller:leg', chair, [0, SEAT - .02, z]);
    const l = kit.build();
    dress(l, CORAL, { k: .32, glow: .2, power: 1 });
    for (const x of [-.3, .3]) {
      rod(l, [x, 0, 0], [x, -LEG, 0], .026, { r1: .022, sides: 7 });
      ball(l, [x, 0, 0], .034, 8);
    }
    rod(l, [-.3, -LEG * .74, 0], [.3, -LEG * .74, 0], .018, { sides: 6, caps: false });
    lit(l, '#FFC2A6', .8);
    for (const x of [-.3, .3]) ball(l, [x, -LEG, .012], [.045, .028, .058], 8);
    l.done('machine:leg', { parent: hip, cast: false });
    hip.rotation.x = dir * LEAN;
    return { hip, z, dir, step };
  });

  // ---- what sits on it: his screen, in a hat ----
  const him = node(stage, 'teller:him', chair, [0, SEAT + .045, -.09]);
  him.rotation.x = -.08;
  const hb = kit.build();
  hb.push([0, -.045, -.14], [-.05, 0, 0]); // the back of the chair, which leans as he does
  dress(hb, CORAL, { k: .3, glow: .12, power: 1 });
  for (const x of [-.36, .36]) { rod(hb, [x, 0, 0], [x, .78, 0], .028, { sides: 8 }); ball(hb, [x, .8, 0], .045, 8); }
  box(hb, 0, .62, -.02, .72, .16, .045, { bevel: .018 });
  hb.pop();
  dress(hb, '#C4565A', { k: .24, glow: .08, power: 1.2, rim: '#FFC2A6' });
  slab(hb, [0, .42, 0], [.68, .82, .11], { r: .09, bevel: .035 });
  dress(hb, '#1C0E18', { k: 1, glow: 0, power: .6, rim: CORAL });
  slab(hb, [0, .42, .052], [.6, .74, .016], { r: .05, bevel: .006 });
  dress(hb, CORAL, { k: .35, glow: .2, power: 1 });
  box(hb, 0, .015, -.02, .3, .05, .12, { bevel: .015 }); // it stands on a little foot
  // the hat: a wide brim, a round crown, a band
  hb.push([0, .83, -.01], [-.04, 0, .1]);
  dress(hb, '#33203C', { k: .8, glow: .03, power: 1.3, rim: CORAL });
  hb.round(0, 0, .36, 0, .035, 30, { bevel: .012, bottom: true });
  rod(hb, [0, .03, 0], [0, .22, 0], .215, { r1: .18, sides: 22, caps: false });
  hb.round(0, 0, .182, .2, .245, 22, { bevel: .035 });
  lit(hb, CORAL, .9);
  torus(hb, [0, .075, 0], .214, .02, { seg: 30 });
  lit(hb, '#FFC2A6', 1.2);
  ball(hb, [.1, .085, .192], [.026, .026, .014], 8);
  hb.pop();
  hb.done('machine:head', { parent: him, cast: false });
  const canvas = sign(stage, 256, 312);
  const face = kit.picture('machine:portrait', [{ p: [[-.27, .09, .062], [.27, .09, .062], [.27, .75, .062], [-.27, .75, .062]] }], canvas.texture, { level: 1.3, parent: him });
  // eyes, cheeks and a smile that never moves; while he talks, a line of sound under it. glitch: a slice jumps aside
  let dressed = '';
  function portrait(state, bars = null, glitch = false) {
    const want = `${state}:${bars ?? ''}:${glitch}`;
    if (want === dressed) return;
    dressed = want;
    canvas.draw(g => {
      const W = 256, H = 312;
      g.fillStyle = '#08050A';
      g.fillRect(0, 0, W, H);
      if (state !== 'on') {
        if (state === 'dying') { // the last line of light across the glass
          g.fillStyle = '#FFE2D4';
          g.fillRect(40, H / 2 - 3, W - 80, 6);
        }
        return;
      }
      const warmth = g.createRadialGradient(128, 130, 20, 128, 150, 190);
      warmth.addColorStop(0, '#5A2430');
      warmth.addColorStop(1, '#1E0A14');
      g.fillStyle = warmth;
      g.fillRect(0, 0, W, H);
      g.strokeStyle = '#FFD9C4';
      g.lineCap = 'round';
      g.lineWidth = 7;
      for (const x of [84, 172]) { // brows, kind and high
        g.beginPath();
        g.moveTo(x - 26, 78);
        g.quadraticCurveTo(x, 62, x + 26, 78);
        g.stroke();
      }
      for (const x of [84, 172]) {
        g.fillStyle = '#FFF3EA';
        g.beginPath();
        g.ellipse(x, 118, 27, 19, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#26101A';
        g.beginPath();
        g.ellipse(x, 119, 11, 13, 0, 0, TAU);
        g.fill();
        g.fillStyle = '#FFFFFF';
        g.beginPath();
        g.ellipse(x + 5, 113, 4, 4, 0, 0, TAU);
        g.fill();
      }
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(130, 132); g.quadraticCurveTo(116, 170, 134, 174);
      g.stroke();
      for (const x of [52, 204]) {
        g.fillStyle = 'rgba(255, 112, 122, .5)';
        g.beginPath();
        g.ellipse(x, 166, 20, 13, 0, 0, TAU);
        g.fill();
      }
      g.fillStyle = '#2A0A12'; // the smile: wide, and always the same
      g.beginPath();
      g.moveTo(62, 192); g.quadraticCurveTo(128, 204, 194, 192); g.quadraticCurveTo(128, 278, 62, 192);
      g.fill();
      g.fillStyle = '#FFF7F0';
      g.beginPath();
      g.moveTo(74, 197); g.quadraticCurveTo(128, 207, 182, 197); g.quadraticCurveTo(168, 216, 128, 218); g.quadraticCurveTo(88, 216, 74, 197);
      g.fill();
      g.strokeStyle = 'rgba(42, 10, 18, .4)';
      g.lineWidth = 2;
      for (let x = 92; x <= 164; x += 18) {
        g.beginPath();
        g.moveTo(x, 202); g.lineTo(x, 216);
        g.stroke();
      }
      g.strokeStyle = '#FFD9C4';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(62, 192); g.quadraticCurveTo(128, 278, 194, 192);
      g.stroke();
      g.fillStyle = '#FF9F6B'; // his voice
      for (let i = 0; i < 11; i++) {
        const tall = bars === null ? 4 : 6 + 26 * Math.abs(Math.sin(bars * 1.9 + i * 1.7) * Math.sin(bars * .7 + i));
        g.fillRect(52 + i * 14, 282 - tall / 2, 8, tall);
      }
      if (glitch) {
        g.drawImage(canvas.texture.getContext().canvas, 0, 110, W, 26, 9, 110, W, 26);
        g.fillStyle = 'rgba(160, 255, 236, .35)';
        g.fillRect(0, 196, W, 4);
      }
    });
  }
  portrait('on');

  // ---- the little table, with two cups of tea ----
  const table = node(stage, 'teller:table', m.root, [.02, base + .04, .5]);
  const t = kit.build();
  dress(t, CORAL, { k: .26, glow: .08, power: 1.1 });
  slab(t, [0, .53, 0], [.82, .5, .05], { r: .1, bevel: .016, turn: [PI / 2, 0, 0] });
  for (const x of [-.32, .32]) for (const z of [-.17, .17]) rod(t, [x, 0, z], [x * .9, .52, z * .9], .024, { sides: 6 });
  const cups = [[-.16, .02], [.19, -.06]];
  for (const [x, z] of cups) {
    dress(t, '#FFE2D4', { k: .34, glow: .14, power: .8 });
    t.round(x, z, .1, .555, .57, 20, { bevel: .006 });
    rod(t, [x, .57, z], [x, .665, z], .045, { r1: .062, sides: 16, caps: false });
    lit(t, '#FFF0E8', .8);
    torus(t, [x, .665, z], .062, .008, { seg: 20, sides: 4 });
    torus(t, [x + .075, .62, z], .032, .01, { axis: 'z', from: -PI * .6, span: PI * 1.2, seg: 10 });
    lit(t, '#FF9F6B', .8);
    disc(t, [x, .648, z], [0, 1, 0], .054, 16);
  }
  t.done('machine:tea', { parent: table, cast: false });

  // ---- the pot, which pours into the first cup all by itself ----
  const pot = node(stage, 'teller:pot', m.root, [-.37, base + 1.06, .52]);
  const p = kit.build();
  dress(p, '#FFD9C4', { k: .36, glow: .16, power: .8, rim: CORAL });
  ball(p, [0, 0, 0], [.135, .11, .135], 16);
  p.round(0, 0, .072, -.125, -.09, 16, { bevel: .01, bottom: true });
  p.round(0, 0, .085, .09, .122, 16, { bevel: .012 });
  p.tube([[.11, -.02, 0], [.19, .03, 0], [.245, .085, 0]], [.038, .026, .016], 8);
  torus(p, [-.135, .005, 0], .072, .018, { axis: 'z', from: PI * .35, span: PI * 1.3, seg: 14 });
  lit(p, CORAL, 1.1);
  ball(p, [0, .15, 0], .033, 8);
  torus(p, [0, .012, 0], .136, .007, { seg: 28, sides: 4 });
  p.done('machine:pot', { parent: pot, cast: false });
  const TILT = -.62;
  pot.rotation.z = TILT;
  // from the end of the spout to the tea in the first cup
  const tip = [pot.position.x + .245 * Math.cos(TILT) - .085 * Math.sin(TILT), pot.position.y + .245 * Math.sin(TILT) + .085 * Math.cos(TILT), pot.position.z];
  const cup = [table.position.x + cups[0][0], table.position.y + .65, table.position.z + cups[0][1]];
  const st = kit.build();
  lit(st, '#FF9F6B', 1.25);
  st.tube([tip, [lerp(tip[0], cup[0], .55), lerp(tip[1], cup[1], .4), lerp(tip[2], cup[2], .55)], cup], [.013, .011, .009], 6);
  const stream = st.done('machine:stream', { parent: m.root, cast: false });

  // ---- a jar of lights at his side ----
  const jar = node(stage, 'teller:jar', m.root, [-.76, base + .04, .12]);
  const jb = kit.build();
  dress(jb, '#FFC2A6', { k: .3, glow: .4, power: .7 });
  jb.round(0, 0, .2, 0, .045, 22, { bevel: .012 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; rod(jb, [Math.cos(a) * .17, .04, Math.sin(a) * .17], [Math.cos(a) * .17, .42, Math.sin(a) * .17], .009, { sides: 5, caps: false }); }
  torus(jb, [0, .05, 0], .18, .016, { seg: 30 });
  torus(jb, [0, .42, 0], .18, .016, { seg: 30 });
  jb.round(0, 0, .2, .44, .49, 22, { bevel: .015, bottom: true });
  lit(jb, CORAL, 1);
  ball(jb, [0, .53, 0], .042, 8);
  jb.done('machine:jar', { parent: jar, cast: false });

  // drops in the stream (0..3), steam over the cups (4..9), lights in the jar (10..14), and their glow (15)
  const sparks = kit.lights('teller lights', Array.from({ length: 16 }, () => spot([0, 0, 0], 0, '#FFFFFF')), { parent: m.root });
  const off = i => sparks.set(i, ...spot([0, 0, 0], 0, '#000000'));
  function little(t, on, lively) {
    for (let i = 0; i < 4; i++) {
      const k = lively ? (t * 2.2 + i / 4) % 1 : i / 4;
      if (!on) off(i);
      else sparks.set(i, ...spot([lerp(tip[0], cup[0], k), lerp(tip[1], cup[1], k * k), lerp(tip[2], cup[2], k)], .013, '#FFD2B8', 1.2, .4));
    }
    for (let i = 0; i < 6; i++) {
      const [x, z] = cups[i % 2], k = lively ? (t * .42 + i / 6) % 1 : (i + .5) / 6;
      if (!on) off(4 + i);
      else sparks.set(4 + i, ...spot([table.position.x + x + .03 * Math.sin(k * 7 + i), table.position.y + .68 + .26 * k, table.position.z + z], .007 + .009 * k, '#FFF4EE', .28 * (1 - k), .35)); // thin: it passes before his smile
    }
  }
  function motes(t, lively, rise, glow) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + (lively ? t * (i % 2 ? .7 : -.5) : 0), up = Math.max(0, rise - i * .16);
      const y = jar.position.y + (.1 + .06 * i + (lively ? .025 * Math.sin(t * 1.7 + i * 2) : 0)) + 1.7 * up * up;
      sparks.set(10 + i, ...spot([jar.position.x + .09 * Math.cos(a) + .18 * Math.sin(up * 3 + i) * up, y, jar.position.z + .09 * Math.sin(a) + .18 * Math.cos(up * 3 + i) * up], glow ? .026 : 0, '#FFC27A', 1.3, .8));
    }
    sparks.set(15, ...spot([jar.position.x, jar.position.y + .26, jar.position.z], glow ? .03 * glow : 0, '#FF9F6B', .6 * glow, 1));
  }

  // ---- sitting, talking, and going ----
  let gone = -1, walked = 0, clock = 0;
  const WAY = [[0, 0], [.6, 1.4], [3.4, 3.2], [6.4, 3.6]]; // where the chair walks, in his own metres
  const along = d => {
    let x = 0, z = 0, dx = 0, dz = 1;
    for (let i = 1; i < WAY.length; i++) {
      const [ax, az] = WAY[i - 1], [bx, bz] = WAY[i], long = Math.hypot(bx - ax, bz - az), k = Math.min(1, d / long);
      x = ax + (bx - ax) * k;
      z = az + (bz - az) * k;
      dx = bx - ax;
      dz = bz - az;
      d -= long;
      if (d <= 0) break;
    }
    return [x, z, Math.atan2(dx, dz)];
  };
  function sits() {
    gone = -1;
    walked = 0;
    chair.position.set(0, base + .04, -.3);
    chair.rotation.y = 0;
    chair.scaling.setAll(1);
    chair.setEnabled(true);
    seat.rotation.x = 0;
    him.rotation.x = -.08;
    for (const l of legs) { l.hip.position.set(0, SEAT - .02, l.z); l.hip.rotation.x = l.dir * LEAN; }
    for (const part of [table, pot, jar]) { part.setEnabled(true); part.scaling.setAll(1); }
    stream.setEnabled(true);
    pot.position.set(-.37, base + 1.06, .52);
    pot.rotation.z = TILT;
    portrait('on');
  }
  return {
    get going() { return gone >= 0; },
    sits,
    leave() {
      gone = 0;
      walked = 0;
      stream.setEnabled(false);
    },
    anim({ t, dt, calm, far, held }) {
      clock += dt;
      if (gone < 0) {
        const close = far < 40; // further off the small things are not worth drawing
        stream.setEnabled(close);
        little(clock, close, !calm);
        motes(clock, !calm, 0, close ? 1 : 0);
        portrait('on', held && !calm ? Math.floor(clock * 11) : null, !calm && clock % 6.5 < .12);
        return true;
      }
      gone += dt;
      if (calm) gone = 99;
      portrait(gone < .25 ? 'dying' : 'off');
      // the pot comes down onto the table, and the table and all on it go; the jar stays until its lights are up
      const set = sm(0, .45, gone), packed = 1 - sm(.55, 1.2, gone), jarred = 1 - sm(1.8, 2.4, gone);
      pot.position.set(lerp(-.37, table.position.x - .02 * packed, set), lerp(base + 1.06, table.position.y + .68 * packed, set) + .12 * Math.sin(PI * set), lerp(.52, table.position.z + .02 * packed, set));
      pot.rotation.z = TILT * (1 - set);
      for (const [part, k] of [[table, packed], [pot, packed], [jar, jarred]]) {
        part.scaling.setAll(Math.max(.01, k));
        part.setEnabled(k > .02);
      }
      little(clock, false, false);
      motes(clock, !calm, Math.max(0, gone - .8), gone < 2.6 ? 1 - sm(1.6, 2.6, gone) : 0);
      // the chair folds: the seat comes up, the legs close, his screen leans into its back
      const fold = sm(.55, 1.2, gone);
      seat.rotation.x = -1.45 * fold;
      him.rotation.x = -.08 - .16 * fold;
      if (gone > 1.2 && !walked) walked = .001;
      let stride = 0;
      if (walked) {
        walked += dt;
        stride = sm(0, .5, walked);
        const [x, z, heading] = along(walked * 1.5);
        chair.position.set(x, land(m, x, z) + .02, z - .3 * (1 - stride));
        chair.rotation.y += wrap(heading - chair.rotation.y) * (1 - Math.exp(-6 * dt));
      }
      for (const l of legs) { // folded they stand nearly straight, and lift the chair; then they walk
        const stand = l.dir * lerp(LEAN, .1, fold), swing = .34 * Math.sin(walked * 11 + l.step) * stride;
        l.hip.position.z = lerp(l.z, l.z * .8, fold);
        l.hip.position.y = SEAT - .02 - .03 * Math.max(0, Math.sin(walked * 11 + l.step + 1.6)) * stride;
        l.hip.rotation.x = stand + swing;
      }
      const tall = lerp(SEAT, LEG * Math.cos(.1), fold);
      chair.position.y = (walked ? chair.position.y : base + .04) + tall - SEAT;
      if (walked) {
        const fade = 1 - sm(3.6, 4.6, walked);
        chair.scaling.setAll(Math.max(.01, fade));
        if (fade <= 0) return false;
      }
      return gone < 6.5 && !calm;
    },
  };
}

// ================================================================================================ the spare parts
// a tall glass cabinet: rows of batteries, a keyboard, a hatch, one slot that blinks NEW TODAY. It turns to you from
// 45 m on. done: the hatch is down, a part in it
export function parts(m, w) {
  const { kit, stage } = w;
  const under = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => land(m, x, z));
  const floor = Math.max(...under) + .04;
  const p = kit.build();
  dress(p, '#15354F', { k: .7, glow: .02, power: .95, rim: '#BFE4FF' });
  p.round(0, 0, 1.08, Math.min(...under) - .35, floor, 32, { bevel: .05 });
  dress(p, '#05131F', { k: 1, glow: 0, power: 0 });
  p.round(0, 0, .9, floor - .02, floor + .004, 32, { bevel: 0 }); // the shade under the cabinet
  lit(p, '#8FD8FF', .8);
  torus(p, [0, floor + .012, 0], .99, .012, { seg: 56, sides: 4 });
  p.done('machine:plinth', { parent: m.root, cast: false });

  const turner = node(stage, 'parts:turn', m.root, [0, floor, 0]);
  const b = kit.build();
  // ---- the cabinet: back, sides, four posts of light, a cap ----
  dress(b, '#123454', { k: .55, glow: .03, power: .5, rim: '#8FC8FF' });
  box(b, 0, 1.38, -.37, 1.42, 2.46, .1, { bevel: .02 });
  for (const x of [-.72, .72]) box(b, x, 1.38, -.02, .09, 2.46, .74, { bevel: .025 });
  dress(b, '#9FCBEA', { k: .3, glow: .14, power: 1.2, rim: '#EAF7FF' });
  for (const x of [-.73, .73]) for (const z of [-.39, .39]) box(b, x, 1.4, z, .13, 2.66, .13, { bevel: .03 });
  dress(b, '#3D6E96', { k: .45, glow: .08, power: 1.2, rim: '#EAF7FF' });
  box(b, 0, .1, 0, 1.6, .2, .92, { bevel: .04 });
  box(b, 0, 2.72, 0, 1.68, .18, 1.0, { bevel: .05 });
  box(b, 0, 2.86, -.02, 1.3, .1, .72, { bevel: .035 });
  box(b, 0, 1.22, .02, 1.36, .08, .8, { bevel: .02 });
  // the sign on top: a battery drawn in light
  lit(b, '#EAF7FF', 1.1);
  for (const [x, y, ww, hh] of [[0, 3.16, .46, .024], [0, 2.95, .46, .024], [-.22, 3.055, .024, .234], [.22, 3.055, .024, .234], [.27, 3.055, .05, .09]]) box(b, x, y, .3, ww, hh, .02, { bevel: .006 });
  lit(b, '#5CF2A5', 1.1);
  for (const x of [-.13, 0, .13]) box(b, x, 3.055, .3, .09, .14, .018, { bevel: .006 });
  // ---- three shelves of batteries ----
  const shelf = [1.24, 1.78, 2.26], colours = ['#C9A2FF', '#5FD4FF', '#5CF2A5', '#E6F4FF', '#FF8FB0', '#8FF5E1', '#B27BFF'];
  const rnd = random(19);
  const battery = (x, y, z, r, h, hex) => {
    glassy(b, hex, { k: .42, glow: .28, power: .8 });
    b.round(x, z, r, y, y + h, 14, { bevel: .02 });
    lit(b, hex, 1.1);
    torus(b, [x, y + h * .34, z], r + .002, .007, { seg: 18, sides: 4 });
    torus(b, [x, y + h * .72, z], r + .002, .007, { seg: 18, sides: 4 });
    lit(b, '#F4FAFF', .9);
    b.round(x, z, r * .34, y + h, y + h + .03, 10, { bevel: .008 });
  };
  for (const [row, y] of shelf.entries()) {
    if (row) { dress(b, '#3D6E96', { k: .4, glow: .12, power: 1.2, rim: '#EAF7FF' }); box(b, 0, y, .0, 1.34, .045, .66, { bevel: .012 }); }
    for (let i = 0; i < 7; i++) {
      if (row === 1 && i > 3) continue; // the slot of the new one
      const x = -.55 + i * .184, hex = colours[(i + row * 3) % colours.length];
      battery(x, y + .03, .14 + (i % 2) * .06, .058 + rnd() * .012, .24 + rnd() * .13, hex);
    }
    for (let i = 0; i < 6; i++) battery(-.46 + i * .184, y + .03, -.14, .05, .2 + rnd() * .12, colours[(i + row) % colours.length]);
  }
  // the slot of today: a frame of light round one battery
  lit(b, '#EAF7FF', 1.3);
  for (const [x, y, ww, hh] of [[.4, 2.19, .5, .022], [.4, 1.84, .5, .022], [.155, 2.015, .022, .37], [.645, 2.015, .022, .37]]) box(b, x, y, .34, ww, hh, .022, { bevel: .006 });
  battery(.4, 1.81, .2, .09, .33, '#8FF5E1');
  dress(b, '#123454', { k: .6, glow: .04, power: 1.1, rim: '#EAF7FF' });
  slab(b, [.4, 1.64, .47], [.8, .29, .05], { r: .035, bevel: .012 }); // what the words NEW TODAY are fixed to: it stands proud of the posts
  // ---- the keyboard, tipped towards you ----
  b.push([-.1, 1.07, .46], [.62, 0, 0]);
  dress(b, '#2C5578', { k: .5, glow: .06, power: 1.2, rim: '#BFE4FF' });
  slab(b, [0, 0, 0], [1.08, .4, .08], { r: .05, bevel: .02 });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) {
    dress(b, '#E6F4FF', { k: .42, glow: .45, power: .7, rim: '#FFFFFF' });
    slab(b, [-.44 + c * .098 + r * .018, .11 - r * .085, .05], [.08, .07, .045], { r: .018, bevel: .012, steps: 2 });
  }
  dress(b, '#E6F4FF', { k: .42, glow: .45, power: .7 });
  slab(b, [0, -.155, .05], [.44, .052, .045], { r: .022, bevel: .012, steps: 2 });
  b.pop();
  // a coin slot
  dress(b, '#9FCBEA', { k: .35, glow: .2, power: 1.1 });
  slab(b, [.55, 1.0, .42], [.17, .2, .05], { r: .04, bevel: .012 });
  lit(b, '#061520', 0);
  box(b, .55, 1.0, .449, .026, .1, .01, { bevel: 0, rim: false });
  // ---- the hatch: its dark mouth and frame ----
  dress(b, '#1A3D5C', { k: .6, glow: .04, power: .9, rim: '#BFE4FF' });
  box(b, 0, .58, .28, 1.34, .84, .18, { bevel: .03 });
  dress(b, '#040C16', { k: 1, glow: 0, power: 0 });
  box(b, 0, .56, .38, .82, .46, .02, { bevel: .006 });
  lit(b, '#8FD8FF', 1);
  box(b, 0, .815, .41, .94, .03, .03, { bevel: .008 });
  box(b, 0, .305, .41, .94, .03, .03, { bevel: .008 });
  for (const x of [-.455, .455]) box(b, x, .56, .41, .03, .48, .03, { bevel: .008 });
  // two feelers on the cap
  dress(b, '#9FCBEA', { k: .35, glow: .2, power: 1 });
  rod(b, [-.55, 2.9, -.2], [-.66, 3.28, -.2], .02, { sides: 6 });
  lit(b, '#FF8FB0', 1.2);
  ball(b, [-.665, 3.31, -.2], .045, 8);
  dress(b, '#9FCBEA', { k: .35, glow: .2, power: 1 });
  rod(b, [.55, 2.9, .05], [.55, 3.02, .05], .08, { r1: .05, sides: 10 });
  b.done('machine:parts', { parent: turner, cast: false });

  // NEW TODAY, on a plate under its slot
  const plate = sign(stage, 320, 104); // coral on a blue cabinet, and big: it has to call from the path
  plate.draw(g => {
    g.fillStyle = '#4A1236';
    g.fillRect(0, 0, 320, 104);
    g.strokeStyle = '#FF8FB0';
    g.lineWidth = 8;
    g.strokeRect(7, 7, 306, 90);
    write(g, SAY.newToday, 160, 71, { size: 56, weight: 700, colour: '#FFF1F6', align: 'center', most: 286 });
  });
  const today = kit.picture('machine:today', [{ p: [[.03, 1.52, .508], [.77, 1.52, .508], [.77, 1.76, .508], [.03, 1.76, .508]] }], plate.texture, { level: 1.5, parent: turner });

  // the hatch's door, and the part that comes out
  const door = node(stage, 'parts:hatch', turner, [0, .33, .43]);
  const h = kit.build();
  dress(h, '#4C86B4', { k: .35, glow: .1, power: 1.2, rim: '#EAF7FF' });
  slab(h, [0, .24, 0], [.86, .48, .05], { r: .05, bevel: .016 });
  lit(h, '#EAF7FF', .9);
  box(h, 0, .4, .032, .3, .035, .025, { bevel: .01 });
  for (const x of [-.34, .34]) for (const y of [.07, .41]) ball(h, [x, y, .03], [.028, .028, .016], 8);
  h.done('machine:hatch', { parent: door, cast: false });
  const part = node(stage, 'parts:part', turner, [0, .6, .64]);
  const pt = kit.build();
  glassy(pt, '#8FF5E1', { k: .45, glow: .5 });
  rod(pt, [-.14, 0, 0], [.14, 0, 0], .085, { sides: 16 });
  lit(pt, '#F4FAFF', 1.4);
  for (const x of [-.07, .07]) torus(pt, [x, 0, 0], .087, .01, { axis: 'x', seg: 20, sides: 4 });
  rod(pt, [.14, 0, 0], [.18, 0, 0], .03, { sides: 10 });
  pt.done('machine:part', { parent: part, cast: false });
  part.setEnabled(false);
  const lamp = kit.lights('parts lamps', [spot([.55, 3.06, .05], .08, '#E6F4FF', 1, 1), spot([0, .6, .66], 0, '#8FF5E1', 1, 1)], { parent: turner });
  shade(m, kit, 'parts shade', 3.4, 3, 0);

  let shownState = '', blink = -1, clock = 0;
  return {
    anim({ s, t, dt, calm, flash = 0 }) {
      clock += dt;
      const done = m.stage === 'done', want = Math.hypot(s.x - m.x, s.z - m.z) < TURN_FROM ? towards(m, s) : 0;
      turner.rotation.y = calm ? want : turned(turner.rotation.y, want, dt);
      const open = done ? 1.95 : 0;
      door.rotation.x = calm ? open : door.rotation.x + (open - door.rotation.x) * (1 - Math.exp(-5 * dt));
      part.setEnabled(done);
      part.rotation.y = calm ? .2 : t * .8;
      part.position.y = .6 + (calm ? 0 : .04 * Math.sin(t * 2));
      const glow = done ? 0 : calm || (clock * 1.5) % 1 < .62 ? 1.55 : .35;
      if (glow !== blink) { blink = glow; today.material.setFloat('uGain', done ? .5 : glow); }
      const state = `${done}:${m.stage === 'shut'}:${Math.round(flash * 8)}`;
      if (state === shownState) return;
      shownState = state;
      const tone = done ? '#3D7BA8' : m.stage === 'shut' ? '#E6F4FF' : '#5CF2A5';
      lamp.set(0, ...spot([.55, 3.06, .05], .08 + .04 * flash, tone, 1 + flash, 1));
      lamp.set(1, ...spot([0, .6, .66], done ? .05 : 0, '#8FF5E1', 1.2, 1));
    },
  };
}

// ================================================================================================ the three customers
// pointers are the people of this world. They stand at the lemonade stall while their card is open (stage.now.card is
// stall1, stall2 or stall3), and while what came of it is on the screen. customers(m, w) of the stall's m, with anim()
export function customers(m, w) {
  const { kit, stage } = w;
  const holder = node(stage, 'customers', m.root);
  const bright = (b, hex, opts) => dress(b, hex, { k: .45, glow: .14, power: .9, ...opts });

  // 1: an arrow with a green moustache, and the paper of the Lemonade Office
  function arrow() {
    const root = node(stage, 'customer:arrow', holder);
    const S = 1.12, P = ([x, y], z) => [(x - .3) * S, (y + 1.14) * S, z];
    const head = [[0, 0], [0, -1], [.25, -.76], [.43, -.69], [.74, -.69]], tail = [[.25, -.76], [.43, -1.14], [.61, -1.07], [.43, -.69]];
    const b = kit.build(), outline = [[0, 0], [0, -1], [.25, -.76], [.43, -1.14], [.61, -1.07], [.43, -.69], [.74, -.69]];
    bright(b, '#DDEBFF', { k: .42 });
    for (const z of [-.09, .09]) {
      for (let i = 1; i + 1 < head.length; i++) b.quad(P(head[0], z), P(head[i], z), P(head[i + 1], z), P(head[0], z), { rim: false, n: [0, 0, Math.sign(z)] });
      b.quad(...tail.map(q => P(q, z)), { rim: false, n: [0, 0, Math.sign(z)] });
    }
    outline.forEach((q, i) => { const n = outline[(i + 1) % outline.length]; b.quad(P(q, -.09), P(n, -.09), P(n, .09), P(q, .09), { rim: false }); });
    lit(b, '#FFFFFF', 1.25);
    for (const z of [-.09, .09]) b.tube([...outline, outline[0]].map(q => P(q, z)), .022, 5);
    outline.forEach(q => b.tube([P(q, -.09), P(q, .09)], .022, 5));
    for (const x of [.17, .37]) { // his eyes
      dress(b, '#1B1440', { k: 1, glow: 0, power: 0 });
      ball(b, P([x, -.45], .1), [.045, .055, .025], 10);
      lit(b, '#FFFFFF', 1.6);
      ball(b, P([x + .012, -.43], .128), .014, 6);
    }
    b.done('customer arrow', { parent: root, cast: false });
    const tache = node(stage, 'customer:tache', root, P([.27, -.6], .13));
    const t = kit.build();
    dress(t, '#4FE38F', { k: .45, glow: .75, power: 0 });
    for (const s of [-1, 1]) t.tube([[0, 0, 0], [s * .09, -.035, .012], [s * .18, -.015, .006], [s * .21, .055, 0], [s * .18, .085, 0]], [.052, .048, .03, .017, .006], 8);
    ball(t, [0, .004, .005], .038, 8);
    t.done('customer moustache', { parent: tache, cast: false });
    const paper = node(stage, 'customer:paper', root, [-.68, .72, .1]);
    const q = kit.build();
    bright(q, '#EAF2FF', { k: .34, glow: .22 });
    slab(q, [0, 0, 0], [.44, .58, .03], { r: .03, bevel: .008 });
    dress(q, '#1B2A55', { k: 1, glow: 0, power: 0 });
    for (let i = 0; i < 5; i++) box(q, i === 4 ? -.08 : -.02, .17 - i * .08, .019, i === 4 ? .2 : .3, .022, .006, { bevel: 0, rim: false });
    lit(q, '#FF5C7A', 1);
    torus(q, [.12, -.19, .022], .05, .012, { axis: 'z', seg: 18, sides: 4 });
    ball(q, [.12, -.19, .02], [.028, .028, .01], 8);
    q.done('customer paper', { parent: paper, cast: false });
    paper.rotation.y = .35;
    return {
      root,
      anim(t2, calm) {
        root.position.y = .34 + (calm ? 0 : .05 * Math.sin(t2 * 2.1));
        root.rotation.z = calm ? 0 : .03 * Math.sin(t2 * 1.3);
        tache.rotation.z = .1 + (calm ? 0 : .07 * Math.sin(t2 * 3.1)); // it is not on quite straight
        paper.rotation.z = -.14 + (calm ? 0 : .05 * Math.sin(t2 * 1.7));
        paper.position.y = .72 + (calm ? 0 : .03 * Math.sin(t2 * 2.1 + 1));
      },
    };
  }

  // 2: a loading ring that still spins, because she ran round the island twice. She has one light with her
  function spinner() {
    const root = node(stage, 'customer:spinner', holder);
    const spin = node(stage, 'customer:spin', root, [0, .74, 0]);
    const b = kit.build();
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * TAU, k = 1 - i / 12;
      dress(b, '#E6ECFF', { k: .5, glow: .28 + 1.5 * k * k, power: 0 });
      ball(b, [Math.cos(a) * .5, Math.sin(a) * .5, 0], .065 + .058 * k, 10);
    }
    b.done('customer ring', { parent: spin, cast: false });
    const f = kit.build();
    lit(f, '#F4F7FF', 1.2);
    for (const x of [-.15, .15]) torus(f, [x, .81, .04], .085, .024, { axis: 'z', from: PI * .12, span: PI * .76, seg: 10, sides: 5 }); // eyes shut
    torus(f, [0, .6, .04], .095, .028, { axis: 'z', seg: 18, sides: 5 });                                                             // and panting
    lit(f, '#FF8FB0', .7);
    disc(f, [0, .6, .03], [0, 0, 1], .085, 14);
    f.done('customer face', { parent: root, cast: false });
    const drops = kit.lights('customer drops', Array.from({ length: 5 }, () => spot([0, 0, 0], 0, '#9FE0FF')), { parent: root });
    return {
      root,
      anim(t2, calm) {
        spin.rotation.z = calm ? 0 : -t2 * 5.2;
        const breath = calm ? 0 : Math.sin(t2 * 6.5);
        root.position.y = .34 + .025 * breath;
        root.rotation.z = calm ? .08 : .1 + .04 * Math.sin(t2 * 2.3); // she can hardly stand
        root.scaling.set(1 - .02 * breath, 1 + .03 * breath, 1);
        for (let i = 0; i < 4; i++) {
          const k = calm ? .3 + i * .15 : (t2 * 1.1 + i * .27) % 1, side = i % 2 ? 1 : -1;
          drops.set(i, ...spot([side * (.55 + .18 * k), 1.15 - .1 * i - .75 * k * k, .05], .028 * (1 - k), '#9FE0FF', 1, .5));
        }
        const a = calm ? .9 : t2 * 1.4; // the one light she has
        drops.set(4, ...spot([Math.cos(a) * .72, .5 + .08 * Math.sin(a * 2), Math.sin(a) * .34], .055, '#FFA437', 1.5, 1));
      },
    };
  }

  // 3: a pointing hand with a very wide grin. It leans over, its finger at the buttons on the card: the link pointer
  function hand() {
    const root = node(stage, 'customer:hand', holder);
    const lean = node(stage, 'customer:lean', root, [0, .7, 0]), low = node(stage, 'customer:low', lean, [0, -.7, 0]); // round its palm
    const b = kit.build(), WHITE = '#EAF2FF';
    bright(b, WHITE, { k: .38, power: 1.15, rim: '#FFFFFF' });
    slab(b, [.02, .58, 0], [.62, .52, .24], { r: .17, bevel: .06 });
    slab(b, [-.19, 1.08, .0], [.2, .66, .21], { r: .1, bevel: .06 });
    for (const [x, y] of [[.04, .9], [.205, .875], [.36, .83]]) slab(b, [x, y, -.005], [.155, .24, .21], { r: .075, bevel: .05 });
    slab(b, [-.36, .47, .02], [.19, .42, .2], { r: .09, bevel: .055, turn: [0, 0, 1.25] }); // low: leaning, it is not a second finger up
    dress(b, '#9A6BFF', { k: .42, glow: .25, power: 1.2, rim: '#E6D8FF' });
    slab(b, [.02, .25, 0], [.6, .17, .29], { r: .05, bevel: .03 });
    lit(b, '#FFFFFF', 1.2);
    torus(b, [-.19, 1.39, .0], .062, .012, { axis: 'z', from: 0, span: PI, seg: 10, sides: 4 });
    for (const x of [-.11, .17]) { // small bright eyes over a grin with a great many teeth
      dress(b, '#1B1440', { k: 1, glow: 0, power: 0 });
      ball(b, [x, .72, .125], [.042, .05, .022], 10);
      lit(b, '#FFFFFF', 1.8);
      ball(b, [x + .012, .74, .148], .013, 6);
    }
    dress(b, '#22102E', { k: 1, glow: 0, power: 0 });
    const arc = x => .405 + 1.35 * (x - .03) * (x - .03); // the mouth, high at its ends
    for (let i = 0; i < 9; i++) { const x = -.21 + i * .06; box(b, x, arc(x) + .012, .122, .064, .115, .02, { bevel: 0, rim: false }); }
    lit(b, '#FFFFFF', 1.35);
    for (let i = 0; i < 9; i++) {
      const x = -.21 + i * .06;
      box(b, x, arc(x) + .045, .138, .044, .042, .012, { bevel: .006 });
      box(b, x, arc(x) - .012, .138, .044, .042, .012, { bevel: .006 });
    }
    lit(b, '#FF7FCF', 1);
    for (const lift of [.078, -.047]) b.tube(Array.from({ length: 11 }, (_, i) => { const x = -.25 + i * .056; return [x, arc(x) + lift, .14]; }), .014, 5);
    b.done('customer hand', { parent: low, cast: false });
    return {
      root,
      anim(t2, calm) {
        root.position.y = .34 + (calm ? 0 : .05 * Math.sin(t2 * 2.4));
        lean.rotation.z = (rtl() ? LEAN : -LEAN) + (calm ? 0 : .07 * Math.sin(t2 * 1.9)); // very friendly
      },
    };
  }

  const all = [arrow(), spinner(), hand()];
  for (const one of all) one.root.setEnabled(false);
  const dot = kit.mark('customer shade', 1.6, 1.1, DARK, { parent: holder });
  dot.position.y = .03;
  dot.setEnabled(false);
  const BIG = 1.45, FAR = 2.7, LEAN = .8; // they are seen from 16 m
  let who = -1, grown = 0, clock = 0, side = 0;
  // beside the stall, facing you, where the screen has room: you step aside while you decide and the view looks past you,
  // so which side is free is asked of the screen itself. The card lies on the right (on the left when the page reads so)
  const rtl = () => globalThis.document?.documentElement.dir === 'rtl' || globalThis.document?.body.dir === 'rtl';
  function room(at, you, shop) { // how clear of you, of the stall, of the card and of the edge, in px
    const it = stage.project({ x: at.x, y: at.y + 1.3, z: at.z });
    if (!it || !you || !shop) return -1e4;
    const wide = globalThis.innerWidth || 1280, left = rtl() ? wide - it.x : it.x; // counted from the side away from the card
    return Math.min(150, Math.hypot(it.x - you.x, it.y - you.y), Math.hypot(it.x - shop.x, it.y - shop.y) + 40)
      + Math.min(0, .6 * wide - 50 - left) + Math.min(0, left - 70);
  }
  function stand(s, anew) { // true if it has gone to another side
    const spots = [-1.25, 1.25, -1.9, 1.9].map(turn => {
      const a = Math.atan2(s.x - m.x, s.z - m.z) + (rtl() ? -turn : turn), x = m.x + Math.sin(a) * FAR, z = m.z + Math.cos(a) * FAR;
      return { x, y: shown(x, z), z };
    });
    const you = stage.project(stage.now.player), shop = stage.project({ x: m.x, y: m.ground + 1.4, z: m.z });
    const worth = spots.map(at => room(at, you, shop)), best = worth.indexOf(Math.max(...worth)), was = side;
    if (anew || worth[best] > worth[side] + 30) side = best;
    const at = spots[side], dx = at.x - m.x, dz = at.z - m.z, c = Math.cos(m.facing), sn = Math.sin(m.facing);
    holder.position.set(dx * c - dz * sn, at.y - m.ground, dx * sn + dz * c);
    holder.rotation.y = wrap(Math.atan2(s.x - at.x, s.z - at.z) - m.facing);
    return side !== was;
  }
  return {
    anim({ s, dt, calm }) {
      clock += dt;
      const card = stage.now.card, at = ['stall1', 'stall2', 'stall3'].indexOf(card);
      const want = at >= 0 ? at : card === 'result' ? who : -1;
      if (want !== who) {
        who = want;
        grown = calm ? 1 : -.6; // it comes when the view has turned
        all.forEach((one, i) => one.root.setEnabled(i === who));
        dot.setEnabled(who >= 0);
      }
      if (who < 0) return;
      if (stand(s, grown <= 0) && grown > 0 && !calm) grown = 0;
      grown = Math.min(1, grown + dt / .35);
      const u = Math.max(0, grown) - 1, size = 1 + 2.7 * u * u * u + 1.7 * u * u; // a little pop
      holder.scaling.setAll(Math.max(.01, size * BIG));
      all[who].anim(clock, calm);
    },
  };
}
