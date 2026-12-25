// Trees like the lamps of glass fibre, posts along the light-ways, chips and heat sinks, and mouse pointers: the birds
// and the people of this world (docs/plan-babylon-digital.md, 2.3). What stands, stands on shown(), from the tables of
// world/net.js. Seven pointers fly like gulls; six sit on posts and nod when you pass within 4 m; the bell sends every
// one up as its ring reaches it. Land on a chip and a pulse of light runs off along the nearest way. With calm there is
// no nod, no flying up and no pulse, and the flying ones hang still.
//   createWoods(stage, kit, { calm }) → { update(state, dt) }
import { lin, material, v3 } from './shade.js';
import { heightAt, sm } from '../world/land.js';
import { along, beach, CHIPS, POSTS, shown, TINT, TREES, WAYS } from '../world/net.js';
import { BELL } from '../world/places.js';

const FIBRES = 95, LEAN = 50; // of a tree; at level 2 and 3
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---- trees ----
const TREE_VERTEX = `precision highp float; attribute vec3 position; attribute vec4 i0, i1, i2; uniform mat4 viewProjection; uniform vec3 uEye; varying vec3 vP; varying vec4 vT; varying float vK, vA;
vec3 at(float t){ float open=max(t-.36,0.)/.64, r=.075*(1.-open)+i1.y*pow(open,1.3), y=i2.w*(t<.36?t/.36*.55:.55+i1.z*open-i1.w*open*open);
  return i0.xyz+vec3(cos(i1.x)*r,y,sin(i1.x)*r); }
void main(){ float t=position.x; vec3 p=at(t), q=at(t+.03), see=normalize(uEye-p); float far=distance(uEye,p), half_=max(mix(.030,.012,smoothstep(.3,.6,t)),far*.00062);
  vK=min(1.,mix(.030,.012,smoothstep(.3,.6,t))/half_+.12); p+=normalize(cross(q-p,see))*position.y*half_; vP=p; vT=vec4(i2.rgb,t); vA=position.y; gl_Position=viewProjection*vec4(p,1.); }`;

const TREE = `
varying vec3 vP; varying vec4 vT; varying float vK, vA;
void main(){ vec3 V=vP-uEye; float dist=length(V); V/=dist; float t=clamp(vT.a,0.,1.), run=pow(fract(t*.7-uTime*.16+vT.r*3.),10.);
  vec3 c=mix(${v3('#123E5E')}*.8,${v3('#3E93B8')}*.75,smoothstep(.2,.8,t))*(1.+.35*sqrt(max(1.-vA*vA,0.))); c+=vT.rgb*(.10+.75*pow(t,5.)+.5*run); c+=${v3('#FFD9A0')}*.10*smoothstep(.3,1.,t);
  c+=GOLD*(pool(vP,9.)*.12+rings(vP.xz)*.1);
  gl_FragColor=vec4(haze(c,V,dist),vK); }`;

function trees(stage, kit, beads) {
  const B = globalThis.BABYLON, rnd = dice(23), mint = lin('#9CF7EC');
  const spots = TREES.map(t => ({ x: t.x, y: shown(t.x, t.z), z: t.z, h: t.h, tint: lin(TINT[t.to]) }));
  // fibre by fibre over all trees, in an order spread over the crown: a level draws the first LEAN of each
  const list = [];
  for (let k = 0; k < FIBRES; k++) {
    const i = (k * 37) % FIBRES, t = (i + .5) / FIBRES;
    for (const { x, y, z, h, tint } of spots) {
      const a = i * 2.39996 + x, reach = h * (.12 + .50 * Math.sqrt(t)) * (.86 + .28 * rnd()), rise = .62 - .16 * t + .10 * rnd(), droop = .02 + .40 * t * t, mixed = rnd() < .62 ? tint : mint;
      list.push(x, y, z, rnd(), a, reach, rise, droop, ...mixed, h);
      beads.push([x + Math.cos(a) * reach, y + h * (.55 + rise - droop), z + Math.sin(a) * reach, .036 + .022 * rnd(), ...mixed, .8]);
    }
  }
  const SEG = 9, positions = [], indices = [];
  for (let i = 0; i <= SEG; i++) {
    positions.push(i / SEG, -1, 0, i / SEG, 1, 0);
    if (i) { const o = i * 2; indices.push(o - 2, o - 1, o, o - 1, o + 1, o); }
  }
  const mesh = new B.Mesh('trees', stage.scene), data = new B.VertexData();
  Object.assign(data, { positions, indices });
  data.applyToMesh(mesh);
  const buffer = new B.Buffer(stage.engine, new Float32Array(list), false, 12, false, true);
  for (let i = 0; i < 3; i++) mesh.setVerticesBuffer(buffer.createVertexBuffer(`i${i}`, i * 4, 4, 12, true));
  mesh.alwaysSelectAsActiveMesh = mesh.doNotSyncBoundingInfo = true;
  mesh.isPickable = false;
  mesh.material = material(stage, 'trees', TREE_VERTEX, TREE, { attributes: ['position', 'i0', 'i1', 'i2'], blend: B.Constants.ALPHA_COMBINE });
  mesh.material.disableDepthWrite = false;
  // what throws their shadow: a few plain blades, which the sun alone sees
  const shade = kit.build();
  shade.paint('#0D2038');
  for (const { x, y, z, h } of spots) {
    shade.box(x, y + h * .28, z, .14, h * .56, .14, { bevel: 0 });
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = h * .42, c = Math.cos(a), s = Math.sin(a);
      shade.tube([[x, y + h * .55, z], [x + c * r * .55, y + h * .95, z + s * r * .55], [x + c * r, y + h * .98, z + s * r]], .05, 4);
    }
  }
  shade.done('tree shade').layerMask = 0x10000000;
  return { mesh, count: spots.length };
}

// ---- what the sea leaves on the sand ----
// floppy disks, keycaps, shiny discs, coiled cables and sea glass in little squares: along the tide line and, fewer, higher
// up. All low and none of it solid; clear of the heap and of Tirza. Part of the mesh of what stands along the ways
function flotsam(b) {
  const rnd = dice(61), TINTS = ['#8FF5E1', '#6F9CFF', '#C9A2FF', '#FF9CC4', '#9FE0FF'], tint = () => TINTS[Math.floor(rnd() * TINTS.length)];
  const floppy = () => {
    b.paint('#0C2246', tint(), { power: .9 }).box(0, .035, 0, .58, .07, .58, { bevel: .015 });
    b.paint('#C9D8EA', '#FFFFFF', { glow: .14, power: .4 }).box(0, .074, .13, .42, .008, .27, { bevel: 0 });
    b.paint('#8FA8C0', '#FFFFFF', { power: .6 }).box(.04, .074, -.18, .25, .01, .2, { bevel: 0 });
    b.paint('#0A1828', '#5A86B0', { power: .4 }).box(.1, .08, -.18, .06, .004, .13, { bevel: 0, rim: false });
  };
  const keycap = () => {
    const t = tint();
    b.paint('#14345A', t, { power: 1.1, glow: .06 }).box(0, .13, 0, .4, .27, .4, { bevel: .035, taper: .06, foot: .8 });
    b.paint(t, '#FFFFFF', { glow: .5, power: 0 }).box(-.04, .272, -.05, .11, .006, .11, { bevel: 0, rim: false });
  };
  const disc = () => {
    b.paint('#8FB6CF', '#F2FFFF', { glow: .08, power: 1 }).round(0, 0, .34, .02, .055, 22, { bevel: .008 });
    b.paint('#102C50', '#CFE8FF', { power: .8 }).round(0, 0, .075, .05, .064, 10, { bevel: .004 });
  };
  const cable = () => {
    const path = Array.from({ length: 45 }, (_, i) => { const a = i / 44 * Math.PI * 5.2, r = .3 + .05 * Math.sin(a * 1.7); return [Math.cos(a) * r + i * .009, .035 + .02 * Math.sin(a * .5) ** 2, Math.sin(a) * r]; });
    const [x, , z] = path[path.length - 1];
    b.paint('#173A5E', tint(), { power: .8 }).tube(path, .035, 5);
    b.paint('#2A5A80', '#E2F2FF', { power: .9 }).box(x + .08, .055, z, .18, .09, .12, { bevel: .015 });
    b.paint('#8FA8C0', '#FFFFFF', { power: .6 }).box(x + .21, .055, z, .09, .05, .08, { bevel: 0 });
  };
  const glass = () => {
    for (let i = 0, n = 3 + Math.floor(rnd() * 4); i < n; i++) {
      const s = .1 + rnd() * .1;
      b.paint(tint(), '#FFFFFF', { k: .5, glow: .2, power: .9 }).box((rnd() - .5) * 1.1, s * .3, (rnd() - .5) * 1.1, s, s * .6, s, { bevel: .015, foot: .9 });
    }
  };

  const taken = [[26, -92, 4.5], [36, -92, 6]];
  const lay = (x, z, what, apart) => {
    if (!beach(x, z) || heightAt(x, z) < .2 || taken.some(([ox, oz, r]) => Math.hypot(x - ox, z - oz) < Math.max(r, apart))) return false;
    taken.push([x, z, apart]);
    b.push([x, shown(x, z) - .012, z], [(rnd() - .5) * .14, rnd() * Math.PI * 2, (rnd() - .5) * .14], 1.35);
    what();
    b.pop();
    return true;
  };
  for (let x = 21; x <= 55; x += 1 + rnd() * 1.3) { // the line the tide leaves
    const high = .25 + rnd() * .7, kind = rnd();
    let z = -96;
    while (z > -118 && heightAt(x, z) > high) z -= .25;
    lay(x, z + (rnd() - .3), kind < .42 ? glass : kind < .64 ? keycap : kind < .8 ? floppy : kind < .9 ? disc : cable, 1.1);
  }
  for (let i = 0, n = 0; i < 400 && n < 34; i++) { // and what the wind has taken further up
    if (lay(19 + rnd() * 32, -73 - rnd() * 29, [floppy, keycap, glass, disc, cable, glass, keycap][n % 7], 2.6)) n++;
  }
  for (let i = 0, n = 0; i < 300 && n < 24; i++) { // the most where you come from
    if (lay(20 + rnd() * 16, -75 - rnd() * 18, [glass, floppy, keycap, cable, glass, disc][n % 6], 1.7)) n++;
  }
}

// ---- what stands along the ways ----
// posts with a light in the colour of the place ahead, the foot of each tree, and chips: bodies on legs, or plates with
// cooling sheets. All of it one mesh
function roadside(kit, beads) {
  const b = kit.build();
  for (const { x, z, to } of POSTS) {
    const y = shown(x, z), tint = TINT[to];
    b.paint('#143B5C', tint, { power: .7 }).box(x, y + .03, z, .5, .14, .5, { bevel: .02 }); // a thin plate: over a step only its edge
    b.paint('#1C4F78', tint, { power: 1 }).box(x, y + .52, z, .12, 1.64, .12, { bevel: .015 }); // and the stem goes on below it
    b.paint(tint, '#FFFFFF', { glow: 1.5, power: .4 }).box(x, y + 1.5, z, .28, .28, .28, { bevel: .04 });
    beads.push([x, y + 1.5, z, .15, ...lin(tint), .6]);
  }
  for (const { x, z, to } of TREES) {
    const y = shown(x, z);
    b.paint('#1A4A68', TINT[to], { power: .9 }).round(x, z, .34, y - .05, y + .07, 9, { bevel: .025, foot: .9 }); // as a post's
    b.paint('#24648A', TINT[to], { power: 1, glow: .08 }).box(x, y - .22, z, .15, .4, .15, { bevel: .025, foot: .85 });
  }
  for (const { x, z, w, d, h, turn, kind, to, y } of CHIPS) {
    const tint = TINT[to], c = Math.cos(turn), s = Math.sin(turn);
    const ground = (u, v) => shown(x + u * c + v * s, z - u * s + v * c); // under a point of the chip, from its middle
    b.at(x, y, z, turn);
    // its foot: a plate of glass that reaches .35 m down, and where the ground drops further, four thin legs down to it
    const wide = w * (kind ? .76 : .86), deep = d * (kind ? .9 : .86);
    b.paint('#1A4A68', '#7FE0E6', { power: .8 }).box(0, -.175, 0, wide, .35, deep, { bevel: .03, foot: .8 });
    for (const u of [-1, 1]) {
      for (const v of [-1, 1]) {
        const lx = u * (wide / 2 - .16), lz = v * (deep / 2 - .16);
        const low = Math.min(...[-.12, .12].flatMap(i => [-.12, .12].map(j => ground(lx + i, lz + j)))) - y - .05;
        if (low > -.37) continue;
        b.paint('#24648A', '#8FF5E1', { power: 1, glow: .08 }).box(lx, (low - .3) / 2, lz, .15, -.3 - low, .15, { bevel: .025, foot: .85 });
        b.paint('#123A55', '#8FF5E1', { power: .9 }).box(lx, low + .09, lz, .36, .08, .36, { bevel: .02 });
      }
    }
    if (kind === 1) { // what keeps a chip cool: a plate with thin sheets standing on it
      b.paint('#0D2038', '#8FF5E1', { power: .9 }).box(0, .12, 0, w * .8, .24, d, { bevel: .03 });
      const n = Math.floor(w / .34);
      for (let i = 0; i < n; i++) b.paint('#235B7C', i % 3 ? '#8FF5E1' : tint, { power: 1, glow: .05 }).box((i - (n - 1) / 2) * .27, .24 + (h - .24) / 2, 0, .055, h - .24, d * .9, { bevel: .012 });
      continue;
    }
    b.paint('#0D2038', '#8FF5E1', { power: .9 }).box(0, h / 2, 0, w, h, d, { bevel: .035 });
    b.paint('#D9A866', '#FFE9C8', { power: .5, glow: .06 });
    for (let i = 0, n = Math.floor(w / .42); i < n; i++) {
      for (const side of [-1, 1]) {
        const px = (i - (n - 1) / 2) * .42; // a pin: out of the side and bent down
        b.box(px, h * .42, side * (d / 2 + .11), .17, .09, .24, { bevel: 0 }).box(px, h * .21 - .1, side * (d / 2 + .22), .17, h * .42 + .2, .07, { bevel: 0 });
      }
    }
    b.paint(tint, '#FFFFFF', { glow: .8, power: 0 }).box(-w / 2 + .42, h + .012, -d / 2 + .4, .22, .02, .22, { bevel: 0, rim: false });
    b.paint(tint, tint, { glow: .42, power: 0 });
    for (let i = 0; i < 3; i++) b.box(.1 + (i === 2 ? -w * .1 : 0), h + .012, -d * .16 + i * d * .17, w * (i === 2 ? .3 : .5), .016, d * .055, { bevel: 0, rim: false });
  }
  flotsam(b.here());
  b.done('posts and chips');
}

// ---- mouse pointers ----
// the arrow of a cursor, its tip at (0, 0), counter-clockwise; the triangles it is made of; the point it turns about
const ARROW = [[0, 0], [0, -1.6], [.36, -1.25], [.6, -1.82], [.84, -1.72], [.6, -1.16], [1.1, -1.16]];
const FACES = [[0, 1, 2], [0, 2, 5], [0, 5, 6], [2, 3, 4], [2, 4, 5]];
const MID = [.42, -.95];
// the flying ones: x, y, z of the spot they circle, size, how they lean, which flock
const FLYERS = [[-33, 31.5, -34, 1.35, .5, 0], [-28, 33.5, -37, 1.25, .35, 0], [-39, 33.8, -40, 1.25, .6, 0], [-23.5, 36, -44, 1.15, .3, 0],
  [-45, 36.4, -46, 1.15, .7, 0], [25, 31, -64, 1.4, -.2, 1], [31, 33, -70, 1.3, -.1, 1]];
// the sitting ones: on the post nearest to each of these
const PERCHES = [[9, 64], [22, 12], [-22, -10], [15, -58], [-42, 28], [-20, 90]];
const NOD = 1.1, NEAR = 4; // two nods take this long; you are near at this many metres

// the same outline `by` farther out: the dark edge round the white
const grown = by => ARROW.map((c, i) => {
  const out = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; };
  const m = out(ARROW[(i + 6) % 7], c), n = out(c, ARROW[(i + 1) % 7]), k = by / Math.max(.4, 1 + m[0] * n[0] + m[1] * n[1]);
  return [c[0] + (m[0] + n[0]) * k, c[1] + (m[1] + n[1]) * k];
});
// one cursor of glass at the origin: a thick dark body with lit edges, the white arrow raised on both its faces
function cursor(b, size) {
  const edge = grown(.14), d = .13;
  const at = ([u, v], z) => [(u - MID[0]) * size, (v - MID[1]) * size, z * size];
  b.paint('#16345F', '#8FF5E1', { power: .8 });
  edge.forEach((p, i) => { const q = edge[(i + 1) % 7]; b.quad(at(p, d), at(q, d), at(q, -d), at(p, -d)); });
  for (const side of [1, -1]) {
    const flat = (points, z) => { for (const [i, j, k] of FACES) b.quad(at(points[i], z), at(points[j], z), at(points[k], z), at(points[k], z), { n: [0, 0, side], rim: false }); };
    b.paint('#16345F', '#16345F', { power: 0 });
    flat(edge, side * d);
    b.paint('#EAF4FF', '#EAF4FF', { glow: .9, power: 0 });
    flat(ARROW, side * (d + .03));
  }
}

// all thirteen are one mesh, whose points are moved here → update(state, dt)
function pointers(stage, kit, calm) {
  const b = kit.build(), birds = [];
  const add = (size, one) => { const from = b.count(); cursor(b, size); birds.push({ ...one, from, to: b.count(), foot: 0 }); };
  FLYERS.forEach(([x, y, z, size, lean, flock], i) => add(size, { x, y, z, lean, flock, i }));
  PERCHES.forEach(([px, pz], i) => {
    const post = POSTS.reduce((a, p) => (Math.hypot(p.x - px, p.z - pz) < Math.hypot(a.x - px, a.z - pz) ? p : a));
    add(.32, { x: post.x, y: shown(post.x, post.z) + 1.66, z: post.z, i, perch: true, near: false, nod: -1, rest: 0 });
  });
  const mesh = b.done('pointers', { cast: false, updatable: true });
  mesh.alwaysSelectAsActiveMesh = mesh.doNotSyncBoundingInfo = true;
  const still = Float32Array.from(mesh.getVerticesData('position')), upright = Float32Array.from(mesh.getVerticesData('normal'));
  const points = still.slice(), normals = upright.slice();
  for (const bird of birds) {
    bird.late = Math.hypot(bird.x - BELL.x, bird.z - BELL.z) / 90; // the bell's ring runs 90 m a second
    if (bird.perch) for (let o = bird.from * 3 + 1; o < bird.to * 3; o += 3) bird.foot = Math.min(bird.foot, still[o]);
  }
  // one pointer: squeezed by its wing beat, rolled, bowed, turned and set down at (x, y, z). A sitting one turns about
  // its foot
  const set = ({ from, to, foot }, x, y, z, yaw, bow, roll, beat) => {
    const cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(bow), sp = Math.sin(bow), cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (let o = from * 3; o < to * 3; o += 3) {
      const u = still[o] * (1 - .35 * beat), v = still[o + 1] * (1 + .12 * beat) - foot, w = still[o + 2];
      let a = u * cr - v * sr, h = u * sr + v * cr, up = h * cp - w * sp, out = h * sp + w * cp;
      points[o] = x + a * cy + out * sy;
      points[o + 1] = y + up;
      points[o + 2] = z - a * sy + out * cy;
      a = upright[o] * cr - upright[o + 1] * sr;
      h = upright[o] * sr + upright[o + 1] * cr;
      up = h * cp - upright[o + 2] * sp;
      out = h * sp + upright[o + 2] * cp;
      normals[o] = a * cy + out * sy;
      normals[o + 1] = up;
      normals[o + 2] = -a * sy + out * cy;
    }
  };
  let t = 0, rang = -9; // t: how long they have flown; rang: when the bell was struck last
  return (s, dt) => {
    if (!calm) {
      t += dt;
      if (s.bellAt > rang) rang = s.bellAt;
    }
    for (const bird of birds) {
      const since = s.time - rang - bird.late, flown = since > 0 && since < 7 ? sm(0, 1.3, since) * (1 - sm(4.5, 7, since)) : 0;
      let { x, y, z } = bird, bow = 0, roll = 0, beat = 0;
      if (bird.perch) {
        const near = Math.hypot(s.x - x, s.z - z) < NEAR && Math.abs(s.y + 1.15 - y) < NEAR;
        if (near && !bird.near && !bird.rest && !flown && !calm) bird.nod = 0;
        bird.near = near;
        bird.rest = Math.max(0, bird.rest - dt);
        if (bird.nod >= 0 && (bird.nod += dt) > NOD) Object.assign(bird, { nod: -1, rest: 4 });
        const dip = bird.nod < 0 ? 0 : Math.max(0, Math.sin((bird.nod / NOD) * Math.PI * 4));
        bow = .45 * dip;
        roll = .6 * dip;
        y += .025 * Math.sin(t * 1.7 + bird.i * 2) - .05 * dip;
        if (flown) { // up off the post, once round, and back
          const k = since * 1.7 + bird.i * 2.1;
          x += Math.cos(k) * 2.5 * flown;
          z += Math.sin(k) * 2.5 * flown;
          y += (6 + 1.5 * (bird.i % 3)) * flown;
          roll = .35 * Math.sin(k) * flown;
          beat = Math.abs(Math.sin(since * 11)) * flown;
        }
      } else { // round its spot, the flock drifting, two beats of its wings now and then
        const k = t * (.24 + .03 * (bird.i % 4)) + bird.i * 1.9, r = (1.6 + .5 * (bird.i % 3)) * (1 + 3 * flown), g = bird.flock * 2.4; // (small: no two merge)
        x += Math.cos(t * .11 + g) * 5 + Math.cos(k) * r;
        y += Math.sin(t * .17 + g) * 1.2 + Math.sin(k * 2) * .7 + 9 * flown;
        z += Math.sin(t * .11 + g) * 4 + Math.sin(k) * r * .6;
        const wings = (t + bird.i * 2.3) % 6.5;
        beat = flown ? Math.abs(Math.sin(since * 11)) * flown : wings < .8 ? Math.max(0, Math.sin((wings / .8) * Math.PI * 4)) : 0;
        roll = bird.lean + .25 * Math.sin(k);
      }
      set(bird, x, y, z, Math.atan2(stage.eye.x - x, stage.eye.z - z), bow, roll, beat); // it faces whoever looks
    }
    mesh.updateVerticesData('position', points);
    mesh.updateVerticesData('normal', normals);
  };
}

// ---- a chip that you land on sends a pulse off along the nearest way (its click is main.js's) → update(state, dt) ----
function pulses(kit, calm) {
  const BEADS = 7, lights = kit.lights('pulse', Array.from({ length: BEADS }, () => [0, 0, 0, 0, 0, 0, 0, 0]));
  lights.count(0);
  let run = null, was = false;
  // from the top of the chip under you to the nearest way, and on along it
  const from = (x, z) => {
    const chip = CHIPS.reduce((a, c) => (Math.hypot(c.x - x, c.z - z) < Math.hypot(a.x - x, a.z - z) ? c : a));
    const near = WAYS.map(w => ({ way: w.way, at: along(w.way, chip.x, chip.z) })).reduce((a, c) => (c.at.d < a.at.d ? c : a));
    const path = [[chip.x, chip.z]];
    for (let i = 1, gone = 0; i < near.way.length; i++) {
      const [ax, az] = near.way[i - 1], [bx, bz] = near.way[i], l = Math.hypot(bx - ax, bz - az);
      if (path.length === 1 && gone + l >= near.at.v) path.push([ax + (bx - ax) * (near.at.v - gone) / l, az + (bz - az) * (near.at.v - gone) / l]);
      if (path.length > 1) path.push([bx, bz]);
      gone += l;
    }
    const long = path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
    return { path, long, top: chip.y + chip.h + .2, tint: lin(TINT[chip.to]), age: 0 };
  };
  // the point `u` metres along it: down from the chip on the first stretch, then on the ground
  const point = ({ path, top }, u) => {
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], [bx, bz] = path[i], l = Math.hypot(bx - ax, bz - az);
      if (u > l && i < path.length - 1) { u -= l; continue; }
      const t = Math.min(1, u / (l || 1)), x = ax + (bx - ax) * t, z = az + (bz - az) * t, low = shown(x, z) + .16;
      return [x, i === 1 ? top + (low - top) * t : low, z];
    }
  };
  return ({ x, z, ground, surface }, dt) => {
    const on = ground && surface === 'chip';
    if (on && !was && !calm) run = from(x, z);
    was = on;
    if (!run) return;
    run.age += dt;
    const head = run.age * 26;
    if (head - BEADS * .6 > run.long) {
      run = null;
      lights.count(0);
      return;
    }
    for (let i = 0; i < BEADS; i++) {
      const u = head - i * .6, k = 1 - i / BEADS;
      if (u < 0 || u > run.long) lights.set(i, 0, 0, 0, 0, 0, 0, 0, 0);
      else lights.set(i, ...point(run, u), .13 + .2 * k, ...run.tint.map(v => v * 2.3 * k), .5 + .8 * k);
    }
    lights.count(BEADS);
  };
}

export function createWoods(stage, kit, { calm = false } = {}) {
  const beads = []; // the lights of the posts first, then the tips of the trees: a level drops the last of them
  roadside(kit, beads);
  const posts = beads.length, wood = trees(stage, kit, beads);
  const fly = pointers(stage, kit, calm), pulse = pulses(kit, calm);
  const lights = kit.lights('beads', beads);
  stage.onLevel(n => {
    const each = n >= 2 ? LEAN : FIBRES;
    wood.mesh.forcedInstanceCount = each * wood.count;
    lights.count(posts + each * wood.count);
  });
  return {
    update(s, dt) {
      fly(s, dt);
      pulse(s, dt);
    },
  };
}
