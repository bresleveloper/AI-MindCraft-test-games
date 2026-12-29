// The light that lies on the world (docs\plan-babylon-digital.md, 2.2 and 2.5): rings through the ground, your trail, the
// ring under the wisp with its tick towards what is next, the light of the meadows, the flat rings on the floor round a
// thing, and little squares of light. Every surface reads the rings and the trail for itself (view\shade.js): this file
// hands them over.
//
//   ring(x, z, size, time)    // a ripple: a footfall 1.6, a landing 3 to 45, the bell 400. time: the walker's clock
//   trail.paint(x, z)         // where you have walked: gone in about four minutes
//   trail.around(x, z)        // where you are, once a frame: on a big land the trail wraps round with you (LOOK.follow)
//   trail.fade(dt); trail.tint('#rrggbb' | null)     // null: your own gold
//   createHoops(stage, max, { calm }) → { clear(), add(x, z, radius, colour, shows, { y, dashes, thick }), done() }
//                             // drawn afresh every frame. colour: [r, g, b] or { r, g, b }, linear (over 1 glows), or
//                             // '#rrggbb'. y: a floor that is not the land. dashes: how many round it (0: none)
//   follow(stage)             // where the walker is, what is next and what the time is (stage.now): every part of the view
//                             // that is handed the stage and needs this says it
//   meadow(flock, level)      // sparks.js: how much of a meadow's light is left, 0 to 1
//   createMark(stage, { tint }) → { show(x, z, walker, to, dt), hide() }   // agent.js: the ring under the wisp, on every
//     floor. tint: linear [r, g, b]; yours is gold
//   createMotes(stage, name, max, { far }) → { set(i, …), off(i), done() }  // little squares of light; gone by `far` m
import { LOOK, shown } from '../world/here.js';
import { given as heard, material } from './shade.js';

let stage = null; // follow()
export const follow = s => { stage = s; };

const linear = v => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
const rgb = hex => [1, 3, 5].map(i => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
const luma = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
const stillWorld = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

// ---- your trail: 1 m a texel, one byte, brightness left of your visit. 512 x 512 m round the middle of the first island;
// on a big land (LOOK.follow) it wraps round, and what lies behind you by more than 256 m is wiped ----
const N = 512, WRAP = LOOK.follow, HALF = N / 2, MASK = N - 1;
let mid = null; // the texel you were on last, when it wraps
const wipeColumn = i => { for (let j = 0; j < N; j++) data[j * N + i] = 0; };
const wipeRow = j => data.fill(0, j * N, j * N + N);
const data = new Uint8Array(N * N), rowUsed = new Uint8Array(N);
let dirty = false, debt = 0;
const OWN = rgb('#FFB84D'); // your light
const ink = { now: [...OWN], from: OWN, to: OWN, t: 1 }; // the trail's colour on its way, 0 to 1 in a second

export const trail = {
  // hex: the colour your trail takes, or null for your own gold. It turns in 1 s; at once with reduced motion. A paler
  // colour than gold is dimmed to gold's brightness, or a white trail washes the ground out
  tint(hex) {
    const to = rgb(hex ?? '#FFB84D'), dim = Math.min(1, luma(OWN) / luma(to));
    for (let i = 0; i < 3; i++) to[i] *= dim;
    if (to.every((v, i) => Math.abs(v - ink.to[i]) < 1e-6)) return;
    Object.assign(ink, { from: [...ink.now], to, t: stillWorld() ? 1 : 0 });
    if (ink.t) ink.now = [...to];
  },
  around(x, z) {
    if (!WRAP) return;
    const next = [Math.round(x) + HALF, Math.round(z) + HALF];
    if (!mid || Math.abs(next[0] - mid[0]) >= N || Math.abs(next[1] - mid[1]) >= N) { if (mid) { data.fill(0); dirty = true; } mid = next; return; }
    for (let a = 0; a < 2; a++) {
      const wipe = a ? wipeRow : wipeColumn;
      while (mid[a] < next[a]) { wipe((mid[a] - HALF) & MASK); mid[a]++; dirty = true; }
      while (mid[a] > next[a]) { mid[a]--; wipe((mid[a] - HALF) & MASK); dirty = true; }
    }
  },
  paint(x, z, r = 3, value = 255) {
    const c = x + HALF, l = z + HALF, lo = v => (WRAP ? Math.ceil(v) : Math.max(0, Math.ceil(v))), hi = v => (WRAP ? Math.floor(v) : Math.min(N - 1, Math.floor(v)));
    for (let j = lo(l - r); j <= hi(l + r); j++) {
      for (let i = lo(c - r); i <= hi(c + r); i++) {
        const d = Math.hypot(i - c, j - l) / r;
        if (d >= 1) continue;
        // soft all the way out, so that it is light and not a painted disc (and the 1 m texels do not show as teeth)
        const row = j & MASK, k = row * N + (i & MASK), v = Math.round(value * (1 - d * d * (3 - 2 * d)));
        if (v > data[k]) { data[k] = v; rowUsed[row] = 1; dirty = true; }
      }
    }
  },
  // take 1 off every second
  fade(dt) {
    if (ink.t < 1) {
      ink.t = Math.min(1, ink.t + dt);
      const k = ink.t * ink.t * (3 - 2 * ink.t);
      ink.now = ink.from.map((v, i) => v + (ink.to[i] - v) * k);
    }
    debt += dt;
    if (debt < 1) return;
    const n = Math.floor(debt);
    debt -= n;
    for (let j = 0; j < N; j++) {
      if (!rowUsed[j]) continue;
      let left = 0;
      for (let k = j * N; k < j * N + N; k++) {
        if (data[k]) { data[k] = Math.max(0, data[k] - n); left |= data[k]; }
      }
      rowUsed[j] = left ? 1 : 0;
      dirty = true;
    }
  },
};

// the trail as a texture, one for each scene that asks: filled again before a frame whenever you have walked on
const maps = new WeakMap();
function trailMap(scene) {
  let map = maps.get(scene);
  if (map) return map;
  const B = globalThis.BABYLON;
  map = new B.RawTexture(data, N, N, B.Engine.TEXTUREFORMAT_R, scene, false, false, B.Texture.BILINEAR_SAMPLINGMODE, B.Engine.TEXTURETYPE_UNSIGNED_BYTE);
  map.wrapU = map.wrapV = WRAP ? B.Texture.WRAP_ADDRESSMODE : B.Texture.CLAMP_ADDRESSMODE;
  maps.set(scene, map);
  scene.onBeforeRenderObservable.add(() => {
    if (!dirty) return;
    map.update(data);
    dirty = false;
  });
  return map;
}

// ---- rings through the ground: small ones for footfalls, wide ones for landings ----
const RINGS = 8;
const ringData = new Float32Array(RINGS * 4); // x, z, when it began, size
for (let i = 0; i < RINGS; i++) ringData[i * 4 + 2] = -99;
const life = size => (size > 100 ? 4 : Math.min(4, Math.max(.8, .5 + size * .2))); // the same sum as in the shader; over 100 is the bell

export function ring(x, z, size, time = stage?.now.time ?? 0) {
  let pick = 0, worst = Infinity;
  for (let i = 0; i < RINGS; i++) {
    const s = ringData[i * 4 + 3], left = s > 0 ? ringData[i * 4 + 2] + life(s) - time : 0;
    const keep = left > 0 ? left * (1 + s) : 0; // a wide ring is not cut short by a footfall
    if (keep < worst) { worst = keep; pick = i; }
  }
  ringData.set([x, z, time, size], pick * 4);
}

// what the glass materials (shade.js) hear of all this, once a frame. The trail shines BRIGHT times your colour: at its own
// strength it is a grey smear on the pale glass, and under your feet it is your pool of light
const BRIGHT = 1.8, glow = [0, 0, 0];
const brighter = () => { for (let i = 0; i < 3; i++) glow[i] = ink.now[i] * BRIGHT; return glow; };
Object.assign(heard, { ripple: ringData, ink: brighter, trail: trailMap });

// ---- the meadows' light. shade.js has painted it into the map of what glows on the ground: what you have eaten is taken
// out of it again, in quarters, as every new map is a four-megabyte upload ----
const STEPS = 4;
const MEADOWS = LOOK.meadows ?? [];
const held = MEADOWS.map(() => STEPS); // how many quarters of each pool are in the map
export function meadow(flock, level) {
  const want = Math.min(STEPS, Math.ceil(level * STEPS - .01));
  if (want === held[flock]) return;
  const map = stage?.scene.textures.find(t => t.name === 'pools');
  if (!map) return;
  const g = map.getContext(), S = map.getSize().width, [x, z] = MEADOWS[flock], { size, at } = LOOK.pools;
  const cx = ((x - at[0]) / size + .5) * S, cz = ((z - at[1]) / size + .5) * S, r = 9 / size * S; // the place, size and colour the ground gave it
  const gradient = g.createRadialGradient(cx, cz, 0, cx, cz, r), much = .85 * Math.abs(want - held[flock]) / STEPS;
  for (let i = 0; i <= 8; i++) {
    const k = much * Math.exp(-((i / 8) ** 2) * 3.2) * (1 - i / 8);
    gradient.addColorStop(i / 8, `rgb(${Math.round(255 * k)},${Math.round(164 * k)},${Math.round(55 * k)})`);
  }
  g.globalCompositeOperation = want < held[flock] ? 'difference' : 'lighter';
  g.fillStyle = gradient;
  g.fillRect(cx - r, cz - r, 2 * r, 2 * r);
  g.globalCompositeOperation = 'lighter';
  held[flock] = want;
  map.update(true);
}

// ---- the ring under the wisp, with its tick towards what is next: a flat quad of its own, on every floor. On the stepped
// land it lies just over the higher step under it (drawn on the ground it is cut in two at each step) ----
const ROUND = Array.from({ length: 10 }, (_, i) => [.72 * Math.cos(i * Math.PI / 5), .72 * Math.sin(i * Math.PI / 5)]);
// the highest step of the drawn land under the ring, its dark rim and its tick. A wall more than a step over your feet is
// left out, or the ring would end up inside the wisp; the sea is a floor at 0
function highest(x, z, feet, [nx, nz]) {
  let y = Math.max(0, shown(x, z));
  const under = (dx, dz) => { const h = shown(x + dx, z + dz); if (h > y && h <= feet + .65) y = h; };
  for (const [dx, dz] of ROUND) under(dx, dz);
  under(nx * .95, nz * .95);
  under(nx * 1.24, nz * 1.24);
  return y;
}
// (drawn as deep as the wisp, 2.6 m nearer than it is: a floor that slopes does not cut it, and what hides your place
// behind it, a heat sink or a post, does not hide that either)
const MARK_VERTEX = `precision highp float; attribute vec3 position; uniform mat4 world, viewProjection; uniform highp vec3 uEye; varying vec2 vM;
void main(){ vec4 p=world*vec4(position,1.); vM=position.xz; gl_Position=viewProjection*p;
  vec4 near=viewProjection*vec4(p.xyz+normalize(uEye-p.xyz)*2.6,1.); gl_Position.z=near.z/near.w*gl_Position.w; }`;
// gold, and the ground darkened well beside it, or it is lost on pale glass and in your own light. uTint: whose ring it
// is, gold is only yours (the other one's is white, as its bubble)
const MARK_FRAGMENT = `varying vec2 vM; uniform vec3 uTint;
void main(){
  const float R=.6; float d=length(vM), w=max(fwidth(d),.002), along=dot(vM,uPoint), off=abs(vM.x*uPoint.y-vM.y*uPoint.x);
  float tri=max((off-(R+.66-along)*.48)*.9,R+.14-along), ring=1.-smoothstep(.032,.032+1.2*w,abs(d-R)), tick=1.-smoothstep(-.6*w,.6*w,tri);
  float beside=max(1.-smoothstep(.22,.42+1.5*w,abs(d-R)),1.-smoothstep(.06,.2+1.5*w,tri)), mark=max(ring,tick)*.97;
  gl_FragColor=vec4(uTint*mark,mark+(1.-mark)*.83*beside);
}`;

export function createMark(given, { tint = [1.8, 1.3, .6] } = {}) {
  follow(given);
  const B = globalThis.BABYLON;
  const mesh = new B.Mesh('wisp mark', given.scene), quad = new B.VertexData();
  Object.assign(quad, { positions: [-1.5, 0, 1.5, 1.5, 0, 1.5, 1.5, 0, -1.5, -1.5, 0, -1.5], indices: [0, 1, 2, 0, 2, 3] });
  quad.applyToMesh(mesh);
  mesh.material = material(given, 'wisp mark', MARK_VERTEX, MARK_FRAGMENT, { uniforms: ['uTint'], blend: B.Constants.ALPHA_PREMULTIPLIED });
  mesh.material.setVector3('uTint', new B.Vector3(...tint));
  mesh.isPickable = false;
  mesh.setEnabled(false);
  let at = null; // the height it lies at
  return {
    mesh,
    // x, z: where the wisp is seen. s: the walker. to: the way to what is next
    show(x, z, s, to, dt) {
      const own = s.ground && s.surface && s.surface !== 'land' && s.surface !== 'sea' && !(s.depth > 0); // a roof, a key, the jetty
      const y = own ? s.y : highest(x, z, s.y, to);
      if (!s.ground && s.y - y > .6) return this.hide(); // well off the ground there is none
      at = at === null || y > at || at - y > 1.5 ? y : Math.max(y, at - 6 * dt); // up at once, or it is cut; down in a moment
      mesh.position.set(x, at + .04, z);
      return mesh.setEnabled(true);
    },
    hide() { mesh.setEnabled(false); at = null; },
  };
}

// ---- little squares that face the camera, moved from here: the wisp's sparks, petals and dust, the lights in the grass.
// kind 0 a spark, 1 a petal, 2 dust, 3 a light in the grass (with a darker ring, or it is lost in bright grass). Colours
// are linear; over 1 glows. One draw call each set ----
export function createMotes(given, name, max, { far = 220 } = {}) {
  const B = globalThis.BABYLON, { scene } = given;
  const centres = new Float32Array(max * 12), corners = new Float32Array(max * 8), tints = new Float32Array(max * 16), infos = new Float32Array(max * 16);
  const indices = [];
  for (let i = 0; i < max; i++) {
    corners.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8);
    indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const mesh = new B.Mesh(name, scene), data = new B.VertexData();
  Object.assign(data, { positions: centres, uvs: corners, indices });
  data.applyToMesh(mesh, true);
  mesh.setVerticesData('tint', tints, true, 4);
  mesh.setVerticesData('info', infos, true, 4);
  const material = new B.ShaderMaterial(name, scene, {
    vertexSource: `precision highp float; attribute vec3 position; attribute vec2 uv; attribute vec4 tint; attribute vec4 info;
      uniform mat4 view, viewProjection; uniform float uFar; varying vec2 vAt; varying vec4 vTint; varying float vKind;
      void main() {
        vec3 right = vec3(view[0][0], view[1][0], view[2][0]), up = vec3(view[0][1], view[1][1], view[2][1]);
        float c = cos(info.z), s = sin(info.z);
        vec2 k = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) * info.x;
        vAt = uv; vTint = tint; vKind = info.y;
        vTint.a *= 1. - smoothstep(uFar * .5, uFar, length((view * vec4(position, 1.)).xyz)); // far off they are lost in the haze
        gl_Position = viewProjection * vec4(position + right * k.x + up * k.y, 1.);
      }`,
    fragmentSource: `precision highp float; varying vec2 vAt; varying vec4 vTint; varying float vKind;
      void main() {
        float r = length(vAt), a;
        vec3 c;
        if (vKind < .5) {
          float core = 1. - smoothstep(.14, .34, r), glow = exp(-5. * r * r) * (1. - smoothstep(.7, 1., r));
          c = vTint.rgb * (core * 1.5 + glow * .7);
          a = core * .9 + glow * .25;
        } else if (vKind < 1.5) {
          a = 1. - smoothstep(.75, 1., length(vec2(vAt.x, vAt.y * 1.9)));
          c = vTint.rgb * (.85 + .3 * vAt.x) * a;
        } else if (vKind < 2.5) {
          a = exp(-3. * r * r) * (1. - smoothstep(.75, 1., r));
          c = vTint.rgb * a;
        } else {
          float core = 1. - smoothstep(.24, .42, r), glow = 1. - smoothstep(.3, .82, r);
          float ring = smoothstep(.54, .72, r) * (1. - smoothstep(.8, 1., r));
          c = vTint.rgb * (core + glow * glow * .5);
          a = clamp(core + glow * .2 + ring * .45, 0., 1.);
        }
        gl_FragColor = vec4(c * vTint.a, a * vTint.a);
      }`,
  }, { attributes: ['position', 'uv', 'tint', 'info'], uniforms: ['view', 'viewProjection', 'uFar'], needAlphaBlending: true });
  Object.assign(material, { backFaceCulling: false, disableDepthWrite: true, alphaMode: B.Engine.ALPHA_PREMULTIPLIED });
  material.setFloat('uFar', far);
  mesh.material = material;
  mesh.isPickable = false;
  mesh.alphaIndex = Infinity; // after all else that is see-through, or the sea behind them is painted over them
  mesh.alwaysSelectAsActiveMesh = mesh.doNotSyncBoundingInfo = true;
  let dirty = true;
  return {
    mesh,
    set(i, x, y, z, half, kind, colour, alpha = 1, turn = 0) {
      for (let v = i * 4; v < i * 4 + 4; v++) {
        centres[v * 3] = x; centres[v * 3 + 1] = y; centres[v * 3 + 2] = z;
        tints[v * 4] = colour[0]; tints[v * 4 + 1] = colour[1]; tints[v * 4 + 2] = colour[2]; tints[v * 4 + 3] = alpha;
        infos[v * 4] = half; infos[v * 4 + 1] = kind; infos[v * 4 + 2] = turn;
      }
      dirty = true;
    },
    off(i) {
      if (!infos[i * 16]) return;
      for (let v = i * 4; v < i * 4 + 4; v++) infos[v * 4] = 0;
      dirty = true;
    },
    done() {
      if (!dirty) return;
      mesh.updateVerticesData('position', centres);
      mesh.updateVerticesData('tint', tints);
      mesh.updateVerticesData('info', infos);
      mesh.setEnabled(infos.some((half, i) => i % 16 === 0 && half > 0)); // nothing alive: no draw call
      dirty = false;
    },
  };
}

// ---- rings on the floor: a low ridge of light round a point, following the land or flat at a height, all of them in one
// draw call. Drawn afresh every frame: clear(), add() each one, done(). Nothing is rebuilt while nothing changes ----
const SEGMENTS = 64, AROUND = SEGMENTS + 1, VERTS = AROUND * 3; // the inner edge, the ridge, the outer edge
let serial = 0;

export function createHoops(given, max, { calm = false } = {}) {
  follow(given);
  const B = globalThis.BABYLON, { scene } = given;
  const positions = new Float32Array(max * VERTS * 3), colours = new Float32Array(max * VERTS * 4), uvs = new Float32Array(max * VERTS * 2);
  const indices = [];
  for (let k = 0; k < max; k++) {
    for (let i = 0; i < SEGMENTS; i++) {
      for (let j = 0; j < 2; j++) {
        const a = k * VERTS + i * 3 + j, b = a + 3;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  const mesh = new B.Mesh(`hoops${++serial}`, scene), vertices = new B.VertexData();
  Object.assign(vertices, { positions, indices, uvs, colors: colours });
  vertices.applyToMesh(mesh, true);
  const material = new B.ShaderMaterial(`hoops${serial}`, scene, {
    vertexSource: `precision highp float; attribute vec3 position; attribute vec4 color; attribute vec2 uv; uniform mat4 viewProjection; varying vec4 vPaint; varying vec2 vRound;
      void main() { vPaint = color; vRound = uv; gl_Position = viewProjection * vec4(position, 1.); }`,
    fragmentSource: `precision highp float; uniform float uMove; varying vec4 vPaint; varying vec2 vRound;
      void main() { if (vRound.y > .5 && fract(vRound.x * vRound.y + uMove) > .55) discard; gl_FragColor = vec4(vPaint.rgb * vPaint.a, vPaint.a); }`,
  }, { attributes: ['position', 'color', 'uv'], uniforms: ['viewProjection', 'uMove'], needAlphaBlending: true });
  Object.assign(material, { backFaceCulling: false, disableDepthWrite: true, alphaMode: B.Engine.ALPHA_PREMULTIPLIED });
  mesh.material = material;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = mesh.doNotSyncBoundingInfo = true;
  mesh.setEnabled(false);
  mesh.onBeforeRenderObservable.add(() => material.setFloat('uMove', calm ? 0 : (stage?.now.time ?? 0) * .15));

  let list = [], last = '';
  const paint = c => (typeof c === 'string' ? rgb(c) : Array.isArray(c) ? c : [c.r, c.g, c.b]);
  function build() {
    positions.fill(0);
    colours.fill(0);
    uvs.fill(0);
    list.forEach(({ x, z, radius, colour, shows, y, dashes, thick }, k) => {
      for (let i = 0; i < AROUND; i++) {
        const a = (i / SEGMENTS) * Math.PI * 2, cos = Math.cos(a), sin = Math.sin(a);
        for (let j = 0; j < 3; j++) {
          const v = k * VERTS + i * 3 + j, r = radius + (j - 1) * thick, px = x + cos * r, pz = z + sin * r;
          const floor = y ?? Math.max(0, shown(px, pz));
          positions.set([px, floor + .06 + (j === 1 ? thick * 1.1 : 0), pz], v * 3);
          colours.set([colour[0], colour[1], colour[2], Math.min(1, shows)], v * 4);
          uvs.set([i / SEGMENTS, dashes], v * 2);
        }
      }
    });
    mesh.updateVerticesData('position', positions);
    mesh.updateVerticesData('color', colours);
    mesh.updateVerticesData('uv', uvs);
  }
  return {
    clear() { list = []; },
    add(x, z, radius, colour, shows = 1, { y = null, dashes = 0, thick = .07 } = {}) {
      if (list.length >= max || shows < .01) return;
      list.push({ x, z, radius, colour: paint(colour), shows, y, dashes, thick });
    },
    done() {
      const key = list.map(h => [h.x, h.z, h.radius, ...h.colour, h.shows, h.y, h.dashes, h.thick].map(v => (v === null ? 'n' : v.toFixed(3))).join()).join(';');
      if (key !== last) {
        last = key;
        build();
      }
      mesh.setEnabled(list.length > 0);
    },
  };
}
