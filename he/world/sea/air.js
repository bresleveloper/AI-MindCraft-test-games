// The water and the air of the crossing: the lanterns that mark the way, the wind behind the lit gates, the gusts, the
// eye and its light, the five banks of fog, the glass, your wake and its spray, and a ring where you pass. HOME's file.
// Everything is made once, as the chapter begins (no material is made later); lay(course) puts it where this game's
// course has it.
//   createAir(stage, kit) → { lay(course), update(dt, s), ring(x, z, colour) }
//   s: { t, boat: { x, z, heading, speed }, spot, alarm (0 to 1), water: 'gates'|'eye'|'glass' }
import { lin, material, v3 } from '../view/shade.js';
import { HALF, WATERS } from './course.js';
import { BOAT } from '../world/places.js';

const TAU = Math.PI * 2;
const R = 27;                 // m: the eye
const WAKE = 44, EVERY = .11; // the wake: so many places it remembers, one each EVERY seconds
const SPRAY = 70;
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- what lies flat on the water (kit.mark: vU 0..1, v = 1 to the north) ----
const WIND = `
  float x=vU.x, v=vU.y, edge=smoothstep(0.,.2,x)*smoothstep(1.,.8,x), ends=smoothstep(0.,.05,v)*smoothstep(1.,.5,v);
  float col=floor(x*26.), r=h21(vec2(col,7.)), r2=h21(vec2(col,19.));
  float s=fract(v*(1.6+r2)-uTime*(.75+.55*r)+r*9.), head=smoothstep(.42,.93,s)*(1.-smoothstep(.93,1.,s));
  float thin=1.-smoothstep(.07,.24,abs(fract(x*26.)-.5));
  gl_FragColor=vec4(${v3('#FFD9A0')}*1.5, edge*ends*(head*thin*.9+.055));`;
const GUST = `
  vec2 p=vU*2.-1.; float d=length(p); if(d>1.) discard;
  float swirl=sin(atan(p.y,p.x)*3.+d*17.-uTime*3.4);
  gl_FragColor=vec4(${v3('#A9DCFF')}, smoothstep(1.,.5,d)*(.07+.36*smoothstep(.62,1.,swirl)*smoothstep(.12,.5,d)));`;
const FLOOR = `
  vec2 p=vU*2.-1.; float d=length(p)*1.15, n=fbm(p*3.1+vec2(uTime*.07,uTime*.025));
  float a=(1.-smoothstep(.8,1.1,d+(n-.5)*.24))*(.42+.36*n), rim=exp(-pow((d-1.)*15.,2.))*.3;
  vec3 V=vP-uEye; float dist=length(V); V/=dist;
  gl_FragColor=vec4(haze(mix(${v3('#AFC3E8')},skyAt(vec3(V.x,.2,V.z)),.2)+rim,V,dist),a+rim*.6);`;
const SPOT = `
  vec2 p=vU*2.-1.; float d=length(p); if(d>1.) discard;
  float n=fbm(p*4.+vec2(uTime*.6,-uTime*.45)), edge=exp(-pow((d-.93)*20.,2.));
  float a=edge*.95+(1.-smoothstep(.2,1.,d))*.26+smoothstep(.45,.75,n)*.22*(1.-d);
  gl_FragColor=vec4(mix(${v3('#FFEBC4')},${v3('#FF2A3C')},uAlarm)*1.4, a*(.8+.2*uAlarm));`;
const TRACK = `
  float dash=step(.45,fract(vU.x*44.)), thin=1.-abs(vU.y*2.-1.), ends=smoothstep(0.,.08,vU.x)*smoothstep(1.,.92,vU.x);
  gl_FragColor=vec4(${v3('#FFD9A0')}, .30*dash*thin*ends);`;
// the glass: no wave on it, only what your boat makes; the sky and the lit window stand in it upside down
const GLASS = `
  vec3 V=vP-uEye; float dist=length(V); V/=dist;
  vec2 b=vP.xz-uBoat.xy; float r=length(b)+.001;
  float wave=(sin(r*2.1-uTime*7.)*exp(-r*.11)+.6*sin(r*.85-uTime*3.6)*exp(-r*.045))*uBoat.z*smoothstep(1.5,4.,r);
  vec2 g=(b/r)*wave*.055+(vec2(vn(vP.xz*.07+uTime*.05),vn(vP.xz*.07-uTime*.04+5.))-.5)*.007;
  vec3 n=normalize(vec3(g.x,1.,g.y)), m=reflect(V,n); m.y=abs(m.y);
  vec3 c=skyAt(m)+windowIn(vP,m,vec2(.004,.008))*.95;
  c=mix(vec3(.004,.012,.036),c,.26+.74*pow(1.-max(dot(-V,n),0.),2.5));
  c+=${v3('#BFE4FF')}*max(wave,0.)*.06;
  float alpha=.97*(1.-smoothstep(68.,86.,abs(vP.x)))*smoothstep(0.,.13,vU.y);
  gl_FragColor=vec4(haze(c,V,dist*.6),alpha);`;
// the island's lights lie on the water all the way to you: broken dashes, as a moon's would (v = 0 at the island)
const ISLE = `
  float x=vU.x*2.-1., v=vU.y, row=floor(v*230.), r=h21(vec2(row,5.)), r2=h21(vec2(row,11.));
  float wide=mix(.85,.2,v), at=(r2*2.-1.)*wide*.8+sin(uTime*(.7+r)+r*40.)*.05;
  float dash=(1.-smoothstep(.04,.06+.2*r*wide,abs(x-at)))*smoothstep(0.,.3,fract(v*230.))*smoothstep(1.,.6,fract(v*230.));
  vec3 c=r<.4?${v3('#7FF2FF')}:r<.68?${v3('#FF8FBF')}:${v3('#FFD28A')};
  gl_FragColor=vec4(c, dash*(.5+.5*sin(uTime*(1.6+2.*r2)+r2*30.))*(1.-v*.75)*smoothstep(0.,.02,v)*uK*.8);`;
const RING = `
  float d=length(vU*2.-1.), q=(d-uK)*24.;
  gl_FragColor=vec4(uCol*1.5, exp(-q*q)*(1.-uK));`;

// ---- what stands in the air ----
const PUFF_VERTEX = `precision highp float; attribute vec3 position; attribute vec4 q; uniform mat4 world, viewProjection, view; uniform highp vec3 uEye; uniform highp float uTime;
varying vec2 vC; varying float vS, vF; varying vec3 vP;
void main(){ vec3 at=(world*vec4(position,1.)).xyz; at.x+=sin(uTime*.14+q.w*6.)*1.8; at.z+=cos(uTime*.11+q.w*9.)*1.8;
  vec3 right=vec3(view[0][0],view[1][0],view[2][0]), up=vec3(view[0][1],view[1][1],view[2][1]);
  vP=at+(right*q.x*1.5+up*q.y*.62)*q.z; vC=q.xy; vS=q.w; vF=smoothstep(q.z*.5,q.z*2.2,distance(uEye,at)); gl_Position=viewProjection*vec4(vP,1.); }`;
const PUFF = `
varying vec2 vC; varying float vS, vF; varying vec3 vP;
void main(){ float d=length(vC), n=fbm(vC*1.8+vS*11.+vec2(uTime*.06,0.)), a=smoothstep(1.,.15,d)*smoothstep(.18,.66,n)*.82*vF;
  if(a<.004) discard;
  vec3 V=vP-uEye; float dist=length(V); V/=dist;
  vec3 c=mix(${v3('#A9BCE0')},skyAt(vec3(V.x,.15,V.z)),.25)+vec3(.08,.09,.12)*max(vC.y,0.);
  gl_FragColor=vec4(haze(c,V,dist),a); }`;
const CONE_VERTEX = `precision highp float; attribute vec3 position, normal; uniform mat4 world, viewProjection; varying vec3 vP, vN; varying float vA;
void main(){ vec4 p=world*vec4(position,1.); vP=p.xyz; vN=mat3(world)*normal; vA=position.z; gl_Position=viewProjection*p; }`;
const CONE = `
uniform float uAlarm; varying vec3 vP, vN; varying float vA;
void main(){ vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN);
  float face=pow(abs(dot(n,V)),1.6), dust=.7+.3*vn(vec2(vA*34.-uTime*1.6,atan(n.z,n.x)*7.));
  gl_FragColor=vec4(mix(${v3('#FFE8BC')},${v3('#FF3346')},uAlarm)*1.4, face*(.3+.08*uAlarm)*mix(.55,1.,vA)*dust*smoothstep(0.,.05,vA)); }`;
const WAKE_VERTEX = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 world, viewProjection; varying vec2 vU; varying vec3 vP;
void main(){ vec4 p=world*vec4(position,1.); vP=p.xyz; vU=uv; gl_Position=viewProjection*p; }`;
const FOAM = `
varying vec2 vU; varying vec3 vP;
void main(){ float x=abs(vU.x*2.-1.), age=vU.y;
  float foam=smoothstep(.3,.85,vn(vec2(vU.x*13.,age*34.-uTime*2.2))*.55+vn(vP.xz*1.9)*.45);
  float a=(smoothstep(.55,.88,x)*(1.-smoothstep(.88,1.,x))+(1.-x)*.2)*pow(1.-age,1.8)*(.12+.88*foam)*smoothstep(0.,.05,age);
  gl_FragColor=vec4(${v3('#CDF2FF')}, a*.55); }`;

// part of a ball of the kit's glass, from latitude a to b (radians, +pi/2 is +y)
function cap(b, r, from, to, n = 7, m = 36) {
  const at = (lat, lon) => [Math.cos(lat) * Math.sin(lon) * r, Math.sin(lat) * r, Math.cos(lat) * Math.cos(lon) * r];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const a = from + (to - from) * i / n, c = from + (to - from) * (i + 1) / n, u = j / m * TAU, v = (j + 1) / m * TAU;
    const p = [at(a, u), at(a, v), at(c, v), at(c, u)];
    b.quad(...p, { n: p.map(q => q.map(x => x / r)), rim: false });
  }
  return b;
}

export function createAir(stage, kit) {
  const B = globalThis.BABYLON, { scene } = stage, ADD = B.Constants.ALPHA_ADD, BLEND = B.Constants.ALPHA_COMBINE;
  const all = []; // everything here, to be switched on once the course is laid
  const keep = (mesh, order) => { mesh.alphaIndex = order; mesh.setEnabled(false); mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = true; all.push(mesh); return mesh; };
  const mark = (name, glsl, { order = 3, blend = ADD, uniforms = [], heads = '' } = {}) => keep(kit.mark(name, 1, 1, glsl, { blend, uniforms, heads }), order);
  const copies = (first, n, name) => [first, ...Array.from({ length: n - 1 }, (_, i) => keep(first.clone(`${name}${i + 1}`), first.alphaIndex))];
  const lay1 = (mesh, x, y, z, w, d) => { mesh.position.set(x, y, z); mesh.scaling.set(w, 1, d); };

  const streams = copies(mark('sea:wind', WIND), 7, 'sea:wind');
  const gusts = copies(mark('sea:gust', GUST), 5, 'sea:gust');
  const floors = copies(mark('sea:fog floor', FLOOR, { blend: BLEND }), 5, 'sea:fog floor');
  const tracks = copies(mark('sea:track', TRACK), 4, 'sea:track');
  const spot = mark('sea:spot', SPOT, { order: 4, uniforms: ['uAlarm'], heads: 'uniform float uAlarm;' });
  const glass = mark('sea:glass', GLASS, { order: 2, blend: BLEND, uniforms: ['uBoat'], heads: 'uniform vec3 uBoat;' });
  const hoop = mark('sea:ring', RING, { order: 4, uniforms: ['uK', 'uCol'], heads: 'uniform float uK; uniform vec3 uCol;' });
  const isle = mark('sea:isle light', ISLE, { order: 3, uniforms: ['uK'], heads: 'uniform float uK;' });
  isle.material.setFloat('uK', 0);
  lay1(isle, 0, .2, (WATERS.glass.from - 110) / 2, 90, -110 - WATERS.glass.from);
  spot.material.setFloat('uAlarm', 0);
  glass.material.setVector3('uBoat', new B.Vector3(0, -1100, 0));
  hoop.material.setFloat('uK', 1);
  hoop.material.setVector3('uCol', new B.Vector3(1, .8, .5));
  lay1(glass, 0, .14, (WATERS.glass.from - 1304) / 2, 176, 1304 + WATERS.glass.from);

  // ---- the lanterns along both sides: they tell how fast you go, and where the water ends ----
  const marks = [];
  for (let z = -186, i = 0; z > WATERS.eye.to - 1; z -= 31, i++) for (const s of [-1, 1]) marks.push([s * (HALF + 4), z, i]);
  const lamps = kit.lights('sea:lanterns', marks.map(([x, z]) => [x, .9, z, 0, 0, 0, 0, 0]));
  const lantern = lin('#8FD8FF');
  lamps.mesh.setEnabled(false);

  // ---- the fog ----
  const puffGlass = material(stage, 'sea:puff', PUFF_VERTEX, PUFF, { attributes: ['position', 'q'], uniforms: ['view'], blend: BLEND });
  const banks = Array.from({ length: 5 }, (_, k) => {
    const rnd = dice(17 + k * 31), P = [], Q = [], I = [], N = 28;
    for (let i = 0; i < N; i++) {
      const a = i * 2.39996, d = Math.sqrt((i + .5) / N), size = 5 + rnd() * 4.5, at = [Math.cos(a) * d * .84, 1.2 + rnd() * rnd() * 7, Math.sin(a) * d * .84], seed = rnd();
      const o = P.length / 3;
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...at); Q.push(x, y, size, seed); }
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const mesh = new B.Mesh(`sea:fog${k}`, scene), data = new B.VertexData();
    Object.assign(data, { positions: P, indices: I });
    data.applyToMesh(mesh, true); // lay() spreads it to the size of its bank
    mesh.setVerticesData('q', new Float32Array(Q), false, 4);
    mesh.material = puffGlass;
    return { mesh: keep(mesh, 6), spread: P.slice() };
  });

  // ---- the eye: a ball of glass as big as a house, with lids, and the light it throws ----
  const eyeNode = new B.TransformNode('sea:eye', scene), ball = kit.build();
  ball.paint('#E9D5E6', '#FF9CC0', { glow: .5 });
  cap(ball, R, -Math.PI / 2, Math.PI / 2, 14, 36);
  for (let i = 0; i < 9; i++) { // thin veins from behind toward the iris
    const lon = i / 9 * TAU + .3, p = k => { const lat = -.1 + k * .2, w = lon + Math.sin(k * 2.1 + i) * .14; return [Math.cos(lat) * Math.cos(w) * R * 1.004, Math.cos(lat) * Math.sin(w) * R * 1.004, Math.sin(lat) * R * 1.004]; };
    ball.paint('#D9607A', '#D9607A', { glow: .5, power: 0 }).tube([0, 1, 2, 3].map(p), [.2, .15, .1, .02], 4);
  }
  const eyeball = ball.done('sea:eyeball', { parent: eyeNode, cast: false });
  const iris = kit.build();
  iris.push([0, 0, 0], [Math.PI / 2, 0, 0]); // its top is the way the eye looks
  iris.paint('#FF5C96', '#FFFFFF', { glow: .85, power: 0 }); cap(iris, R * 1.012, 1.0, Math.PI / 2, 5, 40);
  iris.paint('#B8246A', '#FFFFFF', { glow: .7, power: 0 }); cap(iris, R * 1.02, 1.19, Math.PI / 2, 3, 40);
  iris.paint('#FFC2DA', '#FFFFFF', { glow: 1.4, power: 0 }).tube(Array.from({ length: 41 }, (_, i) => { const w = i / 40 * TAU, k = Math.cos(1.0) * R * 1.02; return [Math.sin(w) * k, Math.sin(1.0) * R * 1.02, Math.cos(w) * k]; }), R * .018, 5);
  const black = iris.done('sea:iris', { parent: eyeNode, cast: false });
  const pupilNode = new B.TransformNode('sea:pupil', scene), pupil = kit.build();
  pupilNode.parent = eyeNode;
  pupil.push([0, 0, 0], [Math.PI / 2, 0, 0]);
  pupil.paint('#05030A', '#FF5C96', { power: 0 }); cap(pupil, R * 1.03, 1.34, Math.PI / 2, 4, 32);
  pupil.paint('#FFFFFF', '#FFFFFF', { glow: 2.4, power: 0 }).round(R * .12, -R * .14, R * .062, R * 1.03, R * 1.05, 14);
  const dot = pupil.done('sea:pupil dot', { parent: pupilNode, cast: false });
  const lid = (name, from, to, edge) => {
    const node = new B.TransformNode(name, scene), b = kit.build();
    node.parent = eyeNode;
    b.paint('#7A2450', '#FF9CC0', { glow: .28 });
    cap(b, R * 1.075, from, to, 6, 36);
    b.paint('#FF7FAE', '#FFFFFF', { glow: 1.2, power: 0 }).tube(Array.from({ length: 25 }, (_, i) => { const w = -2 + i / 24 * 4, k = Math.cos(edge) * R * 1.08; return [Math.sin(w) * k, Math.sin(edge) * R * 1.08, Math.cos(w) * k]; }), R * .024, 5);
    return { node, mesh: b.done(`${name} skin`, { parent: node, cast: false }) };
  };
  const top = lid('sea:lid up', .72, Math.PI / 2, .72), low = lid('sea:lid down', -Math.PI / 2, -.82, -.82);
  const eyeParts = [eyeball, black, dot, top.mesh, low.mesh];
  for (const mesh of eyeParts) mesh.setEnabled(false);
  const glint = kit.lights('sea:eye light', [[0, 0, 0, 0, 0, 0, 0, 0]]);
  glint.mesh.setEnabled(false);
  const coneGlass = material(stage, 'sea:cone', CONE_VERTEX, CONE, { attributes: ['position', 'normal'], uniforms: ['uAlarm'], blend: ADD });
  coneGlass.setFloat('uAlarm', 0);
  const cone = (() => {
    const P = [], N = [], I = [], S = 40;
    for (let i = 0; i < S; i++) {
      const a = i / S * TAU, b = (i + 1) / S * TAU, m = (a + b) / 2, o = P.length / 3;
      P.push(0, 0, 0, Math.cos(a), Math.sin(a), 1, Math.cos(b), Math.sin(b), 1);
      N.push(Math.cos(m), Math.sin(m), 0, Math.cos(a), Math.sin(a), 0, Math.cos(b), Math.sin(b), 0);
      I.push(o, o + 1, o + 2);
    }
    const mesh = new B.Mesh('sea:cone', scene), data = new B.VertexData();
    Object.assign(data, { positions: P, normals: N, indices: I });
    data.applyToMesh(mesh);
    mesh.material = coneGlass;
    return keep(mesh, 7);
  })();

  // ---- your wake and the spray at your bow ----
  const trail = [], wakeP = new Float32Array(WAKE * 6), wakeU = new Float32Array(WAKE * 4), wakeI = [];
  for (let i = 0; i < WAKE; i++) { wakeU.set([0, i / (WAKE - 1), 1, i / (WAKE - 1)], i * 4); if (i) wakeI.push(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i - 2, 2 * i + 1, 2 * i); }
  const wake = new B.Mesh('sea:wake', scene), data = new B.VertexData();
  Object.assign(data, { positions: wakeP, uvs: wakeU, indices: wakeI });
  data.applyToMesh(wake, true);
  wake.material = material(stage, 'sea:wake', WAKE_VERTEX, FOAM, { attributes: ['position', 'uv'], blend: ADD });
  keep(wake, 3);
  let since = 0;
  const drops = Array.from({ length: SPRAY }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, life: 0, r: .1 }));
  const spray = kit.lights('sea:spray', drops.map(() => [0, -9, 0, 0, 0, 0, 0, 0]));
  spray.mesh.setEnabled(false);
  const foam = lin('#CFF2FF');
  let drop = 0, due = 0;

  let course = null, hoopK = 1, blink = 3, shut = 0, look = null, lids = 0, shine = 0;
  const eyeAt = new B.Vector3(), aimAt = new B.Vector3();

  return {
    lay(c) {
      course = c;
      for (const mesh of [glass, ...eyeParts]) mesh.setEnabled(true);
      lamps.mesh.setEnabled(true);
      glint.mesh.setEnabled(true);
      spray.mesh.setEnabled(true);
      wake.setEnabled(true);
      streams.forEach((mesh, i) => {
        const s = c.streams[i];
        mesh.setEnabled(Boolean(s));
        if (s) lay1(mesh, s.x, .2, s.z - s.long / 2, s.half * 2.3, s.long);
      });
      c.gusts.forEach((g, i) => { gusts[i].setEnabled(true); lay1(gusts[i], g.x, .18, g.z, g.r * 2, g.r * 2); });
      c.fog.forEach((f, i) => {
        floors[i].setEnabled(true);
        lay1(floors[i], f.x, .24, f.z, f.r * 2.3, f.r * 2.3);
        const { mesh, spread } = banks[i], at = spread.map((v, k) => (k % 3 === 1 ? v : v * f.r));
        mesh.updateVerticesData(B.VertexBuffer.PositionKind, new Float32Array(at));
        mesh.position.set(f.x, 0, f.z);
        mesh.setEnabled(true);
      });
      c.lines.forEach((line, i) => { tracks[i].setEnabled(!c.eye.asleep); lay1(tracks[i], 0, .16, line.z, 2 * HALF + 4, 1.9); });
      eyeNode.position.set(c.eye.x, c.eye.y, c.eye.z);
      eyeAt.copyFrom(eyeNode.position);
    },
    ring(x, z, colour) {
      hoopK = 0;
      lay1(hoop, x, .3, z, 76, 76);
      hoop.material.setVector3('uCol', new B.Vector3(...lin(colour)));
      hoop.setEnabled(true);
    },
    update(dt, { t, boat, spot: light, alarm, water }) {
      if (!course) return;
      const fx = Math.sin(boat.heading), fz = -Math.cos(boat.heading), rx = -fz, rz = fx;
      if (hoopK < 1) {
        hoopK = Math.min(1, hoopK + dt / .9);
        hoop.material.setFloat('uK', 1 - (1 - hoopK) ** 2);
        if (hoopK >= 1) hoop.setEnabled(false);
      }
      marks.forEach(([x, z, i], k) => {
        const near = Math.abs(z - boat.z) < 260, up = .75 + .25 * Math.sin(t * 2 + i);
        lamps.set(k, x, .8 + .15 * Math.sin(t * 1.6 + i * 2), z, near ? .3 : .16, lantern[0] * up, lantern[1] * up, lantern[2] * up, 1);
      });
      glass.material.setVector3('uBoat', new B.Vector3(boat.x, boat.z, clamp(boat.speed / 9, 0, 1.2)));
      // on the glass the fog is behind you and gone, so nothing stands between you and the island
      const calmWater = water === 'glass';
      for (const mesh of floors) mesh.setEnabled(!calmWater);
      for (const bank of banks) bank.mesh.setEnabled(!calmWater);
      shine += ((calmWater ? 1 : 0) - shine) * (1 - Math.exp(-1.5 * dt));
      isle.setEnabled(shine > .02);
      isle.material.setFloat('uK', shine);

      // the eye looks at its own light on the water; asleep, at the sky. It blinks
      if (course.eye.asleep) aimAt.set(course.eye.x + 20 * Math.sin(t * .2), course.eye.y + 90, course.eye.z + 40);
      else if (light) aimAt.set(light.x, 0, light.z);
      else aimAt.set(boat.x, 0, boat.z);
      look ??= aimAt.clone();
      B.Vector3.LerpToRef(look, aimAt, 1 - Math.exp(-(course.eye.asleep ? 1.5 : 7) * dt), look);
      const dx = look.x - eyeAt.x, dy = look.y - eyeAt.y, dz = look.z - eyeAt.z;
      const yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, Math.hypot(dx, dz));
      eyeNode.rotation.set(pitch, yaw, 0);
      if ((blink -= dt) < 0) { blink = 2.6 + 3.5 * Math.abs(Math.sin(t * 7.13)); shut = .2; }
      shut = Math.max(0, shut - dt);
      const wink = shut > 0 ? Math.sin(Math.PI * (1 - shut / .2)) : 0, rest = course.eye.asleep ? .5 : -alarm * .14;
      lids += ((course.eye.asleep ? 1 : 0) - lids) * (1 - Math.exp(-2 * dt));
      top.node.rotation.x = rest + wink * .95;
      low.node.rotation.x = -(rest * .6 + wink * .75);
      const small = 1 - .35 * alarm;
      pupilNode.scaling.set(small, small, 1 + (1 - small) * .02);
      const len = Math.hypot(dx, dy, dz) || 1, front = R * 1.1;
      const g = lin('#FF3346'), w = lin('#FFD0E4');
      glint.set(0, eyeAt.x + dx / len * front, eyeAt.y + dy / len * front, eyeAt.z + dz / len * front, course.eye.asleep ? 0 : R * (.075 + alarm * .13),
        w[0] + (g[0] - w[0]) * alarm, w[1] + (g[1] - w[1]) * alarm, w[2] + (g[2] - w[2]) * alarm, 1);

      const on = Boolean(light) && !course.eye.asleep && water !== 'glass'; // the glass is past its reach
      spot.setEnabled(on);
      cone.setEnabled(on);
      if (on) {
        lay1(spot, light.x, .34, light.z, light.r * 2, light.r * 2);
        const sx = eyeAt.x + dx / len * R, sy = eyeAt.y + dy / len * R, sz = eyeAt.z + dz / len * R;
        const ex = light.x - sx, ey = .3 - sy, ez = light.z - sz, far = Math.hypot(ex, ey, ez);
        cone.position.set(sx, sy, sz);
        cone.rotation.set(-Math.atan2(ey, Math.hypot(ex, ez)), Math.atan2(ex, ez), 0);
        cone.scaling.set(light.r * .96, light.r * .96, far);
        spot.material.setFloat('uAlarm', alarm);
        coneGlass.setFloat('uAlarm', alarm);
      }

      // the wake: where your stern has been
      const sx = boat.x - fx * BOAT.b * .9, sz = boat.z - fz * BOAT.b * .9;
      if (trail.length && Math.hypot(sx - trail[0].x, sz - trail[0].z) > 9) trail.length = 0; // you were carried back
      if ((since += dt) >= EVERY || !trail.length) {
        since = 0;
        trail.unshift({ x: sx, z: sz, rx, rz, v: clamp(boat.speed / 9, 0, 1.6) });
        if (trail.length > WAKE) trail.length = WAKE;
      }
      for (let i = 0; i < WAKE; i++) {
        const p = i ? trail[Math.min(i, trail.length - 1)] : { x: sx, z: sz, rx, rz, v: clamp(boat.speed / 9, 0, 1.6) };
        const age = i / (WAKE - 1), wide = (.9 + age * 6.5) * Math.min(1, p.v + .15), y = .12;
        wakeP.set([p.x - p.rx * wide, y, p.z - p.rz * wide, p.x + p.rx * wide, y, p.z + p.rz * wide], i * 6);
      }
      wake.updateVerticesData(B.VertexBuffer.PositionKind, wakeP);
      wake.setEnabled(boat.speed > .8);

      // spray flies off the bow when you go fast
      due += dt * Math.max(0, boat.speed - 6.5) * 9;
      const bx = boat.x + fx * BOAT.b * .95, bz = boat.z + fz * BOAT.b * .95;
      while (due >= 1) {
        due -= 1;
        const d = drops[drop++ % SPRAY], side = drop % 2 ? 1 : -1, out = 1 + Math.random() * 3;
        Object.assign(d, { x: bx + rx * side * .4, y: .5 + Math.random() * .4, z: bz + rz * side * .4, vx: rx * side * out + fx * boat.speed * .55, vy: 1.5 + Math.random() * 3.2, vz: rz * side * out + fz * boat.speed * .55, life: .45 + Math.random() * .35, r: .05 + Math.random() * .08 });
      }
      drops.forEach((d, i) => {
        if (d.life > 0) {
          d.life -= dt; d.vy -= 11 * dt;
          d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        }
        const k = d.life > 0 && d.y > 0 ? Math.min(1, d.life * 4) : 0;
        spray.set(i, d.x, d.y, d.z, d.r * k, foam[0], foam[1], foam[2], .5);
      });
    },
  };
}
