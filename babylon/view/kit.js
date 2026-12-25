// Things of glass (docs/plan-babylon-digital.md, 2.2). Metres, y up, +z is the front. One vertex layout and one shader for
// all of them: a face knows its own size in metres, so its lit rim is drawn in the shader, thin and sharp at any distance,
// and light bleeds from it into the sheet.
//
//   const kit = await loadKit(stage);
//   const b = kit.build();
//   b.paint(body, rim, { glow, power, k, ek })      // for what comes next: the dark body ('#hex'), its lit edge. glow: how
//                                                   // much of its own colour it gives off; power: of the rim; k, ek: tone
//   b.at(x, y, z, turn).box(…).sheet(…).round(…).tube(…).quad(…);  b.here()   // at: set down and turned about y
//   b.push([x, y, z], [rx, ry, rz], size);  b.pop() // any turn (as a mesh's rotation) and size, for what leans; nests
//   b.count()                                       // vertices so far: to move a part of an updatable mesh later
//   b.done(name, { parent, cast = true, more, updatable })  // → the mesh, one draw call. It moves with parent. cast: it
//       // throws a shadow into the one map, which is drawn once: nothing that moves or goes may. more: GLSL of your own,
//       // run in the fragment shader before the light is added (may change body, own, n); or { heads, body, uniforms,
//       // samplers, blend }. Each different `more` is a new shader
//   kit.picture(name, quads, texture, { glass, level, blend, parent })   // screens and letters, with sign() of text.js
//       // quads: [{ p: [4 points], n: [x, y, z], uv }], corners bottom left, bottom right, top right, top left
//   kit.lights(name, [[x, y, z, r, red, green, blue, halo], …], { parent })   // small lights that face you (linear
//       // colours, r: half size in m) → { mesh, set(i, x, y, z, r, red, green, blue, halo), count(n) }
//   kit.mark(name, w, h, glsl, { heads, uniforms, samplers, blend, parent })  // a flat quad on the ground (w along x, h
//       // along z) with its own shader: glsl is the body of main(); vU 0..1 (v = 1 at -z), vM m from the middle, vP world
import { lin, material } from './shade.js';

const add3 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };

// a number in 16 bits, as the card reads a half float
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
const half = v => {
  f32[0] = v;
  const x = u32[0], sign = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112;
  return e <= 0 ? sign : sign | Math.min(0x7bff, ((e << 10) | ((x >>> 13) & 1023)) + ((x >>> 12) & 1));
};
// the card holds a vertex of a thing that never changes in 40 bytes instead of 72: its normal in four bytes, its colours
// and the measures of its face as half floats. The card reads them as floats again, so the shaders know no difference
function pack(B, engine, mesh, N, sets) {
  const n = N.length / 3, normals = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) normals[i * 4 + k] = Math.round(N[i * 3 + k] * 127);
  const set = (kind, data, type, size, normalized) => mesh.setVerticesBuffer(new B.VertexBuffer(engine, data, kind, false, false, 4, false, 0, size, type, normalized));
  set('normal', normals, B.VertexBuffer.BYTE, 3, true);
  for (const [kind, values] of sets) set(kind, Uint16Array.from(values, half), B.VertexBuffer.HALF_FLOAT, 4, false);
}

export const THING_VERTEX = `precision highp float; attribute vec3 position, normal; attribute vec4 c, e, q; uniform mat4 world, viewProjection; varying vec3 vP, vN; varying vec4 vC, vE, vQ;
void main(){ vec4 p=world*vec4(position,1.); vP=p.xyz; vN=mat3(world)*normal; vC=c; vE=e; vQ=q; gl_Position=viewProjection*p; }`;
// extra: GLSL that may change `body`, `own` (light it gives off) and `n` before the light is added
export const thingShader = (extra = '', heads = '') => `
varying vec3 vP, vN; varying vec4 vC, vE, vQ; ${heads}
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN); if(dot(n,V)>0.) n=-n;
  vec3 body=vC.rgb, own=body*vC.a; vec2 ee=vQ.zw-abs(vQ.xy); float d=min(ee.x,ee.y), px=max(fwidth(d),.0015);
  d=max(d,0.); float line=(1.-smoothstep(.022,.022+1.3*px,d))*min(1.,.09/px), into=exp(-max(d,0.)/.4);
  if(vQ.z<=0.&&vQ.w>0.){ line=mix(.42,1.05,max(1.-vQ.y*vQ.y,0.)); into=.6; }
  ${extra}
  float sh=shadowAt(vP,n), low=exp(-max(vP.y-4.,0.)/7.);
  vec3 c=body*(uSunCol*max(dot(n,uSunAt),0.)*sh+amb(n)+poolsAt(vP.xz+n.xz*2.)*2.2*low);
  c+=(vE.rgb*.5+body)*uSunCol*max(dot(-n,uSunAt),0.)*.10; // light through it
  c+=own+vE.rgb*vE.a*(line*.80+into*.17);
  vec3 R=reflect(V,n); float F=.045+.9*pow(1.-max(dot(-V,n),0.),5.);
  c=mix(c,skyAt(vec3(R.x,abs(R.y)*.9+.02,R.z)),F*.85)+windowIn(vP,R,vec2(.04,.09))*F;
  vec3 H=normalize(uSunAt-V); c+=uSunCol*pow(max(dot(n,H),0.),260.)*.30*sh;
  c+=body*GOLD*pool(vP,7.)*2.+GOLD*rings(vP.xz)*.12*exp(-max(vP.y-uMe.y,0.));
  gl_FragColor=vec4(haze(c,V,dist),1.);
}`;

const PICTURE_VERTEX = `precision highp float; attribute vec3 position, normal; attribute vec2 uv; uniform mat4 world, viewProjection; varying vec3 vP, vN; varying vec2 vU;
void main(){ vec4 p=world*vec4(position,1.); vP=p.xyz; vN=mat3(world)*normal; vU=uv; gl_Position=viewProjection*p; }`;
const pictureShader = (glass, sheer) => `
varying vec3 vP, vN; varying vec2 vU; uniform sampler2D uPic; uniform float uGain;
void main(){ vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN); vec4 t=texture2D(uPic,vU); vec3 c=pow(t.rgb,vec3(2.2))*uGain;
  ${glass ? `vec2 q=abs(vU-.5); c*=1.-.35*smoothstep(.3,.72,length(q*vec2(1.,1.1))); c*=.94+.06*sin(vU.y*620.*3.14159)*(1.-smoothstep(.2,.7,fwidth(vU.y*620.)));
  vec3 R=reflect(V,n); float F=.05+.9*pow(1.-max(dot(-V,n),0.),5.); c=mix(c,skyAt(vec3(R.x,abs(R.y),R.z)),F*.6);` : ''}
  gl_FragColor=vec4(haze(c,V,dist*.45),${sheer ? 't.a' : '1.'}); }`;

const LIGHT_VERTEX = `precision highp float; attribute vec3 position; attribute vec4 i0, i1; uniform mat4 world, viewProjection, view; uniform highp vec3 uEye; uniform highp float uLevel; varying vec2 vO; varying vec4 vT; varying float vK; varying vec3 vP;
void main(){ vec3 at=(world*vec4(i0.xyz,1.)).xyz; float far=distance(uEye,at), px=far*.00103, r=max(i0.w,px*.9);
  if(i0.w<=0.||(uLevel>2.5&&far>60.)){ gl_Position=vec4(0.,0.,-2.,1.); return; }
  vec3 right=vec3(view[0][0],view[1][0],view[2][0]), up=vec3(view[0][1],view[1][1],view[2][1]);
  vO=position.xy*5.; vT=i1; vK=min(1.,pow(i0.w/r,1.4)); vP=at+(right*position.x+up*position.y)*r*5.; gl_Position=viewProjection*vec4(vP,1.); gl_Position.z-=.0006*gl_Position.w; }`;
const LIGHT_SHADER = `
varying vec2 vO; varying vec4 vT; varying float vK; varying vec3 vP;
void main(){ float d=length(vO), core=1.-smoothstep(.62,1.05,d), halo=exp(-d*d*.32)*(1.-smoothstep(3.5,5.,d))*vT.a; float far=distance(vP,uEye), k=vK*mix(1.,.55,1.-exp(-far/300.));
  vec3 c=mix(vT.rgb,vec3(1.),.35)*1.9*core+vT.rgb*halo*.34; gl_FragColor=vec4(c*k,core*k); }`;

// ---------------------------------------------------------------------------------------------------- the builder
function builder(stage, glass) {
  const B = globalThis.BABYLON;
  const P = [], N = [], C = [], E = [], Q = [], I = [];
  let body = lin('#0D2038'), glow = 0, edge = lin('#8FF5E1'), power = 1;
  let place = null;                              // at(): [x, y, z, turn about y]
  let top = null, normals = null, size = 1;      // push(): a frame of its own, its matrix for normals, its size for rims
  const stack = [], spot = new B.Vector3(), way = new B.Vector3();
  const at = p => { if (!place) return p; const [x, y, z, a] = place, c = Math.cos(a), s = Math.sin(a); return [x + p[0] * c + p[2] * s, y + p[1], z - p[0] * s + p[2] * c]; };
  const turn = n => { if (!place) return n; const c = Math.cos(place[3]), s = Math.sin(place[3]); return [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c]; };
  const vert = (p, n, q, shade = 1) => {
    let [x, y, z] = at(p), [a, b, c] = turn(n);
    if (top) {
      B.Vector3.TransformCoordinatesFromFloatsToRef(x, y, z, top, spot);
      B.Vector3.TransformNormalFromFloatsToRef(a, b, c, normals, way);
      way.normalize();
      [x, y, z, a, b, c] = [spot.x, spot.y, spot.z, way.x, way.y, way.z];
    }
    P.push(x, y, z); N.push(a, b, c); C.push(body[0] * shade, body[1] * shade, body[2] * shade, glow); E.push(edge[0], edge[1], edge[2], power);
    Q.push(q[0] * size, q[1] * size, q[2] * size, q[3] * size);
    return P.length / 3 - 1;
  };
  const b = {
    // hex colours, or linear [r, g, b]
    paint(face, rim = face, { glow: g = 0, power: p = 1, k = 1, ek = 1 } = {}) {
      const linear = c => (Array.isArray(c) ? c : lin(c));
      body = linear(face).map(v => v * k); edge = linear(rim).map(v => v * ek); glow = g; power = p;
      return b;
    },
    at(x, y, z, ry = 0) { place = [x, y, z, ry]; return b; },
    here() { place = null; return b; },
    push([x, y, z], [rx, ry, rz] = [0, 0, 0], s = 1) {
      const S = Array.isArray(s) ? s : [s, s, s];
      const set = place ? B.Matrix.RotationY(place[3]).multiply(B.Matrix.Translation(place[0], place[1], place[2])) : B.Matrix.Identity();
      const mine = B.Matrix.Scaling(S[0], S[1], S[2]).multiply(B.Matrix.RotationYawPitchRoll(ry, rx, rz)).multiply(B.Matrix.Translation(x, y, z));
      stack.push([top, size, place]);
      top = mine.multiply(top ? set.multiply(top) : set);
      size *= Math.cbrt(Math.abs(S[0] * S[1] * S[2]));
      normals = B.Matrix.Transpose(B.Matrix.Invert(top));
      place = null;
      return b;
    },
    pop() {
      [top, size, place] = stack.pop();
      normals = top && B.Matrix.Transpose(B.Matrix.Invert(top));
      return b;
    },
    count: () => P.length / 3,
    // a flat face: four corners round it. rim false: no lit rim. shades: how dark each corner is painted
    quad(a, b2, c, d, { rim = true, n = null, shades = [1, 1, 1, 1], full = false, q: own = null } = {}) {
      const w = Math.hypot(...add3(b2, a, -1)), h = Math.hypot(...add3(d, a, -1)), nn = n ?? unit(cross(add3(b2, a, -1), add3(d, a, -1)));
      const q = own ? own : full ? [[0, -1, 0, 1], [0, -1, 0, 1], [0, 1, 0, 1], [0, 1, 0, 1]] : rim ? [[-w / 2, -h / 2, w / 2, h / 2], [w / 2, -h / 2, w / 2, h / 2], [w / 2, h / 2, w / 2, h / 2], [-w / 2, h / 2, w / 2, h / 2]] : Array(4).fill([0, 0, 99, 99]);
      const i = [a, b2, c, d].map((p, k) => vert(p, Array.isArray(nn[0]) ? nn[k] : nn, q[k], shades[k]));
      I.push(i[0], i[1], i[2], i[0], i[2], i[3]);
      return b;
    },
    // a box with cut edges that hold the light. foot: how dark its lower corners are painted. taper: the top is this much
    // smaller. skip: faces left out, of 'NSEWD'
    box(x, y, z, w, h, d, { bevel = .04, foot = .6, taper = 0, rim = true, skip = '' } = {}) {
      const X = w / 2, Y = h / 2, Z = d / 2, v = Math.min(bevel, X * .5, Y * .5, Z * .5), s = sy => (sy > 0 ? taper : 0);
      const px = (sx, sy, sz) => [x + sx * (X - s(sy)), y + sy * (Y - v), z + sz * (Z - v - s(sy))], py = (sx, sy, sz) => [x + sx * (X - v - s(sy)), y + sy * Y, z + sz * (Z - v - s(sy))], pz = (sx, sy, sz) => [x + sx * (X - v - s(sy)), y + sy * (Y - v), z + sz * (Z - s(sy))];
      const up = [foot, foot, 1, 1];
      for (const k of [-1, 1]) {
        if (!skip.includes(k > 0 ? 'E' : 'W')) b.quad(px(k, -1, k), px(k, -1, -k), px(k, 1, -k), px(k, 1, k), { n: [k, 0, 0], shades: up, rim });
        if (!skip.includes(k > 0 ? 'S' : 'N')) b.quad(pz(-k, -1, k), pz(k, -1, k), pz(k, 1, k), pz(-k, 1, k), { n: [0, 0, k], shades: up, rim });
      }
      b.quad(py(-1, 1, 1), py(1, 1, 1), py(1, 1, -1), py(-1, 1, -1), { n: [0, 1, 0], rim });
      if (skip.includes('D') === false && foot !== .6) b.quad(py(-1, -1, -1), py(1, -1, -1), py(1, -1, 1), py(-1, -1, 1), { n: [0, -1, 0], shades: [foot, foot, foot, foot], rim });
      if (!v || !rim) return b;
      const r = Math.SQRT1_2;
      for (const k of [-1, 1]) {
        b.quad(pz(-1, 1, k), pz(1, 1, k), py(1, 1, k), py(-1, 1, k), { n: [0, r, r * k], full: true });
        b.quad(px(k, 1, -1), px(k, 1, 1), py(k, 1, 1), py(k, 1, -1), { n: [r * k, r, 0], full: true });
        for (const m of [-1, 1]) { b.quad(px(k, 1, m), px(k, -1, m), pz(k, -1, m), pz(k, 1, m), { n: [r * k, 0, r * m], q: [[0, -1, 0, 1], [0, -1, 0, 1], [0, 1, 0, 1], [0, 1, 0, 1]] }); b.quad(px(k, 1, m), pz(k, 1, m), py(k, 1, m), py(k, 1, m), { n: [.577 * k, .577, .577 * m], q: Array(4).fill([0, 0, 0, 1]) }); }
      }
      return b;
    },
    // a sheet of glass with any outline (points [x, z] round it), from y0 to y1
    sheet(points, y0, y1, { bevel = .06, foot = .6, bottom = false } = {}) {
      const n = points.length, mid = points.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]);
      const inner = points.map((p, i) => { const a = points[(i + n - 1) % n], c = points[(i + 1) % n], t = [c[0] - a[0], c[1] - a[1]], l = Math.hypot(...t) || 1; let o = [t[1] / l, -t[0] / l]; if (o[0] * (p[0] - mid[0]) + o[1] * (p[1] - mid[1]) < 0) o = [-o[0], -o[1]]; return { o, p: [p[0] - o[0] * bevel, p[1] - o[1] * bevel] }; });
      const far = points.map(p => Math.hypot(p[0] - mid[0], p[1] - mid[1])), least = Math.min(...far);
      const c = vert([mid[0], y1, mid[1]], [0, 1, 0], [0, 0, least, 99]), ring = inner.map(v => vert([v.p[0], y1, v.p[1]], [0, 1, 0], [least, 0, least, 99]));
      for (let i = 0; i < n; i++) I.push(c, ring[i], ring[(i + 1) % n]);
      if (bottom) { const c2 = vert([mid[0], y0, mid[1]], [0, -1, 0], [0, 0, least, 99], foot), r2 = points.map(p => vert([p[0], y0, p[1]], [0, -1, 0], [least, 0, least, 99], foot)); for (let i = 0; i < n; i++) I.push(c2, r2[i], r2[(i + 1) % n]); }
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, a = points[i], e = points[j], na = [inner[i].o[0], 0, inner[i].o[1]], nb = [inner[j].o[0], 0, inner[j].o[1]], h = y1 - y0 - bevel, k = Math.SQRT1_2;
        const v = [vert([a[0], y0, a[1]], na, [0, -h / 2, 99, h / 2], foot), vert([e[0], y0, e[1]], nb, [0, -h / 2, 99, h / 2], foot), vert([e[0], y1 - bevel, e[1]], nb, [0, h / 2, 99, h / 2]), vert([a[0], y1 - bevel, a[1]], na, [0, h / 2, 99, h / 2])];
        I.push(v[0], v[1], v[2], v[0], v[2], v[3]);
        b.quad([a[0], y1 - bevel, a[1]], [e[0], y1 - bevel, e[1]], [inner[j].p[0], y1, inner[j].p[1]], [inner[i].p[0], y1, inner[i].p[1]], { n: [[na[0] * k, k, na[2] * k], [nb[0] * k, k, nb[2] * k], [nb[0] * k, k, nb[2] * k], [na[0] * k, k, na[2] * k]], full: true });
      }
      return b;
    },
    round(x, z, r, y0, y1, n = 24, opts) { return b.sheet(Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * r, z + Math.sin(i / n * Math.PI * 2) * r]), y0, y1, opts); },
    // a tube through points; radius: one number, or one for each point
    tube(points, radius, sides = 8) {
      const rings = points.map((p, i) => {
        const a = points[Math.max(0, i - 1)], c = points[Math.min(points.length - 1, i + 1)], t = unit(add3(c, a, -1)), s = unit(cross(t, Math.abs(t[1]) > .95 ? [1, 0, 0] : [0, 1, 0])), u = cross(s, t), r = Array.isArray(radius) ? radius[i] : radius;
        return Array.from({ length: sides + 1 }, (_, k) => { const g = k / sides * Math.PI * 2, n = add3([s[0] * Math.cos(g), s[1] * Math.cos(g), s[2] * Math.cos(g)], u, Math.sin(g)); return vert(add3(p, n, r), n, [0, 0, 99, 99]); });
      });
      for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) I.push(rings[i - 1][k], rings[i - 1][k + 1], rings[i][k + 1], rings[i - 1][k], rings[i][k + 1], rings[i][k]);
      return b;
    },
    done(name, { parent = null, cast = true, more = null, updatable = false } = {}) {
      const mesh = new B.Mesh(name, stage.scene), data = new B.VertexData(), n = P.length / 3;
      Object.assign(data, { positions: new Float32Array(P), indices: n <= 65535 ? new Uint16Array(I) : new Uint32Array(I) });
      if (updatable) data.normals = new Float32Array(N);
      data.applyToMesh(mesh, updatable);
      if (updatable) { // what may move or change colour later stays in floats
        mesh.setVerticesData('c', new Float32Array(C), updatable, 4);
        mesh.setVerticesData('e', new Float32Array(E), updatable, 4);
        mesh.setVerticesData('q', new Float32Array(Q), updatable, 4);
      } else pack(B, stage.engine, mesh, N, [['c', C], ['e', E], ['q', Q]]);
      mesh.material = glass(more);
      mesh.isPickable = false;
      if (parent) mesh.parent = parent;
      if (cast) stage.cast(mesh);
      return mesh;
    },
  };
  return b;
}

// ---------------------------------------------------------------------------------------------------- the kit
export async function loadKit(stage, onShare = () => {}) {
  const B = globalThis.BABYLON;
  const shaders = new Map(); // `more` → the material of things with it
  function glass(more) {
    const extra = typeof more === 'string' ? { body: more } : more ?? {};
    const key = JSON.stringify(extra);
    let m = shaders.get(key);
    if (!m) {
      const name = shaders.size ? `things+${shaders.size}` : 'things';
      m = material(stage, name, THING_VERTEX, thingShader(extra.body, extra.heads), { attributes: ['position', 'normal', 'c', 'e', 'q'], uniforms: extra.uniforms, samplers: extra.samplers, blend: extra.blend ?? null });
      shaders.set(key, m);
    }
    return m;
  }
  glass(null);

  let lightGlass = null;
  function lights(name, list, { parent = null } = {}) {
    const mesh = new B.Mesh(name, stage.scene), data = new B.VertexData(), n = list.length;
    Object.assign(data, { positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], indices: [0, 1, 2, 0, 2, 3] });
    data.applyToMesh(mesh);
    const flat = new Float32Array(Math.max(1, n) * 8);
    list.forEach((one, i) => flat.set(one, i * 8));
    const buffer = new B.Buffer(stage.engine, flat, true, 8, false, true);
    mesh.setVerticesBuffer(buffer.createVertexBuffer('i0', 0, 4, 8, true));
    mesh.setVerticesBuffer(buffer.createVertexBuffer('i1', 4, 4, 8, true));
    mesh.forcedInstanceCount = n;
    mesh.alwaysSelectAsActiveMesh = mesh.doNotSyncBoundingInfo = true;
    mesh.isPickable = false;
    lightGlass ??= material(stage, 'lights', LIGHT_VERTEX, LIGHT_SHADER, { attributes: ['position', 'i0', 'i1'], uniforms: ['view'], blend: B.Constants.ALPHA_PREMULTIPLIED });
    mesh.material = lightGlass;
    if (parent) mesh.parent = parent;
    if (!n) mesh.setEnabled(false);
    let dirty = false;
    mesh.onBeforeRenderObservable.add(() => {
      if (!dirty) return;
      buffer.update(flat);
      dirty = false;
    });
    return {
      mesh,
      set(i, ...values) { flat.set(values, i * 8); dirty = true; },
      count(k) { mesh.forcedInstanceCount = Math.max(0, Math.min(n, k)); mesh.setEnabled(k > 0); },
    };
  }

  function picture(name, quads, texture, { glass: shiny = true, level = 1.2, blend = null, parent = null } = {}) {
    const P = [], N = [], U = [], I = [];
    for (const { p, uv = [[0, 0], [1, 0], [1, 1], [0, 1]], n = [0, 0, 1] } of quads) {
      const o = P.length / 3;
      p.forEach((v, i) => { P.push(...v); N.push(...n); U.push(...uv[i]); });
      I.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const mesh = new B.Mesh(name, stage.scene), data = new B.VertexData();
    Object.assign(data, { positions: P, normals: N, uvs: U, indices: I });
    data.applyToMesh(mesh);
    const m = material(stage, name, PICTURE_VERTEX, pictureShader(shiny, blend !== null), { attributes: ['position', 'normal', 'uv'], samplers: ['uPic'], uniforms: ['uGain'], blend });
    m.setTexture('uPic', texture);
    m.setFloat('uGain', level);
    mesh.material = m;
    mesh.isPickable = false;
    if (parent) mesh.parent = parent;
    return mesh;
  }

  function mark(name, w, h, glsl, { heads = '', uniforms = [], samplers = [], blend = B.Constants.ALPHA_COMBINE, parent = null } = {}) {
    const x = w / 2, z = h / 2, mesh = new B.Mesh(name, stage.scene), data = new B.VertexData();
    Object.assign(data, { positions: [-x, 0, z, x, 0, z, x, 0, -z, -x, 0, -z], uvs: [0, 0, 1, 0, 1, 1, 0, 1], indices: [0, 1, 2, 0, 2, 3] });
    data.applyToMesh(mesh);
    mesh.material = material(stage, name, `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 world, viewProjection; varying vec2 vU, vM; varying vec3 vP;
      void main(){ vec4 p=world*vec4(position,1.); vP=p.xyz; vU=uv; vM=position.xz; gl_Position=viewProjection*p; }`,
    `${heads}\nvarying vec2 vU, vM; varying vec3 vP;\nvoid main(){ ${glsl} }`, { attributes: ['position', 'uv'], uniforms, samplers, blend });
    mesh.isPickable = false;
    if (parent) mesh.parent = parent;
    return mesh;
  }

  onShare(1);
  return { build: () => builder(stage, glass), picture, lights, mark };
}
