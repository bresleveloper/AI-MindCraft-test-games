// The six tools for effects (art direction, section 11): RING, BURST, RIBBON, SWEEP, BEAM, SCREEN. An effect is a line of
// data: { tool, at: [x, y, z], size, colour, length }. MOVE's file. Nothing here is part of the rules: it is only drawn.
// Make it while the page loads, so that its shaders are warm before you play.
//
//   const fx = createEffects(stage, kit, { sound, marks });   // one for each stage: a second call gives the same one
//   fx.on(event, walker)                 // what the walker's events look and sound like: ping dash bounce cannot, the
//                                        // the toys, hover, and lights that roll (walker.rolling is drawn while they lie)
//   fx.ring(line) fx.burst(line) fx.ribbon(line) fx.sweep(line) fx.beam(line) fx.screen(line), or fx.play(line or lines)
//   // what stays until you say off(), for the activities (colour: '#rrggbb'):
//   fx.hoop(x, z, radius, { colour, y, alpha, dashes, thick }) → { move(x, z, y), set({ radius, colour, alpha }), off() }
//   fx.beam({ at, height, width, colour, alpha })              → { move(x, z, y), set({ colour, alpha }), off() }
//   fx.strip(points [[x, z]], width, { colour, alpha })        → { set({ colour, alpha }), off() }     painted on the ground
//   fx.fan(x, z, dir, half, range, { colour, alpha })          → { set({ dir, x, z, colour, alpha }), off() }   what an eye sees
//   fx.strips(lines [[[x, z]]], width, { colour, alpha })      → as strip: many lines in one mesh
//   fx.wall([x, z], [x, z], { bottom, top, colour, alpha })    → { set, off() }   a band of light that stands: a hurdle, a fence
//   fx.disc(x, z, radius, { colour, alpha })                   → { set, off() }   a patch on the ground: a hole
//   fx.gauge(x, z, radius, { colour, thick })                  → { set({ x, z, share }), off() }   a ring filled to share, 0..1
//   fx.dots([[x, y, z]], { colour, size })                     → { hide(i), at(i, x, y, z), blink(rate), off() }   little lights (32 at most)
//   fx.moment(id, at) → { stop() }       // the twelve moments of M5, picture and sound: trail part slat block won lost hit
//                                        // hat guest dash cable cleared day. at: [x, y, z], [x, z], { x, y, z } or nothing
//                                        // (you); block also takes { colour, r }. One at a time, a contest's result first
//   fx.hurry()                           // a moment that you have seen before ends (the keys are not heard here)
//   fx.end()                             // all of it goes
//
// sound(name, options): audio.play. marks: [[x, z]] that answer a far ping (without: SPOTS). Calm: no shake, zoom, freeze.
import { jolt } from '../move/follow.js';
import { createHoops, createMotes, ring as ripple } from './light.js';
import { lin } from './shade.js';
import { shown, SPOTS } from '../world/here.js';

const GOLD = '#FFB84D', MINT = '#8FF5E1', PALE = '#EAF6FF', GREY = '#6C7FA8';
const SQUARES = 512, KEPT = 32, BIG = 40, MOST = 120; // one pool, KEPT of it for lights that stay; over BIG a burst is big
const rnd = () => Math.random();

const nothingHandle = () => ({ move() {}, set() {}, off() {} });
// what is handed out where there is no picture (a test, a page without the engine)
export const NO_EFFECTS = {
  on() {}, play() {}, ring() {}, burst() {}, ribbon() {}, sweep() {}, screen() {}, update() {}, end() {}, hurry() {}, moment: () => ({ stop() {} }),
  hoop: nothingHandle, beam: nothingHandle, strip: nothingHandle, strips: nothingHandle, fan: nothingHandle,
  wall: nothingHandle, disc: nothingHandle, gauge: nothingHandle, dots: () => ({ hide() {}, at() {}, blink() {}, off() {} }),
};

const made = new WeakMap();
export function createEffects(stage, kit, options = {}) {
  if (!stage?.scene || !globalThis.BABYLON) return NO_EFFECTS;
  let one = made.get(stage);
  if (!one) made.set(stage, (one = make(stage, options)));
  if (options.sound) one.hear(options.sound);
  return one;
}

function make(stage, { sound = null, marks = null }) {
  const B = globalThis.BABYLON, { scene } = stage, calm = () => Boolean(stage.calm);
  let play = sound;
  const hoops = createHoops(stage, 32, { calm: calm() });
  const motes = createMotes(stage, 'fx burst', SQUARES, { far: 320 });

  // one material for every sheet of light: colour and alpha on the corners, uv.x from edge (-1) to edge (1)
  const light = new B.ShaderMaterial('fx light', scene, {
    vertexSource: `precision highp float; attribute vec3 position; attribute vec4 color; attribute vec2 uv; uniform mat4 worldViewProjection; varying vec4 vPaint; varying vec2 vAt;
      void main() { vPaint = color; vAt = uv; gl_Position = worldViewProjection * vec4(position, 1.); }`,
    fragmentSource: `precision highp float; varying vec4 vPaint; varying vec2 vAt;
      void main() { float a = vPaint.a * (1. - smoothstep(.45, 1., abs(vAt.x))); gl_FragColor = vec4(vPaint.rgb * a, a * .78); }`,
  }, { attributes: ['position', 'color', 'uv'], uniforms: ['worldViewProjection'], needAlphaBlending: true });
  Object.assign(light, { backFaceCulling: false, disableDepthWrite: true, alphaMode: B.Engine.ALPHA_PREMULTIPLIED, zOffset: -2 });

  const COLOURS = new Map();
  const rgb = hex => { let c = COLOURS.get(hex); if (!c) COLOURS.set(hex, (c = lin(hex))); return c; };
  const paint = (colours, v, hex, alpha, k = 1) => { const c = rgb(hex); colours.set([c[0] * k, c[1] * k, c[2] * k, alpha], v * 4); };

  // an updatable mesh of its own in that material
  let serial = 0;
  function sheet(name, verts, indices) {
    const mesh = new B.Mesh(`fx ${name} ${++serial}`, scene), data = new B.VertexData();
    const positions = new Float32Array(verts * 3), colours = new Float32Array(verts * 4), uvs = new Float32Array(verts * 2);
    Object.assign(data, { positions, colors: colours, uvs, indices });
    data.applyToMesh(mesh, true);
    mesh.material = light;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = mesh.doNotSyncBoundingInfo = true;
    mesh.alphaIndex = Infinity;
    return {
      mesh, positions, colours, uvs,
      push(all = true) {
        mesh.updateVerticesData('position', positions);
        mesh.updateVerticesData('color', colours);
        if (all) mesh.updateVerticesData('uv', uvs);
      },
      dispose() { mesh.dispose(); },
    };
  }
  const quads = n => { const i = []; for (let k = 0; k < n; k++) { const a = k * 4; i.push(a, a + 1, a + 2, a, a + 2, a + 3); } return i; };
  // the rows of a strip: two corners a row
  const rows = n => { const i = []; for (let k = 0; k < n - 1; k++) { const a = k * 2; i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } return i; };
  const faces = (x, z) => Math.atan2(stage.camera.position.x - x, stage.camera.position.z - z);

  // ---- RING: runs out over the ground, or stands until it is taken away ----
  const standing = new Set(), running = [];
  function hoop(x, z, radius, { colour = MINT, y = null, alpha = 1, dashes = 0, thick = 0.09 } = {}) {
    const h = { x, z, radius, colour, y, alpha, dashes, thick };
    standing.add(h);
    return {
      move(nx, nz, ny = h.y) { Object.assign(h, { x: nx, z: nz, y: ny }); },
      set(next) { Object.assign(h, next); },
      off() { standing.delete(h); },
    };
  }
  function ring({ at, size = 8, colour = MINT, length = 0.6, start = 0.4, thick = 0.12, y = null }) {
    running.push({ x: at[0], z: at[2], y, from: start, to: size, colour, thick, length, t: 0 });
  }

  // ---- BURST: little squares of light ----
  const bits = Array.from({ length: SQUARES }, () => ({ t: 0, life: 0 }));
  let cursor = 0;
  function burst({ at, size = 0.09, n = 24, colour = MINT, speed = 4, up = 3, gravity = 9, length = 0.6, kind = 0, spread = 0.2, away = null }) {
    n = Math.min(MOST, n);
    const big = n > BIG;
    if (big) for (const p of bits) if (p.big) p.life = 0;
    for (let k = 0; k < n; k++) {
      const p = bits[(cursor = (cursor + 1) % (SQUARES - KEPT))], a = rnd() * Math.PI * 2, out = speed * (0.35 + 0.65 * rnd());
      Object.assign(p, {
        x: at[0] + (rnd() - 0.5) * spread, y: at[1] + (rnd() - 0.5) * spread, z: at[2] + (rnd() - 0.5) * spread,
        vx: Math.cos(a) * out + (away?.[0] ?? 0), vy: up * (0.4 + rnd()), vz: Math.sin(a) * out + (away?.[1] ?? 0),
        g: gravity, t: 0, life: length * (0.6 + 0.6 * rnd()), size: size * (0.6 + 0.8 * rnd()), colour: rgb(colour), kind, big,
      });
    }
  }
  function bitsStep(dt) {
    for (let i = 0; i < SQUARES - KEPT; i++) {
      const p = bits[i];
      if (!p.life) continue;
      p.t += dt;
      if (p.t >= p.life) { p.life = 0; motes.off(i); continue; }
      p.vy -= p.g * dt;
      const drag = Math.exp(-2.2 * dt);
      p.vx *= drag; p.vz *= drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = 1 - p.t / p.life;
      motes.set(i, p.x, p.y, p.z, p.size * (0.4 + 0.6 * k), p.kind, p.colour, Math.min(1, k * 1.6), p.t * 3);
    }
    motes.done();
  }

  // ---- RIBBON: behind what moves. ribbon({ from: () => [x, y, z] | null, length, colour, size }) ----
  const ribbons = [];
  const POINTS = 48;
  function ribbon({ from, length = 0.35, colour = MINT, size = 1, for: lasts = 0.3 }) {
    ribbons.push({ from, length, colour, size, lasts, t: 0, points: [], mesh: sheet('ribbon', POINTS * 2, rows(POINTS)) });
  }
  function ribbonStep(r, dt) {
    r.t += dt;
    const at = r.t <= r.lasts ? r.from() : null;
    if (at) r.points.push({ x: at[0], y: at[1], z: at[2], t: r.t });
    while (r.points.length && (r.t - r.points[0].t > r.length || r.points.length > POINTS)) r.points.shift();
    const { positions, colours, uvs } = r.mesh;
    for (let i = 0; i < POINTS; i++) {
      const p = r.points[Math.min(i, r.points.length - 1)] ?? { x: 0, y: -999, z: 0, t: r.t };
      const young = Math.max(0, 1 - (r.t - p.t) / r.length), h = r.size * young;
      positions.set([p.x, p.y + 0.85 - h / 2, p.z, p.x, p.y + 0.85 + h / 2, p.z], i * 6);
      paint(colours, i * 2, r.colour, young * 0.7, 1.4);
      paint(colours, i * 2 + 1, r.colour, young * 0.7, 1.4);
      uvs.set([-1, i / POINTS, 1, i / POINTS], i * 4);
    }
    r.mesh.push();
    return r.t > r.lasts + r.length;
  }

  // ---- the line pictures of you that stay behind and catch up (the dash) ----
  const FIGURE = (() => {
    const lines = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, b = ((i + 1) / 10) * Math.PI * 2;
      lines.push([[0.2 * Math.cos(a), 1.55 + 0.2 * Math.sin(a)], [0.2 * Math.cos(b), 1.55 + 0.2 * Math.sin(b)]]);
    }
    const poly = list => list.slice(1).forEach((p, i) => lines.push([list[i], p]));
    poly([[-0.22, 1.28], [0.22, 1.28], [0.18, 0.62], [-0.18, 0.62], [-0.22, 1.28]]);
    lines.push([[-0.22, 1.2], [-0.42, 0.78]], [[0.22, 1.2], [0.42, 0.78]], [[-0.1, 0.62], [-0.17, 0]], [[0.1, 0.62], [0.17, 0]]);
    return lines;
  })();
  const echoes = Array.from({ length: 3 }, () => {
    const one = sheet('echo', FIGURE.length * 4, quads(FIGURE.length));
    FIGURE.forEach(([[ax, ay], [bx, by]], k) => {
      const long = Math.hypot(bx - ax, by - ay) || 1, nx = -((by - ay) / long) * 0.035, ny = ((bx - ax) / long) * 0.035;
      one.positions.set([ax - nx, ay - ny, 0, ax + nx, ay + ny, 0, bx + nx, by + ny, 0, bx - nx, by - ny, 0], k * 12);
      one.uvs.set([-1, 0, 1, 0, 1, 1, -1, 1], k * 8);
    });
    one.push();
    one.mesh.setEnabled(false);
    return Object.assign(one, { t: 1, home: [0, 0, 0], share: 0.4 });
  });
  function echo(i, home, share) {
    Object.assign(echoes[i], { t: 0, home, share });
    echoes[i].mesh.setEnabled(true);
  }
  function echoStep(e, dt, me) {
    if (!e.mesh.isEnabled()) return;
    e.t += dt;
    const k = e.t / 0.5;
    if (k >= 1) { e.mesh.setEnabled(false); return; }
    const pull = k * k * e.share, to = me ? [me.x, me.y, me.z] : e.home;
    e.mesh.position.set(...[0, 1, 2].map(j => e.home[j] + (to[j] - e.home[j]) * pull));
    e.mesh.rotation.y = faces(e.mesh.position.x, e.mesh.position.z);
    for (let v = 0; v < FIGURE.length * 4; v++) paint(e.colours, v, PALE, 0.85 * (1 - k), 1.3);
    e.mesh.updateVerticesData('color', e.colours);
  }

  // ---- SWEEP: a radius that changes what it passes: the first ping brings the island out of the dark ----
  const sweeps = [];
  const AROUND = 193;
  let front = null;
  // three rows round: behind the front on the ground, the front, and a wall of light that stands on it
  const wave = () => {
    const indices = [];
    for (let j = 0; j < 2; j++) for (let i = 0; i < AROUND - 1; i++) {
      const a = j * AROUND + i, b = a + AROUND;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
    return sheet('sweep', AROUND * 3, indices);
  };
  function sweep({ at, size = 1600, colour = PALE, length = 4, reveal = false, notes = true, tall = true }) {
    front ??= wave();
    front.mesh.setEnabled(true);
    const x = at[0], z = at[2];
    const list = (marks ?? Object.values(SPOTS).map(p => [p.x, p.z])).map(([mx, mz]) => ({ x: mx, z: mz, d: Math.hypot(mx - x, mz - z) }))
      .filter(m => tall && m.d > 12 && m.d < size).sort((a, b) => a.d - b.d).slice(0, 14);
    // out of the dark: it goes on from the circle that is lit already
    const [px, pz, lit] = stage.now.ping, from = reveal && Math.hypot(px - x, pz - z) < lit ? lit : 2;
    sweeps.length = 0; // one at a time
    sweeps.push({ x, z, from, size, colour, length, reveal, notes, list, next: 0, t: 0, wrote: stage.now.ping, other: false });
  }
  function sweepStep(s, dt) {
    s.t += dt;
    const k = Math.min(1, s.t / s.length);
    let r = s.from + (s.size - s.from) * k ** 2.5; // slow, then very fast
    if (s.reveal) { // the land may lift the dark with a ring of its own (isle/view/land.js): then only it writes, and the wall goes with it
      s.other ||= stage.now.ping !== s.wrote;
      if (s.other) {
        const theirs = stage.now.ping[2];
        s.lit ??= theirs; // what was lit already: the land's ring runs inside it first, out from your feet (8.7 (e^t - 1) m)
        r = theirs > s.lit ? theirs : Math.min(theirs, 8.7 * Math.expm1(s.t));
      } else s.wrote = stage.now.ping = [s.x, s.z, r];
    }
    const wide = 0.6 + r * 0.02, high = 1 + r * 0.03, fade = 1 - smooth(0.75, 1, k), { positions, colours, uvs } = front;
    for (let i = 0; i < AROUND; i++) {
      const a = (i / (AROUND - 1)) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a), px = s.x + c * r, pz = s.z + n * r;
      const y = Math.max(0, shown(px, pz)) + 0.15 + r * 0.004;
      positions.set([s.x + c * (r - 2 * wide), y, s.z + n * (r - 2 * wide)], i * 3);
      positions.set([px, y, pz], (AROUND + i) * 3);
      positions.set([px, y + high, pz], (2 * AROUND + i) * 3);
      paint(colours, i, s.colour, 0, 1);
      paint(colours, AROUND + i, GOLD, fade, 2.6);
      paint(colours, 2 * AROUND + i, s.colour, 0, 1.6);
    }
    front.push(false);
    while (s.next < s.list.length && s.list[s.next].d <= r) { // each tall thing lights up as it passes: one note each
      const m = s.list[s.next], y = Math.max(0, shown(m.x, m.z));
      flashes.push({ x: m.x, y, z: m.z, t: 0, life: 1.6, handle: beam({ at: [m.x, y, m.z], height: 38, width: 3.2, colour: PALE, alpha: 0.9 }) });
      if (s.notes) play?.('line', { step: s.next });
      s.next++;
    }
    if (k < 1) return false;
    if (s.reveal && !s.other) stage.now.dark = 0;
    front.mesh.setEnabled(false);
    return true;
  }
  const smooth = (a, b, t) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

  // ---- BEAM: a column of light that faces you ----
  const beams = new Set(), flashes = [];
  const HIGH = 6;
  function beam({ at, height = 16, size = null, width = size ?? 1.4, colour = GOLD, alpha = 0.6 }) {
    const b = { x: at[0], y: at[1], z: at[2], height, width, colour, alpha, mesh: sheet('beam', HIGH * 2, rows(HIGH)), dirty: true };
    for (let i = 0; i < HIGH; i++) {
      const k = i / (HIGH - 1);
      b.mesh.positions.set([-width / 2, k * height, 0, width / 2, k * height, 0], i * 6);
      b.mesh.uvs.set([-1, k, 1, k], i * 4);
    }
    b.mesh.push();
    beams.add(b);
    return {
      move(x, z, y = b.y) { Object.assign(b, { x, y, z }); },
      set(next) { Object.assign(b, next, { dirty: true }); },
      off() { if (beams.delete(b)) b.mesh.dispose(); },
    };
  }
  function beamStep(b) {
    b.mesh.mesh.position.set(b.x, b.y, b.z);
    b.mesh.mesh.rotation.y = faces(b.x, b.z);
    if (!b.dirty) return;
    b.dirty = false;
    for (let i = 0; i < HIGH; i++) {
      const a = b.alpha * (1 - (i / (HIGH - 1)) ** 1.5);
      paint(b.mesh.colours, i * 2, b.colour, a, 1.5);
      paint(b.mesh.colours, i * 2 + 1, b.colour, a, 1.5);
    }
    b.mesh.mesh.updateVerticesData('color', b.mesh.colours);
  }

  // ---- what is painted on the ground, or stands on it, for the activities ----
  const painted = new Set(), dotted = new Set();
  const ground = (x, z) => Math.max(0, shown(x, z)) + 0.07;
  // a handle on a mesh whose colour is one: recoloured by set()
  function held(one, state, colourIn) {
    colourIn();
    one.push();
    painted.add(one);
    return {
      move() {},
      set(next) { Object.assign(state, next); colourIn(); one.mesh.updateVerticesData('color', one.colours); },
      off() { if (painted.delete(one)) one.dispose(); },
    };
  }
  const along = (points, step) => {
    const at = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [ax, az] = points[i], [bx, bz] = points[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
      for (let k = i ? 1 : 0; k <= n; k++) at.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    }
    return at;
  };
  function strips(lines, width = 0.5, { colour = GOLD, alpha = 0.8, step = 1.5 } = {}) {
    const all = lines.map(points => along(points, step)), count = all.reduce((n, at) => n + at.length, 0), indices = [];
    let first = 0;
    for (const at of all) {
      for (let k = 0; k < at.length - 1; k++) { const a = first + k * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      first += at.length * 2;
    }
    const one = sheet('strip', count * 2, indices), state = { colour, alpha };
    let v = 0;
    for (const at of all) at.forEach(([x, z], i) => {
      const [px, pz] = at[Math.max(0, i - 1)], [nx, nz] = at[Math.min(at.length - 1, i + 1)], long = Math.hypot(nx - px, nz - pz) || 1;
      const sx = (-(nz - pz) / long) * (width / 2), sz = ((nx - px) / long) * (width / 2);
      one.positions.set([x - sx, ground(x - sx, z - sz), z - sz, x + sx, ground(x + sx, z + sz), z + sz], v * 3);
      one.uvs.set([-1, i, 1, i], v * 2);
      v += 2;
    });
    return held(one, state, () => { for (let i = 0; i < count * 2; i++) paint(one.colours, i, state.colour, state.alpha, 1.2); });
  }
  const strip = (points, width, options) => strips([points], width, options);
  function wall(a, b, { bottom = 0.2, top = 1, colour = MINT, alpha = 0.9 } = {}) {
    const at = along([a, b], 1), one = sheet('wall', at.length * 2, rows(at.length)), state = { colour, alpha };
    at.forEach(([x, z], i) => {
      const y = ground(x, z);
      one.positions.set([x, y + bottom, z, x, y + top, z], i * 6);
      one.uvs.set([-0.8, i, 0.8, i], i * 4);
    });
    return held(one, state, () => {
      for (let i = 0; i < at.length; i++) {
        paint(one.colours, i * 2, state.colour, state.alpha * 0.45, 1.1);
        paint(one.colours, i * 2 + 1, state.colour, state.alpha, 1.9);
      }
    });
  }
  const ROUND = 32;
  function disc(x, z, radius, { colour = '#000000', alpha = 0.85 } = {}) {
    const indices = [];
    for (let i = 0; i < ROUND; i++) indices.push(ROUND, i, (i + 1) % ROUND);
    const one = sheet('disc', ROUND + 1, indices), state = { colour, alpha };
    for (let i = 0; i < ROUND; i++) {
      const a = (i / ROUND) * Math.PI * 2, px = x + Math.cos(a) * radius, pz = z + Math.sin(a) * radius;
      one.positions.set([px, ground(px, pz), pz], i * 3);
    }
    one.positions.set([x, ground(x, z), z], ROUND * 3);
    return held(one, state, () => { for (let i = 0; i <= ROUND; i++) paint(one.colours, i, state.colour, state.alpha); });
  }
  const TICKS = 49;
  function gauge(x, z, radius, { colour = GOLD, thick = 0.35 } = {}) {
    const one = sheet('gauge', TICKS * 2, rows(TICKS)), state = { x, z, share: 0, colour };
    for (let i = 0; i < TICKS; i++) one.uvs.set([-1, i, 1, i], i * 4);
    const lay = () => {
      for (let i = 0; i < TICKS; i++) {
        const k = i / (TICKS - 1), a = k * Math.PI * 2, c = Math.sin(a), n = -Math.cos(a), on = k <= state.share + 1e-6 && state.share > 0;
        const px = state.x + c * radius, pz = state.z + n * radius, y = ground(px, pz) + 0.05;
        one.positions.set([state.x + c * (radius - thick), y, state.z + n * (radius - thick), state.x + c * (radius + thick), y, state.z + n * (radius + thick)], i * 6);
        paint(one.colours, i * 2, state.colour, on ? 0.95 : 0.14, 1.8);
        paint(one.colours, i * 2 + 1, state.colour, on ? 0.95 : 0.14, 1.8);
      }
      one.push();
    };
    lay();
    painted.add(one);
    return {
      move(nx, nz) { Object.assign(state, { x: nx, z: nz }); lay(); },
      set(next) { Object.assign(state, next); lay(); },
      off() { if (painted.delete(one)) one.dispose(); },
    };
  }
  const taken = new Array(KEPT).fill(false);
  function dots(points, { colour = GOLD, size = 0.22 } = {}) {
    const c = rgb(colour), slots = [];
    for (const [x, y, z] of points) {
      const k = taken.indexOf(false);
      if (k < 0) break;
      taken[k] = true;
      slots.push({ k, x, y, z, lit: true });
    }
    const set = { slots, c, size, blink: 0 };
    dotted.add(set);
    const drop = d => { if (d?.lit) { d.lit = false; taken[d.k] = false; motes.off(SQUARES - KEPT + d.k); } };
    return {
      hide: i => drop(slots[i]),
      at(i, x, y, z) { if (slots[i]) Object.assign(slots[i], { x, y, z }); },
      blink(rate) { set.blink = rate; },
      off() { slots.forEach(drop); dotted.delete(set); },
    };
  }
  const ARC = 22, DEEP = 4;
  function fan(x, z, dir, half, range, { colour = PALE, alpha = 0.35 } = {}) {
    const indices = [];
    for (let j = 0; j < DEEP - 1; j++) for (let i = 0; i < ARC - 1; i++) {
      const a = j * ARC + i, b = a + ARC;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const one = sheet('fan', ARC * DEEP, indices), state = { x, z, dir, half, range, colour, alpha };
    let laid = '';
    const lay = () => {
      const s = state, key = `${s.x.toFixed(2)},${s.z.toFixed(2)},${s.dir.toFixed(3)},${s.half},${s.range},${s.colour},${s.alpha.toFixed(3)}`;
      if (key === laid) return;
      laid = key;
      for (let j = 0; j < DEEP; j++) for (let i = 0; i < ARC; i++) {
        const r = 0.6 + (s.range - 0.6) * (j / (DEEP - 1)), a = s.dir + s.half * (2 * (i / (ARC - 1)) - 1), v = j * ARC + i;
        const px = s.x - Math.sin(a) * r, pz = s.z - Math.cos(a) * r; // dir as the walker's heading: 0 is north
        one.positions.set([px, ground(px, pz), pz], v * 3);
        const rim = j === DEEP - 1 || i === 0 || i === ARC - 1;
        paint(one.colours, v, s.colour, s.alpha * (rim ? 1.6 : 1 - 0.55 * (j / DEEP)), rim ? 1.5 : 1);
        one.uvs.set([0, 0], v * 2);
      }
      one.push();
    };
    lay();
    painted.add(one);
    return {
      move(nx, nz) { Object.assign(state, { x: nx, z: nz }); lay(); },
      set(next) { Object.assign(state, next); lay(); },
      off() { if (painted.delete(one)) one.dispose(); },
    };
  }

  // ---- SCREEN: freeze, shake, zoom, edge ----
  let edge = null, edgeLeft = 0, edgeFor = 1, edgeStrength = 0;
  const flashed = [];
  let clock = 0;
  function screen({ freeze = 0, shake = 0, zoom = 0, edge: colour = null, size = 1, length = 0.3 }) {
    if (!calm()) {
      if (freeze) jolt.hold = Math.min(0.2, freeze);
      if (shake) Object.assign(jolt, { shake: Math.min(0.12, shake), shakeFor: Math.min(0.25, length), shakeLeft: Math.min(0.25, length) });
      if (zoom) Object.assign(jolt, { zoom, zoomFor: length, zoomLeft: length });
    }
    if (!colour || !globalThis.document) return;
    while (flashed.length && clock - flashed[0] > 1) flashed.shift();
    if (flashed.length >= 3) return; // never more than three flashes a second
    flashed.push(clock);
    if (!edge) {
      edge = document.createElement('div');
      edge.setAttribute('aria-hidden', 'true');
      Object.assign(edge.style, { position: 'fixed', inset: '0', pointerEvents: 'none', opacity: '0', zIndex: '1' });
      document.body.append(edge);
    }
    edge.style.boxShadow = `inset 0 0 22vmin 3vmin ${colour}`;
    edgeFor = edgeLeft = length;
    edgeStrength = Math.min(1, size);
  }

  // ---- lights that roll (move/toys.js): they stay with walker.rolling, blink as their time runs out, and a ring
  // round your feet empties with it ----
  let spilled = null, sparkle = 0, caught = 0;
  function rollStep(dt) {
    const r = me?.rolling;
    if (spilled && spilled.of !== r) { spilled.dots.off(); spilled.ring.off(); spilled = null; }
    if (!r) return;
    spilled ??= { of: r, dots: dots(r.lights.map(p => [p.x, p.y, p.z]), { colour: GOLD, size: 0.44 }), ring: gauge(me.x, me.z, 1.5, { colour: GOLD, thick: 0.14 }) };
    spilled.dots.blink(r.time < 1.6 ? 9 : 0);
    spilled.ring.set({ x: me.x, z: me.z, share: Math.max(0, r.time / 5) });
    sparkle += dt;
    const trailing = sparkle > 0.07;
    if (trailing) sparkle = 0;
    r.lights.forEach((p, i) => {
      if (p.got) return spilled.dots.hide(i);
      spilled.dots.at(i, p.x, p.y, p.z);
      if (trailing && Math.hypot(p.vx, p.vz) > 1) burst({ at: [p.x, p.y, p.z], n: 1, colour: GOLD, speed: 0.3, up: 0.2, gravity: 2, length: 0.35, size: 0.07 });
    });
  }

  // ---- hover: soft motes fall from under you while you glide ----
  let soft = 0;
  function glideStep(dt) {
    if (!me?.hover || (soft += dt) < 0.06) return;
    soft = 0;
    burst({ at: [me.x + (Math.random() - 0.5) * 0.9, me.y + 0.35, me.z + (Math.random() - 0.5) * 0.9], n: 1, colour: PALE, speed: 0.15, up: -1.4, gravity: 0, length: 0.7, size: 0.09 });
  }

  // ---- what the walker's events look and sound like ----
  let me = null, trail = 0, gripping = false;
  function on(e, walker) {
    if (walker) me = walker;
    const at = [e.x, e.y ?? me?.y ?? 0, e.z];
    if (e.type === 'ping') {
      if (stage.now.dark > 0 && !stage.now.held) { // the first ping of all (a kept dark is lifted by nothing: THE BLACKOUT)
        sweep({ at, size: 1700, length: 5, reveal: true });
        play?.('chord');
      } else if (e.far) sweep({ at, size: e.r, length: 4 });
      else {
        ring({ at, size: e.r, colour: GOLD, length: 0.7, thick: 0.16 });
        ring({ at, size: e.r * 0.8, colour: PALE, length: 0.9, thick: 0.06 });
        ripple(e.x, e.z, e.r);
      }
      burst({ at: [e.x, at[1] + 1.2, e.z], n: 22, colour: PALE, speed: 6, up: 2, gravity: 2, length: 0.7 });
      play?.('spark', { step: 3 });
    } else if (e.type === 'dash') {
      if (e.first) screen({ freeze: 0.05 });
      burst({ at: [e.x, at[1] + 0.3, e.z], n: 16, colour: PALE, speed: 2.5, up: 1.5, gravity: 6, length: 0.45, away: [-e.dx * 4, -e.dz * 4] });
      const home = [e.x, at[1], e.z];
      for (let i = 0; i < 3; i++) echo(i, home.map((v, j) => v + [e.dx, 0, e.dz][j] * e.far * (0.08 + 0.22 * i)), 0.35 + 0.2 * i);
      ribbon({ from: () => (me ? [me.x, me.y, me.z] : null), length: 0.3, lasts: 0.24, colour: MINT, size: 1.1 });
      trail = 0.24;
      play?.('line', { step: e.air ? 9 : 7 });
    } else if (e.type === 'bounce') {
      ring({ at, size: 3.5, colour: PALE, length: 0.45 });
      burst({ at: [e.x, at[1] + 0.4, e.z], n: 26, colour: '#FF9CC8', speed: 3.5, up: 6, gravity: 12, length: 0.7, kind: 1, size: 0.13 });
      screen({ zoom: 4, length: 0.35 });
    } else if (e.type === 'roll') {
      caught = 0;
      ring({ at, size: 5, colour: GOLD, length: 0.5, thick: 0.2 });
      burst({ at: [e.x, at[1] + 1, e.z], n: 30, colour: GOLD, speed: 6, up: 4, gravity: 14, length: 0.6 });
      screen({ shake: 0.11, length: 0.25, freeze: 0.06 });
      play?.('shove');
    } else if (e.type === 'snatch') {
      caught += e.n;
      burst({ at: [e.x, at[1] + 1.2, e.z], n: 6, colour: GOLD, speed: 1.5, up: 2.5, gravity: 4, length: 0.4, size: 0.1 });
      play?.('spark', { step: caught });
      if (!e.left) { ring({ at, size: 3, colour: MINT, length: 0.5 }); play?.('chord'); }
    } else if (e.type === 'gone') {
      for (const [x, y, z] of e.at ?? []) burst({ at: [x, y, z], n: 7, colour: GREY, speed: 1.4, up: 1, gravity: 3, length: 0.5, size: 0.07 });
      play?.('dizzy');
    } else if (e.type === 'stunned') {
      ring({ at, size: 2.5, colour: PALE, length: 0.6 });
      for (let i = 0; i < 5; i++) burst({ at: [e.x + Math.cos(i * 1.26) * 0.8, at[1] + 2.1, e.z + Math.sin(i * 1.26) * 0.8], n: 5, colour: PALE, speed: 0.6, up: 0.4, gravity: 0, length: 1.6, kind: 1, size: 0.09 });
      screen({ shake: 0.1, length: 0.25 });
      play?.('dizzy');
    } else if (e.type === 'lane') { // what the toys sound like, game/isle.js plays
      if (me) ring({ at: [me.x, me.y + 0.2, me.z], size: 2.4, colour: MINT, length: 0.35 });
    } else if (e.type === 'hole') {
      const [x, z] = e.to, there = [x, Math.max(0, shown(x, z)) + 0.2, z];
      ring({ at: [e.x, Math.max(0, shown(e.x, e.z)) + 0.2, e.z], size: 3, colour: GOLD, length: 0.4 });
      ring({ at: there, size: 4.5, colour: GOLD, length: 0.6, thick: 0.2 });
      burst({ at: there, n: 30, colour: GOLD, speed: 3, up: 7, gravity: 12, length: 0.7 });
      screen({ zoom: 5, shake: 0.05, length: 0.3 });
    } else if (e.type === 'cable') {
      burst({ at: [e.x, e.y, e.z], n: e.twang ? 24 : 6, colour: MINT, speed: e.twang ? 4 : 1.5, up: e.twang ? 3 : 0.5, gravity: 6, length: 0.5 });
      if (e.twang) { ring({ at: [e.x, e.y, e.z], size: 3.5, colour: MINT, length: 0.4 }); screen({ zoom: 4, length: 0.25 }); }
    } else if (e.type === 'hover' && e.on) {
      ring({ at: [e.x, e.y + 0.2, e.z], size: 1.8, colour: PALE, length: 0.4 });
    } else if (e.type === 'call') { // your voice: one ring at your head, one as far as heads turn
      ring({ at: [e.x, at[1] + 1.7, e.z], size: 9, colour: GOLD, length: 0.45, thick: 0.22 });
      ring({ at: [e.x, at[1] + 0.2, e.z], size: e.r, colour: GOLD, length: 1.1, thick: 0.08 });
      burst({ at: [e.x, at[1] + 1.8, e.z], n: 14, colour: PALE, speed: 3, up: 1.5, gravity: 2, length: 0.5, size: 0.08 });
      play?.('chord', { step: 4 });
    } else if (e.type === 'grab') { // you take hold of a cable, or let go of it
      gripping = e.on;
      const clicked = !e.on && run?.id === 'cable'; // the moment has its own click off
      if (clicked) { finish(true); play?.('cableOff'); }
      burst({ at: [e.x, at[1] + 0.3, e.z], n: e.on ? 26 : 14, colour: MINT, speed: e.on ? 4 : 3, up: 2, gravity: 6, length: 0.45 });
      ring({ at: [e.x, at[1] + 0.2, e.z], size: e.on ? 3.5 : 2.5, colour: MINT, length: 0.35, thick: 0.18 });
      if (e.on) screen({ freeze: 0.04, zoom: 6, length: 0.35 });
      if (!clicked) play?.(e.on ? 'lane' : 'bounce');
    } else if (e.type === 'zip') { // sparks off the string under your feet
      burst({ at: [e.x, at[1] + 0.05, e.z], n: 3, colour: MINT, speed: 2.5, up: 1.2, gravity: 14, length: 0.3, size: 0.07 });
    } else if (e.type === 'cannot' && me) {
      burst({ at: [me.x, me.y + 0.9, me.z], n: 6, colour: GREY, speed: 1.2, up: 0.8, gravity: 3, length: 0.35, size: 0.06 });
    }
  }

  function play_(line) {
    for (const one of [line].flat()) ({ ring, burst, ribbon, sweep, beam, screen })[one.tool]?.(one);
  }

  function update(dt) {
    clock += dt;
    momentStep(dt); // before what it moves is drawn
    for (const e of echoes) echoStep(e, dt, me);
    for (let i = ribbons.length - 1; i >= 0; i--) if (ribbonStep(ribbons[i], dt)) { ribbons[i].mesh.dispose(); ribbons.splice(i, 1); }
    for (let i = sweeps.length - 1; i >= 0; i--) if (sweepStep(sweeps[i], dt)) sweeps.splice(i, 1);
    for (let i = flashes.length - 1; i >= 0; i--) {
      const f = flashes[i];
      f.t += dt;
      f.handle.set({ alpha: 0.9 * (1 - f.t / f.life) });
      if (f.t >= f.life) { f.handle.off(); flashes.splice(i, 1); }
    }
    for (const b of beams) beamStep(b);
    rollStep(dt);
    glideStep(dt);
    for (const set of dotted) {
      const alpha = set.blink && Math.floor(clock * set.blink) % 2 ? 0.25 : 1;
      for (const d of set.slots) if (d.lit) motes.set(SQUARES - KEPT + d.k, d.x, d.y + 0.12 * Math.sin(clock * 3 + d.k), d.z, set.size, 0, set.c, alpha, clock);
    }
    bitsStep(dt);
    hoops.clear();
    for (const h of standing) hoops.add(h.x, h.z, h.radius, h.colour, h.alpha, { y: h.y, dashes: h.dashes, thick: h.thick });
    for (let i = running.length - 1; i >= 0; i--) {
      const r = running[i];
      r.t += dt;
      const k = r.t / r.length;
      if (k >= 1) { running.splice(i, 1); continue; }
      hoops.add(r.x, r.z, r.from + (r.to - r.from) * (1 - (1 - k) ** 2), r.colour, 1 - k * k, { y: r.y, thick: r.thick * (1 + k) });
    }
    hoops.done();
    if (edge) {
      edgeLeft = Math.max(0, edgeLeft - dt);
      edge.style.opacity = String((edgeStrength * edgeLeft) / edgeFor);
    }
  }
  let last = 0;
  scene.onBeforeRenderObservable.add(() => {
    const now = performance.now(), dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    update(dt);
  });

  // ---- THE TWELVE MOMENTS (plan, M5, section 8; art direction, section 11): picture and sound together ----
  // In full the first time; after that any key ends it. Calm: screen() leaves out the freeze, the shake and the zoom.
  // One at a time: a new one takes the place of one that is no greater (a contest's result is the greatest)
  const RANK = { won: 3, lost: 3, trail: 2, part: 2, slat: 2, block: 2, hat: 2, guest: 2, cleared: 2, day: 2, hit: 1, dash: 1, cable: 1 };
  const SEEN = 'aimindcraft-he-moments';
  let seen = new Set();
  try { seen = new Set(JSON.parse(globalThis.localStorage?.getItem(SEEN) || '[]')); } catch { /* kept for this visit only */ }
  let run = null;
  const lingering = []; // what outlives its moment for a while: the rings round lights that roll
  const DONE = { stop() {} };

  const you = () => { const p = me ?? stage.now.player; return [p.x, p.y ?? 0, p.z]; };
  const forward = () => { const h = me?.heading ?? 0; return [-Math.sin(h), -Math.cos(h)]; };
  const ahead = d => { const [x, y, z] = you(), [fx, fz] = forward(); return [x + fx * d, y, z + fz * d]; };
  function spot(at, or) {
    const [x, y, z] = Array.isArray(at) ? (at.length > 2 ? at : [at[0], null, at[1]]) : at ? [at.x, at.y, at.z] : or;
    return Number.isFinite(x) && Number.isFinite(z) ? [x, y ?? Math.max(0, shown(x, z)), z] : or;
  }
  const up = ([x, y, z], h) => [x, y + h, z];

  // the dark rim: drawn once, very small, and stretched: a gradient drawn over the whole screen stops the picture the
  // first time it is seen
  let rimmed = null;
  function rimImage() {
    if (rimmed || !globalThis.document) return rimmed ?? 'none';
    const c = document.createElement('canvas');
    Object.assign(c, { width: 64, height: 36 });
    const g = c.getContext('2d', { willReadFrequently: true }), fill = g?.createRadialGradient(32, 18, 8, 32, 18, 33);
    if (!fill) return 'none';
    fill.addColorStop(0, 'rgba(3, 6, 20, 0)');
    fill.addColorStop(1, 'rgba(3, 6, 20, .97)');
    g.fillStyle = fill;
    g.fillRect(0, 0, 64, 36);
    return (rimmed = `url(${c.toDataURL()}) center / 100% 100% no-repeat`);
  }
  // a sheet over the picture and under the words: only its opacity changes, so it costs next to nothing (no blend mode:
  // the first use of one stops the picture for a fifth of a second)
  let veils = null; // they stand in one box, right over the canvas and under all words; a later one lies over an earlier
  function veil(background) {
    if (!globalThis.document) return { set() {}, off() {} };
    const sheetOf = css => {
      const el = document.createElement('div');
      el.setAttribute('aria-hidden', 'true');
      Object.assign(el.style, { position: 'fixed', inset: '0', pointerEvents: 'none' }, css);
      return el;
    };
    if (!veils?.isConnected) {
      veils = sheetOf({});
      const canvas = stage.engine?.getRenderingCanvas?.();
      if (canvas?.after) canvas.after(veils);
      else document.body.append(veils);
    }
    const el = sheetOf({ opacity: '0', background, willChange: 'opacity' });
    veils.append(el);
    return { set(opacity) { el.style.opacity = opacity.toFixed(3); }, off() { el.remove(); } };
  }

  const MOMENTS = {
    // the twelfth light stops time; all twelve come back round you as one gold ribbon
    trail(p) {
      const lights = dots(Array.from({ length: 12 }, () => up(p, 1)), { colour: GOLD, size: 0.34 });
      let now = 0;
      const round = (t, lag = 0) => {
        const k = Math.min(1, t / 0.9), r = 1.1 + 5 * (1 - k), a = k * Math.PI * 3.4 - lag, [x, y, z] = you();
        return [x + Math.cos(a) * r, y + 0.3 + 0.9 * k, z + Math.sin(a) * r];
      };
      return {
        sound: ['trailBack'], length: 1.5,
        cues: [
          [0, () => { screen({ freeze: 0.06 }); burst({ at: up(p, 1.2), n: 16, colour: GOLD, speed: 2, up: 2, gravity: 4, length: 0.4 }); }],
          [0.06, () => ribbon({ from: () => round(now), colour: GOLD, size: 0.9, length: 0.5, for: 0.86 })],
          [0.93, () => {
            lights.off();
            ring({ at: you(), size: 6, colour: GOLD, length: 0.55, thick: 0.22 });
            burst({ at: up(you(), 1.2), n: 36, colour: GOLD, speed: 4, up: 3, gravity: 7, length: 0.7 });
          }],
        ],
        each: t => { now = t; for (let i = 0; i < 12; i++) lights.at(i, ...round(t, i * 0.52)); },
        off: () => lights.off(),
      };
    },
    // the vice closes; the part flies up, turns once and fits; its lines fill from the joint; a low chord
    part(p) {
      const lines = [];
      let post = null, now = 0;
      const flight = t => {
        const k = Math.min(1, Math.max(0, (t - 0.5) / 0.9)), a = k * Math.PI * 2, r = 1.2 * (1 - k * 0.75);
        return [p[0] + Math.cos(a) * r, p[1] - 0.6 + 1.7 * k, p[2] + Math.sin(a) * r];
      };
      return {
        sound: ['partFit'], length: 6.6,
        cues: [
          [0, () => {
            screen({ freeze: 0.1 });
            ring({ at: p, size: 2.8, colour: PALE, length: 0.35, thick: 0.2 });
            burst({ at: up(p, 1), n: 40, colour: GOLD, speed: 5, up: 3.5, gravity: 14, length: 0.55, size: 0.07 });
            post = beam({ at: p, height: 5, width: 1.8, colour: MINT, alpha: 0.45 });
          }],
          [0.5, () => ribbon({ from: () => flight(now), colour: MINT, size: 0.5, length: 0.45, for: 0.9 })],
          [1.42, () => burst({ at: up(p, 1.9), n: 20, colour: MINT, speed: 2, up: 1, gravity: 3, length: 0.6 })],
          ...[1.5, 2.2, 2.9, 3.6, 4.3].map((t, i) => [t, () => {
            const h = 0.35 + i * 0.36;
            lines.push(hoop(p[0], p[2], 1.05 - i * 0.08, { colour: i < 4 ? MINT : GOLD, y: p[1] + h, thick: 0.05 }));
            burst({ at: up(p, h), n: 7, colour: PALE, speed: 1.8, up: 0.6, gravity: 2, length: 0.4, size: 0.06 });
          }]),
          [5.1, () => {
            ring({ at: p, size: 7, colour: GOLD, length: 0.9, thick: 0.24 });
            burst({ at: up(p, 1.4), n: 70, colour: GOLD, speed: 4.5, up: 4, gravity: 8, length: 1.1, kind: 1, size: 0.08 });
          }],
        ],
        each: t => {
          now = t;
          if (post && t > 5.1) post.set({ alpha: 0.45 * Math.max(0, 1 - (t - 5.1) / 1.2) });
          if (t > 5.4) for (const line of lines) line.set({ alpha: Math.max(0, 1 - (t - 5.4) / 1.2) });
        },
        off: () => { post?.off(); for (const line of lines) line.off(); },
      };
    },
    // the whole island shakes once; the slat goes up, and warmth runs over the land
    slat(p) {
      let light = null;
      return {
        sound: ['slatUp'], length: 4.4,
        cues: [
          [0, () => { screen({ shake: 0.1, length: 0.25 }); light = beam({ at: up(p, -22), height: 22, width: 2.6, colour: GOLD, alpha: 0.75 }); }],
          ...[0.05, 0.45, 0.85, 1.25].map(t => [t, () => burst({ at: up(p, 0.3), n: 14, colour: GREY, speed: 2.5, up: 2, gravity: 8, length: 0.65, spread: 3 })]),
          [1.56, () => {
            sweep({ at: p, size: 420, colour: GOLD, length: 2.7, notes: false, tall: false });
            ring({ at: p, size: 10, colour: GOLD, length: 0.7, thick: 0.3 });
            burst({ at: up(p, 4), n: 60, colour: GOLD, speed: 5, up: 3, gravity: 7, length: 1.1 });
          }],
        ],
        each: t => {
          const k = smooth(0, 1.56, t);
          light?.move(p[0], p[2], p[1] - 22 * (1 - k));
          if (t > 3) light?.set({ alpha: 0.75 * Math.max(0, (4.3 - t) / 1.3) });
        },
        off: () => light?.off(),
      };
    },
    // the border blinks twice; the old lines draw in, the new ones run out
    block(p, at) {
      const r = at?.r ?? 12, colour = at?.colour ?? MINT;
      let border = null;
      const blink = on => () => border?.set({ alpha: on ? 1 : 0.08 });
      return {
        sound: ['blockTurn'], length: 2,
        cues: [
          [0, () => { border = hoop(p[0], p[2], r, { colour: PALE, thick: 0.28 }); }],
          [0.08, blink(false)], [0.17, blink(true)], [0.27, blink(false)],
          [0.36, () => { border?.off(); ring({ at: p, start: r, size: 0.5, colour: GREY, length: 0.55, thick: 0.3 }); }],
          [0.85, () => {
            ring({ at: p, start: 0.5, size: r * 1.15, colour, length: 0.9, thick: 0.34 });
            burst({ at: up(p, 0.6), n: 40, colour, speed: r * 0.9, up: 3, gravity: 8, length: 0.9, size: 0.14 });
          }],
          [1.2, () => ring({ at: p, start: 0.5, size: r, colour: PALE, length: 0.75, thick: 0.1 })],
        ],
        off: () => border?.off(),
      };
    },
    // a freeze; the lock falls into its lines, click by click, and then it gives (the numbers are the screen's)
    won(p) {
      return {
        sound: ['contestWon'], length: 1.7,
        cues: [
          [0, () => { screen({ freeze: 0.12, shake: 0.08, length: 0.2 }); ring({ at: p, size: 5, colour: PALE, length: 0.3, thick: 0.32 }); }],
          ...[0.24, 0.32, 0.4].map((t, i) => [t, () => {
            const h = 2.4 - 0.8 * i;
            ring({ at: up(p, h), y: p[1] + h, start: 2.4, size: 0.9, colour: GOLD, length: 1.25 - 0.08 * i, thick: 0.1 });
          }]),
          [0.56, () => burst({ at: up(p, 1.4), n: 44, colour: GOLD, speed: 4, up: 4, gravity: 10, length: 0.8 })],
          [0.73, () => {
            ring({ at: p, size: 8, colour: GOLD, length: 0.8, thick: 0.26 });
            burst({ at: up(p, 2.2), n: 40, colour: MINT, speed: 3, up: 5, gravity: 8, length: 0.9, kind: 1 });
          }],
        ],
      };
    },
    // a freeze; the wall gets one row higher
    lost(p) {
      const dx = p[0] - stage.camera.position.x, dz = p[2] - stage.camera.position.z, long = Math.hypot(dx, dz) || 1;
      const sx = (-dz / long) * 3, sz = (dx / long) * 3, a = [p[0] - sx, p[2] - sz], b = [p[0] + sx, p[2] + sz]; // across your view
      const rows = [], row = (bottom, colour) => rows.push(wall(a, b, { bottom, top: bottom + 0.7, colour, alpha: 0.9 }));
      return {
        sound: ['contestLost'], length: 1.9,
        cues: [
          [0, () => { screen({ freeze: 0.12, shake: 0.08, length: 0.2 }); row(0.1, '#EEF2FF'); }],
          [0.3, () => { row(0.95, '#1E6FFF'); burst({ at: up(p, 0.9), n: 18, colour: GREY, speed: 2, up: 1, gravity: 6, length: 0.5 }); }],
          [0.62, () => ring({ at: p, size: 4.5, colour: '#1E6FFF', length: 0.6, thick: 0.22 })],
        ],
        each: t => { if (t > 1.2) for (const w of rows) w.set({ alpha: 0.9 * Math.max(0, (1.9 - t) / 0.7) }); },
        off: () => { for (const w of rows) w.off(); },
      };
    },
    // a freeze; ten lights fly out, bounce and roll, a ring round each for 5 s. The edge of the screen is hud/edge.js's
    hit(p) {
      const rolling = () => me?.rolling?.lights;
      const mine = rolling() ? null : Array.from({ length: 10 }, (_, i) => {
        const a = (me?.heading ?? 0) + (i / 9 - 0.5) * 5, v = 2.2 + (i % 3) * 0.9;
        return { x: p[0], y: p[1] + 1.1, z: p[2], vx: Math.sin(a) * v, vy: 3 + (i % 4), vz: Math.cos(a) * v };
      });
      return {
        sound: ['hitSlap'], length: 0.9,
        cues: [[0, () => {
          screen({ freeze: 0.08 });
          burst({ at: up(p, 1.1), n: 22, colour: PALE, speed: 5, up: 2, gravity: 10, length: 0.4 });
          const lights = mine && dots(mine.map(b => [b.x, b.y, b.z]), { colour: GOLD, size: 0.34 });
          const rings = Array.from({ length: 10 }, () => hoop(p[0], p[2], 0.34, { colour: GOLD, thick: 0.045, y: p[1], alpha: 0 }));
          lingering.push({
            t: 0, life: 5,
            each(t, dt) {
              (mine ?? rolling() ?? []).forEach((b, i) => {
                if (mine) {
                  const floor = ground(b.x, b.z) + 0.1;
                  b.vy -= 16 * dt;
                  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
                  if (b.y < floor) { b.y = floor; b.vy = b.vy < -1.5 ? -b.vy * 0.45 : 0; const slow = Math.exp(-3 * dt * 4); b.vx *= slow; b.vz *= slow; }
                  lights.at(i, b.x, b.y, b.z);
                  if (t > 4) lights.blink(8);
                }
                if (!rings[i]) return;
                rings[i].move(b.x, b.z, ground(b.x, b.z) - 0.05);
                rings[i].set({ alpha: b.got ? 0 : Math.max(0, 1 - t / 5) });
              });
              return Boolean(mine || rolling());
            },
            off() { lights?.off(); for (const r of rings) r.off(); },
          });
        }]],
      };
    },
    // your own ring goes grey; half a second late it steps out of where you stand, and lifts its hat
    hat(p) {
      const h = me?.heading ?? 0, to = [p[0] + Math.cos(h) * 1.5, p[1], p[2] - Math.sin(h) * 1.5];
      let grey = null, brim = null, crown = null;
      return {
        sound: ['hatHere'], length: 2.8,
        cues: [
          [0, () => { grey = hoop(p[0], p[2], 1.1, { colour: GREY, thick: 0.14, y: p[1] }); }],
          [0.5, () => { echo(0, [...p], 0); burst({ at: up(p, 1), n: 16, colour: GREY, speed: 1.2, up: 1, gravity: 2, length: 0.6 }); }],
          [1.2, () => {
            brim = hoop(to[0], to[2], 0.34, { colour: GOLD, thick: 0.035, y: p[1] + 1.74 });
            crown = hoop(to[0], to[2], 0.19, { colour: GOLD, thick: 0.05, y: p[1] + 1.86 });
          }],
          [2.55, () => ring({ at: to, size: 2.6, colour: GREY, length: 0.5 })],
        ],
        each: t => {
          if (t >= 0.5 && t < 2.55) { // the line picture of you, held: it walks out to your right
            const k = smooth(0.5, 1.15, t);
            echoes[0].home = p.map((v, i) => v + (to[i] - v) * k);
            echoes[0].t = 0.05;
            echoes[0].mesh.setEnabled(true);
          }
          const lift = Math.sin(Math.min(1, Math.max(0, t - 1.45) / 0.8) * Math.PI) * 0.45;
          brim?.move(to[0], to[2], p[1] + 1.74 + lift);
          crown?.move(to[0], to[2], p[1] + 1.86 + lift);
          grey?.set({ alpha: Math.max(0, 1 - Math.max(0, t - 0.5) * 1.6) });
          if (t > 2.55) { brim?.off(); crown?.off(); }
        },
        off: () => { grey?.off(); brim?.off(); crown?.off(); },
      };
    },
    // colour from the feet up; a nod; the card folds into a letter and flies south
    guest(p) {
      let letter = null, now = 0;
      const flight = t => {
        const k = Math.min(1, Math.max(0, (t - 0.86) / 0.94));
        return [p[0] + Math.sin(k * Math.PI) * 1.4, p[1] + 1.8 + 7 * k * k + Math.sin(k * 16) * 0.18 * (1 - k), p[2] + 34 * k * k]; // south is +Z
      };
      return {
        sound: ['guestYes', { step: Math.round(Math.abs(p[0] + p[2])) % 4 }], length: 2.1,
        cues: [
          ...['#FF9CC8', GOLD, '#B8F53C', MINT, PALE].map((colour, i) => [0.04 + i * 0.1, () => {
            const h = 0.1 + i * 0.4;
            ring({ at: up(p, h), y: p[1] + h, start: 1.3, size: 0.55, colour, length: 0.65, thick: 0.1 });
            burst({ at: up(p, h), n: 7, colour, speed: 1, up: 1.2, gravity: 1, length: 0.5, size: 0.07 });
          }]),
          [0.86, () => {
            letter = dots([up(p, 1.8)], { colour: PALE, size: 0.4 });
            ribbon({ from: () => up(flight(now), -0.85), colour: PALE, size: 0.4, length: 0.5, for: 0.95 });
          }],
          [1.1, () => ring({ at: p, size: 3.2, colour: GOLD, length: 0.6 })],
        ],
        each: t => { now = t; letter?.at(0, ...flight(t)); if (t > 1.8) letter?.off(); },
        off: () => letter?.off(),
      };
    },
    // a freeze and a zoom; three line pictures of you stay behind and catch up
    dash(p) {
      const [fx, fz] = forward();
      return {
        sound: ['airDash'], length: 0.6,
        cues: [[0, () => {
          screen({ freeze: 0.05, zoom: 6, length: 0.5 });
          for (let i = 0; i < 3; i++) { const back = 1 + 1.1 * i; echo(i, [p[0] - fx * back, p[1], p[2] - fz * back], 0.95 - 0.2 * i); }
          burst({ at: up(p, 0.9), n: 18, colour: PALE, speed: 2.5, up: 1.2, gravity: 5, length: 0.45, away: [-fx * 5, -fz * 5] });
        }]],
      };
    },
    // your hands click on; a ribbon behind you, and height lines ring as you pass them: as long as the ride lasts
    cable(p) {
      let next = 0.15, on = true;
      return {
        sound: ['cableOn', { step: 1 }], length: 40,
        cues: [[0, () => {
          burst({ at: up(p, 1.6), n: 22, colour: MINT, speed: 3.5, up: 2, gravity: 8, length: 0.45 });
          ribbon({ from: () => (on ? you() : null), colour: MINT, size: 0.7, length: 0.45, for: 40 });
        }]],
        each: t => {
          if (t > 0.3 && !riding()) { finish(true); play?.('cableOff'); return; } // the ride is over
          if (t < next) return;
          next = t + 0.32;
          const at = up(you(), 0.9);
          ring({ at, y: at[1], start: 0.6, size: 2.4, colour: MINT, length: 0.5, thick: 0.045 });
        },
        off: () => { on = false; },
      };
    },
    // the sound goes, then the colour, from the edges in; the land is dashes round you; the port draws you anew
    cleared() {
      const grey = veil('#565C68'), rim = veil(rimImage()), dark = veil('#090F2A');
      let dashes = null, light = null;
      return {
        sound: ['clearedAll'], length: 3.2,
        cues: [
          [1.6, () => {
            const at = you();
            dashes = hoop(at[0], at[2], 2.4, { colour: PALE, dashes: 22, thick: 0.12, y: at[1] });
            light = beam({ at, height: 14, width: 1.7, colour: MINT, alpha: 0.9 });
            burst({ at: up(at, 1.1), n: 30, colour: PALE, speed: 2, up: 2.5, gravity: 3, length: 0.8 });
          }],
          [1.95, () => echo(1, you(), 0)],
        ],
        each: t => {
          const away = 1 - smooth(1.7, 3.1, t);
          grey.set(0.72 * smooth(0, 0.4, t) * away); // mixed with grey, the colour goes out of it
          rim.set(smooth(0, 0.3, t) * (1 - smooth(2.1, 3, t)));
          dark.set(0.95 * smooth(0.15, 0.5, t) * (1 - smooth(1.62, 2.4, t)));
          light?.set({ alpha: 0.9 * Math.max(0, (3.1 - t) / 1.3) });
        },
        off: () => { grey.off(); rim.off(); dark.off(); dashes?.off(); light?.off(); },
      };
    },
    // the screen goes; a new picture comes in four steps (the camera and the words are the screen's)
    day(p) {
      const dark = veil('#070B26');
      const STEPS = [[3.4, 0], [2.7, 0.22], [2, 0.45], [1.3, 0.68]];
      const shade = t => (t < 0.55 ? 0.92 * smooth(0, 0.55, t) : STEPS.find(([from]) => t >= from)?.[1] ?? 0.92);
      return {
        sound: ['dayEnd'], length: 8,
        cues: [
          ...[1.3, 2, 2.7, 3.4].map((t, i) => [t, () => ring({ at: p, size: 4 + 3 * i, colour: i < 3 ? PALE : GOLD, length: 1.1, thick: 0.1 })]),
          ...Array.from({ length: 12 }, (_, i) => [3.5 + i * 0.35, () => burst({ at: up(p, 0.4), n: 3, colour: GOLD, speed: 0.6, up: 0.9, gravity: -0.6, length: 2, size: 0.07, spread: 5 })]),
        ],
        each: t => dark.set(shade(t)),
        off: () => dark.off(),
      };
    },
  };

  function finish(cut = false) {
    const one = run;
    if (!one) return;
    run = null;
    one.off?.();
    if (cut) one.handle?.stop?.();
  }
  function momentStep(dt) {
    for (let i = lingering.length - 1; i >= 0; i--) {
      const l = lingering[i];
      l.t += dt;
      if (l.t >= l.life || l.each(l.t, dt) === false) { l.off(); lingering.splice(i, 1); }
    }
    const one = run;
    if (!one) return;
    one.t += dt;
    while (run === one && one.next < one.cues.length && one.cues[one.next][0] <= one.t) one.cues[one.next++][1]();
    if (run === one) one.each?.(one.t);
    if (run === one && one.t >= one.length) finish();
  }
  const riding = () => gripping || Boolean(me?.zip);
  let dashed = false; // the first dash is a moment, the others have the walker's own look and sound
  function moment(id, at) {
    if (!Object.hasOwn(MOMENTS, id)) return DONE;
    // the screen calls 'cable' for every touch and every span of a cable: only the start of a ride is a moment, and for
    // the rest the cable hums
    if (id === 'cable' && (!riding() || run?.id === 'cable' || (run && RANK[run.id] > RANK.cable))) { play?.('cable'); return DONE; }
    if ((id === 'dash' && dashed) || (run && RANK[run.id] > RANK[id])) return DONE;
    dashed ||= id === 'dash';
    finish(); // its sound is cut by the next one's (audio.js holds one moment at a time)
    const p = spot(at, id === 'won' || id === 'lost' || id === 'guest' ? ahead(3.5) : you());
    const script = MOMENTS[id](p, at);
    const one = (run = { ...script, id, t: 0, next: 0, skippable: seen.has(id), cues: [...script.cues].sort((a, b) => a[0] - b[0]) });
    one.handle = play?.(...script.sound);
    if (!seen.has(id)) {
      seen.add(id);
      try { globalThis.localStorage?.setItem(SEEN, JSON.stringify([...seen])); } catch { /* not kept */ }
    }
    momentStep(0); // the first beat at once
    return { stop: () => { if (run === one) finish(true); } };
  }
  // after the first time, any new press ends it (and does what it does besides): whoever hears the keys says so
  function hurry() { if (run?.skippable && run.t > 0.25) finish(true); }

  return {
    on,
    play: play_,
    hear: fn => { play = fn; },
    hurry,
    ring,
    burst,
    ribbon,
    sweep,
    beam,
    hoop,
    strip,
    strips,
    fan,
    wall,
    disc,
    gauge,
    dots,
    screen,
    moment,
    update() {}, // it runs by itself
    end() {
      finish(true);
      for (const l of lingering) l.off();
      lingering.length = 0;
      standing.clear();
      running.length = 0;
      for (const b of beams) b.mesh.dispose();
      beams.clear();
      flashes.length = 0;
      for (const one of painted) one.dispose();
      painted.clear();
      dotted.clear();
      taken.fill(false);
      spilled = null;
      for (const r of ribbons) r.mesh.dispose();
      ribbons.length = 0;
      for (const e of echoes) e.mesh.setEnabled(false);
      for (const p of bits) p.life = 0;
      for (let i = 0; i < SQUARES; i++) motes.off(i);
      motes.done();
      sweeps.length = 0;
      front?.mesh.setEnabled(false);
      hoops.clear();
      hoops.done();
    },
  };
}
