// From game/props.js (docs/visual-comm/plan-b.md, packet A5): the first island, which is linked, builds this one.
// The old file goes in A9.
// The things you can take, the name over each, the beam over the place to go next, and what is left where you rejected
// one. game.things() and game.traces() say what is out there, this draws it: nothing here decides anything. Machines are
// machines.js's. The workshop below is how both make things: small shapes of dark glass with thin lit edges, all of one
// finish() in one mesh, drawn by the glass kit's one shader (view/kit.js).
import { createHoops, ring } from '../light.js';
import { lin, material } from '../shade.js';
import { sign, write } from '../text.js';
import { shown } from '../../world/net.js';
import { BOAT, MONITOR, MOTI, PLINTHS, RONI } from '../../world/places.js';
import data from '../../game/data.js';
import { createTag, hang } from '../names.js';

const TAU = Math.PI * 2;
const srgb = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); // sRGB to linear, over 1 too

// ================================================================================================ shapes
// each: { faces, thin }. A face is four corners round it, their normals, what view/kit.js needs to light its edges and
// how dark each corner is painted. thin: m, so small across that the whole part is a line of light
const NONE = [[0, 0, 99, 99], [0, 0, 99, 99], [0, 0, 99, 99], [0, 0, 99, 99]];
const STRIP = [[0, -1, 0, 1], [0, -1, 0, 1], [0, 1, 0, 1], [0, 1, 0, 1]]; // a cut edge: it holds the light
const DOT = [[0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 1], [0, 0, 0, 1]];     // a cut corner
const FULL = [1, 1, 1, 1];
const rect = (w, h) => [[-w / 2, -h / 2, w / 2, h / 2], [w / 2, -h / 2, w / 2, h / 2], [w / 2, h / 2, w / 2, h / 2], [-w / 2, h / 2, w / 2, h / 2]];
const ends = h => [[0, -h / 2, 99, h / 2], [0, -h / 2, 99, h / 2], [0, h / 2, 99, h / 2], [0, h / 2, 99, h / 2]]; // lit at both
const face = (out, p, n, q = NONE, s = FULL) => out.push({ p, n: Array.isArray(n[0]) ? n : [n, n, n, n], q, s });
const middle = (a, b, c) => [a, b, c].sort((x, y) => x - y)[1];
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };

// a flat face over a convex outline (points round it): every slice of it knows how far it is from the edge, which is lit
function cap(out, outline, n, lit = true) {
  const c = [0, 1, 2].map(k => outline.reduce((sum, p) => sum + p[k], 0) / outline.length);
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = e[0] * e[0] + e[1] * e[1] + e[2] * e[2];
    if (l < 1e-10) return;
    const t = ((c[0] - a[0]) * e[0] + (c[1] - a[1]) * e[1] + (c[2] - a[2]) * e[2]) / l;
    const D = Math.hypot(c[0] - a[0] - e[0] * t, c[1] - a[1] - e[1] * t, c[2] - a[2] - e[2] * t);
    face(out, [c, a, b, b], n, lit && D > 1e-6 ? [[0, 0, D, 99], [D, 0, D, 99], [D, 0, D, 99], [D, 0, D, 99]] : NONE);
  });
}

// a box with cut edges. foot: how dark its lower corners are
function box(w, h, d, { bevel = .035, foot = .65, lit = true } = {}) {
  const out = [], X = w / 2, Y = h / 2, Z = d / 2, v = Math.max(0, Math.min(bevel, X * .4, Y * .4, Z * .4));
  const x = X - v, y = Y - v, z = Z - v, low = [foot, foot, 1, 1], under = [foot, foot, foot, foot];
  for (const s of [-1, 1]) {
    face(out, [[s * X, -y, s * z], [s * X, -y, -s * z], [s * X, y, -s * z], [s * X, y, s * z]], [s, 0, 0], lit ? rect(2 * z, 2 * y) : NONE, low);
    face(out, [[-s * x, -y, s * Z], [s * x, -y, s * Z], [s * x, y, s * Z], [-s * x, y, s * Z]], [0, 0, s], lit ? rect(2 * x, 2 * y) : NONE, low);
    face(out, [[-x, s * Y, s * z], [x, s * Y, s * z], [x, s * Y, -s * z], [-x, s * Y, -s * z]], [0, s, 0], lit ? rect(2 * x, 2 * z) : NONE, s > 0 ? FULL : under);
  }
  if (!v) return { faces: out, thin: middle(w, h, d) };
  const r = Math.SQRT1_2, c = 1 / Math.sqrt(3), edge = lit ? STRIP : NONE;
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      face(out, [[a * X, b * y, -z], [a * X, b * y, z], [a * x, b * Y, z], [a * x, b * Y, -z]], [a * r, b * r, 0], edge, b > 0 ? FULL : under);
      face(out, [[-x, a * Y, b * z], [x, a * Y, b * z], [x, a * y, b * Z], [-x, a * y, b * Z]], [0, a * r, b * r], edge, a > 0 ? FULL : under);
      face(out, [[a * X, -y, b * z], [a * X, y, b * z], [a * x, y, b * Z], [a * x, -y, b * Z]], [a * r, 0, b * r], edge, [foot, 1, 1, foot]);
      for (const k of [-1, 1]) face(out, [[a * X, b * y, k * z], [a * x, b * Y, k * z], [a * x, b * y, k * Z], [a * x, b * y, k * Z]], [a * c, b * c, k * c], lit ? DOT : NONE);
    }
  }
  return { faces: out, thin: middle(w, h, d) };
}

// a convex outline in the x-y plane, d thick, its front and back edges cut. inner: the outline drawn in by the cut;
// sides[i]: the way out at both ends of the edge from point i
function extrude(outer, inner, sides, d, cut) {
  const out = [], z = d / 2, zi = z - cut, n = outer.length, r = Math.SQRT1_2;
  for (const s of [1, -1]) {
    cap(out, inner.map(([x, y]) => [x, y, s * z]), [0, 0, s]);
    if (cut) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, [[ax, ay], [bx, by]] = sides[i];
      face(out, [[...inner[i], s * z], [...inner[j], s * z], [...outer[j], s * zi], [...outer[i], s * zi]],
        [[ax * r, ay * r, s * r], [bx * r, by * r, s * r], [bx * r, by * r, s * r], [ax * r, ay * r, s * r]], STRIP);
    }
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, [[ax, ay], [bx, by]] = sides[i];
    face(out, [[...outer[i], -zi], [...outer[j], -zi], [...outer[j], zi], [...outer[i], zi]], [[ax, ay, 0], [bx, by, 0], [bx, by, 0], [ax, ay, 0]], 2 * zi > .08 ? ends(2 * zi) : NONE);
  }
  return out;
}
// a slab with round corners, seen from the front
function slab(w, h, d, round, bevel) {
  const r = Math.max(.001, Math.min(round ?? Math.min(w, h) * .12, w / 2 - .001, h / 2 - .001));
  const cut = Math.max(0, Math.min(bevel ?? Math.min(w, h, d) * .18, r, d / 2 - .0005)), steps = r < .05 ? 1 : r < .14 ? 3 : 5, pts = [];
  [[w / 2 - r, h / 2 - r], [r - w / 2, h / 2 - r], [r - w / 2, r - h / 2], [w / 2 - r, r - h / 2]].forEach(([cx, cy], k) => {
    for (let i = 0; i <= steps; i++) { const a = (k + i / steps) * Math.PI / 2; pts.push([cx, cy, Math.cos(a), Math.sin(a)]); }
  });
  const sides = pts.map(([, , c, s], i) => { const next = pts[(i + 1) % pts.length]; return [[c, s], [next[2], next[3]]]; });
  return { faces: extrude(pts.map(([x, y, c, s]) => [x + r * c, y + r * s]), pts.map(([x, y, c, s]) => [x + (r - cut) * c, y + (r - cut) * s]), sides, d, cut), thin: middle(w, h, d) };
}
// any convex outline of [x, y], d thick
function prism(points, d, cut = Math.min(.014, d * .3)) {
  const n = points.length, turn = points.reduce((a, [x, y], i) => a + x * points[(i + 1) % n][1] - points[(i + 1) % n][0] * y, 0) > 0 ? 1 : -1;
  const away = points.map(([x, y], i) => { const [X, Y] = points[(i + 1) % n], l = Math.hypot(X - x, Y - y) || 1; return [(Y - y) / l * turn, -(X - x) / l * turn]; });
  const inner = points.map(([x, y], i) => {
    const a = away[(i + n - 1) % n], b = away[i], mx = a[0] + b[0], my = a[1] + b[1], l = Math.hypot(mx, my) || 1, k = cut / Math.max(.35, (mx * b[0] + my * b[1]) / l);
    return [x - mx / l * k, y - my / l * k];
  });
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  return { faces: extrude(points, inner, away.map(e => [e, e]), d, cut), thin: middle(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), d) };
}

function cyl(d, h, { top = d, tess = 12, cap: shut = true } = {}) {
  const out = [], a = d / 2, b = top / 2, flat = tess <= 6, long = Math.hypot(h, a - b);
  const at = (r, y, t) => [Math.cos(t) * r, y, Math.sin(t) * r], away = t => unit([Math.cos(t) * h, a - b, Math.sin(t) * h]);
  for (let i = 0; i < tess; i++) {
    const s = i / tess * TAU, t = (i + 1) / tess * TAU, n = away((s + t) / 2);
    face(out, [at(a, -h / 2, s), at(a, -h / 2, t), at(b, h / 2, t), at(b, h / 2, s)], flat ? n : [away(s), away(t), away(t), away(s)], ends(long), [.7, .7, 1, 1]);
  }
  if (shut) for (const [y, r, up] of [[h / 2, b, 1], [-h / 2, a, -1]]) if (r > .004) cap(out, Array.from({ length: tess }, (_, i) => at(r, y, i / tess * TAU)), [0, up, 0]);
  return { faces: out, thin: Math.max(d, top) };
}

function ball(x, y = x, z = x, seg = 10) {
  const out = [], R = Math.max(5, Math.round(seg * .8)), S = Math.min(22, R * 2);
  const at = (i, j) => { const a = i / R * Math.PI - Math.PI / 2, t = j / S * TAU; return [Math.cos(a) * Math.cos(t) * x / 2, Math.sin(a) * y / 2, Math.cos(a) * Math.sin(t) * z / 2]; };
  const n = p => unit([p[0] / (x * x), p[1] / (y * y), p[2] / (z * z)]);
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) {
    const p = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], lo = .7 + .3 * i / R, hi = .7 + .3 * (i + 1) / R;
    face(out, p, p.map(v => n(v)), NONE, [lo, lo, hi, hi]);
  }
  return { faces: out, thin: middle(x, y, z) };
}

// flat, in the x-z plane, as Babylon's
function torus(D, t, tess = 24) {
  const out = [], R = D / 2, r = t / 2, K = t < .07 ? 5 : 8;
  const at = (i, k) => { const a = i / tess * TAU, b = k / K * TAU, c = R + r * Math.cos(b); return [c * Math.cos(a), r * Math.sin(b), c * Math.sin(a)]; };
  const n = (i, k) => { const a = i / tess * TAU, b = k / K * TAU; return [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)]; };
  for (let i = 0; i < tess; i++) for (let k = 0; k < K; k++) face(out, [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], [n(i, k), n(i + 1, k), n(i + 1, k + 1), n(i, k + 1)]);
  return { faces: out, thin: t };
}

// round the y axis: profile [[r, y], …] from below up. lines: which of its points carry a rim of light
function lathe(profile, sides = 14, lines = []) {
  const out = [], n = profile.map((p, i) => {
    const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l];
  });
  for (let i = 0; i + 1 < profile.length; i++) {
    const [r0, y0] = profile[i], [r1, y1] = profile[i + 1], long = Math.hypot(r1 - r0, y1 - y0) || .001, low = lines.includes(i), high = lines.includes(i + 1);
    const q = low && high ? ends(long) : low ? [[0, long, 99, long], [0, long, 99, long], [0, 0, 99, long], [0, 0, 99, long]]
      : high ? [[0, 0, 99, long], [0, 0, 99, long], [0, long, 99, long], [0, long, 99, long]] : NONE;
    for (let j = 0; j < sides; j++) {
      const s = j / sides * TAU, t = (j + 1) / sides * TAU;
      const at = (r, y, a) => [Math.cos(a) * r, y, Math.sin(a) * r], way = (k, a) => [Math.cos(a) * n[k][0], n[k][1], Math.sin(a) * n[k][0]];
      face(out, [at(r0, y0, s), at(r0, y0, t), at(r1, y1, t), at(r1, y1, s)], [way(i, s), way(i, t), way(i + 1, t), way(i + 1, s)], q, [.75, .75, 1, 1]);
    }
  }
  const rs = profile.map(p => p[0]), ys = profile.map(p => p[1]);
  return { faces: out, thin: Math.min(2 * Math.max(...rs), Math.max(...ys) - Math.min(...ys)) };
}
function capsule(r, long) {
  const half = Math.max(0, long / 2 - r), profile = [];
  for (let i = 0; i <= 4; i++) { const a = (i / 4 - 1) * Math.PI / 2; profile.push([r * Math.cos(a), -half + r * Math.sin(a)]); }
  for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; profile.push([r * Math.cos(a), half + r * Math.sin(a)]); }
  return { faces: lathe(profile, 12).faces, thin: 2 * r };
}
// tubes along arcs of a circle in the x-y plane: [from, how far] each, in radians
function tubes(R, t, arcs, steps, sides) {
  const out = [];
  const at = (a, p) => [(R + t * Math.cos(p)) * Math.cos(a), (R + t * Math.cos(p)) * Math.sin(a), t * Math.sin(p)];
  const n = (a, p) => [Math.cos(p) * Math.cos(a), Math.cos(p) * Math.sin(a), Math.sin(p)];
  for (const [from, span] of arcs) for (let s = 0; s < steps; s++) for (let k = 0; k < sides; k++) {
    const a = from + span * s / steps, b = from + span * (s + 1) / steps, p = k / sides * TAU, q = (k + 1) / sides * TAU;
    face(out, [at(a, p), at(b, p), at(b, q), at(a, q)], [n(a, p), n(b, p), n(b, q), n(a, q)]);
  }
  return { faces: out, thin: 2 * t };
}
// a half round that hangs: the scallop of an awning
function scallop(half, deep) {
  const out = [];
  cap(out, Array.from({ length: 11 }, (_, i) => [half * Math.cos(i / 10 * Math.PI), -deep * Math.sin(i / 10 * Math.PI), 0]), [0, 0, 1]);
  return { faces: out, thin: Math.min(2 * half, deep) };
}
const geo = {
  box, slab, prism, cyl, ball, torus, capsule, lathe, scallop,
  arc: (R, t, from, span) => tubes(R, t, [[from, span]], 10, 6),
  dashes: (R, t, n, duty = .55) => tubes(R, t, Array.from({ length: n }, (_, i) => [i / n * TAU, duty / n * TAU]), 4, 5),
};

// ================================================================================================ the workshop
// The lights that are no part of a shape are one shader, so that they cost one. kind 0: a soft glow. 1: you, small, a ball
// of gold with a bright rim (uA its light). 2: dashes of light that run round a doorway (uA how much is seen, uB how
// bright, uRun how far they ran). 3: thin light in a door, brightest at its frame (uA its light)
const GLOW_VERTEX = `precision highp float; attribute vec3 position, normal; attribute vec2 uv; uniform mat4 world, viewProjection; varying vec3 vP, vN; varying vec2 vU;
void main(){ vec4 p = world * vec4(position, 1.); vP = p.xyz; vN = mat3(world) * normal; vU = uv; gl_Position = viewProjection * p; }`;
const GLOW_SHADER = `varying vec3 vP, vN; varying vec2 vU; uniform vec3 uTone; uniform float uKind, uA, uB, uRun;
void main(){
  if (uKind < .5) { float d = length(vU - .5) * 2.; gl_FragColor = vec4(uTone, uA * exp(-d * d * 4.) * (1. - smoothstep(.7, 1., d))); }
  else if (uKind < 1.5) {
    float f = clamp(1. - abs(dot(normalize(vP - uEye), normalize(vN))), 0., 1.);
    gl_FragColor = vec4(vec3(.012, .005, .001) + (GOLD * (.62 + .5 * f * f + 2.4 * pow(f, 5.)) + vec3(1., .9, .76) * smoothstep(.8, .96, f) * 1.4) * uA, 1.);
  } else if (uKind < 2.5) { if (fract(vU.x * 44. + uRun) > .55) discard; gl_FragColor = vec4(vec3(.8, .86, 1.) * uB, uA); }
  else {
    vec2 e = min(vU, 1. - vU) * vec2(2.55, 4.3); float edge = exp(-max(min(e.x, 4.3 * (1. - vU.y)), 0.) / .16);
    float lines = smoothstep(.86, 1., sin(vU.y * 46. - uTime * 2.2)) * (1. - vU.y);
    gl_FragColor = vec4(1.5, 1.18, .82, clamp((.06 + .34 * edge + .14 * lines) * uA, 0., 1.));
  }
}`;
export function glow(stage, name, kind, blend = null) {
  const m = material(stage, name, GLOW_VERTEX, GLOW_SHADER, { attributes: ['position', 'normal', 'uv'], uniforms: ['uTone', 'uKind', 'uA', 'uB', 'uRun'], blend });
  m.setFloat('uKind', kind);
  return m;
}
// the dark under a thing (uA, from uFrom to uTo metres out), and a thin ring of light round it (uLine 0: none)
const MARK_SHADER = `float d = length(vM), e = max(fwidth(d), .002), line = uLine * (1. - smoothstep(.016, .016 + 1.4 * e, abs(d - .9))), dark = uA * (1. - smoothstep(uFrom, uTo, d));
  gl_FragColor = vec4(uTint * line * 1.3 + vec3(0., .004, .012) * (1. - line), max(line * .9, dark));`;
// what a part named without a colour of its own is made of
const NAMED = { paint: '#5C86D6', gloss: '#7AA0E6', knit: '#9A82E0', plank: '#3F79CF', beam: '#2C5BA8', iron: '#243C6C', brass: '#BFE6FF', stone: '#8494C4', glass: '#5FD4FF' };
const THIN = .075; // m
// body: its own colour, dark; rim: its colour, bright. thin parts are lines of light, a dark colour stays dark
function glassFor(c, thin) {
  const top = Math.max(c[0], c[1], c[2]);
  if (top < .045) return { body: c, rim: [.05, .08, .2], glow: 0, power: .5 };
  const rim = c.map(v => v / top * .82 + .12);
  if (thin) return { body: rim.map(v => v * .35), rim, glow: .8, power: .35 };
  const k = Math.min(.55, .06 / (.2126 * c[0] + .7152 * c[1] + .0722 * c[2] + .02));
  return { body: c.map(v => v * k), rim, glow: 0, power: .9 };
}

const shops = new WeakMap();
export function workshop(stage, kit) {
  let shop = shops.get(kit);
  if (shop) return shop;
  const B = globalThis.BABYLON, scene = stage.scene;
  const casting = new WeakSet(), dirty = new Set();
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
  const rgb = c => (Array.isArray(c) ? c : hex(c)); // '#rrggbb' or [r, g, b] in sRGB
  const linear = c => (Array.isArray(c) ? c : lin(c)); // an array is linear already
  const vec = a => new B.Vector3(...a);
  const Z = new B.Vector3(0, 0, 1), UP = new B.Vector3(0, 1, 0);
  scene.onBeforeRenderObservable.add(() => {
    for (const write of dirty) write();
    dirty.clear();
  });

  const matrix = (at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], quat) =>
    B.Matrix.Compose(vec(scale), quat ?? B.Quaternion.RotationYawPitchRoll(rot[1], rot[0], rot[2]), vec(at));
  const scaleOf = M => Math.cbrt(Math.abs(M.determinant()));
  // the faces of a shape, moved by M, into the kit's builder
  function emit(kb, faces, M) {
    const k = scaleOf(M), turn = B.Matrix.Transpose(B.Matrix.Invert(M)), p = new B.Vector3(), n = new B.Vector3();
    const at = v => { B.Vector3.TransformCoordinatesFromFloatsToRef(v[0], v[1], v[2], M, p); return [p.x, p.y, p.z]; };
    const way = v => { B.Vector3.TransformNormalFromFloatsToRef(v[0], v[1], v[2], turn, n); n.normalize(); return [n.x, n.y, n.z]; };
    for (const f of faces) kb.quad(at(f.p[0]), at(f.p[1]), at(f.p[2]), at(f.p[3]), { n: f.n.map(v => way(v)), q: f.q.map(v => [v[0] * k, v[1] * k, v[2] * k, v[3] * k]), shades: f.s });
  }

  // ---- a thing is built of parts, one mesh in all (and one more for what is clear glass) ----
  function build() {
    const parts = [], stack = [B.Matrix.Identity()];
    const b = {
      geo,
      // what is added until pop() is moved, turned and scaled as a whole
      push(at, rot, scale) { stack.push(matrix(at, rot, scale).multiply(stack.at(-1))); return b; },
      pop() { stack.pop(); return b; },
      // tone: how much of its colour the body keeps (as glass it is dark, a few hundredths to a half); glow: how much of
      // that it gives off. For what has to read as solid: paper, stripes, socks
      add(made, shape, at, { rot, quat, scale, colour, lamp, tone, glow } = {}) {
        parts.push({ made, shape, M: matrix(at, rot, scale, quat).multiply(stack.at(-1)), colour, lamp, tone, glow });
        return b;
      },
      box: (m, [x, y, z], at, o) => b.add(m, box(x, y, z, o), at, o),
      slab: (m, [x, y, z], at, o = {}) => b.add(m, slab(x, y, z, o.round, o.bevel), at, o),
      cyl: (m, d, h, at, o = {}) => b.add(m, cyl(d, h, o), at, o),
      ball(m, size, at, o = {}) {
        const [x, y = x, z = x] = [size].flat();
        return b.add(m, ball(x, y, z, o.seg), at, o);
      },
      torus: (m, d, thick, at, o = {}) => b.add(m, torus(d, thick, o.tess), at, o),
      capsule: (m, r, long, at, o) => b.add(m, capsule(r, long), at, o),
      // a small light of its own colour, which light(id, colour, k) changes later
      lamp: (id, shape, at, o = {}) => b.add('light', shape, at, { ...o, lamp: id }),
      // a foot of glass under what is wider than a metre: it reaches .65 m down (the land is drawn in steps of .6 m), so
      // that nothing floats over a step
      plate: (w, d, { x = 0, z = 0, colour = '#3E6FA8', round = .16 } = {}) => b.slab('stone', [w, d, .71], [x, -.295, z], { rot: [Math.PI / 2, 0, 0], round, bevel: .05, colour }),
      // → { node, meshes, light(lamp, colour, k), dim(k), setEnabled(on) }. cast: it throws a shadow; own: dim() may darken it
      finish({ name = 'thing', parent = null, at = [0, 0, 0], cast = true, own = false } = {}) {
        const node = new B.TransformNode(name, scene);
        node.parent = parent;
        node.position.set(...at);
        node.computeWorldMatrix(true);
        const solid = kit.build(), sheer = kit.build(), ranges = [];
        for (const { made, shape, M, colour, lamp, tone, glow } of parts) {
          const clear = made === 'glass' && lamp == null, kb = clear ? sheer : solid;
          let paint;
          if (made === 'light') {
            const c = rgb(colour ?? '#FFFFFF').map(v => srgb(v));
            paint = { body: c, rim: c, glow: 1.1, power: .25 };
          } else {
            const c = linear(colour ?? NAMED[made] ?? NAMED.paint);
            paint = glassFor(c, shape.thin * scaleOf(M) < THIN);
            if (tone != null) paint.body = c.map(v => v * tone);
            if (glow != null) paint.glow = glow;
          }
          if (clear) paint.body = paint.body.map(v => v * .35);
          kb.paint(paint.body, paint.rim, { glow: paint.glow, power: paint.power });
          const from = kb.count();
          emit(kb, shape.faces, M);
          if (lamp != null) ranges.push({ lamp, from, to: kb.count() });
        }
        const mesh = solid.count() ? solid.done(name, { parent: node, cast, updatable: ranges.length > 0 || own }) : null;
        const glass = sheer.count() ? sheer.done(`${name}:glass`, { parent: node, cast: false, more: { blend: B.Constants.ALPHA_ADD } }) : null;
        if (cast && mesh) casting.add(mesh);
        const live = mesh && (ranges.length || own);
        const C = live ? new Float32Array(mesh.getVerticesData('c')) : null, E = live ? new Float32Array(mesh.getVerticesData('e')) : null;
        const C0 = C?.slice(), E0 = E?.slice(), isLamp = live ? new Uint8Array(C.length / 4) : null;
        for (const r of ranges) isLamp.fill(1, r.from, r.to);
        const write = () => { mesh.updateVerticesData('c', C); mesh.updateVerticesData('e', E); };
        let dimmed = 1;
        return {
          node,
          meshes: [mesh, glass].filter(Boolean),
          light(id, colour, k = 1) {
            const c = rgb(colour).map(v => Math.fround(srgb(v * k)));
            for (const r of ranges) {
              if (r.lamp !== id) continue;
              const i = r.from * 4;
              if (C[i] === c[0] && C[i + 1] === c[1] && C[i + 2] === c[2]) continue;
              for (let v = r.from; v < r.to; v++) { C.set(c, v * 4); E.set(c, v * 4); }
              dirty.add(write);
            }
          },
          dim(k) {
            if (!C || k === dimmed) return;
            dimmed = k;
            for (let v = 0; v < isLamp.length; v++) {
              if (isLamp[v]) continue;
              for (let j = v * 4; j < v * 4 + 3; j++) { C[j] = C0[j] * k; E[j] = E0[j] * k; }
            }
            dirty.add(write);
          },
          setEnabled: on => node.setEnabled(on),
        };
      },
    };
    return b;
  }

  // ---- glows, small lights (kit.lights), dark spots and what moves ----
  const dark = () => Array(8).fill(0);
  // a soft glow that faces you, `size` across, round a lamp or a small thing of parent. show(colour, alpha): 0 and it is gone
  function halo(parent, at, size) {
    const mesh = B.MeshBuilder.CreatePlane('t10:halo', { size }, scene);
    const m = glow(stage, 't10:halo', 0, B.Constants.ALPHA_ADD);
    Object.assign(mesh, { material: m, parent, billboardMode: B.Mesh.BILLBOARDMODE_ALL, isPickable: false });
    mesh.position.set(...at);
    mesh.setEnabled(false);
    let said = '';
    return {
      mesh,
      show(colour, alpha) {
        const c = rgb(colour), key = `${c.map(v => v.toFixed(3))}|${alpha.toFixed(3)}`;
        if (key === said) return;
        said = key;
        mesh.setEnabled(alpha > .02);
        m.setVector3('uTone', new B.Vector3(...c.map(v => srgb(Math.min(1.3, v)))));
        m.setFloat('uA', Math.min(1, alpha));
      },
    };
  }
  // a flat mark of MARK_SHADER, `size` across. tint: the ring's colour, linear
  function mark(name, size, { dark, from, to, tint = null }, parent = null) {
    const mesh = kit.mark(name, size, size, MARK_SHADER, { heads: 'uniform vec3 uTint; uniform float uLine, uA, uFrom, uTo;', uniforms: ['uTint', 'uLine', 'uA', 'uFrom', 'uTo'], parent });
    const m = mesh.material;
    m.setVector3('uTint', new B.Vector3(...(tint ?? [0, 0, 0])));
    for (const [key, v] of Object.entries({ uLine: tint ? 1 : 0, uA: dark, uFrom: from, uTo: to })) m.setFloat(key, v);
    return mesh;
  }
  // the dark under what moves or goes, and so is not in the one shadow map
  function shade(root, radius, alpha, lift = .035) {
    const mesh = mark('t10:shade', radius * 2, { dark: alpha, from: .3 * radius, to: radius }, root);
    mesh.position.y = lift;
    return mesh;
  }
  // n small lights that are moved one by one: place(i, x, y, z, k)
  function motes(root, n, size, colour, power) {
    const c = rgb(colour).map(v => srgb(v) * power), made = kit.lights('t10:motes', Array.from({ length: n }, dark), { parent: root });
    return { mesh: made.mesh, place(i, x, y, z, k = 1) { made.set(i, x, y, z, size * .55 * k, ...c, .7); } };
  }
  // a burst of 24 lights of one colour, out and down in .9 s
  function sparks(root, from = [0, 0, 0]) {
    const made = kit.lights('t10:sparks', Array.from({ length: 24 }, dark), { parent: root });
    made.count(0);
    let t = 0, c = [1, 1, 1];
    const origin = [...from];
    return {
      origin,
      start(colour) { c = rgb(colour).map(v => srgb(v) * 1.3); t = .001; },
      dispose: () => made.mesh.dispose(),
      // false once it is over
      update(dt) {
        if (!t) return false;
        t += dt;
        if (t > .9) { t = 0; made.count(0); return false; }
        const out = 1.2 * (1 - Math.exp(-6 * t));
        for (let i = 0; i < 24; i++) {
          const up = 1 - 2 * (i + .5) / 24, r = Math.sqrt(1 - up * up), a = i * 2.39996, k = (1 - t / .9) * (.8 + (i % 3) * .3);
          made.set(i, origin[0] + out * r * Math.cos(a), origin[1] + out * up * .8 - 1.6 * t * t, origin[2] + out * r * Math.sin(a), .085 * k, ...c, .7);
        }
        made.count(24);
        return true;
      },
    };
  }

  shop = {
    B, kit, stage, geo, build, rgb, linear, Z,
    halo, mark, shade, motes, sparks,
    // where a point of a thing's own metres is in the world
    world(m, x, z) {
      const c = Math.cos(m.facing), s = Math.sin(m.facing);
      return [m.x + x * c + z * s, m.z - x * s + z * c];
    },
    // the way along `dir`, and the turn that lays what stands upright along it
    along(dir) {
      const v = vec(dir), long = v.length(), quat = new B.Quaternion();
      v.scaleInPlace(1 / long);
      B.Quaternion.FromUnitVectorsToRef(UP, v, quat);
      return { dir: v, long, quat };
    },
    // the turn that makes +z look along `dir`
    facing(dir) {
      const q = new B.Quaternion();
      B.Quaternion.FromUnitVectorsToRef(Z, vec(dir).normalize(), q);
      return q;
    },
    // the one shadow map is drawn anew, for what has come back under root
    recast(root) {
      for (const mesh of root.getChildMeshes()) if (casting.has(mesh)) stage.cast(mesh);
    },
  };
  shops.set(kit, shop);
  return shop;
}

// ================================================================================================ the things
const UP = .9;               // the middle of a thing over the ground (or the roof, the plate, the jetty)
const RISE = 1.35;           // and this much more as you come up to it: at .9 m you stand between it and your own eyes
const TURN = TAU / 12;       // once round in 12 s
const FAR = 70;              // m: further off a thing is a speck, and is not drawn
const BOAT_TINT = '#5FD4FF'; // the one name with no thing under it (version 3)
const TRACE = 1.5;           // m: the ring on the place of what you rejected
const READ = 15;             // m from you: its words can be read, and are gone 3 m further off
// a colour of the rings on the floor (view/light.js wants linear light; over 1 glows)
const glowing = (c, k) => lin(c).map(v => v * k);
const BED = glowing('#04122B', 1), LILAC = glowing('#C9B8FF', 1.15); // that ring: a dark bed, or lilac is lost on bright ground
const GOLD = glowing('#FFB84D', 1.5);                                // the ring round the foot of the beam
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const plinthAt = at => PLINTHS.find(p => Math.hypot(p.x - at[0], p.z - at[1]) < 1);
// where a thing at `at` stands: on its plinth (view/places.js), on the y the game gives it, or on the drawn land
function floorOf(at, y) {
  const p = plinthAt(at);
  return p ? Math.max(p.y, shown(p.x, p.z) - .15) + .27 : y ?? shown(...at);
}
// the height of a flat ring round it where that is not the land, else null: view/light.js lays a ring on the land itself
export const flatOf = (at, y) => (plinthAt(at) || y != null ? floorOf(at, y) : null);

// ---- the beam: it begins above what stands where it points, so that it covers neither it nor its face ----
const HIGH = 70;             // m, the column of light
const CLEAR = 1.6;           // m over the top of what stands there, and 3 m more until it is all there
// what stands at a spot: id → { x, z, top, r: of the ring round its foot, floor: null, or what that ring lies on }.
// machines.js writes here too
export const tops = new Map();
// what the beam points at from in front of it: [x, z, clear of its top, half its width, its top]. Moti's screen, Roni's,
// the boat's sail
const BEHIND = [[MOTI.x, MOTI.z, MONITOR.y + MONITOR.h / 2 + 1.5, 13, MONITOR.y + MONITOR.h / 2 + .2],
  [RONI.x, RONI.z, MONITOR.y + MONITOR.h / 2 + 2.5, 13, MONITOR.y + MONITOR.h / 2 + 2.2], [BOAT.x, BOAT.z, 8.2, 4, 7.9]];
// spots that are not on the land: the roof, the plates, the jetty
const RAISED = [...Object.values(data.items), ...Object.values(data.climb.spots), ...Object.values(data.scenes.spots ?? {})].filter(t => t.y != null);
const BEAM_VERTEX = `precision highp float; attribute vec3 position, normal; uniform mat4 world, viewProjection; varying vec3 vP, vN;
void main(){ vec4 p = world * vec4(position, 1.); vP = p.xyz; vN = mat3(world) * normal; gl_Position = viewProjection * p; }`;
const BEAM_SHADER = `
varying vec3 vP, vN; uniform float uStart, uGrow, uShows, uFade;
void main(){
  vec3 V = normalize(vP - uEye); float h = max(vP.y - uStart, 0.), k = clamp(h / ${HIGH}., 0., 1.);
  float face = min(abs(dot(normalize(vN.xz), normalize(V.xz))), 1.);
  float a = smoothstep(0., uFade, h) * pow(1. - k, .8) * (.2 + .8 * face * face) * (1. + .2 * sin(h * 2.1 - uTime * 5.)) * (1. - smoothstep(uGrow - .06, uGrow, k)) * uShows;
  a = clamp(a * .8, 0., 1.); // premultiplied: it covers half of what it adds, so it shows on the bright sky too
  gl_FragColor = vec4(mix(vec3(1.3, .55, .04), vec3(1.6, 1.05, .34), face * face * face) * a, a * .5);
}`;

// ---- the things: about a metre, round their middle, their front +z. tint: their colour, linear; hex: the same as written
export const SHAPES = {
  // a thumb up: a palm, four curled fingers, the thumb with its nail, and a cuff with two buttons
  thumb(b) {
    const skin = { colour: '#FF9C74', tone: .3, glow: .24 }, cuff = { colour: '#FFE3D6', tone: .3, glow: .3 };
    b.slab('paint', [.3, .52, .32], [.14, -.13, 0], { round: .13, bevel: .05, ...skin });
    for (let i = 0; i < 4; i++) b.slab('paint', [.32, .12, .36], [-.07, .06 - i * .127, .005], { round: .058, bevel: .028, ...skin });
    // the thumb: its own outline, cut at the edges, so that they are lit
    b.add('paint', prism([[-.09, .02], [.14, .02], [.21, .3], [.245, .47], [.235, .54], [.19, .6], [.12, .615], [.065, .575], [.03, .5]], .27, .055), [0, 0, 0], { ...skin, glow: .36 });
    b.slab('paint', [.1, .14, .03], [.155, .46, .137], { rot: [0, 0, -.22], round: .048, bevel: .01, ...cuff });
    b.slab('brass', [.16, .56, .4], [.38, -.15, 0], { round: .045, bevel: .03, ...cuff });
    b.box('brass', [.04, .58, .42], [.29, -.15, 0], { colour: '#8FF5E1' });
    for (const y of [-.32, .02]) for (const z of [-.2, .2]) b.ball('brass', .065, [.385, y, z], { colour: '#FFFFFF' });
  },
  // a rough block of smoky glass, as it was broken out, on lumps of itself, with light in its cracks. The words are cut in
  // by make()
  stone(b) {
    const smoke = '#8C9CC8';
    b.add('stone', prism([[-.5, -.64], [.47, -.66], [.57, -.3], [.44, .06], [.53, .38], [.3, .6], [.04, .52], [-.27, .7], [-.53, .42], [-.47, .08], [-.6, -.3]], .44, .06), [0, 0, 0], { colour: smoke });
    b.add('stone', prism([[-.2, -.2], [.16, -.24], [.22, .06], [.02, .2], [-.22, .04]], .3, .04), [-.47, -.58, .05], { rot: [0, .5, .2], colour: '#58689A' });
    b.add('stone', prism([[-.18, -.16], [.17, -.17], [.13, .11], [-.05, .17], [-.2, .03]], .26, .035), [.5, -.62, -.08], { rot: [0, -.7, -.15], colour: '#58689A' });
    for (const [x, y, z, s] of [[.3, -.66, .26, .11], [-.14, -.68, .27, .08], [.6, -.66, .14, .07]]) b.box('stone', [s, s, s], [x, y, z], { rot: [.5, .7, .3], colour: smoke });
    for (const [x, y, w, a] of [[-.34, .5, .22, .55], [.33, -.44, .24, -.7], [-.3, -.48, .16, .9], [.34, .44, .12, -.4], [-.44, -.14, .14, -1.2]]) {
      for (const z of [-.222, .222]) b.lamp('cut', box(w, .016, .006, { bevel: 0 }), [x, y, z], { rot: [0, 0, a], colour: '#BFD8FF' });
    }
  },
  // a book: covers in its tint, pages, spine bands, corners, a clasp, a seal and a ribbon
  book(b, tint, hex) {
    const cover = tint.map(v => v * .8);
    for (const z of [-.115, .115]) b.slab('gloss', [.76, .98, .055], [0, 0, z], { round: .035, bevel: .018, colour: cover });
    b.slab('gloss', [.1, .98, .285], [-.37, 0, 0], { round: .045, bevel: .03, colour: cover });
    b.box('paint', [.66, .91, .17], [.01, 0, 0], { colour: '#AFC3EE' });
    for (const z of [-.05, 0, .05]) b.box('paint', [.008, .86, .008], [.343, 0, z], { colour: '#F0F6FF' });
    for (const y of [-.3, 0, .3]) b.box('brass', [.12, .045, .32], [-.37, y, 0], { colour: '#E8F2FF' });
    for (const x of [-.24, .31]) for (const y of [-.42, .42]) for (const z of [-.147, .147]) b.box('brass', [.12, .12, .022], [x, y, z]);
    b.box('brass', [.09, .15, .31], [.38, 0, 0]);
    for (const z of [-.147, .147]) b.torus('brass', .32, .028, [.03, .06, z], { rot: [Math.PI / 2, 0, 0], tess: 28 });
    for (const z of [-.15, .15]) b.lamp('seal', ball(.13, .13, .04), [.03, .06, z], { colour: hex });
    b.box('paint', [.07, .26, .016], [.14, -.58, 0], { colour: '#FF6F91' });
  },
  // lockpicks on a ring
  tools(b, tint) {
    const steel = '#BFD6FF';
    b.torus('brass', .4, .045, [0, .36, 0], { rot: [Math.PI / 2, 0, 0], tess: 32, colour: '#EAF4FF' });
    [-.55, -.02, .5].forEach((turn, i) => {
      b.push([0, .17, (i - 1) * .075], [0, 0, turn]);
      b.torus('iron', .13, .028, [0, 0, 0], { rot: [Math.PI / 2, 0, 0], tess: 16, colour: steel });
      b.slab('gloss', [.13, .26, .1], [0, -.19, 0], { round: .05, bevel: .028, colour: tint.map(v => v * .85) });
      for (const y of [-.12, -.19, -.26]) b.box('gloss', [.14, .016, .106], [0, y, 0], { colour: '#E8FFD0' });
      b.cyl('iron', .045, .4, [0, -.52, 0], { tess: 8, colour: steel });
      if (i === 0) b.torus('brass', .12, .028, [.055, -.73, 0], { rot: [Math.PI / 2, 0, 0], tess: 16, colour: steel });
      else if (i === 1) for (const [y, w] of [[-.7, .1], [-.63, .07]]) b.box('brass', [w, .035, .03], [w / 2, y, 0], { colour: steel });
      else b.box('brass', [.17, .04, .032], [.07, -.72, 0], { rot: [0, 0, .5], colour: steel });
      b.pop();
    });
  },
  // a white hat with a navy band
  hat(b) {
    const navy = '#3A55C8', white = { colour: '#E8EEFF', tone: .42, glow: .34 };
    b.push([0, 0, 0], [.24, 0, 0]);
    b.cyl('paint', 1.18, .055, [0, -.17, 0], { ...white, tess: 32 });
    b.torus('paint', 1.18, .035, [0, -.17, 0], { colour: '#FFFFFF', tess: 40 });
    b.cyl('paint', .66, .38, [0, .04, 0], { top: .57, ...white, tess: 28 });
    b.ball('paint', [.57, .12, .57], [0, .23, 0], { ...white, seg: 14 });
    b.cyl('gloss', .672, .12, [0, -.08, 0], { top: .645, colour: navy, tess: 28 });
    b.torus('paint', .652, .018, [0, -.01, 0], { colour: '#FFFFFF', tess: 32 });
    b.torus('brass', .1, .022, [0, -.08, .34], { rot: [Math.PI / 2, 0, 0], tess: 14, colour: '#FFFFFF' });
    b.pop();
  },
  // a note in a bottle of clear glass
  bottle(b, tint, hex) {
    b.cyl('paint', .17, .44, [0, -.13, 0], { rot: [0, 0, .2], colour: '#FFE6BE', tess: 14 });
    b.torus('paint', .178, .024, [.022, -.11, 0], { rot: [0, 0, .2], colour: '#FF6F91', tess: 18 });
    b.cyl('paint', .12, .12, [0, .46, 0], { colour: '#D6A060', tess: 14 });
    b.add('glass', lathe([[.001, -.42], [.2, -.41], [.225, -.36], [.225, .14], [.18, .22], [.075, .29], [.07, .42]], 24), [0, 0, 0], { colour: tint });
    for (const [d, y, t] of [[.15, .43, .032], [.45, .15, .02], [.45, -.36, .026], [.38, -.42, .018]]) b.lamp('rim', torus(d, t, 28), [0, y, 0], { colour: hex });
    for (const a of [.6, .6 + Math.PI]) b.lamp('gleam', box(.012, .46, .012, { bevel: 0 }), [Math.cos(a) * .228, -.11, Math.sin(a) * .228], { colour: '#DFF6FF' });
  },
  // a crate of glass planks, tied with a ribbon and a bow
  crate(b, tint) {
    const wood = '#4C74C8';
    b.box('plank', [.7, .7, .7], [0, 0, 0], { bevel: .02, colour: '#2E4A8A' });
    for (const x of [-.37, .37]) for (const z of [-.37, .37]) b.box('beam', [.1, .84, .1], [x, 0, z], { colour: wood });
    for (const y of [-.37, .37]) for (const s of [-.37, .37]) {
      b.box('beam', [.66, .1, .1], [0, y, s], { colour: wood });
      b.box('beam', [.1, .1, .66], [s, y, 0], { colour: wood });
    }
    for (const y of [-.12, .12]) for (const s of [-.353, .353]) {
      b.box('plank', [.62, .016, .008], [0, y, s], { colour: '#9CC2FF' });
      b.box('plank', [.008, .016, .62], [s, y, 0], { colour: '#9CC2FF' });
    }
    b.box('gloss', [.86, .88, .14], [0, 0, 0], { colour: tint });
    b.box('gloss', [.14, .885, .86], [0, 0, 0], { colour: tint });
    for (const s of [-1, 1]) {
      b.torus('gloss', .26, .07, [.12 * s, .53, 0], { rot: [Math.PI / 2, s * .5, s * .5], colour: tint, tess: 20 });
      b.box('gloss', [.08, .02, .32], [.08 * s, .452, .2], { rot: [0, s * .55, 0], colour: tint });
    }
    b.ball('gloss', .13, [0, .5, 0], { colour: '#FFD6F0' });
  },
  // the two bars of a pause, in two rings
  pause(b, tint, hex) {
    for (const x of [-.18, .18]) {
      b.slab('gloss', [.21, .68, .2], [x, 0, 0], { round: .075, bevel: .05, colour: tint });
      for (const y of [-.38, .38]) b.slab('brass', [.27, .075, .27], [x, y, 0], { round: .02, bevel: .02 });
      b.lamp('core', box(.028, .46, .208, { bevel: 0 }), [x, 0, 0], { colour: hex });
    }
    b.torus('brass', 1.18, .055, [0, 0, 0], { rot: [Math.PI / 2, 0, 0], tess: 48, colour: '#E8F6FF' });
    b.torus('brass', 1.02, .018, [0, 0, 0], { rot: [Math.PI / 2, 0, 0], tess: 48, colour: hex });
    for (const [x, y] of [[0, .59], [0, -.59], [.59, 0], [-.59, 0]]) b.ball('brass', .11, [x, y, 0]);
  },
  // a sheet with its corner folded over, lines of writing and a seal
  file(b, tint) {
    b.add('paint', prism([[-.36, -.47], [.36, -.47], [.36, .24], [.13, .47], [-.36, .47]], .06, .012), [0, 0, 0], { colour: '#D4E0FF', tone: .24, glow: .3 });
    b.add('gloss', prism([[.13, .24], [.36, .24], [.13, .47]], .085, .01), [0, 0, 0], { colour: tint });
    for (const [y, w] of [[.13, .4], [.02, .5], [-.09, .46], [-.2, .28]]) for (const z of [-.033, .033]) b.box('paint', [w, .03, .006], [-(.5 - w) / 2 - .02, y, z], { colour: '#6E62B8' });
    for (const z of [-.033, .033]) b.box('paint', [.26, .07, .006], [-.13, .32, z], { colour: tint });
    for (const z of [-.045, .045]) b.cyl('gloss', .17, .02, [.16, -.31, z], { rot: [Math.PI / 2, 0, 0], colour: tint.map(v => v * .8), tess: 16 });
  },
};

export function createProps(stage, kit, { calm = false } = {}) {
  const B = globalThis.BABYLON, scene = stage.scene, w = workshop(stage, kit);
  const all = new Map();   // id → a thing: where it is ('world', 'bag' or 'gone'), its parts, its name, its flight
  const left = new Map();  // id → what is left of a thing you rejected: its place, its words, how far it has come in
  const bursts = [];
  const hoops = createHoops(stage, 32, { calm });
  let time = 0, clock = 0, first = true; // clock: the walker's time, which the ripples run on

  // the place beside the wisp where the bag mark is: left and under it, as you see it
  function aside(heart) {
    const e = stage.eye, f = new B.Vector3(e.tx - e.x, e.ty - e.y, e.tz - e.z).normalize();
    const right = B.Vector3.Cross(f, B.Vector3.Up()).normalize(), up = B.Vector3.Cross(right, f);
    return new B.Vector3(heart.x, heart.y, heart.z).addInPlace(right.scaleInPlace(-.98)).addInPlace(up.scaleInPlace(-.78));
  }

  // ---- the beam ----
  const gold = material(stage, 't10:beam', BEAM_VERTEX, BEAM_SHADER, { attributes: ['position', 'normal'], uniforms: ['uStart', 'uGrow', 'uShows', 'uFade'], blend: B.Constants.ALPHA_PREMULTIPLIED });
  const column = B.MeshBuilder.CreateCylinder('t10:beam', { diameter: .7, height: HIGH, tessellation: 18, cap: B.Mesh.NO_CAP }, scene);
  column.material = gold;
  column.isPickable = false;
  column.setEnabled(false);
  let spot = null, raised = null, wanted = false, grow = 1, shows = 0, start = null, stands = 0, sought = 0, foot = { y: null, r: 1.3 };

  // the top of what stands within 2.5 m of (x, z): what things say of themselves, and what is there to be seen
  function topOf(x, z, base) {
    let top = base;
    for (const o of tops.values()) if (Math.hypot(o.x - x, o.z - z) < 2.5) top = Math.max(top, o.top);
    for (const m of scene.meshes) {
      if (m === column || m.billboardMode || !m.isVisible || !m.isEnabled()) continue;
      const b = m.getBoundingInfo().boundingBox, e = b.extendSizeWorld;
      if (e.y > 6 || e.x > 4 || e.z > 4 || Math.hypot(b.centerWorld.x - x, b.centerWorld.z - z) > 2.5) continue;
      if (b.maximumWorld.y > top && b.minimumWorld.y < base + 8 && m.getTotalVertices()) top = b.maximumWorld.y;
    }
    return top;
  }
  // how high the beam must begin so as not to cover what it points at from in front: the heights over (x, z) that are,
  // for the eye, clear of its top and level with it, or null
  function behind(x, z) {
    const e = stage.eye, bx = x - e.x, bz = z - e.z, near = Math.hypot(bx, bz);
    let need = null;
    for (const [lx, lz, clear, half, top] of BEHIND) {
      const ax = lx - e.x, az = lz - e.z, far = Math.hypot(ax, az);
      if (Math.hypot(lx - x, lz - z) > 45 || far < near + 1 || Math.abs(Math.atan2(bx * az - bz * ax, bx * ax + bz * az)) > Math.atan2(half, far) + .03) continue;
      const seen = h => e.y + (h - e.y) * near / far;
      if (!need || seen(clear) > need.clear) need = { clear: seen(clear), top: seen(top) };
    }
    return need;
  }
  // the highest point over (x, z) that still shows in the picture
  function seenTo(x, z, from) {
    let y = from;
    for (let h = from; h < from + 45; h += 1.5) {
      const p = stage.project({ x, y: h, z });
      if (!p || p.y < innerHeight * .04) break;
      y = h;
    }
    return y;
  }

  // one thing and what stands under it. Gold is kept for you, what is next and the Window: a thing that asks for it is coral
  function make(t) {
    const colour = /^#ffb84d$/i.test(t.tint ?? '') ? '#FF9C74' : t.tint ?? BOAT_TINT;
    const o = { id: t.id, shape: t.shape, tint: colour, node: null, mark: null, sprite: null, where: 'world', fly: null, born: first || calm ? 1 : 0, rise: 0, phase: all.size * 1.9 + .5, lift: UP, top: 1 };
    if (t.item && SHAPES[t.shape]) {
      const node = new B.TransformNode(`thing:${t.id}`, scene), b = w.build();
      SHAPES[t.shape](b, lin(colour), colour);
      b.finish({ name: `thing:${t.id}`, parent: node, cast: false });
      if (t.shape === 'stone') {
        engrave(node, data.items[t.id]?.title);
        o.lift = 1.05;
        o.top = 1.05;
      }
      o.node = node;
    }
    if (t.label) {
      o.sprite = createTag(t.label, 'thing');
      o.sprite.element.style.color = colour;
    }
    return o;
  }
  // words cut into a thing, lit from inside: on its front and on its back
  function engrave(node, words) {
    if (!words) return;
    const list = String(words).split(' '), page = sign(stage, 256, 224);
    page.draw(g => list.forEach((word, i) => write(g, word, 128, 112 + (i - (list.length - 1) / 2) * 88 + 28, { size: 78, weight: 800, colour: '#D4E4FF', align: 'center', most: 244 })));
    const x = .34, h = .3, y = .05, z = .228;
    kit.picture('t10:engraved', [
      { p: [[-x, y - h, z], [x, y - h, z], [x, y + h, z], [-x, y + h, z]], n: [0, 0, 1] },
      { p: [[x, y - h, -z], [-x, y - h, -z], [-x, y + h, -z], [x, y + h, -z]], n: [0, 0, -1] },
    ], page.texture, { glass: false, level: 1.5, blend: B.Constants.ALPHA_ADD, parent: node });
  }
  // the dark under it, and a thin ring of its colour round that
  function place(o) {
    const mesh = w.mark('t10:place', 2.1, { dark: .5, from: .12, to: .7, tint: lin(o.tint) });
    mesh.position.set(o.x, o.floor + .02, o.z);
    return mesh;
  }

  function burst(from, tint) {
    const b = w.sparks(null, [from.x, from.y, from.z]);
    b.start(tint);
    bursts.push(b);
  }

  // flying into your heart (absorb), or to your side (bag)
  function fly(o, dt) {
    const f = o.fly, absorb = f.how === 'absorb';
    f.t += dt;
    const k = Math.min(1, f.t / (absorb ? .5 : .4)), e = k * k * (3 - 2 * k);
    B.Vector3.LerpToRef(f.from, absorb ? new B.Vector3(f.heart.x, f.heart.y, f.heart.z) : aside(f.heart), e, o.node.position);
    o.node.position.y += .5 * Math.sin(Math.PI * k);
    o.node.scaling.setAll(1 - (absorb ? .85 : .65) * e);
    o.node.rotation.y = f.spin + e * TAU;
    if (k < 1) return;
    o.fly = null;
    if (absorb) ring(f.heart.x, f.heart.z, 8, clock);
  }

  return {
    // things: game.things(). What has left the list is gone, unless it is still on its way to you
    set(things) {
      const seen = new Set();
      for (const t of things) {
        if (!(t.item && SHAPES[t.shape]) && !(t.label && !t.item && !t.prop)) continue;
        let o = all.get(t.id);
        if (!o) all.set(t.id, (o = make(t)));
        if (t.label) o.sprite?.say(t.label);
        seen.add(t.id);
        const moved = o.x !== t.at[0] || o.z !== t.at[1];
        Object.assign(o, { where: 'world', x: t.at[0], z: t.at[1], y: t.y ?? null, floor: floorOf(t.at, t.y) });
        if (o.node && moved) {
          o.mark?.dispose(false, true);
          o.mark = place(o);
          if (!o.fly) o.node.position.set(o.x, o.floor + o.lift + o.rise, o.z);
        }
      }
      for (const o of all.values()) if (o.where === 'world' && !seen.has(o.id)) o.where = 'gone';
      for (const o of all.values()) {
        if (o.where === 'world' && o.node) tops.set(o.id, { x: o.x, z: o.z, top: o.floor + o.lift + .65, r: 1.15, floor: flatOf([o.x, o.z], o.y) });
        else tops.delete(o.id);
      }
      first = false;
    },
    // how: 'absorb', 'bag' or 'reject'. heart: the wisp's position, followed while the thing flies
    take(id, how, heart) {
      const o = all.get(id);
      if (!o?.node) return;
      const carried = o.where === 'bag'; // decided later, from the bag: it starts at your side
      o.where = how === 'bag' ? 'bag' : 'gone';
      tops.delete(id);
      o.born = 1;
      o.fly = null;
      if (calm) {
        if (how === 'absorb') ring(heart.x, heart.z, 8, clock);
        return;
      }
      const from = carried ? aside(heart) : o.node.position.clone();
      if (how === 'reject') burst(from, o.tint);
      else o.fly = { how, t: 0, from, heart, spin: o.node.rotation.y };
    },
    // the middle of a thing that stands in the world (not one you carry or have decided), or null. For the line to you
    spot(id) {
      const o = all.get(id);
      return o?.node && o.where === 'world' ? o.node.position.clone() : null;
    },
    // list: game.traces(). A dotted ring where you rejected a thing, and the words over it
    traces(list) {
      const gone = new Set(left.keys());
      for (const t of list) {
        gone.delete(t.id);
        let o = left.get(t.id);
        if (!o) left.set(t.id, (o = { sprite: createTag('', 'trace'), born: first || calm ? 1 : 0, rise: 0 }));
        o.sprite.say(t.text);
        Object.assign(o, { x: t.at[0], z: t.at[1], floor: floorOf(t.at, t.y), ringAt: flatOf(t.at, t.y) });
      }
      for (const id of gone) {
        left.get(id).sprite.dispose();
        left.delete(id);
      }
    },
    // the names over things and over what you rejected, for screen.js to keep apart
    names: () => [...[...all.values()].filter(o => o.sprite).map(o => ({ id: o.id, sprite: o.sprite })),
      ...[...left].map(([id, o]) => ({ id: `trace:${id}`, sprite: o.sprite }))],
    // [x, z] of the place to go next, or null for none
    beam(to) {
      wanted = Boolean(to);
      if (!to || (spot && Math.hypot(to[0] - spot[0], to[1] - spot[1]) < .5)) return;
      spot = [to[0], to[1]];
      raised = RAISED.find(t => Math.hypot(t.at[0] - to[0], t.at[1] - to[1]) < 1)?.y ?? null;
      foot = { y: raised, r: 1.3 };
      start = null;
      sought = 0;
      grow = calm ? 1 : 0;
    },
    // s: the walker, drawn between two steps
    update(s, dt) {
      time += dt;
      clock = s.time ?? time;
      for (const o of all.values()) {
        const here = o.where === 'world', away = Math.hypot(s.x - o.x, s.z - o.z);
        if (o.fly) fly(o, dt);
        else if (here) {
          const near = o.node && Math.abs(s.y - o.floor) < 3.5 ? 1 - sm(3, 6, away) : 0; // not through the library roof
          o.rise = calm ? RISE * near : damp(o.rise, RISE * near, 7, dt);
          if (o.node) {
            o.born = Math.min(1, o.born + dt / .4); // what appears later (the file) grows in
            const bob = calm ? 0 : .08 * Math.sin(time * 2.1 + o.phase);
            const shake = !calm && o.shape === 'crate' && (time + o.phase) % 3 < .4 ? Math.sin(time * 48) : 0;
            o.node.position.set(o.x + .04 * shake, o.floor + o.lift + o.rise + bob, o.z);
            // things turn round; the stone only sways, so that the words cut in it can be read
            const turn = o.shape === 'stone' ? (calm ? 0 : .45 * Math.sin(time * TURN + o.phase)) : calm ? .4 : time * TURN + o.phase;
            o.node.rotation.set(0, turn, .09 * shake);
            o.node.scaling.setAll(o.born);
          }
        }
        o.node?.setEnabled(Boolean(o.fly) || (here && away < FAR));
        o.mark?.setEnabled(here && away < FAR);
        if (o.sprite) hang(o.sprite, stage, o.x, o.floor + o.lift + o.top + o.rise, o.z, here ? 1 : 0);
      }

      hoops.clear();
      for (const o of left.values()) { // it comes in as the burst goes
        o.born = Math.min(1, o.born + dt / .6);
        hoops.add(o.x, o.z, TRACE, BED, .7 * o.born, { y: o.ringAt, thick: .13 });
        hoops.add(o.x, o.z, TRACE, LILAC, o.born, { y: o.ringAt, thick: .075, dashes: 20 });
        const away = Math.hypot(s.x - o.x, s.z - o.z), seen = (1 - sm(READ, READ + 3, away)) * o.born;
        const near = Math.abs(s.y - o.floor) < 3.5 ? RISE * (1 - sm(3, 6, away)) : 0; // the words rise as a thing does
        o.rise = calm ? near : damp(o.rise, near, 7, dt);
        hang(o.sprite, stage, o.x, o.floor + UP + o.rise, o.z, seen);
      }

      // the beam hides within 9 m; a new target grows from where it begins in .6 s
      const near = spot && Math.hypot(s.x - spot[0], s.z - spot[1]) < 9;
      shows = calm ? Number(wanted && !near) : damp(shows, wanted && !near ? 1 : 0, 10, dt);
      grow = Math.min(1, grow + dt / .6);
      column.setEnabled(shows > .01);
      if (shows > .01) {
        if ((sought -= dt) <= 0) { // what stands there may come, go or be built late
          const at = [...tops.values()].find(o => Math.hypot(o.x - spot[0], o.z - spot[1]) < 1);
          if (at) foot = { y: at.floor ?? raised, r: at.r };
          stands = topOf(spot[0], spot[1], raised ?? shown(...spot));
          sought = .4;
        }
        const over = behind(...spot), low = over ? seenTo(spot[0], spot[1], stands) - 2.5 : 0;
        // behind a screen that fills the view it begins at the screen's top, never lower, and is all there at once
        const want = Math.max(stands + CLEAR, over ? Math.min(over.clear + CLEAR, Math.max(over.top, low)) : -Infinity);
        gold.setFloat('uFade', over ? .7 + 2.3 * sm(over.top, over.clear + CLEAR, low) : 3);
        start = start === null || calm ? want : damp(start, want, 5, dt);
        column.position.set(spot[0], start + HIGH / 2, spot[1]);
        gold.setFloat('uStart', start);
        gold.setFloat('uGrow', grow);
        gold.setFloat('uShows', shows);
        hoops.add(spot[0], spot[1], foot.r, GOLD, shows, { y: foot.y, thick: .085 });
      }
      hoops.done();

      for (let i = bursts.length - 1; i >= 0; i--) {
        if (bursts[i].update(dt)) continue;
        bursts[i].dispose();
        bursts.splice(i, 1);
      }
    },
  };
}
