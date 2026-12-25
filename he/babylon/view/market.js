// The Market (docs/plan-babylon-digital.md, 2.4): a huge socket for a chip lies on the open ground, and no chip in it: a dark
// square of 24 m with rows of flat copper contacts (not lit: gold is yours), a wall with three notched corners, a lever
// and a dashed outline. The stall stands on it, the way comes in at the fourth corner and the middle stays clear. Round
// it the board: tracks that end in vias, and small flat parts. Nothing here is solid, so all of it is low.
//   createMarket(stage, kit, { calm }) → { update(state, dt) }
import { CHIPS, CIRCLES, meadowAt, PADS, POSTS, shown, TREES, wayAt } from '../world/net.js';
import { PLINTHS, PLOT } from '../world/places.js';
import { lin } from './shade.js';

const OUT = 12, WALL = 11.15, IN = 4.6; // half sizes: the square, the inside of its wall, the clear middle
const SLANT = 21.6; // a notched corner is cut where |x| + |z| reaches this
const SIDES = [[[0, -1], [1, 0]], [[1, 0], [0, 1]], [[0, 1], [-1, 0]], [[-1, 0], [0, -1]]]; // out of the side, along it
// for each side: what is left free at its two ends, and whether that corner is notched. -x -z is where the way comes in
const ENDS = [[1.7, .14, false, true], [.14, .14, true, true], [.14, .14, true, true], [.14, 1.7, true, false]];
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// a point s along side k and d out from the middle
const at = (k, s, d, y = 0) => {
  const [[nx, nz], [tx, tz]] = SIDES[k];
  return [PLOT.x + tx * s + nx * d, y, PLOT.z + tz * s + nz * d];
};
// the outline of side k between inner and outer, cut at the mitres and at the notch: [[x, z]]
function band(k, inner, outer) {
  const [gl, gr, nl, nr] = ENDS[k];
  const end = (way, g, notch) => { // from the outer edge in
    const d = (SLANT + g) / 2;
    if (!notch || outer <= d) return [[way * (outer - g), outer], [way * (inner - g), inner]];
    if (inner >= d) return [[way * (SLANT - outer), outer], [way * (SLANT - inner), inner]];
    return [[way * (SLANT - outer), outer], [way * (d - g), d], [way * (inner - g), inner]];
  };
  return [...end(-1, gl, nl).reverse(), ...end(1, gr, nr)].map(([s, d]) => { const p = at(k, s, d); return [p[0], p[2]]; });
}

// a flat strip from a to c, w wide, lying at y
function strip(b, [ax, az], [cx, cz], w, y) {
  const l = Math.hypot(cx - ax, cz - az) || 1, u = -(cz - az) / l * w / 2, v = (cx - ax) / l * w / 2;
  b.quad([ax + u, y, az + v], [cx + u, y, cz + v], [cx - u, y, cz - v], [ax - u, y, az - v], { n: [0, 1, 0] });
}

// ---- the socket ----
function socket(b, rnd, ground) {
  for (let k = 0; k < 4; k++) {
    const [gl, gr, nl, nr] = ENDS[k];
    b.paint('#07182B', '#5AAAD8', { power: .8 }).sheet(band(k, IN, WALL), ground - .2, ground + .05, { bevel: .04, foot: 1 });
    b.paint('#2A567C', '#D2ECFA', { power: 1.1 }).sheet(band(k, WALL, OUT), ground - .2, ground + .22, { bevel: .08, foot: .6 });

    // rows of contacts: flat leaves, all leaning one way on a side, each with its solder pad
    const lean = k % 2 ? .66 : -.66, lx = Math.cos(lean), ly = Math.sin(lean), y = ground + .056;
    const keys = [-6 + rnd() * 4, 1.5 + rnd() * 5]; // two key slots, somewhere else on each side
    for (let row = 0, d = 5.15; d < 10.9; row++, d += .9) {
      const from = -(d - gl - .35), to = d - gr - .35;
      for (let s = from + (row % 2) * .39; s <= to; s += .78) {
        if (nr && s + d > SLANT - .5) continue;
        if (nl && d - s > SLANT - .5) continue;
        if (keys.some(q => Math.abs(s - q - row * .08) < .55) || rnd() < .035) continue;
        const P = (u, v, up = 0) => at(k, s + u * lx - v * ly, d + u * ly + v * lx, y + up);
        const test = rnd() < .03;
        if (test) { // a test point among them
          const p = at(k, s, d, y);
          b.paint('#B8744A', '#F0B488', { power: .6 }).round(p[0], p[2], .2, y - .03, y + .012, 10, { bevel: .006 });
          continue;
        }
        b.paint('#8C4E2E', '#D9925F', { power: .5 }).quad(P(-.27, -.085), P(.27, -.085), P(.27, .085), P(-.27, .085), { n: [0, 1, 0] });
        b.paint('#C98255', '#F4C095', { power: .5 }).quad(P(.19, -.12, .003), P(.37, -.12, .003), P(.37, .12, .003), P(.19, .12, .003), { n: [0, 1, 0] });
      }
    }
    // the edge of the clear middle: a copper line, broken where the way goes through
    b.paint('#A9653E', '#E8A878', { power: .6 });
    const a = at(k, -(IN - gl + .14), IN + .2), c = at(k, IN - gr + .14, IN + .2);
    strip(b, [a[0], a[2]], [c[0], c[2]], .07, ground + .062);
  }

  // mounting screws in the three notches, and four alignment dots at the middle's corners
  for (const [u, v] of [[1, -1], [1, 1], [-1, 1]]) {
    const x = PLOT.x + u * 11.2, z = PLOT.z + v * 11.2;
    b.paint('#2F5672', '#C4E2F4', { power: 1 }).round(x, z, .42, ground - .1, ground + .12, 20, { bevel: .04 });
    b.paint('#7FA3BC', '#FFFFFF', { power: .7 }).round(x, z, .24, ground + .1, ground + .17, 14, { bevel: .02 });
    b.paint('#0A1A2A', '#3A6888', { power: .5 }).box(x, ground + .172, z, .34, .012, .07, { bevel: 0 }).box(x, ground + .172, z, .07, .012, .34, { bevel: 0 });
  }
  for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    b.paint('#DCEFFA', '#FFFFFF', { glow: .25, power: .4 }).round(PLOT.x + u * 3.9, PLOT.z + v * 3.9, .17, ground - .05, ground + .03, 12, { bevel: .01 });
  }
  // pin 1: a copper triangle outside the corner the way comes in by
  const one = shown(PLOT.x - 13.8, PLOT.z - 10.8);
  b.paint('#C98255', '#F4C095', { power: .7 }).sheet([[PLOT.x - 14.3, PLOT.z - 10], [PLOT.x - 13.1, PLOT.z - 11.2], [PLOT.x - 14.3, PLOT.z - 11.2]], one - .05, one + .07, { bevel: .03 });

  // the lever that would hold the chip down, along the east side
  const y = ground + .24, d = 12.4;
  b.paint('#6F93AE', '#E2F2FF', { power: .9 });
  b.tube([at(1, 8.8, d, y), at(1, -8.4, d, y), at(1, -9.3, d + .05, y - .02), at(1, -9.9, d + .7, ground + .14), at(1, -10.5, d + .85, ground + .14)], .075, 8);
  b.paint('#C4E2F4', '#FFFFFF', { power: .8 }).tube([at(1, -10.3, d + .83, ground + .14), at(1, -11.1, d + 1.05, ground + .14)], [.15, .15], 10);
  b.paint('#2F5672', '#C4E2F4', { power: 1 });
  for (const s of [-7.6, -.4, 7.9]) { const p = at(1, s, d, ground + .14); b.box(p[0], p[1], p[2], .34, .3, .5, { bevel: .05 }); }
}

// ---- the dashed outline: a chip goes here, one day ----
const EDGE = 12.75, CUT = 23.4 - EDGE;
const OUTLINE = [[-EDGE + 1.9, -EDGE], [CUT, -EDGE], [EDGE, -CUT], [EDGE, CUT], [CUT, EDGE], [-CUT, EDGE], [-EDGE, CUT], [-EDGE, -EDGE + 1.9]]
  .map(([u, v]) => [PLOT.x + u, PLOT.z + v]);
const legs = OUTLINE.slice(1).map((p, i) => ({ a: OUTLINE[i], c: p, l: Math.hypot(p[0] - OUTLINE[i][0], p[1] - OUTLINE[i][1]) }));
const LENGTH = legs.reduce((sum, q) => sum + q.l, 0);
function along(t) { // the point t metres along it
  for (const { a, c, l } of legs) {
    if (t <= l) return [a[0] + (c[0] - a[0]) * t / l, a[1] + (c[1] - a[1]) * t / l];
    t -= l;
  }
  return OUTLINE[OUTLINE.length - 1];
}
function dashes(b) {
  b.paint('#FFB070', '#FFD9B8', { glow: .85, power: 0 });
  for (const { a, c, l } of legs) {
    const n = Math.max(1, Math.round(l / 1.35)), step = l / n;
    for (let i = 0; i < n; i++) {
      const p = t => [a[0] + (c[0] - a[0]) * t / l, a[1] + (c[1] - a[1]) * t / l];
      const from = p(i * step + step * .18), to = p(i * step + step * .82), mid = p(i * step + step * .5);
      strip(b, from, to, .2, shown(mid[0], mid[1]) + .035);
    }
  }
}

// ---- the board round it ----
function board(b, rnd) {
  const things = [...CHIPS.map(c => [c.x, c.z, Math.hypot(c.w, c.d) / 2]), ...TREES.map(t => [t.x, t.z, .6]), ...POSTS.map(q => [q.x, q.z, .45]),
    ...PADS, ...CIRCLES.map(c => [c.x, c.z, c.r]), ...PLINTHS.map(q => [q.x, q.z, 1.5])];
  const inside = (x, z, m) => Math.abs(x - PLOT.x) < EDGE + m && Math.abs(z - PLOT.z) < EDGE + m;
  const free = (x, z, r) => !inside(x, z, .3 + r) && wayAt(x, z, 8).d > 1.25 + r && meadowAt(x, z) < .3
    && !things.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + r);
  const level = (x, z, rx, rz) => { // the height there if all of a rectangle lies on one sheet of the land
    const y = shown(x, z);
    return [[rx, rz], [-rx, rz], [rx, -rz], [-rx, -rz], [rx, 0], [-rx, 0], [0, rz], [0, -rz]].every(([u, v]) => Math.abs(shown(x + u, z + v) - y) < .01) ? y : null;
  };
  const via = (x, z, y, r = .2) => {
    b.paint('#B8744A', '#F0B488', { power: .55 }).round(x, z, r, y - .04, y + .03, 12, { bevel: .01 });
    b.paint('#071622', '#2C5874', { power: .4 }).round(x, z, r * .42, y + .03, y + .036, 8, { bevel: 0 });
  };

  // tracks in buses: straight out, fanning away from the middle of their side so that none crosses another, then on to
  // a via at the end, or where the ground steps
  const run = (path, w) => { // one track along its corners [[x, z]]
    let from = path[0], ran = 0;
    const y = shown(from[0], from[1]);
    if (!free(from[0], from[1], .1)) return;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], [cx, cz] = path[i], l = Math.hypot(cx - ax, cz - az), n = Math.max(1, Math.ceil(l / .3));
      let reached = from, stopped = false;
      for (let j = 1; j <= n && !stopped; j++) {
        const p = [ax + (cx - ax) * j / n, az + (cz - az) * j / n];
        stopped = Math.abs(shown(p[0], p[1]) - y) > .01 || !free(p[0], p[1], .2);
        if (!stopped) { reached = p; ran += l / n; }
      }
      if (reached !== from) { b.paint('#7A4A30', '#D89A6C', { power: .5 }); strip(b, from, reached, w, y + .026); }
      from = reached;
      if (stopped) break;
    }
    if (ran > 1) via(from[0], from[1], y);
  };
  for (let k = 0; k < 4; k++) {
    for (let s = -10.8 + rnd(); s < 10.8; s += 2.2 + rnd() * 1.6) {
      const bend = s < 0 ? -1 : 1, first = .6 + rnd() * 1.6, slant = .5 + rnd() * 1.1, last = 3 + rnd() * (k === 0 || k === 3 ? 10 : 8);
      const lanes = 1 + Math.floor(rnd() * 2.6);
      for (let lane = 0; lane < lanes; lane++) {
        const u = s + lane * .32 * bend, turn = lane * .14;
        run([[u, EDGE + .5], [u, EDGE + .5 + first - turn], [u + bend * slant, EDGE + .5 + first + slant - turn], [u + bend * slant, EDGE + .5 + first + slant + last - lane * .5]]
          .map(([ss, d]) => { const p = at(k, ss, d); return [p[0], p[2]]; }), .11);
      }
    }
  }

  // little parts, set square to the board as a machine sets them: most of them where you come from
  const laid = [];
  const spot = (rx, rz, area) => {
    for (let t = 0; t < 40; t++) {
      const x = area[0] + rnd() * (area[1] - area[0]), z = area[2] + rnd() * (area[3] - area[2]), r = Math.max(rx, rz);
      const y = level(x, z, rx, rz);
      if (y === null || y < 1 || !free(x, z, r) || laid.some(([ox, oz, or]) => Math.hypot(x - ox, z - oz) < or + r + .25)) continue;
      laid.push([x, z, r]);
      return [x, y, z];
    }
    return null;
  };
  const AREAS = [[[62, 90, 46, 69], 56], [[52, 79, 66, 106], 48], [[76, 112, 95, 118], 30], [[105, 126, 56, 96], 24], [[90, 126, 36, 62], 18]];
  const silk = (x, y, z, w, d) => { // the white print round a group
    b.paint('#A8D4E8', '#E2F2FF', { glow: .3, power: 0 });
    for (const k of [-1, 1]) { strip(b, [x - w, z + k * d], [x + w, z + k * d], .06, y + .012); strip(b, [x + k * w, z - d], [x + k * w, z + d], .06, y + .012); }
  };
  // fields of vias, where many tracks change sides of the board
  for (let i = 0; i < 26; i++) {
    const nx = 2 + Math.floor(rnd() * 4), nz = 2 + Math.floor(rnd() * 3), p = spot(nx * .27, nz * .27, AREAS[i % AREAS.length][0]);
    if (!p) continue;
    for (let u = 0; u < nx; u++) for (let v = 0; v < nz; v++) if (rnd() > .12) via(p[0] + (u - (nx - 1) / 2) * .46, p[2] + (v - (nz - 1) / 2) * .46, p[1], .13);
  }
  for (const [area, count] of AREAS) {
    for (let i = 0; i < count; i++) {
      const turned = rnd() < .5, kind = rnd();
      if (kind < .2) { // a chip with its legs: square with legs all round, or long with legs along its two long sides
        const h = .5 + rnd() * (i % 9 ? .4 : .85), long = kind > .12;
        const hx = long && turned ? h * .55 : h, hz = long && !turned ? h * .55 : h;
        const p = spot(hx + .35, hz + .35, area);
        if (!p) continue;
        const [x, y, z] = p, top = y + .14;
        b.paint(i % 3 ? '#0E2438' : '#123048', '#7FC4E8', { power: .9 }).box(x, y + .07, z, hx * 2, .14, hz * 2, { bevel: .05 });
        b.paint('#9DBBD0', '#FFFFFF', { power: .5 });
        if (!long || !turned) for (let q = -hx + .16; q <= hx - .1; q += .27) for (const e of [-1, 1]) b.box(x + q, y + .03, z + e * (hz + .09), .11, .05, .2, { bevel: 0 });
        if (!long || turned) for (let q = -hz + .16; q <= hz - .1; q += .27) for (const e of [-1, 1]) b.box(x + e * (hx + .09), y + .03, z + q, .2, .05, .11, { bevel: 0 });
        // the dot that says which leg is first, and the maker's print
        b.paint('#DCEFFA', '#FFFFFF', { glow: .35, power: 0 }).round(x - hx * .66, z - hz * .62, .07, top, top + .006, 10, { bevel: .002 });
        b.paint('#5E8CA8', '#9CC8E0', { glow: .2, power: 0 });
        const lines = 1 + Math.floor(rnd() * 3);
        for (let n = 0; n < lines; n++) {
          const w = hx * (.5 + rnd() * .7), at = z + (n - (lines - 1) / 2) * hz * .36;
          strip(b, [x - w / 2, at], [x - w / 2 + w * (n ? .6 + rnd() * .4 : 1), at], Math.min(.09, hz * .14), top + .003);
        }
        silk(x, y, z, hx + .34, hz + .34);
        continue;
      }
      const n = 2 + Math.floor(rnd() * 4), w = .2, pitch = .46, half = (n - 1) * pitch / 2 + w;
      const p = spot(turned ? .5 : half + .2, turned ? half + .2 : .5, area);
      if (!p) continue;
      const [x, y, z] = p;
      for (let j = 0; j < n; j++) {
        const o = j * pitch - (n - 1) * pitch / 2, px = turned ? x : x + o, pz = turned ? z + o : z;
        if (kind < .45) { // round capacitors, low
          b.paint('#31566F', '#BFE3F7', { power: .9 }).round(px, pz, .17, y - .02, y + .13, 14, { bevel: .03 });
          b.paint('#C98255', '#F4C095', { power: .4 }).round(px, pz, .07, y + .13, y + .142, 8, { bevel: .002 });
        } else { // resistors: a dark body between two bright ends, side by side
          const [bw, bd, ex, ez, ew, ed] = turned ? [.34, .2, .2, 0, .11, .22] : [.2, .34, 0, .2, .22, .11];
          b.paint(kind < .72 ? '#102A40' : '#7A4A30', '#7FC4E8', { power: .6 }).box(px, y + .045, pz, bw, .09, bd, { bevel: .02 });
          b.paint('#B9D3E4', '#FFFFFF', { power: .5 });
          for (const e of [-1, 1]) b.box(px + e * ex, y + .05, pz + e * ez, ew, .1, ed, { bevel: .01 });
        }
      }
      silk(x, y, z, turned ? .36 : half + .12, turned ? half + .12 : .36);
    }
  }
}

export function createMarket(stage, kit, { calm = false } = {}) {
  const rnd = dice(41), ground = shown(PLOT.x, PLOT.z);
  const b = kit.build();
  socket(b, rnd, ground);
  dashes(b);
  b.done('market', { cast: false });
  const around = kit.build();
  board(around, dice(97));
  around.done('market board', { cast: false });

  // small lamps at the screws, and three lights that run round the dashed outline, looking for the chip
  const orange = lin('#FFB070');
  const lamps = [[1, -1], [1, 1], [-1, 1]].map(([u, v]) => [PLOT.x + u * 11.2, ground + .3, PLOT.z + v * 11.2, .06, ...orange, .8]);
  const RUN = calm ? 0 : 3;
  const run = Array.from({ length: RUN }, () => [PLOT.x, ground + .2, PLOT.z, .1, ...orange, 1]);
  const lights = kit.lights('market lights', [...lamps, ...run]);
  let time = 0;
  return {
    update(state, dt) {
      if (!RUN) return;
      time += dt;
      for (let i = 0; i < RUN; i++) {
        const [x, z] = along((time * 5 + i * LENGTH / RUN) % LENGTH);
        lights.set(lamps.length + i, x, shown(x, z) + .2, z, .1, ...orange, 1);
      }
    },
  };
}
