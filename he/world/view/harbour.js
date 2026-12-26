// The jetty of light and the boat that waits for a sail (docs/plan-babylon-digital.md, 2.4). The boat is a layered hull
// folded like a paper boat, with a sail of dashes: the one it has not got. It rocks when you land on it, gets its sail,
// and leaves with you on board: on the crossing to the glass, or a short way out without a sail and back again.
//   createHarbour(stage, kit, { calm }) → { awake, rock(fall), shine, hoist, leave(far), voyage(t), pose(p), drift(far),
//                                          rider() → { at, k, there } | null, update }
// pose(p): the crossing, played (sea/played.js): { x, z, turn, heel, pitch, boom } every frame
import { lin } from './shade.js';
import { BOAT, JETTY } from '../world/places.js';
import { SAIL, boatAt } from '../sea/course.js';

const BOARD = .7, AWAY = 12; // s: you leap into the boat, and it is on its way
const PACE = .7;             // how fast it drifts to where it is wanted, without a sail: the share of the way left, per second
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
// the sail, seen from the side: [z, y] from the boat's middle. It is swung out on the mast, so that it shows its shape
const TACK = [-.7, 1.9], HEAD = [-.7, 7.9], CLEW = [3.6, 2.1], MAST = -.4, OUT = .95;
const mix = (a, b, t) => a + (b - a) * t;

// a rope from a to c that hangs sag below the straight line
const hang = (b, a, c, sag, r = .035, n = 10) => b.tube(Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n;
  return [mix(a[0], c[0], t), mix(a[1], c[1], t) - sag * 4 * t * (1 - t), mix(a[2], c[2], t)];
}), r, 5);

function jetty(kit) {
  const b = kit.build(), { x, from, planks, w, top } = JETTY, rnd = dice(3), lamps = [], end = from - planks;
  for (let i = 0; i < planks; i++) {
    const z = from - i - .5, off = (rnd() - .5) * .16;
    b.paint(i % 2 ? '#1D4C74' : '#235A86', '#5FD4FF', { power: 1.1 }).box(x + off, top - .12, z, w, .24, .86, { bevel: .04 });
    b.paint('#CDEFFF', '#FFFFFF', { glow: .6, power: 0 });
    for (const s of [-1, 1]) b.box(x + off + s * (w / 2 - .26), top + .004, z, .09, .012, .09, { bevel: 0, rim: false });
  }
  // the two beams it lies on, each with a thread of light
  for (const s of [-1, 1]) {
    b.paint('#12344F', '#5FD4FF', { power: .8 }).box(x + s * (w / 2 - .2), top - .42, from - planks / 2, .26, .36, planks, { bevel: .04 });
    b.paint('#8FE0FF', '#FFFFFF', { glow: 1, power: 0 }).box(x + s * (w / 2 - .02), top - .42, from - planks / 2, .03, .05, planks, { bevel: 0, rim: false });
  }
  for (let i = 0; i <= planks; i += 4) {
    for (const s of [-1, 1]) {
      const px = x + s * (w / 2 + .1), z = from - i;
      b.paint('#16395C', '#5FD4FF', { power: 1 }).box(px, .4, z, .3, 2.6, .3, { bevel: .04 });
      b.paint('#D9F6FF', '#FFFFFF', { glow: 2, power: 0 }).box(px, 1.82, z, .34, .22, .34, { bevel: 0, rim: false });
      lamps.push([px, 1.82, z]);
      if (i < planks) { b.paint('#9FD8F4', '#FFFFFF', { glow: .35, power: .4 }); hang(b, [px, 1.55, z], [px, 1.55, z - 4], .32); }
    }
  }
  // at the far end: two cleats, a rope coiled down, and a ring to throw to somebody in the water
  for (const s of [-1, 1]) b.paint('#8FBFDC', '#FFFFFF', { power: .8 }).box(x + s * 1.3, top + .1, end + .7, .14, .2, .18, { bevel: .03 }).box(x + s * 1.3, top + .22, end + .7, .16, .08, .56, { bevel: .03 });
  b.paint('#9FD8F4', '#FFFFFF', { glow: .2, power: .5 }).tube(Array.from({ length: 90 }, (_, i) => {
    const a = i * .42, r = .52 - i * .0042;
    return [x - 1 + Math.cos(a) * r, top + .04 + i * .0016, end + 2.3 + Math.sin(a) * r];
  }), .04, 5);
  const post = x + w / 2 + .1, zr = from - planks + 8;
  for (let k = 0; k < 8; k++) {
    b.paint(k % 2 ? '#E8F6FF' : '#FF7A5A', '#FFFFFF', { glow: k % 2 ? .25 : .45, power: .5 });
    b.tube(Array.from({ length: 5 }, (_, i) => { const a = (k + i / 4) / 8 * Math.PI * 2, c = Math.cos(a) * .4 * Math.SQRT1_2; return [post - .26 + c, 1.08 + Math.sin(a) * .4, zr + .24 + c]; }), .09, 7);
  }
  b.done('jetty');
  return lamps;
}

// the pointed hull, as world/solids.js has it for the feet, folded like a paper boat: a tall point in the middle and
// one at each end; the mast is at MAST
const half = t => BOAT.a * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - .55 * Math.abs(t) ** 1.6);
function paperBoat(h) {
  const ts = [-.97, -.8, -.55, -.25, 0, .25, .55, .8, .97];
  const hull = (wide, long) => [...ts.map(t => [half(t) * wide, t * BOAT.b * long]), ...[...ts].reverse().map(t => [-half(t) * wide, t * BOAT.b * long])];
  [[.55, .8, -.3, 0, '#21577F'], [.8, .92, 0, .3, '#2A6794'], [1, 1, .3, .6, '#3178A8'], [1.06, 1.02, .6, BOAT.deck, '#4594C4']].forEach(([wide, long, y0, y1, c]) => h.paint(c, '#BFF4FF', { power: 1.4 }).sheet(hull(wide, long), y0, y1, { bevel: .05 }));
  const face = (colour, p, q, r) => h.paint(colour, '#BFF4FF', { glow: .08, power: 0 }).quad(p, q, r, r, { rim: false });
  const fold = points => h.paint('#DDF6FF', '#FFFFFF', { glow: .9, power: 0 }).tube(points, .032, 5);
  for (const [end, high] of [[-1, 1.62], [1, 1.45]]) {
    const apex = [0, high, end * BOAT.b * 1.07], tip = [0, BOAT.deck, end * BOAT.b * 1.01];
    for (const side of [-1, 1]) {
      const heel = [side * half(.6) * 1.04, BOAT.deck, end * BOAT.b * .6];
      face(side > 0 ? '#4C9CCB' : '#2F729F', heel, tip, apex);
      fold([heel, apex, tip]);
    }
  }
  const peak = [0, 1.86, MAST - .1];
  for (const side of [-1, 1]) {
    const fore = [side * half(-.46) * .86, BOAT.deck, -.46 * BOAT.b], aft = [side * half(.22) * .86, BOAT.deck, .22 * BOAT.b];
    face(side > 0 ? '#55A6D4' : '#336F9C', fore, aft, peak);
    fold([fore, peak, aft, fore]);
  }
}
// little ones that somebody folded and let go: [x, z, turned]
const SMALL = [[11.2, -119.5, .7], [21.4, -129.5, -2.2], [9.4, -136.5, 2.6]];

// lanterns that float round the far end, where the water is deep
const BUOYS = [[10.6, -142.5], [22.2, -137.5], [9.2, -126], [23.4, -151], [8.6, -155], [22.8, -119]];
function buoys(kit) {
  const b = kit.build();
  for (const [x, z] of BUOYS) {
    b.paint('#1D4C74', '#8FE0FF', { power: 1.2 }).round(x, z, .46, -.2, .2, 12, { bevel: .07 });
    b.paint('#E8F6FF', '#FFFFFF', { glow: .5, power: .6 }).round(x, z, .3, .2, .3, 10, { bevel: .03 });
    b.paint('#16395C', '#BFF4FF', { power: 1 }).tube([[x, .3, z], [x, .92, z]], .055, 6);
    b.paint('#D9F6FF', '#FFFFFF', { glow: 1.8, power: 0 }).box(x, 1.04, z, .2, .24, .2, { bevel: .04, rim: false });
  }
  for (const [x, z, turned] of SMALL) {
    b.push([x, .02, z], [0, turned, 0], .24);
    paperBoat(b);
    b.pop();
  }
  return b.done('buoys', { cast: false });
}

export function createHarbour(stage, kit, { calm = false } = {}) {
  const B = globalThis.BABYLON, spots = jetty(kit);
  const cool = k => lin('#8FD8FF').map(v => v * k);
  const halos = kit.lights('jetty lamps', spots.map(p => [...p, .12, ...cool(.6), 1]));
  const afloat = new B.TransformNode('buoys afloat', stage.scene);
  buoys(kit).parent = afloat;
  kit.lights('buoy lamps', BUOYS.map(([x, z]) => [x, 1.04, z, .1, ...cool(.9), 1.2]), { parent: afloat });

  // ---- the boat: its own zero is the middle of its hull at the sea's level ----
  const boat = new B.TransformNode('boat', stage.scene);
  boat.position.set(BOAT.x, 0, BOAT.z);
  const h = kit.build();
  paperBoat(h);
  h.paint('#BFE4FF', '#FFFFFF', { glow: .3, power: .8 }).box(0, 4.4, MAST, .18, 7.4, .18, { bevel: .03 });
  h.done('boat hull', { parent: boat, cast: false });

  // the little flag at the mast's head
  const vane = new B.TransformNode('boat vane', stage.scene);
  vane.parent = boat;
  vane.position.set(0, 8.1, MAST);
  const f = kit.build();
  f.paint('#FF7A5A', '#FFFFFF', { glow: .7, power: 0 }).quad([0, .14, 0], [0, -.22, 0], [0, -.06, 1.15], [0, -.06, 1.15], { n: [1, 0, 0], rim: false });
  f.done('boat flag', { parent: vane, cast: false });

  // ---- the sail, on a pivot at the mast ----
  const boom = new B.TransformNode('boom', stage.scene);
  boom.parent = boat;
  boom.position.set(0, 0, MAST);
  boom.rotation.y = OUT;
  const at = ([z, y], x = 0) => [x, y, z - MAST];
  const edges = [[TACK, HEAD], [HEAD, CLEW], [CLEW, TACK]];
  const d = kit.build();
  d.paint('#E8F6FF', '#FFFFFF', { glow: 1.4, power: 0 });
  edges.forEach(([a, c]) => {
    const n = Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / .62), p = t => at([mix(a[0], c[0], t), mix(a[1], c[1], t)]);
    for (let i = 0; i < n; i++) d.tube([p((i + .16) / n), p((i + .7) / n)], .06, 6);
  });
  const dashes = d.done('boat sail dashes', { parent: boom, cast: false });
  // the cloth: folded in bands, full of wind, a rope round it
  const cloth = (name, shades, rope) => {
    const s = kit.build(), N = 7, M = 6;
    const point = (i, j) => { // up (0 foot, 1 head), out (0 mast, 1 leech)
      const u = i / N, v = j / M, foot = mix(mix(TACK[0], HEAD[0], u), mix(CLEW[0], HEAD[0], u), v), high = mix(mix(TACK[1], HEAD[1], u), mix(CLEW[1], HEAD[1], u), v);
      return at([foot, high], .62 * Math.sin(Math.PI * v) * Math.sin(Math.PI * (.12 + .88 * u)));
    };
    if (shades) for (let i = 0; i < N; i++) {
      s.paint(shades[i % 2], '#FFFFFF', { glow: .3, power: 0 });
      for (let j = 0; j < M; j++) s.quad(point(i, j), point(i, j + 1), point(i + 1, j + 1), point(i + 1, j), { rim: false });
    }
    s.paint(rope, '#FFFFFF', { glow: shades ? 1.1 : 1.5, power: 0 });
    s.tube(Array.from({ length: M + 1 }, (_, j) => point(0, j)), .05, 5).tube(Array.from({ length: N + 1 }, (_, i) => point(i, M)), .05, 5).tube(Array.from({ length: N + 1 }, (_, i) => point(i, 0)), .05, 5);
    for (let i = shades ? 2 : 1; i < N; i += shades ? 2 : 1) s.tube(Array.from({ length: M + 1 }, (_, j) => point(i, j)), .022, 4);
    if (!shades) for (let j = 2; j < M; j += 2) s.tube(Array.from({ length: N + 1 }, (_, i) => point(i, j)), .016, 4);
    const mesh = s.done(name, { parent: boom, cast: false });
    mesh.setEnabled(false);
    return mesh;
  };
  const sail = cloth('boat sail', ['#8DB8F5', '#A9CBFF'], '#EAF8FF'), ghost = cloth('boat sail to be', null, '#FFDC9A');
  const stern = kit.lights('boat lamp', [[0, BOAT.deck + .5, BOAT.b * .9, .14, ...cool(1), 1.2]], { parent: boat });

  // the line that holds it to the jetty, until it goes
  const m = kit.build(), tie = JETTY.from - JETTY.planks + .7;
  m.paint('#9FD8F4', '#FFFFFF', { glow: .35, power: .4 });
  hang(m, [JETTY.x + 1.3, JETTY.top + .24, tie], [BOAT.x + .5, BOAT.deck + .1, BOAT.z + BOAT.b * .78], .3, .04);
  const mooring = m.done('boat mooring', { cast: false });

  let since = 99, size = 0, hoisted = false, awake = .15, shown = -1, clock = 0;
  let way = null; // { far, t }: it is on its way
  let sailing = null;                 // s it has been on the crossing to the glass
  let posed = null;                   // where the one who sails it has it
  let wanted = 0, out = 0, aboard = 0; // without a sail: m it is wanted out, m it is out, and how far you are on board
  const shine = () => {
    const k = Math.round((.5 + .7 * (stage.air.lamp ?? .6) + Math.max(0, awake - .15)) * 20) / 20;
    if (k === shown) return;
    shown = k;
    spots.forEach((p, i) => halos.set(i, ...p, .12, ...cool(k * .6), 1));
    stern.set(0, 0, BOAT.deck + .5, BOAT.b * .9, .14, ...cool(k), 1.2);
  };
  shine();

  // you have the sail: the dashes close into a rope, and there is cloth in it
  const hoist = () => {
    if (hoisted) return;
    hoisted = true;
    dashes.setEnabled(false);
    ghost.setEnabled(false);
    sail.setEnabled(true);
  };

  return {
    awake(v) { awake = v; },
    rock(fall) { since = 0; size = Math.min(.2, .09 + .02 * fall); },
    shine() { if (!hoisted) ghost.setEnabled(true); }, // after the finale: the sail it will have, in light
    hoist,
    leave(far) {
      way ??= { far, t: 0 };
      mooring.setEnabled(false);
    },
    // t seconds on the crossing: you have the sail, or you would not be on it
    voyage(t) {
      sailing = t;
      hoist();
      mooring.setEnabled(false);
    },
    pose(p) {
      posed = p;
      sailing ??= 0;
      hoist();
      mooring.setEnabled(false);
    },
    drift(far) { wanted = far; },
    // where you sit in it, how far you have got on board (0 to 1), and whether the crossing is over
    rider() {
      const k = way ? Math.min(1, way.t / BOARD) : sailing !== null ? Math.min(1, sailing / BOARD) : aboard;
      if (!way && sailing === null && !k) return null;
      const at = B.Vector3.TransformCoordinates(new B.Vector3(0, BOAT.deck, 1.7), boat.computeWorldMatrix(true));
      return { at, k, there: !posed && sailing !== null && sailing >= SAIL };
    },
    update(state, dt) {
      since += dt;
      if (!calm) clock += dt;
      shine();
      const roll = size * Math.sin(since * 3.4) * Math.exp(-.8 * since);
      const lap = calm ? 0 : Math.sin(clock * 1.15) * .018; // the water under it
      boat.rotation.x = roll * .3 + lap * .4;
      boat.rotation.z = roll + (calm ? 0 : Math.sin(clock * .83) * .012);
      boat.position.y = lap - Math.abs(roll) * .9;
      afloat.position.y = calm ? 0 : Math.sin(clock * 1.4 + 2) * .06;
      vane.rotation.y = calm ? 0 : Math.sin(clock * 2.3) * .22 + Math.sin(clock * 5.1) * .06;
      if (posed) {
        sailing += dt; // you get on board
        boat.position.x = posed.x;
        boat.position.z = posed.z;
        boat.rotation.y = posed.turn;
        boat.rotation.z += posed.heel;
        boat.rotation.x += posed.pitch;
        boom.rotation.y = OUT + posed.boom;
        return;
      }
      if (sailing !== null) {
        const b = boatAt(sailing);
        boat.position.x = b.x;
        boat.position.z = b.z;
        boat.rotation.y = b.turn;
        return;
      }
      if (way) { // the wind takes it faster and faster; without a sail the water turns it, and lets go of it
        way.t += dt;
        const k = clamp((way.t - BOARD) / AWAY, 0, 1), go = hoisted ? k * k : k * (2 - k);
        boat.position.z = BOAT.z - way.far * go;
        boat.rotation.y = hoisted ? 0 : 1.1 * go;
        return;
      }
      if (!wanted && !out && !aboard) return;
      // a try without a sail: you leap in, it drifts out, the water turns it, and it comes back with you
      aboard = clamp(aboard + (wanted || out > 1.5 ? dt : -dt) / BOARD, 0, 1);
      if (aboard >= 1 || !wanted) out += (wanted - out) * (1 - Math.exp(-PACE * dt));
      if (!wanted && out < .05) out = 0;
      boat.position.z = BOAT.z - out;
      boat.rotation.y = .7 * out / (out + 30);
    },
  };
}
