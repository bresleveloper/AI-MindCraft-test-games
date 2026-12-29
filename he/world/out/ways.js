// From here to there on foot, out here: round the walls, the table and the trees, corners cut. OUT's file.
//   createWays(shapes) → way([x, z], [x, z]) → the points to walk through, the last one `to`
// world/ways.js does this for the first island; this is the same on a finer grid, for out here things stand close and
// the gate of number 62 is 2.7 m wide. Where there is no way at all (the roller door is shut) it leads as near as it can.
import { BODY } from '../world/shapes.js';

const STEP = 0.5;                                  // m between the points of the grid
const X0 = -13, Z0 = -99, NX = 63, NZ = 231;       // x -13 to 18, z -99 to 16: all that the walls of out/ground.js hold
const MUST = BODY.r + 0.08, ROOM = BODY.r + 0.45;  // never nearer a wall than MUST, and better ROOM away from it
const DEAR = 1.5;                                  // a metre nearer a wall than ROOM counts as this many
const AT_THE_END = 2.6;                            // the last metres to the goal may run into what stands on it
const DIRS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
const COUNT = NX * NZ;
const xOf = k => X0 + (k % NX) * STEP, zOf = k => Z0 + Math.floor(k / NX) * STEP;

export function createWays(shapes) {
  const free = (x, z, r) => shapes.clear(x, z, 0, r); // the ground is flat out here

  // can you walk straight from a to b with r of room? Looked at every .25 m; the last `skip` metres don't count
  function straight(ax, az, bx, bz, r, skip = 0) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.25);
    for (let i = 1; i <= n && d * (1 - i / n) >= skip; i++) if (!free(ax + (bx - ax) * (i / n), az + (bz - az) * (i / n), r)) return false;
    return true;
  }

  // ---- the grid, looked at only where a search comes, and forgotten when the door opens or closes. Two neighbours with
  // MUST of room each are joined: between them nothing comes nearer than the feet are wide ----
  const kind = new Uint8Array(COUNT); // 0 not looked at, 1 no way, 2 tight, 3 room
  let seen = -1;
  const look = k => (kind[k] ||= !free(xOf(k), zOf(k), MUST) ? 1 : free(xOf(k), zOf(k), ROOM) ? 3 : 2);

  // the grid point to go to from (x, z): the nearest that you can walk straight to, else the nearest there is
  function enter(x, z, r, skip) {
    const i0 = Math.round((x - X0) / STEP), j0 = Math.round((z - Z0) / STEP), found = [];
    for (const wide of [6, 24]) { // further out only if there is nothing near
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
      for (const [di, dj] of DIRS) {
        const n = k + di + dj * NX;
        if (i + di < 0 || i + di >= NX || j + dj < 0 || j + dj >= NZ || shut[n] === round || look(n) < 2) continue;
        const c = cost[k] + Math.hypot(di, dj) * STEP * (kind[n] === 2 ? DEAR : 1);
        if (open[n] === round && c >= cost[n]) continue;
        cost[n] = c; back[n] = k; open[n] = round;
        push(c + left(n), n);
      }
    }
    const path = [];
    for (let k = best; k >= 0; k = back[k]) path.push([xOf(k), zOf(k)]);
    return path.reverse();
  }

  // leave out every point that a straight walk from the one before it can pass by: with ROOM, or with less where one of
  // its two ends has no more
  const room = ([x, z]) => (free(x, z, ROOM - 0.1) ? ROOM - 0.1 : MUST);
  function pull(points) {
    const out = [];
    let at = points[0];
    for (let i = 2; i < points.length; i++) {
      const to = points[i];
      if (straight(at[0], at[1], to[0], to[1], Math.min(room(at), room(to)), i === points.length - 1 ? AT_THE_END : 0)) continue;
      at = points[i - 1];
      out.push(at);
    }
    out.push(points[points.length - 1]);
    return out;
  }

  return function way([fx, fz], [tx, tz]) {
    if (straight(fx, fz, tx, tz, ROOM - 0.1, AT_THE_END)) return [[tx, tz]];
    if (seen !== shapes.version()) { kind.fill(0); seen = shapes.version(); }
    const a = enter(fx, fz, BODY.r - 0.05, 0.8), b = enter(tx, tz, MUST, AT_THE_END);
    if (a === undefined || b === undefined) return [[tx, tz]];
    const route = pull([[fx, fz], ...search(a, b), [tx, tz]]);
    // a point beside your own feet is left out, if the next one can be walked to as well
    while (route.length > 1 && Math.hypot(route[0][0] - fx, route[0][1] - fz) < 0.5 && straight(route[1][0], route[1][1], fx, fz, BODY.r - 0.02, 0.8)) route.shift();
    return route;
  };
}
