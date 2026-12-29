// The light trails of the big island, the ports, and what your laws meet beside the ways (isle/things.js). DRESS's file.
//   createTrails(stage, kit) → { update(you, dt), set({ ports }) }
// set({ ports: hud().ports }) paints each port by its standing (new, signed, free, shut); unset, it goes by your visits.
// A light of a trail is food (game/isle.js, move/toys.js): eaten, it flies into you and is gone for good (you.home[i] is
// Infinity, you.ate[i] when). A bead of light runs down each trail, to show which way it goes. A NO ENTRY sign, a pair of
// open scissors and an empty one asking for light stand where things.js puts them. All of it is dark until your ping.
// TUNNELS, the strays' friend's power (you.gifts.tunnels), opens six holes across the island: drawn here too, and only
// while you have it are they among the walker's toys and the Underside's (the maps draw every hole of the places' toys).
import { TOUCH } from '../../world/here.js';
import { heightAt, shown } from '../land.js';
import { TOYS as GORGE } from '../places/underside.js';
import { EMPTIES, LIGHTS, openTunnels, PORTS, SHARPS, SIGNS, TUNNELS } from '../things.js';
import { plate, signs, warmPlaces } from './toys.js';

const PI = Math.PI, GULP = .35, HEART = 1.15, EMBER = [1.5, .9, 2.2]; // s an eaten light flies; your heart over your feet
const toBench = (x, z) => Math.atan2(-x, -20 - z);                    // they face the way you come, from the bench

// a ring, or a part of one: flat 'y' on the ground, or standing 'z' and facing you (the kit's tube twists when upright)
function ring(b, [x, y, z], R, r, { axis = 'z', from = 0, span = PI * 2, seg = 24, sides = 7 } = {}) {
  const at = (i, k) => {
    const a = from + span * i / seg, p = k / sides * PI * 2, c = Math.cos(a), s = Math.sin(a), q = Math.cos(p), w = Math.sin(p);
    const out = axis === 'z' ? [c, s, 0] : [c, 0, s], n = axis === 'z' ? [c * q, s * q, w] : [c * q, w, s * q];
    return { p: [x + out[0] * R + n[0] * r, y + out[1] * R + n[1] * r, z + out[2] * R + n[2] * r], n };
  };
  for (let i = 0; i < seg; i++) for (let k = 0; k < sides; k++) {
    const q = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)];
    b.quad(q[0].p, q[1].p, q[2].p, q[3].p, { rim: false, n: q.map(v => v.n) });
  }
}

function sign(b, x, z) { // a NO ENTRY on a post
  b.at(x, shown(x, z), z, toBench(x, z));
  b.paint('#C8D6FF', '#FFFFFF', { glow: .3 }).tube([[0, 0, 0], [0, 2.3, 0]], .09, 8).round(0, 0, .42, 0, .1, 12, { bevel: .03 });
  b.push([0, 3.05, 0], [PI / 2, 0, 0]);
  b.paint('#E9F0FF', '#FFFFFF', { glow: .45, power: 1.3 }).round(0, 0, .98, -.07, .05, 28, { bevel: .03 });
  b.paint('#D6264A', '#FF8FA0', { glow: .75, power: 1.4 }).round(0, 0, .82, -.1, .08, 28, { bevel: .03 });
  b.pop();
  b.paint('#FFFFFF', '#FFFFFF', { glow: .8 });
  for (const side of [1, -1]) b.box(0, 3.05, side * .11, 1.08, .24, .03, { bevel: .01 });
  b.here();
}

// open, point up, stuck by their handles in the ground: nothing you should walk into. A red ring lies round them and
// the blades snap shut again and again, so that they read as sharp and not as a thing to take (J2, F2-5)
const PIVOT = 1.75, SNAP = 1.7; // m over the ground of the screw · s from one snap to the next
function scissors(b, x, z, turn) { // what stands still: the screw, the ring on the ground
  b.at(x, shown(x, z), z, turn);
  b.paint('#C8D6FF', '#FFFFFF', { glow: .7 }).tube([[0, PIVOT, -.22], [0, PIVOT, .22]], .1, 10);
  b.paint('#D6264A', '#FF8FA0', { glow: .9, power: 1.4 });
  ring(b, [0, .08, 0], 1.55, .13, { axis: 'y', seg: 40 });
  b.here();
}
function blade(kit, s) { // one blade with its handle, round the screw
  const b = kit.build();
  b.paint('#E6F0FF', '#8FD0FF', { glow: .4, power: 1.8 });
  b.push([0, 0, s * .09], [0, 0, s * .36]).box(0, 1.15, 0, .34, 2.3, .1, { bevel: .03, taper: .16 }).pop();
  b.paint('#FF5C7A', '#FFC2CE', { glow: .55, power: 1.2 }).tube([[0, 0, s * .09], [s * .34, -.77, s * .09]], .13, 8);
  ring(b, [s * .55, .5 - PIVOT, s * .09], .45, .13, { seg: 20 });
  return b.done('scissors blade', { cast: false });
}

function empty(b, x, z) { // one like you with nothing in it, sat on the ground, holding out a bowl
  b.at(x, shown(x, z), z, toBench(x, z));
  b.paint('#6C5E94', '#CBB8FF', { glow: .35, power: 1.4 });
  for (const [R, r, n] of [[.62, .06, 10], [.3, .035, 7]]) { // your rings, broken into dashes
    for (let k = 0; k < n; k++) ring(b, [0, .92, 0], R, r, { from: k / n * PI * 2, span: .62 / n * PI * 2, seg: 3 });
  }
  b.paint('#171130', '#6C5E94', { glow: 0, power: .7 }).round(0, 0, .5, 0, .07, 20, { bevel: .02 });
  b.paint('#8D7CC0', '#E6D8FF', { glow: .3, power: 1.2 });
  for (const s of [1, -1]) b.tube([[s * .52, .72, .05], [s * .6, .36, .46], [s * .24, .26, .8]], .05, 6);
  ring(b, [0, .38, .86], .3, .035, { axis: 'y' });
  b.sheet(Array.from({ length: 16 }, (_, i) => [Math.cos(i / 16 * PI * 2) * .2, .86 + Math.sin(i / 16 * PI * 2) * .2]), .14, .34, { bevel: .07, bottom: true });
  b.here();
}

// ---- the ports: a socket in the ground, a board that names it, and a beam that says from afar how it stands with you ----
export const WORDS = { port: 'PORT', tunnel: 'TUNNEL' }; // and each port's and tunnel's place (things.js)
const STANDING = { new: [.9, 1.4, 2.6], known: [.4, 2.3, 1.6], free: [1.6, 2.5, .45], shut: [.4, .3, .75] };
const BEAM = 12, DOTS = 8, POSTS = 3, ORBIT = 6, EACH = BEAM + DOTS + POSTS + ORBIT;
const CROWN = { new: 1, known: 3, free: 6, shut: 0 }; // never by colour alone: the lights round the top say it too

function ports(stage, kit) {
  const b = kit.build();
  const at = PORTS.map(p => {
    const long = Math.hypot(p.x, p.z) || 1, out = [p.x / long, p.z / long]; // away from the middle: you come from there
    return { ...p, y: shown(p.x, p.z), out, turn: Math.atan2(-out[0], -out[1]), standing: 'new', visited: false };
  });
  for (const p of at) {
    b.at(p.x, p.y, p.z, p.turn);
    b.paint('#141E46', '#8FA6DA', { glow: .12 }).round(0, 0, 1.55, -.3, .08, 24, { bevel: .03 });
    b.paint('#C8D6FF', '#FFFFFF', { glow: .3 });
    ring(b, [0, .12, 0], 1.35, .05, { axis: 'y', seg: 30, sides: 6 });
    b.paint('#27305C', '#8FA6DA', { glow: .15 }).round(0, 0, .62, .06, .15, 18, { bevel: .02 });
    b.paint('#E9F0FF', '#FFFFFF', { glow: .5 });
    for (const s of [-1, 1]) b.box(s * .22, .17, 0, .13, .03, .48, { bevel: .01 });
    for (let k = 0; k < POSTS; k++) {
      const a = k / POSTS * PI * 2 + PI / 3;
      b.paint('#C8D6FF', '#FFFFFF', { glow: .3 }).box(Math.sin(a) * 1.35, .28, Math.cos(a) * 1.35, .13, .5, .13, { bevel: .03 });
    }
    for (const s of [-1, 1]) b.paint('#C8D6FF', '#FFFFFF', { glow: .25 }).tube([[s * .8, 0, -2.3], [s * .8, 1.7, -2.3]], .05, 6);
    b.paint('#1B2448', '#8FA6DA', { glow: .12 }).box(0, 2.05, -2.3, 2.5, .86, .06, { bevel: .02 });
    b.here();
  }
  b.done('isle ports', { cast: false });
  const board = (p, side) => ({ // both faces of the board
    x: p.x - p.out[0] * -2.3 + p.out[0] * -.045 * side, y: p.y + 2.05, z: p.z - p.out[1] * -2.3 + p.out[1] * -.045 * side,
    face: Math.atan2(p.out[0], p.out[1]) + (side > 0 ? 0 : PI), w: 2.4, h: .78,
    paint: plate('#101A3E', '#8FF5E1', [[WORDS.port, .24, '#8FF5E1', .24], [p.name.toUpperCase(), .42, '#F4F7FF', .66]]),
  });
  signs(stage, kit, 'isle port words', at.flatMap(p => [board(p, 1), board(p, -1)]), { level: 1 });
  const lamps = kit.lights('isle port lights', at.flatMap(p => Array.from({ length: EACH }, () => [p.x, p.y, p.z, 0, 0, 0, 0, .8])));
  return {
    set(list = []) {
      for (const p of at) {
        const q = list.find(one => one.id === p.id);
        if (q) p.standing = q.cost === null ? 'shut' : q.cost === 0 ? 'free' : q.signed ? 'known' : 'new';
        if (q) p.told = true;
      }
    },
    update(you, t, lit) {
      at.forEach((p, i) => {
        const d = Math.hypot(you.x - p.x, you.z - p.z);
        if (d < 2.6) p.visited = true;
        const standing = p.told ? p.standing : p.visited ? 'known' : 'new', c = STANDING[standing], here = d < 5, shut = standing === 'shut';
        const on = lit(p.x, p.z), first = i * EACH;
        const put = (k, x, y, z, r, mul = 1) => lamps.set(first + k, x, y, z, on ? r : 0, c[0] * mul, c[1] * mul, c[2] * mul, .8);
        const pulse = standing === 'new' ? .75 + .25 * Math.sin(t * 3 + i) : 1;
        for (let k = 0; k < BEAM; k++) { // a bead runs up the beam
          const bead = Math.max(0, 1 - Math.abs((t * (here ? 11 : 6) + i * 3) % (BEAM + 5) - k));
          put(k, p.x, p.y + 2.9 + k * .95, p.z, shut ? (k < 2 ? .09 : 0) : (.17 - k * .006) * (1 + 1.3 * bead), pulse);
        }
        for (let k = 0; k < DOTS; k++) {
          const a = k / DOTS * PI * 2 + p.turn, chase = here && !shut ? Math.max(0, Math.cos(a * 1 - t * 5)) : 0;
          put(BEAM + k, p.x + Math.sin(a) * 1.35, p.y + .2, p.z + Math.cos(a) * 1.35, .07 + .07 * chase, pulse);
        }
        for (let k = 0; k < POSTS; k++) {
          const a = k / POSTS * PI * 2 + PI / 3 + p.turn;
          put(BEAM + DOTS + k, p.x + Math.sin(a) * 1.35, p.y + .6, p.z + Math.cos(a) * 1.35, .11, pulse);
        }
        const crown = CROWN[standing];
        for (let k = 0; k < ORBIT; k++) { // round the top of the beam: one for a stranger, three signed, six free
          const a = t * (here ? 3.6 : 1.4) + k / Math.max(1, crown) * PI * 2;
          put(BEAM + DOTS + POSTS + k, p.x + Math.cos(a) * .85, p.y + 2.9 + BEAM * .95, p.z + Math.sin(a) * .85, k < crown ? .22 : 0, 1.2);
        }
      });
    },
  };
}

// the six mouths: a dark round with a lime rim (as the Underside's holes), a board that says where it goes (read from
// both sides), and sparks that rise from it. All off until openTunnels
function tunnels(stage, kit) {
  const b = kit.build(), up = [0, 1, 0], LIME = '#B8F53C', VIOLET = '#6B3FD6', points = [], boards = [];
  for (const [i, { x, z, word, face }] of TUNNELS.entries()) {
    const y = heightAt(x, z), n = 24, at = (k, r) => [x + Math.cos(k / n * PI * 2) * r, y + .07, z + Math.sin(k / n * PI * 2) * r];
    for (let k = 0; k < n; k++) {
      b.paint('#050108', '#050108', { glow: .02, power: 0 }).quad(at(k, 1.45), at(k + 1, 1.45), at(k + 1, 0), at(k, 0), { rim: false, n: up });
      b.paint(VIOLET, VIOLET, { glow: .5, power: 0 }).quad(at(k, 1.05), at(k + 1, 1.05), at(k + 1, .86), at(k, .86), { rim: false, n: up });
      b.paint(LIME, LIME, { glow: 1.3, power: 0 }).quad(at(k, 1.6), at(k + 1, 1.6), at(k + 1, 1.42), at(k, 1.42), { rim: false, n: up });
    }
    // its board, two steps behind the mouth as you come to it from the place
    const fx = -Math.sin(face), fz = -Math.cos(face), bx = x - fx * 2.4, bz = z - fz * 2.4, by = heightAt(bx, bz);
    b.at(bx, by, bz, face);
    b.paint('#27305C', LIME, { glow: .2 }).box(0, 1.2, 0, .12, 2.4, .12, { bevel: .03 });
    b.paint('#1B1F3A', LIME, { glow: .1 }).box(0, 2.55, 0, 2.6, .66, .1, { bevel: 0 });
    b.here();
    const paint = plate('#1B1F3A', LIME, [[WORDS.tunnel, .24, LIME, .26], [word, .34, '#EAF6FF', .68]]);
    for (const k of [1, -1]) boards.push({ x: bx + fx * k * .08, y: by + 2.55, z: bz + fz * k * .08, face: face + (k > 0 ? 0 : PI), w: 2.5, h: .62, paint });
    for (let k = 0; k < 5; k++) points.push([x, y - 9, z, 0, .9, 2.4, .25, 1]);
  }
  const mesh = b.done('isle tunnels', { cast: false }), sparks = kit.lights('isle tunnel sparks', points), words = signs(stage, kit, 'isle tunnel words', boards);
  const show = on => { for (const one of [mesh, sparks.mesh, words.mesh]) one.setEnabled(on); };
  let open = false;
  show(false);
  return {
    update(you, t) {
      const on = Boolean(you?.gifts?.tunnels);
      if (on !== open) {
        open = on;
        openTunnels([TOUCH.toys ??= [], GORGE], on);
        show(on);
      }
      if (!on) return;
      TUNNELS.forEach(({ x, z }, i) => {
        if (Math.hypot(you.x - x, you.z - z) > 120) return;
        const y = heightAt(x, z);
        for (let k = 0; k < 5; k++) {
          const u = (t * .55 + k / 5 + i * .17) % 1, a = k * 2.4 + i + t * 1.6;
          sparks.set(i * 5 + k, x + Math.cos(a) * .7 * (1 - u * .5), y + .15 + u * 4.5, z + Math.sin(a) * .7 * (1 - u * .5), .09 * Math.sin(PI * u), .9, 2.4, .25, 1);
        }
      });
    },
  };
}

export function createTrails(stage, kit) {
  const b = kit.build();
  for (const [x, z] of SIGNS) sign(b, x, z);
  const turned = ([x, z], i) => toBench(x, z) + (i % 2 ? .3 : -.3);
  SHARPS.forEach((at, i) => scissors(b, ...at, turned(at, i)));
  for (const [x, z] of EMPTIES) empty(b, x, z);
  b.done('isle meetings', { cast: false });
  const blades = SHARPS.flatMap(([x, z], i) => [1, -1].map(s => {
    const mesh = blade(kit, s);
    mesh.position.set(x, shown(x, z) + PIVOT, z);
    mesh.rotation.y = turned([x, z], i);
    return { mesh, s, from: i * .6 };
  }));
  warmPlaces(stage, kit); // the places' signs, which are built later, are compiled now with the rest
  const socket = ports(stage, kit);
  const holes = tunnels(stage, kit);
  // one light each: the trails, and an ember in each empty one
  const n = LIGHTS.length;
  const embers = EMPTIES.map(([x, z]) => [x, shown(x, z) + .92, z]);
  const lamps = kit.lights('isle trails', [...LIGHTS.map(p => [p.x, p.y, p.z, 0, 2.6, 1.5, .45, 1]), ...embers.map(p => [...p, 0, ...EMBER, .7])]);
  const along = LIGHTS.map((p, i) => (p.flock === undefined ? 0 : i - LIGHTS.findIndex(q => q.flock === p.flock))); // a crumb blinks at once
  let t = 0;
  return {
    set({ ports: list } = {}) { if (list) socket.set(list); },
    update(you, dt) {
      t += dt;
      for (const { mesh, s, from } of blades) { // open, then shut with a snap
        const u = (t + from) % SNAP, shut = u < .07 ? u / .07 : u < .22 ? 1 : u < .6 ? 1 - (u - .22) / .38 : 0;
        mesh.rotation.z = -s * .33 * shut;
      }
      const { dark, ping } = stage.now, lit = (x, z) => dark < .02 || Math.hypot(x - ping[0], z - ping[1]) < ping[2];
      socket.update(you, t, lit);
      holes.update(you, t);
      LIGHTS.forEach((p, i) => {
        if (you.home?.[i] === Infinity) { // eaten: into your heart, and gone
          const u = (you.time - (you.ate?.[i] ?? -1e9)) / GULP;
          if (u >= 0 && u < 1) {
            const k = u * u;
            lamps.set(i, p.x + (you.x - p.x) * k, p.y + (you.y + HEART - p.y) * k, p.z + (you.z - p.z) * k, .32 * (1 - .6 * u), 2.6, 1.5, .45, 1);
          } else lamps.set(i, p.x, p.y, p.z, 0, 0, 0, 0, 0);
          return;
        }
        const past = (t * 7 - along[i] + 1600) % 16, bead = past < 2 ? 1 - Math.abs(past - 1) : 0;
        const x = p.x + Math.sin(t * .7 + i) * .2, y = p.y + Math.sin(t * 1.3 + i * 1.7) * .16, z = p.z + Math.cos(t * .5 + i * 2.1) * .2;
        lamps.set(i, x, y, z, lit(x, z) ? .26 * (1 + .55 * bead) : 0, 2.6 + bead, 1.5 + .6 * bead, .45, 1);
      });
      embers.forEach(([x, y, z], i) => { // faint, and it brightens when somebody comes: will you?
        const near = Math.hypot(you.x - x, you.z - z), ask = near < 14 ? .5 + .5 * Math.sin(t * 3.2) : .25;
        lamps.set(n + i, x, y, z, lit(x, z) ? .05 + .06 * ask : 0, ...EMBER, .7);
      });
    },
  };
}
