// What the pictures of the places and their toys share (design/architecture.md, sections 5 and 6). DRESS's file.
//   pieces(scene, file) → Promise<{ part: geo }>   assets/<file>.glb cut into its numbered parts, in the game's axes
//   bake(stage, name, parts, list, look) → mesh    one mesh, one draw, of many pieces: [part, x, y, z, turn, scale, tilt, sy]
//   movers(stage, name, parts, list, look)         the same, whose pieces can be set anew one by one (set(i, …), flush())
//   shapes() → { geo, box(…), ball(…) }            pieces of our own, for the same shader (colour per vertex)
//   pixels(shape, text, …)                         words in blocks, on a piece that moves
//   strings(stage, name, spans) → { mesh, pluck, update }   the cables that hum: they shake when touched
//   handles(stage, kit, name, lines) → { update, dispose }  what says a cable is ridden: grips on it, light running along
//   signs(stage, kit, name, list) → { mesh, dispose() }   words on boards: one canvas and one draw for a whole place
//   camera(shape) · lookOfEye(mesh, post, time) · warmPlaces(stage, kit)
// All of it wears the bodies' shader (view/digital.js): no shader of its own, so none is made while you play.
import { eyeOf } from '../../cast/watch.js';
import { bodyMaterial, loadBox, state } from '../../view/digital.js';
import { lin } from '../../view/shade.js';
import { sign, write } from '../../view/text.js';

const cut = new Map(); // file → the promise of its parts
export function pieces(scene, file) {
  let one = cut.get(file);
  if (!one) {
    cut.set(file, one = loadBox(scene, file).then(split));
    one.catch(() => cut.delete(file));
  }
  return one;
}

const blank = () => ({ p: [], n: [], uv: [], c: [], i: [] });

// a .glb → its parts (uv.y says which: 1 - uv.y), the loader's mirroring applied
function split(box) {
  const B = globalThis.BABYLON, parts = {}, at = new B.Vector3(), way = new B.Vector3();
  for (const mesh of box.meshes) {
    if (!mesh.getTotalVertices()) continue;
    const chain = [];
    for (let m = mesh; m; m = m.parent) chain.unshift(m);
    for (const m of chain) m.computeWorldMatrix(true);
    const world = mesh.getWorldMatrix(), map = new Map();
    const P = mesh.getVerticesData('position'), N = mesh.getVerticesData('normal'), U = mesh.getVerticesData('uv'), C = mesh.getVerticesData('color'), I = mesh.getIndices();
    const stride = C.length / (P.length / 3);
    for (let t = 0; t < I.length; t += 3) {
      const part = Math.floor(1.5 - U[I[t] * 2 + 1]), geo = parts[part] ??= blank();
      for (let k = 0; k < 3; k++) {
        const v = I[t + k], key = part * 1e7 + v;
        let j = map.get(key);
        if (j === undefined) {
          B.Vector3.TransformCoordinatesFromFloatsToRef(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], world, at);
          B.Vector3.TransformNormalFromFloatsToRef(N[v * 3], N[v * 3 + 1], N[v * 3 + 2], world, way);
          way.normalize();
          j = geo.p.length / 3;
          map.set(key, j);
          geo.p.push(at.x, at.y, at.z);
          geo.n.push(way.x, way.y, way.z);
          geo.uv.push(U[v * 2], U[v * 2 + 1]);
          geo.c.push(C[v * stride], C[v * stride + 1], C[v * stride + 2], 1);
        }
        geo.i.push(j);
      }
    }
  }
  return parts;
}

// geo's vertices, scaled (sy: and its height again, for what closes like an eye), tilted about its own z (a gate's arm
// lifts with a tilt under 0), turned about y, set down
function place(P, N, first, geo, x, y, z, turn = 0, scale = 1, tilt = 0, sy = 1) {
  const ct = Math.cos(tilt), st = Math.sin(tilt), c = Math.cos(turn), s = Math.sin(turn), n = geo.p.length / 3;
  for (let i = 0; i < n; i++) {
    const j = i * 3, o = (first + i) * 3;
    let px = geo.p[j] * scale, py = geo.p[j + 1] * scale * sy;
    const pz = geo.p[j + 2] * scale;
    [px, py] = [px * ct - py * st, px * st + py * ct];
    P[o] = x + px * c + pz * s; P[o + 1] = y + py; P[o + 2] = z - px * s + pz * c;
    const nx = geo.n[j] * ct - geo.n[j + 1] * st, ny = geo.n[j] * st + geo.n[j + 1] * ct, nz = geo.n[j + 2];
    N[o] = nx * c + nz * s; N[o + 1] = ny; N[o + 2] = -nx * s + nz * c;
  }
}

function build(stage, name, parts, list, { rim, self = .1, colours = null } = {}, updatable = false) {
  const B = globalThis.BABYLON;
  const geos = list.map(([part]) => parts[part]);
  const verts = geos.reduce((a, g) => a + (g ? g.p.length / 3 : 0), 0), tris = geos.reduce((a, g) => a + (g ? g.i.length : 0), 0);
  const P = new Float32Array(verts * 3), N = new Float32Array(verts * 3), U = new Float32Array(verts * 2), C = new Float32Array(verts * 4), I = new Uint32Array(tris);
  const firsts = [];
  let v = 0, t = 0;
  list.forEach((item, k) => {
    const geo = geos[k];
    firsts.push(v);
    if (!geo) return;
    const [, x, y, z, turn, scale, tilt, sy] = item;
    place(P, N, v, geo, x, y, z, turn, scale, tilt, sy);
    U.set(geo.uv, v * 2);
    C.set(colours?.(k, geo) ?? geo.c, v * 4);
    for (const i of geo.i) I[t++] = v + i;
    v += geo.p.length / 3;
  });
  const mesh = new B.Mesh(name, stage.scene), data = new B.VertexData();
  Object.assign(data, { positions: P, normals: N, uvs: U, colors: C, indices: I });
  data.applyToMesh(mesh, updatable);
  mesh.material = bodyMaterial(stage);
  mesh.isPickable = false;
  const look = state(mesh); // what the bodies' shader asks of a mesh (view/digital.js)
  if (rim) look.rim = rim;
  look.self = self;
  return { mesh, P, N, firsts, geos };
}

export const bake = (stage, name, parts, list, look) => build(stage, name, parts, list, look).mesh;

export function movers(stage, name, parts, list, look) {
  const one = build(stage, name, parts, list, look, true), now = list.map(item => [...item]);
  one.mesh.alwaysSelectAsActiveMesh = true; // what moves goes past the box of where it was made
  let dirty = false;
  return {
    mesh: one.mesh,
    // any of { x, y, z, turn, scale, tilt, sy }
    set(k, to) {
      const item = now[k], geo = one.geos[k];
      if (!geo) return;
      const next = [item[0], to.x ?? item[1], to.y ?? item[2], to.z ?? item[3], to.turn ?? item[4], to.scale ?? item[5], to.tilt ?? item[6], to.sy ?? item[7]];
      if (next.every((value, i) => value === item[i])) return;
      now[k] = next;
      place(one.P, one.N, one.firsts[k], geo, ...next.slice(1));
      dirty = true;
    },
    flush() {
      if (!dirty) return;
      dirty = false;
      one.mesh.updateVerticesData('position', one.P);
      one.mesh.updateVerticesData('normal', one.N);
    },
  };
}

// ---- pieces of our own. kind: 0 frame, 1 plate, 2 gloss, 3 light line, 4 own light, 5 paper ----
const FACES = [[[1, 0, 0], [1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [[-1, 0, 0], [-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]],
  [[0, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [[0, -1, 0], [-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]],
  [[0, 0, 1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [[0, 0, -1], [1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]];
export function shapes(geo = blank()) {
  const me = {
    geo,
    // a box round (x, y, z); turn about y; skip: faces left out, by number (0 +x, 1 -x, 2 top, 3 bottom, 4 +z, 5 -z)
    box(x, y, z, w, h, d, colour, kind = 1, { turn = 0, skip = [] } = {}) {
      const col = lin(colour), c = Math.cos(turn), s = Math.sin(turn);
      FACES.forEach(([n, ...corners], f) => {
        if (skip.includes(f)) return;
        const first = geo.p.length / 3;
        for (const [a, b, e] of corners) {
          const lx = a * w / 2, lz = e * d / 2;
          geo.p.push(x + lx * c + lz * s, y + b * h / 2, z - lx * s + lz * c);
          geo.n.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c);
          geo.uv.push(kind, 1);
          geo.c.push(...col, 1);
        }
        geo.i.push(first, first + 1, first + 2, first, first + 2, first + 3);
      });
      return me;
    },
    // a round thing with stripes round it (balloons, sweets): colours by turns from the top
    ball(x, y, z, r, colours, kind = 1, { lat = 6, lon = 10, tall = 1.12 } = {}) {
      for (let i = 0; i < lat; i++) {
        const col = lin(colours[i % colours.length]), first = geo.p.length / 3;
        for (const j of [i, i + 1]) {
          const a = Math.PI * j / lat, ring = Math.sin(a), up = Math.cos(a);
          for (let k = 0; k <= lon; k++) {
            const g = k / lon * Math.PI * 2, n = [ring * Math.cos(g), up, ring * Math.sin(g)];
            geo.p.push(x + n[0] * r, y + n[1] * r * tall, z + n[2] * r);
            geo.n.push(...n);
            geo.uv.push(kind, 1);
            geo.c.push(...col, 1);
          }
        }
        for (let k = 0; k < lon; k++) {
          const v = first + k, w = v + lon + 1;
          geo.i.push(v, w + 1, w, v, v + 1, w + 1); // front as the boxes are: against the clock, seen from outside
        }
      }
      return me;
    },
    add(other) { // another piece on top of this one
      const first = geo.p.length / 3;
      geo.p.push(...other.p); geo.n.push(...other.n); geo.uv.push(...other.uv); geo.c.push(...other.c);
      geo.i.push(...other.i.map(i => i + first));
      return me;
    },
  };
  return me;
}

// strings that hum (the cables of move/toys.js): thin tubes, from a to b of each span, that shake when touched
// → { mesh, pluck(k, time, amp), update(time, k of the one that only hums, how much) }
export function strings(stage, name, spans, { colour = '#8FF5E1', kind = 3, radius = .045, sag = .1, steps = 10, sides = 5 } = {}) {
  const geo = blank(), col = lin(colour), part = []; // part[k]: { from, to (vertices), side, t0, amp }
  spans.forEach(({ a, b }) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = Math.hypot(...d) || 1, flat = Math.hypot(d[0], d[2]) || 1;
    const side = [-d[2] / flat, 0, d[0] / flat];
    const up = [side[1] * d[2] - side[2] * d[1], side[2] * d[0] - side[0] * d[2], side[0] * d[1] - side[1] * d[0]].map(v => v / long);
    const from = geo.p.length / 3, s = [];
    for (let j = 0; j <= steps; j++) {
      const u = j / steps, mid = [a[0] + d[0] * u, a[1] + d[1] * u - sag * 4 * u * (1 - u), a[2] + d[2] * u];
      for (let k = 0; k < sides; k++) {
        const g = k / sides * Math.PI * 2, n = [0, 1, 2].map(i => side[i] * Math.cos(g) + up[i] * Math.sin(g));
        geo.p.push(mid[0] + n[0] * radius, mid[1] + n[1] * radius, mid[2] + n[2] * radius);
        geo.n.push(...n);
        geo.uv.push(kind, 1);
        geo.c.push(...col, 1);
        s.push(Math.sin(Math.PI * u));
      }
    }
    for (let j = 0; j < steps; j++) for (let k = 0; k < sides; k++) {
      const v = from + j * sides + k, w = from + j * sides + (k + 1) % sides;
      geo.i.push(v, v + sides, w + sides, v, w + sides, w);
    }
    part.push({ from, s, side, t0: -9, amp: 0, moved: false });
  });
  const P = new Float32Array(geo.p), base = new Float32Array(geo.p);
  const B = globalThis.BABYLON, mesh = new B.Mesh(name, stage.scene), data = new B.VertexData();
  Object.assign(data, { positions: P, normals: new Float32Array(geo.n), uvs: new Float32Array(geo.uv), colors: new Float32Array(geo.c), indices: new Uint32Array(geo.i) });
  data.applyToMesh(mesh, true);
  mesh.material = bodyMaterial(stage);
  mesh.isPickable = false;
  state(mesh).self = .35;
  function shake(one, off) {
    for (let i = 0; i < one.s.length; i++) {
      const j = (one.from + i) * 3, w = off * one.s[i];
      P[j] = base[j] + one.side[0] * w; P[j + 1] = base[j + 1] + w * .6; P[j + 2] = base[j + 2] + one.side[2] * w;
    }
  }
  return {
    mesh,
    pluck(k, time, amp = .25) { const one = part[k]; if (one) { one.t0 = time; one.amp = amp; } },
    update(time, hum = -1, level = 0) {
      let dirty = false;
      part.forEach((one, k) => {
        const rung = one.amp * Math.exp(-2.4 * Math.max(0, time - one.t0)), idle = k === hum ? level * .035 : 0;
        const amp = Math.max(rung > .004 ? rung : 0, idle);
        if (!amp && !one.moved) return;
        shake(one, amp ? amp * Math.sin((time - (rung > idle ? one.t0 : 0)) * 46 + k) : 0);
        one.moved = amp > 0;
        dirty = true;
      });
      if (dirty) mesh.updateVerticesData('position', P);
    },
  };
}

// a cable you can ride (J2, F2-5): a gold grip hangs on it every GRIP m, and lights run along it, the way a ride goes
const GRIP = 26, LIGHT = 13, RUN = 9; // m between grips and between lights · m/s of the lights
export function handles(stage, kit, name, lines) {
  const ways = lines.map(({ posts }) => {
    const at = [0];
    for (let i = 1; i < posts.length; i++) at.push(at[i - 1] + Math.hypot(posts[i][0] - posts[i - 1][0], posts[i][2] - posts[i - 1][2]));
    return { posts, at, long: at.at(-1) };
  });
  const on = ({ posts, at }, s) => { // → the point s m along it, and the way it runs there
    let i = 0;
    while (i < posts.length - 2 && at[i + 1] < s) i++;
    const a = posts[i], b = posts[i + 1], long = at[i + 1] - at[i] || 1, u = (s - at[i]) / long;
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, (b[0] - a[0]) / long, (b[2] - a[2]) / long];
  };
  const b = kit.build();
  b.paint('#FFB84D', '#FFF1D6', { glow: .75 });
  for (const way of ways) {
    for (let s = Math.min(3, way.long / 2); s < way.long - 1; s += GRIP) {
      const [x, y, z, tx, tz] = on(way, s), px = -tz, pz = tx;
      b.tube([[x - tx * .3, y, z - tz * .3], [x + tx * .3, y, z + tz * .3]], .15, 8); // the runner on the wire
      const neck = [x, y - .24, z];
      b.tube([[x, y, z], neck], .06, 6);
      for (const [dx, dz] of [[px, pz], [tx, tz]]) { // a handle to hang from, both ways round: two arms and a bar
        const low = [-1, 1].map(k => [x + dx * .5 * k, y - .72, z + dz * .5 * k]);
        for (const end of low) b.tube([neck, end], .065, 6);
        b.tube(low, .11, 8);
      }
    }
  }
  const mesh = b.done(`${name} grips`, { cast: false });
  const dots = ways.flatMap(way => Array.from({ length: Math.ceil(way.long / LIGHT) }, (_, i) => ({ way, from: i * LIGHT })));
  const bright = lin('#EAF6FF').map(v => v * 2.2);
  const lights = kit.lights(`${name} light`, dots.map(() => [0, -99, 0, .16, ...bright, .7]));
  return {
    update(time) {
      dots.forEach(({ way, from }, i) => {
        const [x, y, z] = on(way, (from + time * RUN) % way.long);
        lights.set(i, x, y + .04, z, .16, ...bright, .7);
      });
    },
    dispose() { mesh.dispose(); lights.mesh.dispose(); },
  };
}

// words in blocks of light, 3 by 5, on both faces of a board (z: the front face, -z: the back), centred at (x, y)
const DOTS = { S: '111 100 111 001 111', T: '111 010 010 010 010', O: '111 101 101 101 111', P: '111 101 111 100 100',
  H: '101 101 111 101 101', E: '111 100 111 100 111', L: '100 100 100 100 111', '?': '111 001 011 000 010', '!': '010 010 010 000 010',
  F: '111 100 111 100 100', R: '110 101 110 101 101', 0: '111 101 101 101 111', 1: '010 110 010 010 111', 2: '111 001 111 100 111',
  3: '111 001 111 001 111', 4: '101 101 111 001 001', 5: '111 100 111 001 111', 6: '111 100 111 101 111', 7: '111 001 001 001 001',
  8: '111 101 111 101 111', 9: '111 101 111 001 111', '%': '101 001 010 100 101', '-': '000 000 111 000 000', '+': '000 010 111 010 000',
  '.': '000 000 000 000 010', ',': '000 000 000 010 100', A: '010 101 111 101 101', U: '101 101 101 101 111',
  Y: '101 101 010 010 010', N: '110 101 101 101 101' };
const HE_DOTS = { 'א': '1001 0101 0110 1010 1001', 'ב': '1110 0010 0010 0010 1111', 'ג': '110 010 010 110 101', 'ד': '1111 0010 0010 0010 0010',
  'ה': '1111 0001 1001 1001 1001', 'ו': '11 01 01 01 01', 'ז': '111 010 010 010 010', 'ח': '1111 1001 1001 1001 1001', 'ט': '1011 1001 1001 1001 1111',
  'י': '11 01 01 00 00', 'כ': '1110 0001 0001 0001 1110', 'ך': '1111 0001 0001 0001 0001', 'ל': '1000 1111 0001 0010 0100', 'מ': '1010 0101 1001 1001 1011',
  'ם': '1111 1001 1001 1001 1111', 'נ': '011 001 001 001 111', 'ן': '11 01 01 01 01', 'ס': '1111 1001 1001 1001 0110', 'ע': '1001 1001 0101 0011 1110',
  'פ': '1111 1001 1101 0001 1111', 'ף': '1111 1001 1101 0001 0001', 'צ': '1001 0101 0010 0001 1111', 'ץ': '1001 0110 0100 0100 0100',
  'ק': '1111 0001 1001 1010 1000', 'ר': '111 001 001 001 001', 'ש': '10101 10101 10101 10101 11111', 'ת': '1111 0101 0101 0101 1101',
  '־': '111 000 000 000 000' };
// a line of Hebrew is drawn from the right; digits and Latin letters inside it keep their order
const heRtl = t => (/[א-ת]/.test(t) ? [...t].reverse().join('').replace(/[0-9A-Za-z%+.\-]+/g, run => [...run].reverse().join('')) : t);
export const blocks = text => [...text].reduce((n, ch) => n + ((DOTS[ch] ?? HE_DOTS[ch])?.split(' ')[0].length ?? 3) + 1, -1);
export function pixels(shape, text, x, y, z, cell, colour, kind = 3, { both = true } = {}) {
  const glyphs = [...heRtl(text)].map(ch => (DOTS[ch] ?? HE_DOTS[ch] ?? '000 000 000 000 000').split(' '));
  const starts = glyphs.reduce((a, g) => (a.push(a.at(-1) + g[0].length + 1), a), [0]);
  const wide = starts.at(-1) - 1;
  for (const side of both ? [1, -1] : [1]) {
    glyphs.forEach((rows, g) => rows.forEach((row, r) => [...row].forEach((dot, k) => {
      if (dot !== '1') return;
      const u = (starts[g] + k - (wide - 1) / 2) * cell * side;
      shape.box(x + u, y + (2 - r) * cell, z * side, cell * 1.02, cell * 1.02, .012, colour, kind, { skip: side > 0 ? [5] : [4] });
    })));
  }
  return shape;
}

// a watcher's eye: a camera head that looks along +z from its middle (art-direction.md, 4: a tower's head, small)
export function camera(shape = shapes()) {
  shape.box(0, 0, 0, .62, .46, .72, '#EEF2FF', 1)
    .box(0, .27, .08, .7, .09, .86, '#C3CEEE', 1)
    .box(0, -.02, .385, .34, .32, .07, '#27305C', 2)
    .box(0, -.02, .43, .15, .15, .03, '#5C9BFF', 4)
    .box(0, .38, -.18, .07, .12, .07, '#5C9BFF', 4)
    .box(-.33, 0, -.04, .05, .22, .3, '#1E6FFF', 3)
    .box(.33, 0, -.04, .05, .22, .3, '#1E6FFF', 3);
  return shape.geo;
}

// an eye's head turns as the watch says, or by its own round while nothing watches; white when it warns and when it acts
// (bible, 10: no red lights). mesh: a camera() of its own, standing on its pole
export function lookOfEye(mesh, post, time) {
  const live = eyeOf(post.id), awake = live && live.state !== 'asleep' && live.state !== 'friend';
  const every = post.every ?? 2, turn = post.turn ?? [0], k = Math.floor(time / every), u = Math.min(1, (time / every - k) * every / .25);
  const from = turn[(k + turn.length - 1) % turn.length], to = turn[k % turn.length];
  const yaw = awake ? live.yaw : (post.yaw ?? Math.PI) + from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * u * u * (3 - 2 * u);
  mesh.rotation.y = yaw + Math.PI;
  const mood = awake ? live.state : 'calm';
  state(mesh).flash = [1, 1, 1, mood === 'act' ? .85 : mood === 'warn' ? .45 + .35 * Math.sin(time * 18) : mood === 'notice' ? .16 : 0];
}

// ---- words on boards: one canvas and one draw for all of them ----
// list: [{ x, y, z, face (a heading: the way it looks), w, h, paint: (g, pw, ph) => void }]
// signs.steps(…) is the same in steps, for a place that is built while you walk (yield* signs.steps(…)): a few boards are
// painted a step, then the canvas goes to the card, then the boards are made. All at once it was a slow frame
export function signs(stage, kit, name, list, options) {
  const made = signs.steps(stage, kit, name, list, options);
  let step = made.next();
  while (!step.done) step = made.next();
  return step.value;
}
signs.steps = function* (stage, kit, name, list, { level = 1.1 } = {}) {
  const wide = 1024, rooms = [];
  let x = 0, y = 0, row = 0;
  for (const one of list) {
    const ppm = Math.min(200, 500 / one.w), pw = Math.max(16, Math.round(one.w * ppm)), ph = Math.max(16, Math.round(one.h * ppm));
    if (x + pw > wide) { x = 0; y += row + 4; row = 0; }
    rooms.push([x, y, pw, ph]);
    x += pw + 4;
    row = Math.max(row, ph);
  }
  const high = 2 ** Math.ceil(Math.log2(y + row + 1));
  const sheet = sign(stage, wide, high), g = sheet.texture.getContext();
  for (const [i, one] of list.entries()) {
    const [px, py, pw, ph] = rooms[i];
    g.save();
    g.beginPath();
    g.rect(px, py, pw, ph);
    g.clip();
    g.translate(px, py);
    one.paint(g, pw, ph);
    g.restore();
    if (i % 6 === 5) yield;
  }
  sheet.texture.update(true);
  yield;
  const quads = list.map((one, i) => {
    const [px, py, pw, ph] = rooms[i], u0 = px / wide, u1 = (px + pw) / wide, v0 = 1 - (py + ph) / high, v1 = 1 - py / high;
    const f = [-Math.sin(one.face), 0, -Math.cos(one.face)], r = [f[2], 0, -f[0]];
    const at = (a, b) => [one.x + r[0] * a * one.w / 2, one.y + b * one.h / 2, one.z + r[2] * a * one.w / 2];
    return { p: [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], n: f, uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] };
  });
  const mesh = kit.picture(name, quads, sheet.texture, { glass: false, level });
  return {
    mesh,
    dispose() { // not with its textures: the sky and the light on the ground are on every material too
      mesh.material.dispose();
      sheet.texture.dispose();
      mesh.dispose();
    },
  };
};

// words as the signs have them: a plate, a frame, centred lines [text, size 0..1 of the height, colour, y 0..1]
export function plate(back, frame, lines) {
  return (g, w, h) => {
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    if (frame) {
      g.strokeStyle = frame;
      g.lineWidth = Math.max(3, h * .06);
      g.strokeRect(g.lineWidth, g.lineWidth, w - 2 * g.lineWidth, h - 2 * g.lineWidth);
    }
    for (const [text, size, colour, at = .5] of lines) {
      const px = Math.round(h * size);
      write(g, text, w / 2, h * at + px * .36, { size: px, weight: 700, colour, align: 'center', most: w * .9 });
    }
  };
}

// the shaders of the signs are compiled with the others, behind the loading picture: called once, by view/trails.js
export function warmPlaces(stage, kit) {
  const one = signs(stage, kit, 'places warm', [{ x: 0, y: -60, z: 0, face: 0, w: .2, h: .1, paint: plate('#000000', null, []) }]);
  one.mesh.setEnabled(false); // stage.warm() draws every mesh once, also the ones that are off
  // and the picture seen through glass (the bench's screen wears it), which is its own shader
  const sheet = sign(stage, 4, 4);
  sheet.draw(() => {});
  kit.picture('places warm glass', [{ p: [[0, -60, 0], [.1, -60, 0], [.1, -59.9, 0], [0, -59.9, 0]], n: [0, 0, 1] }], sheet.texture, { level: 1 }).setEnabled(false);
  return one;
}
