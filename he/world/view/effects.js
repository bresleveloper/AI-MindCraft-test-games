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
  on() {}, play() {}, ring() {}, burst() {}, ribbon() {}, sweep() {}, screen() {}, update() {}, end() {},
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
  function sweep({ at, size = 1600, colour = PALE, length = 4, reveal = false, notes = true }) {
    front ??= wave();
    front.mesh.setEnabled(true);
    const x = at[0], z = at[2];
    const list = (marks ?? Object.values(SPOTS).map(p => [p.x, p.z])).map(([mx, mz]) => ({ x: mx, z: mz, d: Math.hypot(mx - x, mz - z) }))
      .filter(m => m.d > 12 && m.d < size).sort((a, b) => a.d - b.d).slice(0, 14);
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
  let me = null, trail = 0;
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
      burst({ at: [e.x, at[1] + 0.3, e.z], n: e.on ? 26 : 14, colour: MINT, speed: e.on ? 4 : 3, up: 2, gravity: 6, length: 0.45 });
      ring({ at: [e.x, at[1] + 0.2, e.z], size: e.on ? 3.5 : 2.5, colour: MINT, length: 0.35, thick: 0.18 });
      if (e.on) screen({ freeze: 0.04, zoom: 6, length: 0.35 });
      play?.(e.on ? 'lane' : 'bounce');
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

  return {
    on,
    play: play_,
    hear: fn => { play = fn; },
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
    update() {}, // it runs by itself
    end() {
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
