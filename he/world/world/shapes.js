// The sums of what stops you, split off from the first island's solids: shapes seen from above with a bottom and a top,
// a grid of 8 m cells to find them by (for the feet and, since there are fifteen times as many of them on the big island,
// for the camera too), and the questions that feet and camera ask. No engine, no page. Each world has one of these:
//
//   const world = createShapes({ heightAt, extra });
//   world.add(list)       // plain tables: { id, x, z, r, bottom, top, stand, cam } is round, { id, x, z, w, d, turn, ... }
//                         // a box (w along x before it is turned, turn as rotation.y). You can stand on one and the
//                         // camera keeps out of it; a thin one can say cam: false, one with no place to stand stand: false
//   world.put(solid(id, shape, bottom, top, more))   // a solid with a shape of your own: disc, box, poly, radial
//   world.floorAt(x, z, y) ceilingAt(x, z, y) pushOut(x, z, y) clear(x, z, y, r) inside(x, y, z, slack)
//   world.blocked(x, y, z, pad) crowded(x, z, r) slopeAt(x, z, kind, dx, dz) openUp(id, open) version()
//
// extra: what no upright solid can be (the ramp round the library): { floor(x, z, reach, best) → { y, kind } | null,
// ceiling(x, z, head, low) → low, push(x, z, y, hits) → [x, z], crowded(x, z, r), blocked(x, y, z, pad),
// clear(x, z, low, high, r) → bool, inside(x, y, z, slack) → id | null, slope(x, z, kind, dx, dz) }
import { TUNE as T } from '../tune.js';

// the wisp: walls stop the point under its heart at .75 m, its top floats 1.85 m up
export const BODY = { r: 0.75, h: 1.93 };
const TAU = Math.PI * 2;
export const Q = { d: 0, nx: 0, nz: 0 }; // signed distance to the last shape asked, and the way out

// ---- shapes seen from above ----
export const disc = (cx, cz, r) => ({
  cx, cz, br: r,
  sd(x, z) {
    const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1e-6;
    Q.d = l - r; Q.nx = dx / l; Q.nz = dz / l;
  },
});

export const box = (cx, cz, hw, hd, rot = 0) => {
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
export const poly = points => {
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

// a lumpy cliff: radius(angle, height)
export const radial = (cx, cz, radius, br, height = 4) => ({
  cx, cz, br,
  sd(x, z) {
    const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1e-6;
    Q.d = l - radius(Math.atan2(dz, dx), height); Q.nx = dx / l; Q.nz = dz / l;
  },
});

export const sevenSides = p => Array.from({ length: 7 }, (_, j) => {
  const a = (j / 7) * TAU + p.rot;
  return [p.x + p.r * Math.sin(a), p.z + p.r * Math.cos(a)];
});

// ---- the solids: bottom and top are heights ----
export const solid = (id, shape, bottom, top, more) => ({ id, shape, bottom, top, stand: true, cam: true, ...more });

export const far = (shape, x, z, pad) => Math.abs(x - shape.cx) > shape.br + pad || Math.abs(z - shape.cz) > shape.br + pad;

export function createShapes({ heightAt, extra = null }) {
  const SOLIDS = [], CAMERA_SOLIDS = [];
  // ---- where to look for them: there are hundreds, so feet and camera ask only those of the square of ground they are on
  const CELL = 8, MARGIN = 2.5; // m; no question of the feet reaches further than MARGIN past a solid
  const cells = new Map(), NONE = [];
  const cellOf = (i, j) => (i + 512) * 1024 + j + 512;
  function file(s) {
    const { cx, cz, br } = s.shape, r = br + MARGIN;
    for (let i = Math.floor((cx - r) / CELL); i <= Math.floor((cx + r) / CELL); i++) {
      for (let j = Math.floor((cz - r) / CELL); j <= Math.floor((cz + r) / CELL); j++) {
        const key = cellOf(i, j);
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(s); // in the order they came
      }
    }
  }
  const near = (x, z) => cells.get(cellOf(Math.floor(x / CELL), Math.floor(z / CELL))) ?? NONE;

  let changed = 0; // goes up when a solid comes, opens or closes: a way worked out before may be wrong now
  function put(s) {
    SOLIDS.push(s);
    file(s);
    if (s.cam) CAMERA_SOLIDS.push(s);
    changed++;
    return s;
  }
  function add(list) {
    for (const { id, x, z, r, w, d, turn = 0, bottom, top, stand = true, cam = true, ...more } of list) {
      put(solid(id, r === undefined ? box(x, z, w / 2, d / 2, turn) : disc(x, z, r), bottom, top, { stand, cam, ...more }));
    }
  }
  // a wall that opens is gone for the feet and for the camera; openUp(id, false) puts it back
  function openUp(id, open = true) {
    for (const s of SOLIDS) if (s.id === id && Boolean(s.open) !== open) { s.open = open; changed++; }
  }

  // the highest surface you can have under your feet when they are at height y
  function floorAt(x, z, y) {
    const h = heightAt(x, z), reach = y + T.stepUp;
    let best = Math.max(h, -T.maxDepth), kind = h > -T.maxDepth ? 'land' : 'sea', index;
    for (const s of near(x, z)) {
      if (s.open || !s.stand || s.top <= best || s.top > reach || far(s.shape, x, z, 0.2)) continue;
      s.shape.sd(x, z);
      if (Q.d <= 0.12) { best = s.top; kind = s.id; index = s.index; }
    }
    const more = extra?.floor(x, z, reach, best);
    if (more) { best = more.y; kind = more.kind; index = undefined; }
    return { y: best, kind, index };
  }

  // the lowest thing over your head
  function ceilingAt(x, z, y) {
    const head = y + BODY.h - 0.05;
    let low = Infinity;
    for (const s of near(x, z)) {
      if (s.open || s.bottom < head || s.bottom >= low || far(s.shape, x, z, BODY.r)) continue;
      s.shape.sd(x, z);
      if (Q.d < BODY.r) low = s.bottom;
    }
    return extra ? extra.ceiling(x, z, head, low) : low;
  }

  // move a body at height y out of everything it overlaps, the shortest way
  function pushOut(x, z, y) {
    const lo = y + T.stepUp, hi = y + BODY.h - 0.02, hits = [];
    for (let pass = 0; pass < 2; pass++) {
      for (const s of near(x, z)) {
        if (s.open || s.top <= lo || s.bottom >= hi || far(s.shape, x, z, BODY.r)) continue;
        s.shape.sd(x, z);
        if (Q.d >= BODY.r) continue;
        x += Q.nx * (BODY.r - Q.d); z += Q.nz * (BODY.r - Q.d);
        hits.push({ id: s.id, nx: Q.nx, nz: Q.nz });
      }
      if (extra) [x, z] = extra.push(x, z, y, hits);
    }
    return { x, z, hits };
  }

  // for the camera: is there anything within r that it could run into?
  function crowded(x, z, r) {
    if (extra?.crowded(x, z, r)) return true;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) {
      for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) {
        for (const s of cells.get(cellOf(i, j)) ?? NONE) if (s.cam && !s.open && !far(s.shape, x, z, r)) return true;
      }
    }
    return false;
  }

  // for the camera: is this point inside a building?
  function blocked(x, y, z, pad) {
    for (const s of pad > MARGIN ? CAMERA_SOLIDS : near(x, z)) {
      if (!s.cam || s.open || y > s.top + pad || y < s.bottom - pad || far(s.shape, x, z, pad)) continue;
      s.shape.sd(x, z);
      if (Q.d < pad) return true;
    }
    return extra ? extra.blocked(x, y, z, pad) : false;
  }

  // is there room for you standing at (x, y, z): no wall within r of that point, r at most MARGIN (ways.js)
  function clear(x, z, y, r = BODY.r) {
    const low = y + T.stepUp, high = y + BODY.h - 0.02;
    for (const s of near(x, z)) {
      if (s.open || s.top <= low || s.bottom >= high || far(s.shape, x, z, r)) continue;
      s.shape.sd(x, z);
      if (Q.d < r) return false;
    }
    return extra ? extra.clear(x, z, low, high, r) : true;
  }

  // for the tests: which solid is a body at (x, y, z) stuck in, if any
  function inside(x, y, z, slack = 0.05) {
    for (const s of near(x, z)) {
      if (s.open || s.top <= y + T.stepUp || s.bottom >= y + BODY.h - 0.1 || far(s.shape, x, z, 0)) continue;
      s.shape.sd(x, z);
      if (Q.d < -slack) return s.id;
    }
    return extra?.inside(x, y, z, slack) ?? null;
  }

  // rise over run of the surface you are on, in the direction (dx, dz)
  function slopeAt(x, z, kind, dx, dz) {
    if (kind === 'land') return (heightAt(x + dx * 0.35, z + dz * 0.35) - heightAt(x - dx * 0.35, z - dz * 0.35)) / 0.7;
    return extra?.slope(x, z, kind, dx, dz) ?? 0;
  }

  return { SOLIDS, add, put, openUp, floorAt, ceilingAt, pushOut, crowded, blocked, clear, inside, slopeAt, version: () => changed };
}
