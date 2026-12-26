// The giant on the bench (architecture.md, section 6; art direction, 8): you, 70 m high, a flat picture that turns to you,
// with a body of dark glass so that it stands out against the Door's light, and dashes that crawl round it: not yet. A part
// that is made fills it, gold line and violet glass; the eye is a ring of gold. Its outline is made at load from the robot's
// own (assets/chr_you.glb), so a new robot changes it too. On the first ping it comes up from the feet, and at 7.5 s its
// eye fills. A part that a maker gave you has that maker's own piece in its outline, as on your body (M3). DRESS's file.
//   createGiant(stage, kit) → { update(you, dt), set(parts) }   parts: { eye, legs, arms, heart, voice }, truthy = made
//                             (read from you.parts too, so nobody has to call it); hat: once HAT is met, it wears one
import { material } from '../../view/shade.js';
import { loadBox, instance, bodyMaterial } from '../../view/digital.js';
import { BENCH } from '../places/bench.js';
import { heightAt } from '../land.js';

const HIGH = 70, TALL = 2.09;          // m here; the robot's own height in its file
const W = 64, H = 80, K = 5, LOW = 4; // the quad (m), texels per metre, how far the feet stand above its bottom
const PARTS = [7, 2, 3, 1];           // the field's four: head, arms, chest, legs (the part's number is in uv.y)
// a maker's piece over a part, by its number in the file (as cast/worn.js has them), and the field it goes into
const PIECES = { arms: [1, { wardens: 21, socks: 22 }], heart: [2, { strays: 31, wardens: 32 }], legs: [3, { socks: 11, strays: 12 }] };
const HAT_AT = 2.05;                  // where the brim of prop_hat sits in the robot's file: its head node + on_head
const TAG = [.552, -.819];            // the way the hat's price tag looks (its file): it is turned to you

// the signed distance to a part's outline, in metres: Felzenszwalb's transform, columns then rows
function distances(mask, w, h) {
  const far = 1e12, most = Math.max(w, h), f = new Float64Array(most), d = new Float64Array(most), v = new Int32Array(most), z = new Float64Array(most + 1);
  function line(n) {
    let k = 0;
    v[0] = 0; z[0] = -far; z[1] = far;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]); }
      v[++k] = q; z[k] = s; z[k + 1] = far;
    }
    for (let q = 0, at = 0; q < n; q++) { while (z[at + 1] < q) at++; d[q] = (q - v[at]) ** 2 + f[v[at]]; }
  }
  const to = want => {
    const g = Float64Array.from(mask, m => (m === want ? 0 : far));
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; line(h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; line(w); for (let x = 0; x < w; x++) g[y * w + x] = d[x]; }
    return g;
  };
  const inward = to(0), outward = to(1);
  return Float32Array.from(mask, (m, i) => (m ? .5 - Math.sqrt(inward[i]) : Math.sqrt(outward[i]) - .5) / K);
}

// the field made rounder, so that the small notches of the drawing do not break the dashes up, and fatter by `grow` m, so
// that a thin limb still reads from 600 m
function soften(field, w, h, r, grow) {
  const pass = (from, step, n, lines, over) => {
    const out = new Float32Array(from.length);
    for (let l = 0; l < lines; l++) {
      const at = i => from[l * over + Math.max(0, Math.min(n - 1, i)) * step];
      let sum = 0;
      for (let i = -r; i <= r; i++) sum += at(i);
      for (let i = 0; i < n; i++) { out[l * over + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
    }
    return out;
  };
  const smooth = pass(pass(field, 1, w, h, w), w, h, w, 1);
  return smooth.map(v => v - grow);
}

// the robot seen from the front: one field a part, and where its eye, its heart and its voice sit
function drawing(box) {
  const w = W * K, h = H * K, S = HIGH / TALL, canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true }), bounds = new Map(), tris = new Map();
  for (const mesh of box.meshes) {
    if (!mesh.getTotalVertices()) continue;
    const p = mesh.getVerticesData('position'), uv = mesh.getVerticesData('uv'), ind = mesh.getIndices();
    for (let t = 0; t < ind.length; t += 3) {
      const part = Math.floor(1.5 - uv[ind[t] * 2 + 1]), points = [0, 1, 2].map(k => [p[ind[t + k] * 3] * S, p[ind[t + k] * 3 + 1] * S]);
      if (!tris.has(part)) { tris.set(part, []); bounds.set(part, [1e9, 1e9, -1e9, -1e9]); }
      tris.get(part).push(points);
      const b = bounds.get(part);
      for (const [x, y] of points) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
    }
  }
  const at = ([x, y]) => [(x + W / 2) * K, (H - LOW - y) * K];
  const field = (part, margin) => { // one part's soft outline; a maker's piece only near itself (margin, m): quick to make
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 1.2;
    g.beginPath();
    for (const [a, b, c] of tris.get(part) ?? []) {
      const turned = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0; // all one way round, or they cancel
      g.moveTo(...at(a)); g.lineTo(...at(turned ? c : b)); g.lineTo(...at(turned ? b : c)); g.closePath();
    }
    g.fill(); g.stroke();
    let x0 = 0, y0 = 0, x1 = w, y1 = h;
    if (margin) {
      const [a, b, c, d] = bounds.get(part);
      x0 = Math.max(0, Math.floor((a - margin + W / 2) * K)); x1 = Math.min(w, Math.ceil((c + margin + W / 2) * K));
      y0 = Math.max(0, Math.floor((H - LOW - d - margin) * K)); y1 = Math.min(h, Math.ceil((H - LOW - b + margin) * K));
    }
    const wide = x1 - x0, high = y1 - y0, image = g.getImageData(x0, y0, wide, high).data, mask = new Uint8Array(wide * high);
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) mask[(high - 1 - y) * wide + x] = image[(y * wide + x) * 4] > 127 ? 1 : 0; // row 0 is the bottom
    const soft = soften(distances(mask, wide, high), wide, high, 3, .55);
    if (!margin) return soft;
    const all = new Float32Array(w * h).fill(99);
    for (let y = 0; y < high; y++) all.set(soft.subarray(y * wide, (y + 1) * wide), (h - y1 + y) * w + x0);
    return all;
  };
  const fields = PARTS.map(part => field(part)), pieces = new Map();
  // a piece's outline, made when it is first worn
  const piece = id => (tris.has(id) ? pieces.get(id) ?? pieces.set(id, field(id, 8)).get(id) : null);
  const mid = (part, or) => { const b = bounds.get(part); return b ? { y: (b[1] + b[3]) / 2, r: (b[2] - b[0]) / 2, high: b[3] - b[1] } : or; };
  const eye = mid(6, { y: 61.5, r: 5.4 }), chest = mid(3, { y: 44, high: 20 }), voice = mid(4, { y: 51, r: 2 });
  return { fields, piece, eye: [eye.y, eye.r * .87, eye.r * .13], heart: [chest.y + chest.high * .06, 3.7], voice: [voice.y + 1.4, voice.r] };
}

const VERTEX = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 world, viewProjection; uniform highp vec3 uEye;
varying vec2 vU; varying vec3 vP; varying float vNear;
void main(){ vec3 at=world[3].xyz; vec2 to=normalize(uEye.xz-at.xz+vec2(0.,1e-3)); vec3 p=at+vec3(to.y,0.,-to.x)*position.x+vec3(0.,position.y,0.);
vNear=smoothstep(12.,27.,distance(uEye.xz,at.xz)); // close to it, it would be a sheet of dark glass before your eyes
vP=p; vU=uv; gl_Position=viewProjection*vec4(p,1.); }`;

const FRAGMENT = `
varying vec2 vU; varying vec3 vP; varying float vNear; uniform sampler2D uShape; uniform vec4 uGot; uniform float uSight, uVoice, uRise, uFlare;
uniform vec3 uRing; uniform vec2 uHeart, uThroat;
const vec3 PALE_LINE=vec3(.78,.90,1.);
float dashed(vec2 p, vec2 g){ float run=abs(g.x)>abs(g.y)?p.y:p.x; return smoothstep(.36,.42,abs(fract(run/5.2+uTime*.12)-.5)+.12); }
float stroke(float d, float half_, float px){ return 1.-smoothstep(half_-.6*px,half_+.6*px,d); }
void main(){
  vec2 p=(vU-vec2(.5,0.))*vec2(${W}.,${H}.)-vec2(0.,${LOW}.); // m: feet at 0
  if(p.y>uRise+1.) discard;
  float px=max(length(vec2(dFdx(p.x),dFdy(p.y))),1e-4), half_=max(.34,1.15*px);
  vec4 d=texture2D(uShape,vU), ex=texture2D(uShape,vU+vec2(.004,0.)), ey=texture2D(uShape,vU+vec2(0.,.0032));
  float core=length(p-vec2(0.,uRing.x))-uRing.y; d.x=min(d.x,core); ex.x=min(ex.x,core); ey.x=min(ey.x,core); // the head is a whole disc
  // what lies in front hides the line of what is behind it: head, arms, chest, legs
  vec4 show=vec4(1.,step(0.,d.x),step(0.,min(d.x,d.y)),step(0.,min(d.x,min(d.y,d.z)))), o=vec4(0.);
  for(int i=0;i<4;i++){
    float got=uGot[i], fill_=(1.-smoothstep(-px,px,d[i]))*show[i], a=mix(.8,.95,got)*fill_;
    vec3 body=mix(vec3(.004,.007,.028)+PALE_LINE*.05*exp(d[i]/1.4), vec3(.045,.014,.11)+GOLD*(.16*exp(d[i]/1.8)+.015*smoothstep(0.,70.,p.y)), got);
    o=vec4(body*a,a)+o*(1.-a);
    float k=stroke(abs(d[i]),half_,px)*show[i]*mix(dashed(p,vec2(ex[i]-d[i],ey[i]-d[i])),1.,got);
    o=vec4(mix(PALE_LINE*1.2, GOLD*2.1, got)*k,k)+o*(1.-k);
    o.rgb+=mix(PALE_LINE*.10,GOLD*.35,got)*exp(-max(d[i],0.)*1.3)*(1.-fill_)*show[i];
  }
  // the eye: a ring of gold when you have one, dashes until then
  vec2 e=p-vec2(0.,uRing.x); float er=length(e);
  float ring=stroke(abs(er-uRing.y),mix(half_,uRing.z,uSight),px)*mix(step(.45,fract(atan(e.y,e.x)*2.546+uTime*.6)),1.,uSight);
  o=vec4(mix(PALE_LINE*1.1,GOLD*2.6,uSight)*ring,ring)+o*(1.-ring);
  o.rgb+=GOLD*uSight*((1.-smoothstep(uRing.y-uRing.z,uRing.y,er))*(.25+uFlare*.8)+exp(-abs(er-uRing.y)*.55)*(.35+uFlare*1.6));
  // the heart, and the voice at the throat
  vec2 h=p-vec2(0.,uHeart.x);
  float heart=stroke(abs(length(h)-uHeart.y),half_*(1.+uGot.z*.5),px)*mix(step(.45,fract(atan(h.y,h.x)*1.91-uTime*.4)),1.,uGot.z);
  o=vec4(mix(PALE_LINE,GOLD*2.4,uGot.z)*heart,heart)+o*(1.-heart);
  vec2 t=p-vec2(0.,uThroat.x); float tr=length(t), under=smoothstep(.55,.75,-t.y/max(tr,.001));
  float arcs=(stroke(abs(tr-uThroat.y*.55),half_*.7,px)+stroke(abs(tr-uThroat.y),half_*.7,px)+stroke(abs(tr-uThroat.y*1.45),half_*.7,px))*under*mix(.35,1.,uVoice);
  o=vec4(mix(PALE_LINE,GOLD*2.4,uVoice)*arcs,min(arcs,1.))+o*(1.-min(arcs,1.));
  // gold evening: a rim of gold round all of it
  float all_=min(min(d.x,d.y),min(d.z,d.w));
  o.rgb+=GOLD*1.6*exp(-max(all_,0.)*.9)*step(0.,all_)*smoothstep(.6,1.,uDay);
  o.a=max(o.a,0.);
  // coming up from the feet, on the first ping: a line of light runs up with it
  o*=smoothstep(uRise+1.,uRise-1.,p.y);
  o.rgb+=vec3(.7,.85,1.)*exp(-(p.y-uRise)*(p.y-uRise)*1.5)*(1.-smoothstep(-px,px,all_))*.55*step(uRise,HIGH_+2.);
  vec3 V=vP-uEye; float dist=length(V); V/=dist;
  float k=1.-exp(-pow(max(dist*.42,0.)/620.,1.4));
  o.rgb=mix(o.rgb,skyAt(normalize(vec3(V.x,max(V.y,0.)+.015,V.z)))*o.a,k);
  if(uDark>0.) o*=1.-uDark*smoothstep(uPing.z-8.,uPing.z+8.,distance(vP.xz,uPing.xy));
  gl_FragColor=o*vNear;
}`;

export async function createGiant(stage) {
  const B = globalThis.BABYLON, scene = stage.scene;
  let drawn;
  try {
    drawn = drawing(await loadBox(scene, 'chr_you'));
  } catch (e) {
    console.warn('isle giant: no robot to draw it from', e);
    return { update() {}, set() {} };
  }
  const w = W * K, h = H * K, data = new Uint16Array(w * h * 4);
  const pour = (c, id) => { // one part's field into the picture, with a maker's piece joined to it
    const own = drawn.fields[c], more = id ? drawn.piece(id) : null;
    for (let i = 0; i < w * h; i++) data[i * 4 + c] = B.ToHalfFloat(more ? Math.min(own[i], more[i]) : own[i]);
  };
  for (let c = 0; c < 4; c++) pour(c);
  const shape = new B.RawTexture(data, w, h, B.Constants.TEXTUREFORMAT_RGBA, scene, false, false, B.Texture.BILINEAR_SAMPLINGMODE, B.Constants.TEXTURETYPE_HALF_FLOAT);
  shape.wrapU = shape.wrapV = B.Texture.CLAMP_ADDRESSMODE;

  const glass = material(stage, 'isle giant', VERTEX, FRAGMENT.replace('HIGH_', `${HIGH}.`), {
    attributes: ['position', 'uv'], samplers: ['uShape'], uniforms: ['uGot', 'uSight', 'uVoice', 'uRise', 'uFlare', 'uRing', 'uHeart', 'uThroat'],
    blend: B.Constants.ALPHA_PREMULTIPLIED,
  });
  glass.setTexture('uShape', shape);
  glass.setVector3('uRing', new B.Vector3(...drawn.eye));
  glass.setVector2('uHeart', new B.Vector2(...drawn.heart));
  glass.setVector2('uThroat', new B.Vector2(...drawn.voice));
  const [x, z] = BENCH, feet = heightAt(x, z) + 5.9;
  const quad = B.MeshBuilder.CreatePlane('isle giant', { width: W, height: H }, scene);
  quad.position.set(x, feet - LOW + H / 2, z - 1);
  Object.assign(quad, { material: glass, isPickable: false, alwaysSelectAsActiveMesh: true, alphaIndex: 10 });

  // ---- the hat: a real one, on top of the picture (D3-PLAY). Drawn once while the world warms, then only when worn ----
  let hat = null, wear = false;
  try {
    const one = instance(stage, await loadBox(scene, 'prop_hat'), 'isle giant hat');
    for (const mesh of one.holder.getChildMeshes(false)) if (mesh.getTotalVertices() > 0) mesh.material = bodyMaterial(stage);
    hat = one.holder;
    hat.scaling.setAll(HIGH / TALL);
    hat.position.set(x, feet + HAT_AT * HIGH / TALL - .6, z - 1);
    hat.setEnabled(false);
  } catch (e) {
    console.warn('isle giant: no hat', e);
  }

  // ---- what is made of you, and the first ping ----
  const want = [0, 0, 0, 0], got = [0, 0, 0, 0], fill = new B.Vector4(0, 0, 0, 0), shaped = []; // shaped[c]: the piece in field c
  let eye = 1, voice = 0, sight = 1, sung = 0, since = -1, lastR = 0;
  const set = parts => {
    if (!parts) return;
    eye = parts.eye === undefined ? 1 : parts.eye ? 1 : 0;
    want[1] = parts.arms ? 1 : 0; want[2] = parts.heart ? 1 : 0; want[3] = parts.legs ? 1 : 0;
    voice = parts.voice ? 1 : 0;
    if (parts.hat !== undefined) wear = !!parts.hat;
    let poured = false;
    for (const [part, [c, by]] of Object.entries(PIECES)) {
      const piece = by[parts[part]];
      if (piece === shaped[c]) continue;
      shaped[c] = piece;
      pour(c, piece);
      poured = true;
    }
    if (poured) shape.update(data);
  };
  const sm = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  return {
    set,
    update(you, dt = 1 / 60) {
      set(you?.parts);
      // the first ping: the land tells of its ring through now.ping while it is dark; it goes 8.7 (e^t - 1) m
      const R = stage.now.ping?.[2] ?? 0;
      if (since < 0 && stage.now.dark > .5 && lastR > 0 && R > lastR + .5) since = Math.log(R / 8.7 + 1);
      lastR = R;
      let rise = HIGH + 20, flare = 0, filled = 1;
      if (since >= 0) {
        since += dt;
        rise = -LOW - 1 + (HIGH + LOW + 6) * sm(4.6, 7.3, since);
        filled = sm(7.45, 7.9, since);
        flare = since > 7.45 ? Math.exp(-(since - 7.45) * 1.6) : 0;
        if (since > 12) since = -1;
      }
      for (let i = 0; i < 4; i++) got[i] += (want[i] - got[i]) * Math.min(1, dt * 1.5);
      sight += (eye - sight) * Math.min(1, dt * 2);
      sung += (voice - sung) * Math.min(1, dt * 1.5);
      fill.set(...got);
      glass.setVector4('uGot', fill);
      glass.setFloat('uSight', sight * filled);
      glass.setFloat('uVoice', sung);
      glass.setFloat('uRise', rise);
      glass.setFloat('uFlare', flare);
      if (hat) {
        const on = wear && rise > HIGH;
        if (on !== hat.isEnabled()) hat.setEnabled(on);
        const e = stage.eye;
        if (on && e) hat.rotation.y = Math.atan2(e.x - x, e.z - z + 1) - Math.atan2(TAG[0], TAG[1]);
      }
    },
  };
}
