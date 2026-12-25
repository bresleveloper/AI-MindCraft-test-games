// The meadows (docs/plan-babylon-digital.md, 2.3): straight fibres of glass with a bright bead on top. They stand in
// patches with clear glass between, bend away from you, and light runs over them in waves. The beads that you brush stay
// gold and bright for two seconds, a wake behind you (not with calm). One instanced draw. They lie in random order, so
// that a level draws the first part of them; the clumps of the first view come first and stay at every level.
//   createGrass(stage, kit, { calm }) → { drawn(), update(state) }
import { material, v3 } from './shade.js';
import { heightAt, sm } from '../world/land.js';
import { CHIPS, CIRCLES, meadowAt, PADS, POSTS, shown, TREES, wayAt } from '../world/net.js';
import { FIREWALL, FLOCKS, PLINTHS, START } from '../world/places.js';

const MANY = 52000, SHARE = [1, .6, .35, .2];
const CLUMPS = [[-7.6, 91.2, 1.7, 90], [-10.5, 88.5, 1.5, 60], [8.4, 90.6, 1.8, 95], [11.5, 87, 1.3, 50]]; // [x, z, r, n]
const WAKE = 9, EVERY = .26; // your wake: this many places where you were, one every so many seconds
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---- where they stand ----
// what stands in a meadow and must not be buried in it: round things, [x, z, how far round them no fibre stands], and
// the chips, whose shape is turned. Each: x, z, the radius that holds it, and whether (px, pz) is under it
const taken = () => [
  ...[...PADS.map(([x, z, r]) => [x, z, r + .8]), ...CIRCLES.map(c => [c.x, c.z, c.r * .8]), ...PLINTHS.map(p => [p.x, p.z, 2.2]),
    ...POSTS.map(p => [p.x, p.z, .55]), ...TREES.map(t => [t.x, t.z, .45])]
    .map(([x, z, r]) => ({ x, z, r, under: (px, pz) => Math.hypot(px - x, pz - z) < r })),
  ...CHIPS.map(({ x, z, w, d, turn }) => {
    const cos = Math.cos(turn), sin = Math.sin(turn), wide = w / 2 + .3, deep = d / 2 + .45;
    return { x, z, r: Math.hypot(wide, deep), under: (px, pz) => Math.abs((px - x) * cos - (pz - z) * sin) < wide && Math.abs((px - x) * sin + (pz - z) * cos) < deep };
  }),
];
// smooth noise, 0 to 1, for the patches
const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const near = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * a, far = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * a;
  return near + (far - near) * b;
}
// how thick the fibres stand, 0 to 1: thick where the first view looks and round the first hill, thinner along the other
// ways and thin far from all of them; in patches. None on the top of the first hill, where the clumps are. way: how far
// the nearest way is
function thick(x, z, m, way) {
  const home = Math.hypot(x - START.x, z - START.z);
  if (home < 12.5) return 0;
  if (FLOCKS.some(([fx, fz]) => Math.hypot(x - fx, z - fz) < 9)) return m; // grass under every flock
  const seen = Math.max(sm(-92, -68, x) * (1 - sm(63, 87, x)) * sm(-72, -48, z) * (1 - sm(68, 92, z)), 1 - sm(34, 46, home));
  const patch = sm(.42, .58, .68 * noise(x / 7, z / 7) + .32 * noise(x / 2.6 + 9, z / 2.6));
  return m * sm(12.5, 16.5, home) * Math.max(seen, .3 * (1 - sm(12, 26, way)), .09) * (.3 + .7 * patch);
}
// x, y, z and a number of its own for each fibre. The thickness is asked once a square of 2 m, and a fibre picks its
// square by it, then its place in the square: the order stays random. The ways and what stands are asked again only in
// the squares that are near them
function sow() {
  const rnd = dice(97), list = [];
  const clumps = [...CLUMPS];
  for (let x = 20; x <= 55; x += 1.8 + rnd() * 1.6) { // dune fibres along the top of the sand, where the glass ends
    let z = -64;
    while (z > -110 && heightAt(x, z) > 3.75) z -= .25;
    clumps.push([x, z + .3 + rnd() * 1.4, .7 + rnd() * 1.1, 24 + Math.floor(rnd() * 44)]);
    if (rnd() < .6) clumps.push([x + rnd() * 2, z + 3 + rnd() * 4, .5 + rnd() * .8, 10 + Math.floor(rnd() * 24)]); // and some higher up
  }
  for (let i = 0; i < 40; i++) { // and in small patches south of Roni's wall, where the glass was bare
    const x = -86 + rnd() * 30, z = 6 + rnd() * 22, clear = Math.hypot(x - FIREWALL.x, z - FIREWALL.z) > 30;
    if (clear && wayAt(x, z, 4).d > 2.5) clumps.push([x, z, .5 + rnd() * 1.1, 12 + Math.floor(rnd() * 30)]);
  }
  for (const [x, z, r, n] of clumps) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = r * Math.sqrt(rnd()), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d;
      list.push(X, shown(X, Z), Z, rnd());
    }
  }
  const first = CLUMPS.reduce((sum, c) => sum + c[3], 0); // fibres of the first view: they stay at the front
  const CELL = 2, X0 = -178, Z0 = -132, across = 178, deep = 172, cells = across * deep, HALF = 1.5; // (a diagonal of a square)
  const sum = new Float64Array(cells), meadow = new Float32Array(cells), byWay = new Uint8Array(cells), near = [];
  let all = 0;
  for (let c = 0; c < cells; c++) {
    const x = X0 + (c % across + .5) * CELL, z = Z0 + (Math.floor(c / across) + .5) * CELL, m = meadow[c] = meadowAt(x, z);
    if (m) {
      const way = wayAt(x, z, 40).d;
      byWay[c] = way < 2 + HALF ? 1 : 0;
      all += thick(x, z, m, way);
    }
    sum[c] = all;
  }
  for (const one of taken()) {
    const reach = one.r + HALF;
    for (let j = Math.floor((one.z - reach - Z0) / CELL); j <= (one.z + reach - Z0) / CELL; j++) {
      for (let i = Math.floor((one.x - reach - X0) / CELL); i <= (one.x + reach - X0) / CELL; i++) (near[j * across + i] ??= []).push(one);
    }
  }
  // the edge of a meadow (the beach, the water, the ground of a place): a square that has a bare one beside it
  const edge = c => [-across - 1, -across, -across + 1, -1, 1, across - 1, across, across + 1].some(o => !meadow[c + o]);
  for (let tries = 0; list.length < MANY * 4 && tries < MANY * 4; tries++) {
    const at = rnd() * all;
    let low = 0, high = cells - 1;
    while (low < high) { const mid = (low + high) >> 1; if (sum[mid] > at) high = mid; else low = mid + 1; }
    const x = X0 + (low % across + rnd()) * CELL, z = Z0 + (Math.floor(low / across) + rnd()) * CELL;
    if ((edge(low) && !meadowAt(x, z)) || (byWay[low] && wayAt(x, z, 4).d < 2) || near[low]?.some(one => one.under(x, z))) continue;
    list.push(x, shown(x, z), z, rnd());
  }
  // all but the first view's in random order, so that a level leaves out the other patches as it leaves out the meadows
  for (let i = list.length / 4 - 1; i > first; i--) {
    const j = first + Math.floor(rnd() * (i - first + 1));
    for (let k = 0; k < 4; k++) [list[i * 4 + k], list[j * 4 + k]] = [list[j * 4 + k], list[i * 4 + k]];
  }
  return new Float32Array(list);
}

const VERTEX = `precision highp float; precision highp sampler2DShadow;
attribute vec3 position; attribute vec4 i0;
uniform mat4 viewProjection, uSunM; uniform vec3 uEye, uMe, uSunAt; uniform float uTime; uniform sampler2DShadow uShadow;
uniform vec4 uWake[${WAKE}];
varying vec3 vP; varying vec4 vS; varying float vSh, vW;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){
  float t=position.y, s=i0.w, a=s*41., H=(.45+.80*h1(s*7.+1.))*(.75+.5*h1(floor(i0.x/3.)+floor(i0.z/3.)*31.)); vec2 dir=vec2(cos(a),sin(a));
  vec3 root=i0.xyz; float wind=sin(root.x*.22+root.z*.13+uTime*1.3)*.5+sin(root.x*.61-root.z*.4+uTime*2.1)*.25, lean_=(.06+.16*h1(s*3.))*H;
  vec2 off=dir*lean_*t*t+vec2(.13,.05)*wind*t*t*H; vec2 o=root.xz-uMe.xz; float push=exp(-dot(o,o)/1.6)*step(abs(root.y+1.15-uMe.y),2.); off+=normalize(o+1e-3)*push*t*.9*H;
  vW=0.; // the wake: how near the fibre stands to the line you took in the last two seconds, and how long ago that was
  if(dot(o,o)<900.){ for(int i=0;i<${WAKE - 1};i++){ vec4 p0=uWake[i], p1=uWake[i+1]; vec2 ab=p1.xz-p0.xz, ap=root.xz-p0.xz; float h=clamp(dot(ap,ab)/max(dot(ab,ab),1e-4),0.,1.);
    vW=max(vW,(1.-smoothstep(.6,1.5,length(ap-ab*h)))*(1.-smoothstep(1.4,2.1,uTime-mix(p0.w,p1.w,h)))*step(abs(root.y-mix(p0.y,p1.y,h)),1.6)); } }
  vec3 p=root+vec3(off.x,H*t*(1.-.22*t*lean_/H-.35*push),off.y); float far=distance(uEye,p), half_=max(t<.92?mix(.021,.008,t/.9):mix(.024,.014,(t-.94)/.06),far*.00046); vec3 see=normalize(uEye-p);
  half_*=1.+.7*vW*step(.9,t);
  p+=normalize(cross(vec3(off.x,1.,off.y),see))*position.x*half_; vP=p; vS=vec4(t,s,position.x,0.);
  vec4 q=uSunM*vec4(root+vec3(0.,.5,0.)+uSunAt*.2,1.); vec3 c=q.xyz/q.w*.5+.5; vSh=c.x<.002||c.x>.998||c.y<.002||c.y>.998?1.:texture(uShadow,c);
  gl_Position=viewProjection*vec4(p,1.);
}`;

const FRAGMENT = `
varying vec3 vP; varying vec4 vS; varying float vSh, vW;
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; float t=clamp(vS.x,0.,1.), s=vS.y, r=fract(s*17.31);
  vec3 root=${v3('#1B7288')}*.42, tip=mix(${v3('#58D4DC')},${v3('#CFFFF8')},r*r), c=mix(root,mix(${v3('#2A88AC')}*.75,tip*.42,t),t);
  c*=.42+.72*vSh; c+=tip*uSunCol*.20*t*t*vSh*pow(max(dot(V,uSunAt)*.5+.5,0.),2.); // the Window's light comes through them
  float wave=pow(max(.5+.5*sin(vP.x*.09+vP.z*.13-uTime*.9+vn(vP.xz*.07)*5.),0.),6.); // light runs over the meadow
  float bead=smoothstep(.90,.94,t);
  c+=tip*bead*(.8+1.6*wave)*(.35+.65*r)*mix(1.,.5,smoothstep(20.,120.,dist));
  c+=poolsAt(vP.xz)*tip*1.6*t; c=mix(c,c*vec3(1.1,.9,.6)+GOLD*.25*t,pool(vP,8.));
  c+=GOLD*rings(vP.xz)*.3*t; c=mix(c,c*.7+uInk*.3*t,trailAt(vP.xz)*.8);
  c=mix(c,uInk*(2.3+.8*r),vW*bead*.95)+uInk*vW*t*t*.2; // what you have brushed
  c*=1.+.35*(1.-vS.z*vS.z);
  gl_FragColor=vec4(haze(c,V,dist),1.);
}`;

export function createGrass(stage, kit, { calm = false } = {}) {
  const B = globalThis.BABYLON, list = sow(), count = list.length / 4;
  const ROW = [0, .5, .9, .94, 1], positions = [], indices = [];
  ROW.forEach((y, i) => {
    positions.push(-1, y, 0, 1, y, 0);
    if (i) { const o = i * 2; indices.push(o - 2, o - 1, o, o - 1, o + 1, o); }
  });
  const mesh = new B.Mesh('grass', stage.scene), data = new B.VertexData();
  Object.assign(data, { positions, indices });
  data.applyToMesh(mesh);
  mesh.setVerticesBuffer(new B.VertexBuffer(stage.engine, list, 'i0', false, false, 4, true));
  mesh.alwaysSelectAsActiveMesh = mesh.doNotSyncBoundingInfo = true;
  mesh.isPickable = false;
  mesh.material = material(stage, 'grass', VERTEX, FRAGMENT, { attributes: ['position', 'i0'], uniforms: ['uWake'] });
  stage.onLevel(n => { mesh.forcedInstanceCount = Math.round(count * SHARE[n]); });

  // x, y, z and when: the first is where you are now, the others where you were, each EVERY older than the one before
  const wake = new Float32Array(WAKE * 4);
  const forget = () => { for (let i = 0; i < WAKE; i++) wake.set([0, 0, 0, -99], i * 4); };
  forget();
  mesh.material.setArray4('uWake', wake);
  let dropped = -99;
  return {
    drawn: () => mesh.forcedInstanceCount,
    update({ x, y, z, time }) {
      if (calm) return;
      if (time - dropped >= EVERY) { wake.copyWithin(4, 0, (WAKE - 1) * 4); dropped = time; }
      if (Math.hypot(x - wake[4], z - wake[6]) > 8) forget(); // you did not fly there: a warp, the boat
      wake.set([x, y, z, time]);
      mesh.material.setArray4('uWake', wake);
    },
  };
}
