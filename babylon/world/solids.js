// What you can stand on and what stops you. No engine, no page.
// One rule: if it leans you run up it; if it stands upright it is a wall unless you can get your feet over it.
import { heightAt } from './land.js';
import { TUNE as T } from '../tune.js';
import {
  BOAT, CLOUD, cloudRadius, FIREWALL, JETTY, KEY, KEYS, LIBRARY, MONITOR, MOTI, PLATES, PLINTHS, RONI, TOWER,
} from './places.js';
import { CHIPS, TREES } from './net.js';

// the wisp: walls stop the point under its heart at .75 m, its top floats 1.85 m up
export const BODY = { r: 0.75, h: 1.93 };
const TAU = Math.PI * 2;
const Q = { d: 0, nx: 0, nz: 0 }; // signed distance to the last shape asked, and the way out

// ---- shapes seen from above ----
const disc = (cx, cz, r) => ({
  cx, cz, br: r,
  sd(x, z) {
    const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1e-6;
    Q.d = l - r; Q.nx = dx / l; Q.nz = dz / l;
  },
});

const box = (cx, cz, hw, hd, rot = 0) => {
  const c = Math.cos(rot), s = Math.sin(rot); // same turn as rotation.y
  return {
    cx, cz, br: Math.hypot(hw, hd),
    sd(x, z) {
      const dx = x - cx, dz = z - cz, lx = dx * c - dz * s, lz = dx * s + dz * c;
      const qx = Math.abs(lx) - hw, qz = Math.abs(lz) - hd;
      let nx, nz;
      if (qx > 0 || qz > 0) {
        const ex = Math.max(qx, 0), ez = Math.max(qz, 0), l = Math.hypot(ex, ez);
        Q.d = l; nx = (Math.sign(lx) * ex) / l; nz = (Math.sign(lz) * ez) / l;
      } else if (qx > qz) { Q.d = qx; nx = Math.sign(lx) || 1; nz = 0; } else { Q.d = qz; nx = 0; nz = Math.sign(lz) || 1; }
      Q.nx = nx * c + nz * s; Q.nz = -nx * s + nz * c;
    },
  };
};

// convex polygon, points [x, z]
const poly = points => {
  const cx = points.reduce((a, p) => a + p[0], 0) / points.length;
  const cz = points.reduce((a, p) => a + p[1], 0) / points.length;
  const edges = points.map((a, i) => {
    const b = points[(i + 1) % points.length], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez);
    let nx = ez / l, nz = -ex / l;
    if (nx * (a[0] - cx) + nz * (a[1] - cz) < 0) { nx = -nx; nz = -nz; }
    return { ax: a[0], az: a[1], ex, ez, l2: l * l, nx, nz };
  });
  return {
    cx, cz, br: Math.max(...points.map(p => Math.hypot(p[0] - cx, p[1] - cz))),
    sd(x, z) {
      let worst = -Infinity, wn = edges[0];
      for (const e of edges) {
        const d = (x - e.ax) * e.nx + (z - e.az) * e.nz;
        if (d > worst) { worst = d; wn = e; }
      }
      if (worst <= 0) { Q.d = worst; Q.nx = wn.nx; Q.nz = wn.nz; return; }
      let best = Infinity, px = 0, pz = 0;
      for (const e of edges) {
        const t = Math.max(0, Math.min(1, ((x - e.ax) * e.ex + (z - e.az) * e.ez) / e.l2));
        const qx = e.ax + e.ex * t, qz = e.az + e.ez * t, d = Math.hypot(x - qx, z - qz);
        if (d < best) { best = d; px = qx; pz = qz; }
      }
      Q.d = best; Q.nx = (x - px) / (best || 1); Q.nz = (z - pz) / (best || 1);
    },
  };
};

// the lumpy cliff of the Cloud
const radial = (cx, cz, radius, br) => ({
  cx, cz, br,
  sd(x, z) {
    const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1e-6;
    Q.d = l - radius(Math.atan2(dz, dx), 4); Q.nx = dx / l; Q.nz = dz / l;
  },
});

const sevenSides = p => Array.from({ length: 7 }, (_, j) => {
  const a = (j / 7) * TAU + p.rot;
  return [p.x + p.r * Math.sin(a), p.z + p.r * Math.cos(a)];
});

// the pointed hull, as drawn
const hull = () => {
  const half = t => BOAT.a * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - 0.55 * Math.abs(t) ** 1.6);
  const ts = [-0.97, -0.8, -0.55, -0.25, 0, 0.25, 0.55, 0.8, 0.97];
  return [...ts.map(t => [BOAT.x + half(t), BOAT.z + t * BOAT.b]), ...ts.reverse().map(t => [BOAT.x - half(t), BOAT.z + t * BOAT.b])];
};

// ---- the solids: bottom and top are heights ----
const solid = (id, shape, bottom, top, more) => ({ id, shape, bottom, top, stand: true, cam: true, ...more });
const monitor = m => [
  solid('monitor', box(m.x, m.z, MONITOR.w / 2, MONITOR.d / 2, m.rot), -6, MONITOR.y + MONITOR.h / 2, { stand: false }),
  solid('monitor', box(m.stand.x, m.stand.z, 3, 1, m.rot), -6, 7.4, { stand: false }),
];

export const SOLIDS = [
  solid('library', disc(LIBRARY.x, LIBRARY.z, LIBRARY.r), -6, LIBRARY.top),
  ...monitor(MOTI),
  ...monitor(RONI),
  solid('firewall', disc(FIREWALL.x, FIREWALL.z, FIREWALL.r), -6, FIREWALL.top, { stand: false }),
  solid('cloud', radial(CLOUD.x, CLOUD.z, cloudRadius, CLOUD.bottomR * 1.12), -8, CLOUD.h, { stand: false }),
  ...PLATES.map(p => solid('plate', poly(sevenSides(p)), p.bottom, p.top)),
  ...TOWER.map(b => solid('tower', box(b.x, b.z, b.w / 2, 0.7, b.rot), -6, b.y + 1.7, { stand: false })),
  ...KEYS.map((k, index) => solid('key', box(k.x, k.z, k.w / 2, KEY.size / 2), KEY.y - KEY.h / 2, KEY.y + KEY.h / 2, { cam: false, index })),
  solid('jetty', box(JETTY.x, JETTY.from - (JETTY.planks - 1) / 2, JETTY.w / 2, (JETTY.planks - 0.16) / 2), -8, JETTY.top, { cam: false }),
  solid('boat', poly(hull()), -8, BOAT.deck, { cam: false }),
  solid('mast', disc(BOAT.x, BOAT.z - 0.4, 0.12), 0.4, 9, { cam: false, stand: false }),
  ...PLINTHS.map((p, i) => solid(`plinth:${i}`, disc(p.x, p.z, 1.2), p.y - 0.8, p.y + 0.27, { cam: false })),
];
const CAMERA_SOLIDS = SOLIDS.filter(s => s.cam);

// ---- where to look for them: there are hundreds, so the feet ask only those of the square of ground they are on ----
const CELL = 8, MARGIN = 2.5; // m; no question below reaches further than MARGIN past a solid
const cells = new Map(), NONE = [];
const cellOf = (i, j) => (i + 512) * 1024 + j + 512;
function file(s) {
  const { cx, cz, br } = s.shape, r = br + MARGIN;
  for (let i = Math.floor((cx - r) / CELL); i <= Math.floor((cx + r) / CELL); i++) {
    for (let j = Math.floor((cz - r) / CELL); j <= Math.floor((cz + r) / CELL); j++) {
      const key = cellOf(i, j);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(s); // in the order of SOLIDS
    }
  }
}
SOLIDS.forEach(file);
const near = (x, z) => cells.get(cellOf(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NONE;

// ---- what changes as you play ----
export let version = 0; // goes up when a solid comes, opens or closes: a way worked out before may be wrong now
// a wall that opens is gone for the feet and for the camera; openUp(id, false) puts it back
export function openUp(id, open = true) {
  for (const s of SOLIDS) if (s.id === id && Boolean(s.open) !== open) { s.open = open; version++; }
}

// more things that stop you: { id, x, z, r, bottom, top } is round, { id, x, z, w, d, turn, bottom, top } a box (w
// along x before it is turned, turn as rotation.y); heights as above. You can stand on one and the camera keeps out
// of it; a thin one can say cam: false, and one with no place to stand stand: false
export function addSolids(list) {
  for (const { id, x, z, r, w, d, turn = 0, bottom, top, stand = true, cam = true } of list) {
    const added = solid(id, r === undefined ? box(x, z, w / 2, d / 2, turn) : disc(x, z, r), bottom, top, { stand, cam });
    SOLIDS.push(added);
    file(added);
    if (cam) CAMERA_SOLIDS.push(added);
    version++;
  }
}

// The digital island (world/net.js): the trunks of the fibre trees stop your feet, and the chips and heat sinks are low
// enough to hop on and stand on, as high as they are drawn. Nothing for the camera: they are thin or low
addSolids([
  ...TREES.map(t => ({ id: 'tree', x: t.x, z: t.z, r: t.r, bottom: heightAt(t.x, t.z) - 1, top: heightAt(t.x, t.z) + 8, stand: false, cam: false })),
  // a heat sink is narrower than its plate: its sheets stand on the middle four fifths
  ...CHIPS.map(c => ({ id: 'chip', x: c.x, z: c.z, w: c.kind ? c.w * 0.82 : c.w, d: c.d, turn: c.turn, bottom: c.y - 1.5, top: c.y + c.h, cam: false })),
]);

const far = (shape, x, z, pad) => Math.abs(x - shape.cx) > shape.br + pad || Math.abs(z - shape.cz) > shape.br + pad;

// ---- the ramp round the library: a helix, so it can be over itself ----
const SPAN = LIBRARY.turns * TAU, RISE = (LIBRARY.top - LIBRARY.base) / SPAN; // metres a radian
const END = SPAN + LIBRARY.head; // past the climb it runs flat, level with the roof: the way on to it
export const rampY = u => LIBRARY.base + RISE * Math.min(u, SPAN);
const R = { r: 0, u: 0 };
function onRamp(x, z, inner, outer) {
  const dx = x - LIBRARY.x, dz = z - LIBRARY.z, r = Math.hypot(dx, dz);
  if (r < LIBRARY.r - inner || r > LIBRARY.out + outer) return false;
  let u = (Math.atan2(dz, dx) - LIBRARY.from) % TAU;
  R.r = r; R.u = u < 0 ? u + TAU : u; // the lowest pass at this angle; the next is one turn up
  return true;
}

// the highest surface you can have under your feet when they are at height y
export function floorAt(x, z, y) {
  const h = heightAt(x, z), reach = y + T.stepUp;
  let best = Math.max(h, -T.maxDepth), kind = h > -T.maxDepth ? 'land' : 'sea', index;
  for (const s of near(x, z)) {
    if (s.open || !s.stand || s.top <= best || s.top > reach || far(s.shape, x, z, 0.2)) continue;
    s.shape.sd(x, z);
    if (Q.d <= 0.12) { best = s.top; kind = s.id; index = s.index; }
  }
  if (onRamp(x, z, 0.1, 0.12)) {
    for (let u = R.u; u <= END; u += TAU) {
      const top = rampY(u);
      if (top > best && top <= reach) { best = top; kind = 'ramp'; index = undefined; }
    }
  }
  return { y: best, kind, index };
}

// the lowest thing over your head
export function ceilingAt(x, z, y) {
  const head = y + BODY.h - 0.05;
  let low = Infinity;
  for (const s of near(x, z)) {
    if (s.open || s.bottom < head || s.bottom >= low || far(s.shape, x, z, BODY.r)) continue;
    s.shape.sd(x, z);
    if (Q.d < BODY.r) low = s.bottom;
  }
  if (onRamp(x, z, 0, 0.2)) {
    for (let u = R.u; u <= END; u += TAU) {
      const under = rampY(u) - LIBRARY.thick;
      if (under >= head && under < low) low = under;
    }
  }
  return low;
}

// move a body at height y out of everything it overlaps, the shortest way
export function pushOut(x, z, y) {
  const lo = y + T.stepUp, hi = y + BODY.h - 0.02, hits = [];
  for (let pass = 0; pass < 2; pass++) {
    for (const s of near(x, z)) {
      if (s.open || s.top <= lo || s.bottom >= hi || far(s.shape, x, z, BODY.r)) continue;
      s.shape.sd(x, z);
      if (Q.d >= BODY.r) continue;
      x += Q.nx * (BODY.r - Q.d); z += Q.nz * (BODY.r - Q.d);
      hits.push({ id: s.id, nx: Q.nx, nz: Q.nz });
    }
    if (!onRamp(x, z, 0, BODY.r)) continue;
    for (let u = R.u; u <= END; u += TAU) {
      const top = rampY(u);
      if (top <= lo || top - LIBRARY.thick >= hi) continue;
      const clear = (hi + LIBRARY.thick - LIBRARY.base) / RISE, step = (lo - LIBRARY.base) / RISE;
      const out = LIBRARY.out + BODY.r - R.r;
      const ahead = u <= SPAN && clear <= SPAN ? (clear - u) * R.r + 0.002 : Infinity;
      const back = step >= 0 ? (u - step) * R.r + 0.002 : u * R.r + BODY.r;
      const angle = LIBRARY.from + u, cos = Math.cos(angle), sin = Math.sin(angle);
      if (out <= ahead && out <= back) {
        x += cos * out; z += sin * out;
        hits.push({ id: 'ramp', nx: cos, nz: sin });
      } else {
        const forward = ahead < back, to = angle + ((forward ? ahead : -back) / R.r);
        x = LIBRARY.x + Math.cos(to) * R.r; z = LIBRARY.z + Math.sin(to) * R.r;
        hits.push({ id: 'ramp', nx: forward ? -sin : sin, nz: forward ? cos : -cos });
      }
      break;
    }
  }
  return { x, z, hits };
}

// for the camera: is there anything within r that it could run into?
export function crowded(x, z, r) {
  if (Math.hypot(x - LIBRARY.x, z - LIBRARY.z) < LIBRARY.out + r) return true;
  return CAMERA_SOLIDS.some(s => !s.open && !far(s.shape, x, z, r));
}

// for the camera: is this point inside a building?
export function blocked(x, y, z, pad) {
  for (const s of CAMERA_SOLIDS) {
    if (s.open || y > s.top + pad || y < s.bottom - pad || far(s.shape, x, z, pad)) continue;
    s.shape.sd(x, z);
    if (Q.d < pad) return true;
  }
  if (onRamp(x, z, pad, pad)) {
    for (let u = R.u; u <= END; u += TAU) {
      const top = rampY(u);
      if (y > top - LIBRARY.thick - pad && y < top + pad) return true;
    }
  }
  return false;
}

// is there room for you standing at (x, y, z): no wall within r of that point, r at most MARGIN (world/ways.js)
export function clear(x, z, y, r = BODY.r) {
  const low = y + T.stepUp, high = y + BODY.h - 0.02;
  for (const s of near(x, z)) {
    if (s.open || s.top <= low || s.bottom >= high || far(s.shape, x, z, r)) continue;
    s.shape.sd(x, z);
    if (Q.d < r) return false;
  }
  if (onRamp(x, z, 0, r)) {
    for (let u = R.u; u <= END; u += TAU) if (rampY(u) > low && rampY(u) - LIBRARY.thick < high) return false;
  }
  return true;
}

// for the tests: which solid is a body at (x, y, z) stuck in, if any
export function inside(x, y, z, slack = 0.05) {
  for (const s of near(x, z)) {
    if (s.open || s.top <= y + T.stepUp || s.bottom >= y + BODY.h - 0.1 || far(s.shape, x, z, 0)) continue;
    s.shape.sd(x, z);
    if (Q.d < -slack) return s.id;
  }
  if (onRamp(x, z, -slack, -slack)) {
    for (let u = R.u; u <= END; u += TAU) {
      const top = rampY(u);
      if (top > y + T.stepUp && top - LIBRARY.thick < y + BODY.h - 0.1) return 'ramp';
    }
  }
  return null;
}

// rise over run of the surface you are on, in the direction (dx, dz)
export function slopeAt(x, z, kind, dx, dz) {
  if (kind === 'land') return (heightAt(x + dx * 0.35, z + dz * 0.35) - heightAt(x - dx * 0.35, z - dz * 0.35)) / 0.7;
  if (kind !== 'ramp') return 0;
  const rx = x - LIBRARY.x, rz = z - LIBRARY.z, r = Math.hypot(rx, rz) || 1;
  return (RISE / r) * ((dx * -rz) / r + (dz * rx) / r);
}
