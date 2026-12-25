// From here to there on foot (docs/plan-babylon.md, 1.3): round the houses, the trees and the water, corners cut.
// way([x, z], [x, z]) → the points to walk through, the last one `to`. A 2 m grid over the island, the shortest path
// on it (A*), then pulled straight wherever a straight line keeps clear of everything. You walk: nothing is climbed,
// and where there is no way at all (a shut firewall) it leads as near as it gets.
import { heightAt } from './land.js';
import { JETTY } from './places.js';
import { BODY, clear, version } from './solids.js';

const STEP = 2;                                   // m between the points of the grid
const X0 = -210, Z0 = -180, NX = 211, NZ = 221;   // x -210 to 210, z -180 to 260
const DEEP = -0.35;                               // ground lower than this is deep water
const MUST = BODY.r + 0.1, ROOM = BODY.r + 0.75;  // never nearer a wall than MUST, and better ROOM away from it
const DEAR = 1.6;                                 // a metre nearer a wall than ROOM counts as this many
const AT_THE_END = 2.6;                           // the last metres to the goal may run into what stands on it

// the middle of the jetty's deck: a way along it keeps away from both edges
const onDeck = (x, z) => Math.abs(x - JETTY.x) < 0.7 && z < JETTY.from && z > JETTY.from - JETTY.planks + 1;
function free(x, z, r) {
  let y = heightAt(x, z);
  if (onDeck(x, z)) y = Math.max(y, JETTY.top);
  // beside the jetty, where its deck is too high to get on to, there is no way: you go on at its land end
  else if (y < JETTY.top - 0.15 && Math.abs(x - JETTY.x) < JETTY.w / 2 + 1.5 && z < JETTY.from && z > JETTY.from - JETTY.planks) return false;
  return y > DEEP && clear(x, z, y, r);
}

// can you walk straight from a to b with r of room? Looked at every .4 m; the last `skip` metres don't count
function straight(ax, az, bx, bz, r, skip = 0) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.4);
  for (let i = 1; i <= n && d * (1 - i / n) >= skip; i++) if (!free(ax + (bx - ax) * (i / n), az + (bz - az) * (i / n), r)) return false;
  return true;
}

// ---- the grid, looked at only where a search comes, and forgotten when a solid comes, opens or closes ----
const COUNT = NX * NZ;
const kind = new Uint8Array(COUNT);     // 0 not looked at, 1 no way, 2 tight, 3 room
const link = new Uint8Array(COUNT * 4); // to the east, south-east, south and south-west: 0 not looked at, 1 no, 2 yes
let seen = -1;
const xOf = k => X0 + (k % NX) * STEP, zOf = k => Z0 + Math.floor(k / NX) * STEP;
const look = k => (kind[k] ||= !free(xOf(k), zOf(k), MUST) ? 1 : free(xOf(k), zOf(k), ROOM) ? 3 : 2);
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
function joined(a, d) { // may you walk from point a to its neighbour in direction d?
  const from = d < 4 ? a : a + DIRS[d][0] + DIRS[d][1] * NX, [i, j] = DIRS[d % 4], at = from * 4 + (d % 4);
  link[at] ||= straight(xOf(from), zOf(from), xOf(from) + i * STEP, zOf(from) + j * STEP, MUST) ? 2 : 1;
  return link[at] === 2;
}

// the grid point to go to from (x, z): the nearest that you can walk straight to, else the nearest there is
function enter(x, z, r, skip) {
  const i0 = Math.round((x - X0) / STEP), j0 = Math.round((z - Z0) / STEP), found = [];
  for (const wide of [5, 16]) { // further out only if there is nothing near: deep behind a shut firewall
    for (let j = Math.max(0, j0 - wide); j <= Math.min(NZ - 1, j0 + wide); j++) {
      for (let i = Math.max(0, i0 - wide); i <= Math.min(NX - 1, i0 + wide); i++) if (look(i + j * NX) > 1) found.push(i + j * NX);
    }
    if (found.length) break;
  }
  const far = k => Math.hypot(xOf(k) - x, zOf(k) - z);
  found.sort((a, b) => far(a) - far(b));
  return found.find(k => straight(xOf(k), zOf(k), x, z, r, skip)) ?? found[0];
}

// ---- A* ----
const cost = new Float64Array(COUNT), back = new Int32Array(COUNT), open = new Uint32Array(COUNT), shut = new Uint32Array(COUNT);
let round = 0;
const heap = [];
function push(f, k) {
  let i = heap.length;
  while (i > 0 && heap[(i - 1) >> 1][0] > f) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; }
  heap[i] = [f, k];
}
function pop() {
  const top = heap[0], last = heap.pop();
  if (!heap.length) return top;
  let i = 0;
  for (let c = 1; c < heap.length; c = 2 * i + 1) {
    if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
    if (heap[c][0] >= last[0]) break;
    heap[i] = heap[c];
    i = c;
  }
  heap[i] = last;
  return top;
}

// the grid points from a to b, both included; if b cannot be reached, to the point nearest it that can
function search(a, b) {
  const left = k => Math.hypot(xOf(k) - xOf(b), zOf(k) - zOf(b));
  round++;
  heap.length = 0;
  cost[a] = 0; back[a] = -1; open[a] = round;
  push(left(a), a);
  let best = a;
  while (heap.length) {
    const k = pop()[1];
    if (shut[k] === round) continue;
    shut[k] = round;
    if (left(k) < left(best)) best = k;
    if (k === b) break;
    const i = k % NX, j = Math.floor(k / NX);
    for (let d = 0; d < 8; d++) {
      const [di, dj] = DIRS[d], n = k + di + dj * NX;
      if (i + di < 0 || i + di >= NX || j + dj < 0 || j + dj >= NZ || shut[n] === round || look(n) < 2 || !joined(k, d)) continue;
      const c = cost[k] + Math.hypot(di, dj) * STEP * (kind[n] === 2 ? DEAR : 1);
      if (open[n] === round && c >= cost[n]) continue;
      cost[n] = c; back[n] = k; open[n] = round;
      push(c + left(n), n);
    }
  }
  const path = [];
  for (let k = best; k >= 0; k = back[k]) path.push(k);
  return path.reverse();
}

// leave out every point that a straight walk from the one before it can pass by
function pull(points) {
  const out = [];
  let at = points[0];
  for (let i = 2; i < points.length; i++) {
    if (straight(at[0], at[1], points[i][0], points[i][1], ROOM - 0.1, i === points.length - 1 ? AT_THE_END : 0)) continue;
    at = points[i - 1];
    out.push(at);
  }
  out.push(points[points.length - 1]);
  return out;
}

export function way([fx, fz], [tx, tz]) {
  if (straight(fx, fz, tx, tz, ROOM - 0.1, AT_THE_END)) return [[tx, tz]];
  if (seen !== version()) { kind.fill(0); link.fill(0); seen = version(); }
  const a = enter(fx, fz, BODY.r - 0.05, 0.8), b = enter(tx, tz, MUST, AT_THE_END);
  if (a === undefined || b === undefined) return [[tx, tz]];
  const route = pull([[fx, fz], ...search(a, b).map(k => [xOf(k), zOf(k)]), [tx, tz]]);
  while (route.length > 1 && Math.hypot(route[0][0] - fx, route[0][1] - fz) < 0.5) route.shift(); // where you stand
  return route;
}
