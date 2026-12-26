// What you can stand on and what stops you on the first island. No engine, no page. The sums are in shapes.js; here are
// the island's own solids and the one thing no upright solid can be: the ramp round the library.
// One rule: if it leans you run up it; if it stands upright it is a wall unless you can get your feet over it.
import { heightAt } from './land.js';
import {
  BOAT, CLOUD, cloudRadius, FIREWALL, JETTY, KEY, KEYS, LIBRARY, MONITOR, MOTI, PLATES, PLINTHS, RONI, TOWER,
} from './places.js';
import { CHIPS, TREES } from './net.js';
import { BODY, box, createShapes, disc, poly, radial, sevenSides, solid } from './shapes.js';

export { BODY };
const TAU = Math.PI * 2;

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

const ramp = {
  floor(x, z, reach, best) {
    let found = null;
    if (onRamp(x, z, 0.1, 0.12)) {
      for (let u = R.u; u <= END; u += TAU) {
        const top = rampY(u);
        if (top > best && top <= reach) { best = top; found = { y: top, kind: 'ramp' }; }
      }
    }
    return found;
  },
  ceiling(x, z, head, low) {
    if (onRamp(x, z, 0, 0.2)) {
      for (let u = R.u; u <= END; u += TAU) {
        const under = rampY(u) - LIBRARY.thick;
        if (under >= head && under < low) low = under;
      }
    }
    return low;
  },
  push(x, z, y, hits) {
    const lo = y + 0.45, hi = y + BODY.h - 0.02; // .45: TUNE.stepUp
    if (!onRamp(x, z, 0, BODY.r)) return [x, z];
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
    return [x, z];
  },
  crowded: (x, z, r) => Math.hypot(x - LIBRARY.x, z - LIBRARY.z) < LIBRARY.out + r,
  blocked(x, y, z, pad) {
    if (onRamp(x, z, pad, pad)) {
      for (let u = R.u; u <= END; u += TAU) {
        const top = rampY(u);
        if (y > top - LIBRARY.thick - pad && y < top + pad) return true;
      }
    }
    return false;
  },
  clear(x, z, low, high, r) {
    if (onRamp(x, z, 0, r)) {
      for (let u = R.u; u <= END; u += TAU) if (rampY(u) > low && rampY(u) - LIBRARY.thick < high) return false;
    }
    return true;
  },
  inside(x, y, z, slack) {
    if (onRamp(x, z, -slack, -slack)) {
      for (let u = R.u; u <= END; u += TAU) {
        const top = rampY(u);
        if (top > y + 0.45 && top - LIBRARY.thick < y + BODY.h - 0.1) return 'ramp';
      }
    }
    return null;
  },
  slope(x, z, kind, dx, dz) {
    if (kind !== 'ramp') return 0;
    const rx = x - LIBRARY.x, rz = z - LIBRARY.z, r = Math.hypot(rx, rz) || 1;
    return (RISE / r) * ((dx * -rz) / r + (dz * rx) / r);
  },
};

const island = createShapes({ heightAt, extra: ramp });

// ---- the solids: bottom and top are heights ----
// the pointed hull, as drawn
const hull = () => {
  const half = t => BOAT.a * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - 0.55 * Math.abs(t) ** 1.6);
  const ts = [-0.97, -0.8, -0.55, -0.25, 0, 0.25, 0.55, 0.8, 0.97];
  return [...ts.map(t => [BOAT.x + half(t), BOAT.z + t * BOAT.b]), ...ts.reverse().map(t => [BOAT.x - half(t), BOAT.z + t * BOAT.b])];
};
const monitor = m => [
  solid('monitor', box(m.x, m.z, MONITOR.w / 2, MONITOR.d / 2, m.rot), -6, MONITOR.y + MONITOR.h / 2, { stand: false }),
  solid('monitor', box(m.stand.x, m.stand.z, 3, 1, m.rot), -6, 7.4, { stand: false }),
];

[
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
].forEach(island.put);

// The digital island (world/net.js): the trunks of the fibre trees stop your feet, and the chips and heat sinks are low
// enough to hop on and stand on, as high as they are drawn. Nothing for the camera: they are thin or low
island.add([
  ...TREES.map(t => ({ id: 'tree', x: t.x, z: t.z, r: t.r, bottom: heightAt(t.x, t.z) - 1, top: heightAt(t.x, t.z) + 8, stand: false, cam: false })),
  // a heat sink is narrower than its plate: its sheets stand on the middle four fifths
  ...CHIPS.map(c => ({ id: 'chip', x: c.x, z: c.z, w: c.kind ? c.w * 0.82 : c.w, d: c.d, turn: c.turn, bottom: c.y - 1.5, top: c.y + c.h, cam: false })),
]);

export const { floorAt, ceilingAt, pushOut, crowded, blocked, clear, inside, slopeAt, openUp, version } = island;
// more things that stop you, as plain tables (shapes.js): { id, x, z, r, bottom, top } or { id, x, z, w, d, turn, ... }
export const addSolids = island.add;
