// The height of the big island and the sums of its ways: one function for the mesh, the feet, the camera and the tests
// (and the worker that cuts the land, which loads this file straight); and where you have been. LAND's file, pure.
import { coast, DRY, FLATS, GAPS, HILLS, LAKES, LEDGE, PLACES, STAIR, SWAMP, WAYS } from './map.js';

export { coast };
export const STEP = 0.6, CHUNK = 64, HALF = 11; // chunks run from -HALF to HALF - 1 both ways: 1,408 m
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
const bump = t => (t < 1 ? (1 - t * t) ** 2 : 0), D = (x, z) => Math.sqrt(x * x + z * z);
export const PLACE_IDS = Object.keys(PLACES);

// a number of its own for every point of a lattice, with whole numbers alone: fast, and the same everywhere
const hash = (i, j) => { let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const near = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * a, far = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * a;
  return near + (far - near) * b;
}

// what can reach a square of 32 m, so that more hills cost nothing
const CELL = 32, W = 44;
const grid = (list, reach) => {
  const cells = Array.from({ length: W * W }, () => []);
  for (const one of list) for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x0 = (i - W / 2) * CELL, z0 = (j - W / 2) * CELL, dx = Math.max(x0 - one[0], one[0] - x0 - CELL, 0), dz = Math.max(z0 - one[1], one[1] - z0 - CELL, 0);
    if (D(dx, dz) < reach(one)) cells[j * W + i].push(one);
  }
  return cells;
};
const hillsIn = grid(HILLS, o => o[2]), flatsIn = grid(FLATS, o => o[3]), NONE = [];
const cellAt = (cells, x, z) => cells[(Math.floor(z / CELL) + W / 2) * W + Math.floor(x / CELL) + W / 2] ?? NONE;

// how far (x, z) is from the line a-b
const toLine = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return D(x - ax - dx * t, z - az - dz * t);
};
// the ways that come through the swamp: they stay dry
const DRY_WAYS = WAYS.filter(w => w.way.some(([x, z], i) => i && toLine(SWAMP.x, SWAMP.z, ...w.way[i - 1], x, z) < SWAMP.r + 10));
function wetness(x, z, d) { // of the swamp: 0 dry .. 1 pool
  let wet = sm(.56, .66, noise(x / 17 + 5.5, z / 17 + 2.5)) * (1 - sm(SWAMP.r - 20, SWAMP.r + 10, d));
  if (wet <= 0) return 0;
  for (const [px, pz] of DRY) wet *= sm(5, 11, D(x - px, z - pz));
  for (const w of DRY_WAYS) for (let i = 1; i < w.way.length; i++) wet *= sm(2.5, 6, toLine(x, z, ...w.way[i - 1], ...w.way[i]));
  return wet;
}

// the ledge of the Sill as seen from above: metres outside its round-cornered slab (negative: on it)
export function ledgeOut(x, z) {
  const L = LEDGE, qx = Math.max(Math.abs(x) - (L.x - L.r), 0), qz = Math.max(L.z0 + L.r - z, z - (L.z1 - L.r), 0);
  return D(qx, qz) - L.r;
}

export function heightAt(x, z) {
  const s = coast(x, z), inland = sm(6, 60, s), side = sm(70, 180, Math.abs(x));
  let h = mix(-7, 4, sm(-34, 22, s));
  // the ground rolls: long swells and small ones, gentler in the middle
  h += inland * (1.5 + 3.4 * (noise(x / 74 + 3.7, z / 74 + 1.3) - .5) + 1.2 * (noise(x / 23 + 11, z / 23 + 7) - .5));
  h += inland * side * 5.5 * noise(x / 131 + 9, z / 131 + 4);
  const hills = cellAt(hillsIn, x, z);
  for (let i = 0; i < hills.length; i++) { const o = hills[i]; h += o[3] * inland * bump(D(x - o[0], z - o[1]) / o[2]); }
  const flats = cellAt(flatsIn, x, z);
  for (let i = 0; i < flats.length; i++) { const p = flats[i], far = D(x - p[0], z - p[1]); if (far < p[3]) h = mix(p[4], h, sm(p[2], p[3], far)); }
  // water: the lake of the Cache, the slow pools and the swamp of the Lag
  for (const [lx, lz, r, deep] of LAKES) {
    if (Math.abs(x - lx) > r + 14 || Math.abs(z - lz) > r + 14) continue;
    const d = D(x - lx, z - lz) * (1 + .12 * Math.sin(3 * Math.atan2(z - lz, x - lx) + 1));
    if (d < r + 6) h = mix(-deep, h, sm(r - 5, r + 6, d));
  }
  if (Math.abs(x - SWAMP.x) < SWAMP.r + 10 && Math.abs(z - SWAMP.z) < SWAMP.r + 10) {
    const d = D(x - SWAMP.x, z - SWAMP.z);
    if (d < SWAMP.r + 10) { const wet = wetness(x, z, d); if (wet > 0) h = mix(h, -SWAMP.depth, wet); }
  }
  for (const [ax, az, bx, bz, w] of GAPS) {
    if (x < Math.min(ax, bx) - w - 3 || x > Math.max(ax, bx) + w + 3 || z < Math.min(az, bz) - w - 3 || z > Math.max(az, bz) + w + 3) continue;
    const d = toLine(x, z, ax, az, bx, bz);
    if (d < w + 3) h = mix(-.4, h, sm(w - 2, w + 3, d));
  }
  // the longest stairs in the world, on the face of the ridge under the Door, and the level top where the Door stands
  const S = STAIR;
  if (z < S.z0 && Math.abs(x) < S.off) {
    const ridge = 1 - sm(S.ridge, S.off, Math.abs(x));
    if (ridge > 0) {
      let y;
      if (z > S.z1) {
        const t = (S.z0 - z) / (S.z0 - S.z1), u = t * S.steps, k = Math.floor(u);
        const stair = mix(S.base, S.top, (k + sm(0, .22, u - k)) / S.steps), face = mix(h, S.top, t * t * (3 - 2 * t));
        y = mix(mix(h, stair, sm(S.z0, S.z0 - 4, z)), face, sm(S.x - 1, S.x + 5, Math.abs(x)));
      } else y = mix(S.top, S.door, sm(S.z1, -545, z));
      h = mix(h, mix(y, h, sm(-592, -626, z)), ridge); // behind the Door the ground falls away to the sea
    }
  }
  // the ledge: a slab with steep sides, and from the middle of its north edge a broad way down
  const L = LEDGE;
  if (z > L.foot - 4 && Math.abs(x) < L.x + 12) {
    let up = 1 - sm(0, 9, ledgeOut(x, z));
    if (z < L.z0 + 4) up = mix(up, sm(L.foot, L.z0, z), 1 - sm(L.ramp - 6, L.ramp + 6, Math.abs(x)));
    if (up > 0) h = mix(h, L.y, up);
  }
  return h;
}
// what stands on the land stands on this: the sheet of glass you see. Never more than half a step from heightAt
export const shown = (x, z) => (Math.floor(heightAt(x, z) / STEP + 1e-6) + .5) * STEP;

export function along(way, x, z) {
  let best = null, gone = 0;
  for (let i = 1; i < way.length; i++) {
    const [ax, az] = way[i - 1], [bx, bz] = way[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1e-6;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))), px = x - ax - dx * t, pz = z - az - dz * t, d = Math.hypot(px, pz);
    if (!best || d < best.d - 1e-9) best = { d, u: d * Math.sign(dx * pz - dz * px || 1), v: gone + l * t };
    gone += l;
  }
  return best;
}
// the ways that come within 9 m of a square
export function waysIn(x0, z0, size) {
  const list = [];
  WAYS.forEach((w, id) => {
    for (let i = 1; i < w.way.length; i++) {
      const [ax, az] = w.way[i - 1], [bx, bz] = w.way[i];
      if (Math.max(ax, bx) < x0 - 9 || Math.min(ax, bx) > x0 + size + 9 || Math.max(az, bz) < z0 - 9 || Math.min(az, bz) > z0 + size + 9) continue;
      list.push(id); break;
    }
  });
  return list;
}

// ---- where you have been ----
// For the land's shader: cells of 8 m, 176 x 176, 0 not seen .. 255 seen. A cell that is uncovered fills in FILL seconds:
// first its colour comes back, then its lines close (isle/view/land.js). For the save: cells of 32 m, 44 x 44 bits, 242
// bytes, as base64 (architecture.md, section 10).
export const SEEN_CELL = 8, SEEN_N = HALF * 2 * CHUNK / SEEN_CELL, FILL = .6;
const SAVE_N = SEEN_N / 4, SPAN = HALF * CHUNK;
export function createKnown() {
  const data = new Uint8Array(SEEN_N * SEEN_N), rising = new Set();
  const index = (x, z) => {
    const i = Math.floor((x + SPAN) / SEEN_CELL), j = Math.floor((z + SPAN) / SEEN_CELL);
    return i < 0 || j < 0 || i >= SEEN_N || j >= SEEN_N ? -1 : j * SEEN_N + i;
  };
  return {
    data,
    at: (x, z) => (index(x, z) < 0 ? 0 : data[index(x, z)] / 255), // 0 .. 1
    // the cells whose middle is within r of (x, z) begin to fill; → how many were new
    reveal(x, z, r) {
      let n = 0;
      const i0 = Math.max(0, Math.floor((x - r + SPAN) / SEEN_CELL)), i1 = Math.min(SEEN_N - 1, Math.floor((x + r + SPAN) / SEEN_CELL));
      const j0 = Math.max(0, Math.floor((z - r + SPAN) / SEEN_CELL)), j1 = Math.min(SEEN_N - 1, Math.floor((z + r + SPAN) / SEEN_CELL));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const k = j * SEEN_N + i;
        if (data[k] || D((i + .5) * SEEN_CELL - SPAN - x, (j + .5) * SEEN_CELL - SPAN - z) > r) continue;
        data[k] = 1; rising.add(k); n++;
      }
      return n;
    },
    step(dt) { // → whether the data changed
      if (!rising.size) return false;
      const by = Math.max(1, Math.round(dt * 255 / FILL));
      for (const k of rising) { const v = Math.min(255, data[k] + by); data[k] = v; if (v === 255) rising.delete(k); }
      return true;
    },
    save() {
      const bytes = new Uint8Array(Math.ceil(SAVE_N * SAVE_N / 8));
      for (let k = 0; k < data.length; k++) {
        if (!data[k]) continue;
        const c = Math.floor(Math.floor(k / SEEN_N) / 4) * SAVE_N + Math.floor((k % SEEN_N) / 4);
        bytes[c >> 3] |= 1 << (c & 7);
      }
      return btoa(String.fromCharCode(...bytes));
    },
    load(saved) { // the string of save(), or its bytes; anything else is left out
      let bytes = saved;
      if (typeof saved === 'string') { try { bytes = Uint8Array.from(atob(saved), c => c.charCodeAt(0)); } catch { return; } }
      if (bytes?.length !== Math.ceil(SAVE_N * SAVE_N / 8)) return;
      for (let c = 0; c < SAVE_N * SAVE_N; c++) {
        if (!(bytes[c >> 3] & (1 << (c & 7)))) continue;
        const i0 = (c % SAVE_N) * 4, j0 = Math.floor(c / SAVE_N) * 4;
        for (let j = j0; j < j0 + 4; j++) data.fill(255, j * SEEN_N + i0, j * SEEN_N + i0 + 4);
      }
      rising.clear();
    },
  };
}
