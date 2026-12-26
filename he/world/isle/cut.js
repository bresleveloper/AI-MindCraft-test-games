// One chunk of land, cut into sheets of glass (from view/land.js, without the bay), as packed arrays the card reads as they
// are: position 12 bytes, normal 4, a 8 (half floats: place in the sheet, slope, kind, way + 1), l 8 (across and along the way)
import { along, CHUNK, heightAt, ledgeOut, noise, sm, STEP as THIN, waysIn } from './land.js';
import { PADS, STAIR, WAYS } from './map.js';
const BEVEL = .055, DEEP = -2.5, DROP = 2.4; // DROP: how far a skirt hangs down
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
export const half = v => { f32[0] = v; const x = u32[0], sign = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112; return e <= 0 ? sign : sign | Math.min(0x7bff, ((e << 10) | ((x >>> 13) & 1023)) + ((x >>> 12) & 1)); };

export function cut(cx, cz, cell, STEP = THIN) {
  const K = THIN / STEP, thick = STEP > THIN * 1.5 ? 64 : 0; // the shader counts in thin sheets, and is told of thick ones

  const x0 = cx * CHUNK, z0 = cz * CHUNK, n = CHUNK / cell, nx = n + 1, H = new Float32Array(nx * nx), X = i => x0 + i * cell, Z = j => z0 + j * cell;
  let top = -99;
  for (let j = 0; j < nx; j++) for (let i = 0; i < nx; i++) top = Math.max(top, H[j * nx + i] = heightAt(X(i), Z(j)));
  if (top < DEEP) return null;
  const near = waysIn(x0, z0, CHUNK);
  const wayAt = (x, z) => { let id = -1, d = 9; for (const i of near) { const a = along(WAYS[i].way, x, z); if (a.d < d) { d = a.d; id = i; } } return id; };
  const slopeAt = (x, z) => { const e = .3, gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e); return [gx, gz, Math.hypot(gx, gz)]; };
  const nodes = new Map(), crossings = new Map(), all = nx * nx;
  const node = k => { let p = nodes.get(k); if (!p) { const i = k % nx, j = (k - i) / nx, x = X(i), z = Z(j); nodes.set(k, p = { key: k, x, z, h: H[k], s: slopeAt(x, z)[2] }); } return p; };
  // on the border of a chunk a crossing stays on its grid line, so that both sides meet along it
  const side = (a, b) => (a.x === b.x && (a.x === x0 || a.x === x0 + CHUNK)) || (a.z === b.z && (a.z === z0 || a.z === z0 + CHUNK));
  function crossing(a, b, level) {
    const lo = Math.min(a.key, b.key), hi = Math.max(a.key, b.key), d = hi - lo, key = (lo * 4 + (d === 1 ? 0 : d === nx ? 1 : d === nx + 1 ? 2 : 3)) * 256 + level + 16;
    let c = crossings.get(key);
    if (c) return c;
    const at = level * STEP, t = (at - a.h) / (b.h - a.h);
    let x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, g = slopeAt(x, z);
    if (g[2] > .02 && !side(a, b)) { const off = Math.max(-.3, Math.min(.3, (at - heightAt(x, z)) / g[2])) * cell; x += g[0] / g[2] * off; z += g[1] / g[2] * off; }
    const l = g[2] || 1;
    c = { key: all + crossings.size, x, z, h: at, s: g[2], n: [-g[0] / l, -g[1] / l], level };
    crossings.set(key, c);
    return c;
  }
  const yOf = band => (band + .5) * STEP;
  const P = [], N = [], A = [], L = [], I = [], tops = new Map(), walls = new Map();
  const put = (x, y, z, nx_, ny, nz, a0, a1, a2, w) => { P.push(x, y, z); N.push(nx_, ny, nz); A.push(a0, a1, a2, w + 1 + thick); if (w < 0) L.push(99, 0); else { const k = along(WAYS[w].way, x, z); L.push(k.u, k.v); } return P.length / 3 - 1; };
  const vertex = (p, band, w) => { const key = (p.key * 256 + band + 16) * 64 + w + 1; let v = tops.get(key); if (v === undefined) tops.set(key, v = put(p.x, yOf(band), p.z, 0, 1, 0, p.h / STEP - band, p.s * K, 0, w)); return v; };
  const wall = (p, w) => {
    const key = p.key * 64 + w + 1; let v = walls.get(key);
    if (v !== undefined) return v;
    const y = yOf(p.level), [a, b] = p.n, x = p.x + a * BEVEL, z = p.z + b * BEVEL, k = Math.SQRT1_2;
    v = put(p.x, y, p.z, a * k, k, b * k, 1, p.s, 1, w); put(x, y - BEVEL, z, a * k, k, b * k, 1, p.s, 1, w);
    put(x, y - BEVEL, z, a, 0, b, 1, p.s, 2, w); put(x, y - STEP - .03, z, a, 0, b, 0, p.s, 2, w);
    walls.set(key, v);
    return v;
  };
  function slice(a, b, c, w) {
    const tri = [a, b, c], lo = Math.floor(Math.min(a.h, b.h, c.h) / STEP + 1e-6), hi = Math.floor(Math.max(a.h, b.h, c.h) / STEP - 1e-6);
    if (hi <= lo) { I.push(vertex(a, lo, w), vertex(b, lo, w), vertex(c, lo, w)); return; }
    for (let band = lo; band <= hi; band++) {
      const low = band * STEP, high = low + STEP, poly = [];
      for (let e = 0; e < 3; e++) {
        const p = tri[e], q = tri[(e + 1) % 3];
        if (p.h >= low && p.h <= high) poly.push(p);
        const levels = [];
        if ((p.h < low) !== (q.h < low) && p.h !== low && q.h !== low) levels.push(band);
        if ((p.h > high) !== (q.h > high) && p.h !== high && q.h !== high) levels.push(band + 1);
        if (levels.length === 2 && p.h > q.h) levels.reverse();
        for (const level of levels) poly.push(crossing(p, q, level));
      }
      for (let i = 2; i < poly.length; i++) I.push(vertex(poly[0], band, w), vertex(poly[i - 1], band, w), vertex(poly[i], band, w));
      if (band === lo) continue;
      const line = [];
      for (let e = 0; e < 3; e++) { const p = tri[e], q = tri[(e + 1) % 3]; if ((p.h < low) !== (q.h < low) && p.h !== low && q.h !== low) line.push(crossing(p, q, band)); }
      if (line.length !== 2) continue;
      let [p, q] = line;
      if ((q.x - p.x) * p.n[1] - (q.z - p.z) * p.n[0] > 0) [p, q] = [q, p];
      const s = wall(p, w), t = wall(q, w);
      I.push(s, s + 1, t, t, s + 1, t + 1, s + 2, s + 3, t + 2, t + 2, s + 3, t + 3);
    }
  }
  // a skirt along the border: it hides the crack to a neighbour that is cut coarser
  function skirt(p, q, ox, oz, w) {
    if (Math.max(p.h, q.h) < DEEP) return;
    const cuts = [0, 1];
    if (p.h !== q.h) for (let k = Math.floor(Math.min(p.h, q.h) / STEP) + 1; k * STEP < Math.max(p.h, q.h); k++) cuts.push((k * STEP - p.h) / (q.h - p.h));
    cuts.sort((a, b) => a - b);
    for (let i = 1; i < cuts.length; i++) {
      const t0 = cuts[i - 1], t1 = cuts[i], y = yOf(Math.floor((p.h + (q.h - p.h) * (t0 + t1) / 2) / STEP + 1e-6)), at = t => [p.x + (q.x - p.x) * t, p.z + (q.z - p.z) * t], [ax, az] = at(t0), [bx, bz] = at(t1);
      const v = put(ax, y, az, ox, 0, oz, 1, p.s, 2, w); put(bx, y, bz, ox, 0, oz, 1, q.s, 2, w); put(bx, y - DROP, bz, ox, 0, oz, 0, q.s, 2, w); put(ax, y - DROP, az, ox, 0, oz, 0, p.s, 2, w);
      I.push(v, v + 1, v + 2, v, v + 2, v + 3);
    }
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * nx + i, m = Math.max(H[k], H[k + 1], H[k + nx], H[k + nx + 1]);
    if (m < DEEP) continue;
    const a = node(k), b = node(k + 1), c = node(k + nx), d = node(k + nx + 1), w = m < 0 ? -1 : wayAt(X(i) + cell / 2, Z(j) + cell / 2);
    if (Math.abs(a.h - d.h) < Math.abs(b.h - c.h)) { slice(a, c, d, w); slice(a, d, b, w); } else { slice(a, c, b, w); slice(b, c, d, w); }
    if (!i) skirt(a, c, -1, 0, w);
    if (i === n - 1) skirt(b, d, 1, 0, w);
    if (!j) skirt(a, b, 0, -1, w);
    if (j === n - 1) skirt(c, d, 0, 1, w);
  }
  if (!I.length) return null;
  const count = P.length / 3, normals = new Int8Array(count * 4), a = new Uint16Array(count * 4);
  for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) normals[i * 4 + k] = Math.round(N[i * 3 + k] * 127);
  for (let i = 0; i < A.length; i++) a[i] = half(A[i]);
  return { positions: new Float32Array(P), normals, a, l: new Float32Array(L), indices: count <= 65535 ? new Uint16Array(I) : new Uint32Array(I) };
}

// the fibres of a chunk: x, y, z and a number of its own. None on the slab of the Sill, on the stairs or the Door's top, on
// a way or a pad, on a wall, or in the water
const bare = (x, z) => ledgeOut(x, z) < 3 || (z < STAIR.z0 && z > -592 && Math.abs(x) < STAIR.ridge); // the ridge under the Door too
export function sow(cx, cz, most = 5600) {
  let seed = ((cx + 64) * 7919 + (cz + 64) * 104729) % 2147483647 || 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, x0 = cx * CHUNK, z0 = cz * CHUNK, near = waysIn(x0, z0, CHUNK), list = [];
  const pads = PADS.filter(([x, z, r]) => x + r > x0 && x - r < x0 + CHUNK && z + r > z0 && z - r < z0 + CHUNK);
  for (let i = 0; i < most * 2.2 && list.length < most * 4; i++) {
    const x = x0 + rnd() * CHUNK, z = z0 + rnd() * CHUNK, h = heightAt(x, z);
    if (h < 1.2 || rnd() > sm(.36, .62, .7 * noise(x / 17, z / 17) + .3 * noise(x / 3, z / 3))) continue;
    if (bare(x, z) || pads.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + .3) || near.some(w => along(WAYS[w].way, x, z).d < 2)) continue;
    if (Math.hypot(heightAt(x + .5, z) - h, heightAt(x, z + .5) - h) > .5) continue; // a wall
    list.push(x, (Math.floor(h / THIN + 1e-6) + .5) * THIN, z, rnd());
  }
  return new Float32Array(list);
}
