// From here to there on foot: way([x, z], [x, z]) → the points to walk through, the last one `to`. LAND's file, pure:
// NEXT's beam, the people and the test player use the same one. Up to NEAR metres a search on a 2 m grid in a window
// round both ends (round what stands, and round a slab's side or a gap's); farther, over the net of WAYS, with such a search
// at each end (architecture.md, section 7).
import { BODY } from '../world/shapes.js';
import { heightAt } from './land.js';
import { WAYS } from './map.js';
import { island } from './solids.js';

const GRID = 2, NEAR = 120, ROUND = 30;   // m; ROUND: how far the window of the search reaches past both ends
const STEEP = 1.3;                         // rise over run across 3 m: steeper is something to go round
const DEEP = -.8;                          // deeper than this you float
const MUST = BODY.r + .1;

const free = (x, z) => { const h = heightAt(x, z); return h > DEEP && island.clear(x, z, h, MUST); };
const rise = (x, z, ux, uz) => Math.abs(heightAt(x + ux * 1.5, z + uz * 1.5) - heightAt(x - ux * 1.5, z - uz * 1.5)) / 3;

// may you walk straight from a to b? Looked at every .8 m
export function straight([ax, az], [bx, bz]) {
  const d = Math.hypot(bx - ax, bz - az);
  if (d < 1e-6) return true;
  const ux = (bx - ax) / d, uz = (bz - az) / d, n = Math.ceil(d / .8);
  for (let i = 1; i < n; i++) {
    const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n;
    if (!free(x, z) || (i * d / n > 2 && (n - i) * d / n > 2 && rise(x, z, ux, uz) > STEEP)) return false;
  }
  return true;
}

// ---- A* on a grid laid over the window of both ends, pulled straight afterwards ----
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
function heapPush(heap, f, k) {
  let i = heap.length;
  while (i > 0 && heap[(i - 1) >> 1][0] > f) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; }
  heap[i] = [f, k];
}
function heapPop(heap) {
  const top = heap[0], last = heap.pop();
  if (!heap.length) return top;
  let i = 0;
  for (let c = 1; c < heap.length; c = 2 * i + 1) {
    if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
    if (heap[c][0] >= last[0]) break;
    heap[i] = heap[c]; i = c;
  }
  heap[i] = last;
  return top;
}
function search(from, to) {
  if (straight(from, to)) return [to];
  const x0 = Math.min(from[0], to[0]) - ROUND, z0 = Math.min(from[1], to[1]) - ROUND;
  const nx = Math.ceil((Math.abs(to[0] - from[0]) + 2 * ROUND) / GRID) + 1, nz = Math.ceil((Math.abs(to[1] - from[1]) + 2 * ROUND) / GRID) + 1;
  const height = new Float32Array(nx * nz).fill(NaN), open = new Int8Array(nx * nz); // open: 0 not looked at, 1 no, 2 yes
  const X = k => x0 + (k % nx) * GRID, Z = k => z0 + Math.floor(k / nx) * GRID;
  const h = k => (Number.isNaN(height[k]) ? (height[k] = heightAt(X(k), Z(k))) : height[k]);
  const at = ([x, z]) => Math.round((z - z0) / GRID) * nx + Math.round((x - x0) / GRID);
  const start = at(from), goal = at(to);
  const ok = k => (open[k] ||= h(k) > DEEP && island.clear(X(k), Z(k), h(k), MUST) ? 2 : 1) === 2;
  const nearEnd = k => Math.hypot(X(k) - from[0], Z(k) - from[1]) < 3 || Math.hypot(X(k) - to[0], Z(k) - to[1]) < 3;
  const cost = new Float64Array(nx * nz).fill(Infinity), back = new Int32Array(nx * nz).fill(-1), done = new Uint8Array(nx * nz);
  const heap = [], guess = k => Math.hypot(X(k) - to[0], Z(k) - to[1]);
  cost[start] = 0; heapPush(heap, guess(start), start);
  while (heap.length) {
    const [, k] = heapPop(heap);
    if (done[k]) continue;
    done[k] = 1;
    if (k === goal) break;
    const i = k % nx, j = (k - i) / nx;
    for (const [di, dj] of DIRS) {
      const a = i + di, b = j + dj;
      if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
      const n = b * nx + a, long = di && dj ? GRID * Math.SQRT2 : GRID;
      if (done[n] || !(ok(n) || n === goal)) continue;
      const steep = Math.abs(h(n) - h(k)) / long;
      if (steep > STEEP && !nearEnd(n)) continue;
      const c = cost[k] + long * (1 + Math.max(0, steep - .5));
      if (c < cost[n]) { cost[n] = c; back[n] = k; heapPush(heap, c + guess(n), n); }
    }
  }
  if (!done[goal]) return [to];
  const path = [to];
  for (let k = back[goal]; k >= 0 && k !== start; k = back[k]) path.unshift([X(k), Z(k)]);
  // pulled straight: from each point on to the farthest that can be walked to
  const short = [];
  for (let at_ = from, i = 0; i < path.length;) {
    let j = path.length - 1;
    while (j > i && !straight(at_, path[j])) j--;
    at_ = path[j]; short.push(at_); i = j + 1;
  }
  return short;
}

// ---- the net: the points of WAYS, and one every 30 m or less along them; joined where they are the same point ----
let net = null;
function netOf() {
  const nodes = [], index = new Map(), links = [];
  const node = ([x, z]) => {
    const key = `${x.toFixed(1)},${z.toFixed(1)}`;
    if (!index.has(key)) { index.set(key, nodes.length); nodes.push([x, z]); links.push([]); }
    return index.get(key);
  };
  for (const { way } of WAYS) {
    for (let i = 1; i < way.length; i++) {
      const [ax, az] = way[i - 1], [bx, bz] = way[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 30));
      let last = node(way[i - 1]);
      for (let k = 1; k <= n; k++) {
        const next = node(k === n ? way[i] : [ax + (bx - ax) * k / n, az + (bz - az) * k / n]), d = Math.hypot((bx - ax) / n, (bz - az) / n);
        links[last].push([next, d]); links[next].push([last, d]);
        last = next;
      }
    }
  }
  return { nodes, links };
}
const nearest = ([x, z], nodes, n) => nodes.map((p, i) => [Math.hypot(p[0] - x, p[1] - z), i]).sort((a, b) => a[0] - b[0]).slice(0, n);

function alongNet(from, to) {
  net ??= netOf();
  const { nodes, links } = net, cost = new Float64Array(nodes.length).fill(Infinity), back = new Int32Array(nodes.length).fill(-1), heap = [];
  for (const [d, i] of nearest(from, nodes, 5)) { cost[i] = d * 1.3; heapPush(heap, cost[i], i); } // off the ways is dearer
  const ends = new Map(nearest(to, nodes, 5).map(([d, i]) => [i, d * 1.3]));
  let best = null, least = Infinity;
  while (heap.length) {
    const [c, k] = heapPop(heap);
    if (c > cost[k]) continue;
    if (c >= least) break;
    if (ends.has(k) && c + ends.get(k) < least) { least = c + ends.get(k); best = k; }
    for (const [n, d] of links[k]) if (c + d < cost[n]) { cost[n] = c + d; back[n] = k; heapPush(heap, cost[n], n); }
  }
  if (best === null) return search(from, to);
  const path = [];
  for (let k = best; k >= 0; k = back[k]) path.unshift(nodes[k]);
  // get on and off the net where it is shortest: drop points that can be walked past
  while (path.length > 1 && straight(from, path[1]) && Math.hypot(path[1][0] - from[0], path[1][1] - from[1]) < 60) path.shift();
  while (path.length > 1 && straight(path.at(-2), to) && Math.hypot(path.at(-2)[0] - to[0], path.at(-2)[1] - to[1]) < 60) path.pop();
  return [...search(from, path[0]), ...path.slice(1), ...search(path.at(-1), to)]; // search() leaves out its start
}

export function way(from, to) {
  return Math.hypot(to[0] - from[0], to[1] - from[1]) <= NEAR ? search(from, to) : alongNet(from, to);
}
