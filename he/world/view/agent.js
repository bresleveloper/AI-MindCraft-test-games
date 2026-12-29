// The wisp is you (T8; docs\plan-babylon.md, 1.2, 2.5 and 2.7). A dark violet heart with a thin bright rim in a soft gold
// halo, nine threads of data round it and behind it, a warm light on the ground, and sparks, petals and dust thrown up
// where it runs. A dashed mark stands for each thing it has not got yet; what you take fills it with gold. walk.js moves a
// point on the ground; all of this floats above that point. The name is text of the page, laid over the heart: in the
// picture the tilt-shift and the smoothing of edges would blur it.
import { heightAt } from '../world/here.js';
import { createMark, createMotes, follow } from './light.js';
import { FONT, SAY } from './text.js';

export const HOVER = 1.15, HEART = .7;       // the heart's middle above the ground point, and its radius
// what you wear changes the heart (cast/worn.js writes the first line: its radius and height, the gold eye in it, how far
// the legs, the head and any body are drawn, how far the feet go up or down to the land as drawn, and where the clip
// takes the neck, which the head follows), and the body drawn round you has to know where your feet are and how high the
// heart stands over them (this file writes the second). With nothing worn, as on the first island, the wisp is as it was
export const YOU = {
  r: HEART, h: HOVER, iris: 0, legs: 0, head: 0, body: 0, lift: 0, neck: [0, 0, 0],
  x: 0, y: 0, z: 0, foot: 0, high: HOVER, heading: 0, speed: 0, ground: true, hover: false, squash: 0, talk: 0,
};
const HEAD = .41;                            // under this radius the heart is a head: the name leaves it for above
const SMALL = .78, LOW = .6;                 // while it waits for a name: small, dim, lying low
const AFLOAT = .45;                          // in the sea the heart rides no lower than this, so the water is under its words
const GOLD = [1, .479, .074];                // your light (#FFB84D), linear
const WIDE = 1.24, BIG = .28, FEW = 13, LEAST = 10, UNDER = .62; // the name: m at most across and m high; px at least, and at the very least; the second line's share
const HOP = .18, HOPS = 3;                   // a laugh: seconds for each squash, and how many
// the other one of the race on the first day (createAgent's `other`): a light like yours, a little paler and a little
// smaller. #DDE6FF, linear
const OTHER = .92, PALE = [.72, .79, 1], WHITE_RING = [1.3, 1.45, 1.7];
const MEAL = .7; // s: a light it takes flies up and into it
// what a mark waits for before it fills (the thing is still on its way to you), and how much your light jumps
const WAIT = { mind: .5, bag: .4, tools: 0, rules: .5 }, FLARE = { mind: 1, bag: .45, tools: .55, rules: .45 };
// where the marks sit, from the heart, in the plane that faces you: your first rule, four in your mind, two tools, the bag
const AT = {
  rule: [[0, .4, .1]],
  mind: [-.72, -.24, .24, .72].map(a => [Math.sin(a) * 1.06, Math.cos(a) * 1.06, 0]),
  tool: [[-1.12, -.08, 0], [1.12, -.08, 0]],
  bag: [[-.98, -.78, 0]],
};
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const num = v => v.toFixed(4);

// ---- the marks, drawn by one square that faces you ----
// the outline of the bag: a closed curve through eight points, as 32 of them, and how far round each one is
const BAG = (() => {
  const P = [[-.07, .13], [.07, .13], [.06, .07], [.17, -.04], [.13, -.15], [-.13, -.15], [-.17, -.04], [-.06, .07]], N = 32;
  const [bx, by] = AT.bag[0];
  const at = Array.from({ length: N }, (_, k) => {
    const t = (k / N) * P.length, i = Math.floor(t), u = t - i, u2 = u * u, u3 = u2 * u;
    const [a, b, c, d] = [-1, 0, 1, 2].map(o => P[(i + o + P.length) % P.length]);
    return [0, 1].map(j => (2 * u3 - 3 * u2 + 1) * b[j] + (u3 - 2 * u2 + u) * .4 * (c[j] - a[j]) + (3 * u2 - 2 * u3) * c[j] + (u3 - u2) * .4 * (d[j] - b[j]));
  });
  const long = at.map((p, i) => Math.hypot(at[(i + 1) % N][0] - p[0], at[(i + 1) % N][1] - p[1])), all = long.reduce((a, b) => a + b);
  let gone = 0;
  const run = long.map(l => { const was = gone; gone += l; return was / all; });
  return { N, x: bx, y: by, at: at.map(([x, y]) => [x + bx, y + by]), run };
})();
// the seven round ones: middle, radius, dashes round it
const ROUND = [[...AT.rule[0], .165, 14], ...AT.mind.map(p => [...p, .1, 9]), ...AT.tool.map(p => [...p, .16, 14])].map(([x, y, , r, n]) => [x, y, r, n]);

const MARKS_VERTEX = `precision highp float; attribute vec3 position; uniform mat4 world, view, viewProjection; uniform vec2 uSize; varying vec2 vO;
void main() {
  vec3 right = vec3(view[0][0], view[1][0], view[2][0]), up = vec3(view[0][1], view[1][1], view[2][1]);
  vO = position.xy;
  gl_Position = viewProjection * vec4(world[3].xyz + right * position.x * uSize.x + up * position.y * uSize.y, 1.);
}`;
const MARKS_FRAGMENT = `precision highp float; varying vec2 vO; uniform float uGrow[8]; uniform float uFade, uTime, uNear;
const vec3 GOLD = vec3(1., .479, .074), WHITE = vec3(.8, .92, 1.), DARK = vec3(.003, .01, .058);
const vec4 ROUND[7] = vec4[7](${ROUND.map(r => `vec4(${r.map(num).join(', ')})`).join(', ')});
const vec2 BAG[${BAG.N}] = vec2[${BAG.N}](${BAG.at.map(p => `vec2(${p.map(num).join(', ')})`).join(', ')});
const float RUN[${BAG.N}] = float[${BAG.N}](${BAG.run.map(num).join(', ')});
// how far from the bag's outline (under 0 inside it), and how far round it the nearest of it is
vec2 bag(vec2 p) {
  float d = 1e9, side = 1., along = 0.;
  for (int i = 0; i < ${BAG.N}; i++) {
    int j = i == 0 ? ${BAG.N - 1} : i - 1;
    vec2 e = BAG[j] - BAG[i], w = p - BAG[i];
    float h = clamp(dot(w, e) / dot(e, e), 0., 1.);
    vec2 b = w - e * h;
    if (dot(b, b) < d) { d = dot(b, b); float from = i == 0 ? 1. : RUN[i]; along = from - h * (from - RUN[j]); }
    bvec3 c = bvec3(p.y >= BAG[i].y, p.y < BAG[j].y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) side = -side;
  }
  return vec2(side * sqrt(d), along);
}
void main() {
  float px = max(fwidth(vO.x), fwidth(vO.y));
  float d = 1e9, u = 0., n = 1., g = 0., fill = 0.;
  int k = 0;
  for (int i = 0; i < 7; i++) {
    float away = length(vO - ROUND[i].xy) - ROUND[i].z;
    if (away < d) { d = away; k = i; }
  }
  if (length(vO - vec2(${num(BAG.x)}, ${num(BAG.y)})) < .34) {
    // the bag fills from the bottom: a third of the way up its body for one thing in it, half for two, all for three
    vec2 it = bag(vO);
    d = it.x; u = it.y; n = 15.; g = uGrow[7];
    float level = ${num(BAG.y)} - .15 + .22 * g + .07 * smoothstep(.67, 1., g);
    fill = step(.004, g) * (1. - smoothstep(-px, px, max(it.x + .02, vO.y - level)));
  } else {
    // a round one grows from its middle: a tool fills it; a rule and what is in your mind stay a dot in the ring, the
    // sign that "for ever" has on the cards
    vec2 q = vO - ROUND[k].xy;
    u = atan(q.y, q.x) / 6.2831853 + .5; n = ROUND[k].w; g = uGrow[k];
    float r = ROUND[k].z * .9 * g * (k > 4 ? 1. : .56);
    fill = step(.004, g) * (1. - smoothstep(r - px, r + px, length(q)));
  }
  float gold = min(1., g * 3.);
  float half_ = max(.0135, .8 * px);
  float back = 1. - smoothstep(2. * half_ - px * .5, 2. * half_ + px * .5, abs(d));
  float rim = (1. - smoothstep(half_ - px * .5, half_ + px * .5, abs(d))) * step(fract(u * n + uTime * .15), .55 + gold);
  // a filled mark stands on a dark ground of its own, or its gold is lost on the gold of the paving and of your own light
  float ground = (1. - smoothstep(2. * half_, 2. * half_ + max(.045, 2.5 * px), d)) * gold;
  vec4 o = vec4(DARK, 1.) * max(back * .6, ground * .74);
  o = vec4(GOLD * 1.3, 1.) * fill * .88 + o * (1. - fill * .88);
  o = vec4(mix(WHITE * mix(.9, 1.25, uNear), GOLD * 1.8, gold), 1.) * rim + o * (1. - rim);
  // the first rule's spark, and its glint
  vec2 s = vO - vec2(0., ${num(AT.rule[0][1])});
  float spark = 1. - smoothstep(.05 - px, .05 + px, length(s));
  o = vec4(2.6, 2., 1.2, 1.) * spark + o * (1. - spark);
  o.rgb += GOLD * exp(-dot(s, s) * 60.) * .45;
  gl_FragColor = o * uFade;
}`;

// the heart and its threads lie as deep as if they stood uDeep (2.6 m) nearer the camera, as the glow round them does: a
// post or a heat sink that stands close in front of you does not hide you. Under the water they lie as deep as they are.
// As your head it comes nearer by little, or it would cover your own throat
const NEARER = `uniform float uDeep;
vec4 nearer(vec3 p, vec3 heart) {
  vec4 clip = viewProjection * vec4(p, 1.), near = viewProjection * vec4(p + normalize(uEye - heart) * uDeep * smoothstep(-.05, .15, p.y), 1.);
  return vec4(clip.xy, near.z / near.w * clip.w, clip.w);
}`;
const HEART_VERTEX = `precision highp float; attribute vec3 position, normal; uniform mat4 world, viewProjection; uniform vec3 uEye; varying vec3 vP, vN;
${NEARER}
void main() { vec4 p = world * vec4(position, 1.); vP = p.xyz; vN = mat3(world) * normal; gl_Position = nearer(p.xyz, world[3].xyz); }`;
// uIris: the gold ring of the eye that Moti's camera gave you. It is measured from the line of sight, so it always looks at you
const HEART_FRAGMENT = `precision highp float; uniform vec3 uEye; uniform float uLit, uNear, uIris, uPale; varying vec3 vP, vN;
void main() {
  float f = clamp(1. - abs(dot(normalize(uEye - vP), normalize(vN))), 0., 1.);
  vec3 c = mix(vec3(.012, .0045, .042), vec3(.052, .018, .19), f * f);
  vec3 gold = mix(vec3(1., .479, .074), vec3(${PALE.join(', ')}), uPale) * (.14 * f * f + 1.5 * f * f * f * f * f);
  vec3 rim = mix(vec3(1.75, 1.45, 1.), vec3(1.4, 1.6, 2.), uPale) * smoothstep(.62, .9, f);
  float from = sqrt(max(0., 1. - (1. - f) * (1. - f))), aa = fwidth(from), ring = uIris * (1. - smoothstep(.06 - aa, .08 + aa, abs(from - .6)));
  gl_FragColor = vec4(c + (gold + rim) * uLit * mix(.45, 1., uNear) + vec3(1., .479, .074) * 2.4 * ring, 1.);
}`;

// nothing see-through of yours lies over the ring on the floor, or its dark edge is washed out: where the ray from the
// eye through this pixel meets the floor under you, which may slope (rise per m to east and south)
const OVER_RING = `float overRing(vec3 at, vec3 eye, vec3 foot, vec2 slope) {
  vec3 ray = at - eye;
  float far = (foot.y + dot(slope, eye.xz - foot.xz) - eye.y) / min(ray.y - dot(slope, ray.xz), -1e-3);
  return mix(.12, 1., smoothstep(.14, .34, abs(length(eye.xz + ray.xz * far - foot.xz) - .6)));
}`;
// the glow round it: outside the heart only, and faded out below, where the floor is
const HALO_VERTEX = `precision highp float; attribute vec3 position; uniform mat4 world, view, viewProjection; uniform vec3 uEye; uniform vec2 uSize; uniform float uDeep; varying vec2 vO; varying vec3 vW;
void main() {
  vec3 heart = world[3].xyz, right = vec3(view[0][0], view[1][0], view[2][0]), up = vec3(view[0][1], view[1][1], view[2][1]);
  vec3 p = heart + right * position.x * uSize.x + up * position.y * uSize.y;
  vec4 clip = viewProjection * vec4(p, 1.), near = viewProjection * vec4(p + normalize(uEye - heart) * uDeep, 1.);
  gl_Position = vec4(clip.xy, near.z / near.w * clip.w, clip.w); // as deep as if it stood nearer: the floor does not cut it
  vO = position.xy;
  vW = p;
}`;
const HALO_FRAGMENT = `precision highp float; uniform float uLit, uNear, uPale; uniform vec3 uEye, uFoot; uniform vec2 uSlope; varying vec2 vO; varying vec3 vW;
${OVER_RING}
void main() {
  float r = length(vO);
  float a = exp(-pow(max(r - .72, 0.) / .48, 1.1)) * smoothstep(.695, .74, r) * (1. - smoothstep(1.3, 2.2, r)) * smoothstep(-1.2, -.3, vO.y);
  a *= min(1.4, uLit) * uNear * overRing(vW, uEye, uFoot, uSlope);
  gl_FragColor = vec4(mix(vec3(1.45, .48, .05), vec3(${PALE.map(c => (c * 1.3).toFixed(3)).join(', ')}), uPale) * a * .48, a * .3);
}`;

// rows of small dashes that circle the heart, and stream behind it along the way it came
const THREAD_VERTEX = `precision highp float; attribute vec3 position, aU, aV; attribute vec4 aK;
uniform mat4 viewProjection; uniform vec3 uHeart, uEye; uniform vec3 uPast[8]; uniform float uTime, uOpen, uSize; uniform vec2 uSquash;
varying vec2 vS; varying float vSeed, vClear; varying vec3 vW;
${NEARER}
vec3 at(float s) {
  float a = aK.x + uTime * 1.3 * sign(aK.y) + aK.y * s, run = clamp(length(uPast[7]) / 3., 0., 1.), g = min(s * aK.z * 7., 6.99);
  int i = int(g);
  vec3 back = mix(uPast[i], uPast[i + 1], fract(g));
  return uHeart + (aU * cos(a) + aV * sin(a)) * (.8 + .62 * s * (1. - run) + .05 * run * s) * mix(.5, 1., uOpen) * uSize * uSquash.xyx + back - vec3(0., run * s * s * .5, 0.);
}
void main() {
  float s = position.x, far = distance(uEye, uHeart);
  vec3 p = at(s), q = at(s + .02), see = normalize(uEye - uHeart), o = p - uHeart;
  p += normalize(cross(q - p, normalize(uEye - p))) * position.y * .066 * pow(max(1. - s, 0.), .5);
  float front = dot(o, see);
  vClear = smoothstep(.66, .8, length(o - see * front) / uSize * far / max(far - front, 1.)); // no thread ever crosses the words
  vS = position.xy; vSeed = aK.w; vW = p;
  gl_Position = nearer(p, uHeart);
}`;
// laid over the land, not added to it: gold stays gold on bright ground
const THREAD_FRAGMENT = `precision highp float; varying vec2 vS; varying float vSeed, vClear; varying vec3 vW; uniform float uTime, uOpen, uLit, uNear, uPale; uniform vec3 uEye, uFoot; uniform vec2 uSlope;
${OVER_RING}
void main() {
  float d = fract(vS.x * 13. - uTime * 1.5 + vSeed * 5.), data = smoothstep(.22, .3, d) * (1. - smoothstep(.9, .98, d));
  vec3 c = mix(mix(vec3(1., .76, .42), vec3(1., .479, .074), vS.x), vec3(${PALE.join(', ')}), .8 * uPale) * mix(1.1, 2.1, uNear * uNear);
  float a = clamp((1. - vS.y * vS.y) * pow(max(1. - vS.x, 0.), .7) * mix(.2, 1., data) * vClear * uOpen * uLit, 0., 1.) * overRing(vW, uEye, uFoot, uSlope);
  gl_FragColor = vec4(c * a, a);
}`;

function threads(B, scene) {
  const SEG = 48, ROWS = 9, positions = [], aU = [], aV = [], aK = [], indices = [];
  const unit = v => { const l = Math.hypot(...v); return v.map(c => c / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (let r = 0; r < ROWS; r++) {
    const polar = Math.acos(1 - (2 * (r + .5)) / ROWS), az = r * 2.39996;
    const n = [Math.sin(polar) * Math.cos(az), Math.cos(polar), Math.sin(polar) * Math.sin(az)];
    const u = unit(cross([.3, 1, .2], n)), v = cross(n, u), o = positions.length / 3;
    for (let i = 0; i <= SEG; i++) {
      for (const side of [-1, 1]) {
        positions.push(i / SEG, side, 0);
        aU.push(...u);
        aV.push(...v);
        aK.push(r * 1.7, (r % 2 ? 1 : -1) * (2.4 + (r % 3) * .7), .6 + (r % 4) * .13, r * .37);
      }
    }
    for (let i = 0; i < SEG; i++) indices.push(o + i * 2, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2);
  }
  const mesh = new B.Mesh('wisp threads', scene), data = new B.VertexData();
  Object.assign(data, { positions, indices });
  data.applyToMesh(mesh);
  mesh.setVerticesData('aU', aU, false, 3);
  mesh.setVerticesData('aV', aV, false, 3);
  mesh.setVerticesData('aK', aK, false, 4);
  return mesh;
}

// ---- the name, as text of the page ----
function nameplate(stage) {
  const tags = document.getElementById('tags') ?? document.body;
  const make = (style, parent) => { const e = document.createElement('div'); Object.assign(e.style, style); parent.append(e); return e; };
  const line = { position: 'absolute', left: '0', top: '0', width: 'max-content', whiteSpace: 'pre', lineHeight: '1.04', textAlign: 'center' };
  const box = make({ position: 'absolute', left: '0', top: '0', width: '0', height: '0', fontFamily: FONT, fontWeight: '600', color: '#FFF8EA',
    textShadow: '0 0 1px #190A02, 0 0 3px #190A02, 0 0 8px rgba(25, 10, 2, .85)', display: 'none', pointerEvents: 'none' }, tags);
  box.className = 'wisp-name';
  const first = make(line, box), second = make(line, box);
  first.dir = second.dir = 'auto';
  const text = document.createTextNode(''), caret = document.createElement('span'), done = document.createTextNode(''), rest = document.createElement('span');
  Object.assign(caret.style, { display: 'inline-block', width: '.09em', height: '.82em', margin: '0 .04em', verticalAlign: '-.06em', background: 'currentColor' });
  Object.assign(rest.style, { color: 'transparent', textShadow: 'none' }); // what is not written yet holds its place
  first.append(text, caret);
  second.append(done, rest);

  const ruler = document.createElement('canvas').getContext('2d');
  const wide = t => { ruler.font = `600 100px ${FONT}`; return ruler.measureText(t).width / 100; }; // px at a size of 1 px
  const letters = t => Array.from(new Intl.Segmenter().segment(t), s => s.segment);
  // the size and the rows for a name, in a width of `most` px: one row if it fits at LEAST px or more, or else two.
  // A short name of one word is never cut ("No / va"): from far off it is wider than the heart
  function fit(name, per) {
    const most = WIDE * per, big = Math.max(FEW, BIG * per), one = wide(name);
    if (one * big <= most || letters(name).length < 4) return { size: Math.max(LEAST, Math.min(big, most / Math.max(one, 1e-6))), rows: [name] };
    if (one * LEAST <= most) return { size: most / one, rows: [name] };
    if (!/\s/.test(name) && letters(name).length <= 8) return { size: LEAST, rows: [name] };
    const all = letters(name);
    const cuts = all.slice(1).map((_, i) => {
      const rows = [all.slice(0, i + 1).join('').trim(), all.slice(i + 1).join('').trim()];
      return { rows, widest: Math.max(...rows.map(wide)), space: all[i] === ' ' || all[i + 1] === ' ' };
    }).sort((a, b) => a.widest - b.widest);
    const cut = cuts.find(c => c.space && c.widest * LEAST <= most) ?? cuts[0]; // between words if it can
    return { size: Math.max(LEAST, Math.min(big, most / cut.widest)), rows: cut.rows };
  }
  let key = '', laid = null, shown = false;
  return {
    // name: what to show; typing: with a blinking caret; written: how much of the second line; k: the squash of a laugh;
    // small: the share of its usual size, on a heart that a body has made small
    place(at, name, typing, blink, written, k, small = 1) {
      const p = name || typing ? stage.project(at) : null;
      if (Boolean(p) !== shown) box.style.display = (shown = Boolean(p)) ? 'block' : 'none';
      if (!p) return;
      const per = Math.round(p.per * small * 4) / 4, under = SAY.agent.slice(0, written), later = SAY.agent.slice(written);
      const now = `${name}|${per}`;
      if (now !== key) {
        key = now;
        laid = fit(name, per);
        text.data = laid.rows.join('\n');
        first.style.fontSize = `${laid.size.toFixed(1)}px`;
        second.style.fontSize = `${Math.max(9, Math.max(FEW, BIG * per) * UNDER).toFixed(1)}px`;
      }
      if (done.data !== under) done.data = under;
      if (rest.textContent !== later) rest.textContent = later;
      caret.style.display = typing ? 'inline-block' : 'none';
      caret.style.visibility = blink ? 'visible' : 'hidden';
      const two = laid.rows.length > 1, size = parseFloat(first.style.fontSize);
      // the name a little over the middle of the heart, the second line under it
      first.style.transform = `translate(-50%, -50%) translateY(${(-(two ? .13 : .07) * per).toFixed(1)}px)`;
      second.style.transform = `translate(-50%, -50%) translateY(${Math.max((two ? .23 : .17) * per, size * (two ? .9 : .42) + 3).toFixed(1)}px)`;
      box.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) scale(${k[0].toFixed(3)}, ${k[1].toFixed(3)})`;
    },
  };
}

// other: the second light of the race on the first day. It is drawn and nothing else: no light on the ground round it, no
// name, no marks, and it leaves what you wear (YOU) alone
export function createAgent(stage, kit, { calm = false, other = false } = {}) {
  const Y = other ? { ...YOU, r: HEART * OTHER, h: HOVER * OTHER } : YOU;
  follow(stage);
  const B = globalThis.BABYLON, { scene } = stage;
  const position = new B.Vector3(stage.now.player.x, stage.now.player.y + HOVER, stage.now.player.z);
  const part = (mesh, material) => {
    mesh.material = material;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = mesh.doNotSyncBoundingInfo = true;
    return mesh;
  };
  const shader = (name, vertexSource, fragmentSource, attributes, uniforms, see = true) => {
    const m = new B.ShaderMaterial(name, scene, { vertexSource, fragmentSource }, { attributes, uniforms, needAlphaBlending: see });
    if (see) Object.assign(m, { alphaMode: B.Engine.ALPHA_PREMULTIPLIED, disableDepthWrite: true, backFaceCulling: false });
    return m;
  };

  // ---- the parts: the glow, the heart, the threads, the marks. The see-through ones are drawn after everything else ----
  const glow = shader('wisp halo', HALO_VERTEX, HALO_FRAGMENT, ['position'], ['world', 'view', 'viewProjection', 'uEye', 'uFoot', 'uSlope', 'uSize', 'uLit', 'uNear', 'uDeep', 'uPale']);
  const halo = part(B.MeshBuilder.CreatePlane('wisp halo', { size: 5 }, scene), glow);
  const glass = shader('wisp heart', HEART_VERTEX, HEART_FRAGMENT, ['position', 'normal'], ['world', 'viewProjection', 'uEye', 'uLit', 'uNear', 'uDeep', 'uIris', 'uPale'], false);
  const ball = part(B.MeshBuilder.CreateSphere('wisp heart', { diameter: HEART * 2, segments: 32 }, scene), glass);
  const silk = shader('wisp threads', THREAD_VERTEX, THREAD_FRAGMENT, ['position', 'aU', 'aV', 'aK'], ['viewProjection', 'uHeart', 'uEye', 'uFoot', 'uSlope', 'uPast', 'uTime', 'uOpen', 'uLit', 'uNear', 'uDeep', 'uSize', 'uSquash', 'uPale']);
  const strands = part(threads(B, scene), silk);
  const chalk = shader('wisp marks', MARKS_VERTEX, MARKS_FRAGMENT, ['position'], ['world', 'view', 'viewProjection', 'uSize', 'uGrow', 'uFade', 'uTime', 'uNear']);
  chalk.depthFunction = B.Engine.ALWAYS; // the first rule's mark is inside the heart
  const square = new B.Mesh('wisp marks', scene), corners = new B.VertexData();
  Object.assign(corners, { positions: [-1.45, -1.1, 0, 1.45, -1.1, 0, 1.45, 1.45, 0, -1.45, 1.45, 0], indices: [0, 1, 2, 0, 2, 3] });
  corners.applyToMesh(square);
  const marks = part(square, chalk);
  halo.alphaIndex = square.alphaIndex = strands.alphaIndex = Infinity;
  // the same programs draw both lights: each material says which it is, or one would be drawn with the other's
  for (const m of [glow, glass, silk]) m.setFloat('uPale', other ? 1 : 0);
  const meshes = [halo, ball, strands, square];
  if (other) square.setEnabled(false);

  const light = other ? null : new B.PointLight('wisp light', position.clone(), scene); // one more light would change every shader
  if (light) Object.assign(light, { diffuse: new B.Color3(1, .6, .27), specular: B.Color3.Black(), range: 9 });

  const floor = createMark(stage, other ? { tint: WHITE_RING } : {}); // gold is only yours
  const motes = createMotes(stage, other ? 'wisp motes, the other one' : 'wisp motes', 73); // the last: a light it takes
  const plate = other ? null : nameplate(stage);
  let meal = null; // the light that is flying into it: { x, y, z, age }
  let lv = 0;
  stage.onLevel(n => { lv = n; });

  // ---- what flies up round it as it runs ----
  const flying = Array.from({ length: 72 }, () => ({ life: 0 }));
  let next = 0, owedSparks = 0, owedPetals = 0, owedDust = 0;
  const some = (a, b) => a + Math.random() * (b - a);
  function throwUp(kind, x, y, z, vx, vy, vz) {
    if (calm) return;
    const f = flying[(next = (next + 1) % flying.length)];
    Object.assign(f, { kind, x, y, z, vx, vy, vz, age: 0, turn: some(0, 6.3), spin: some(-6, 6) });
    if (kind === 0) Object.assign(f, { life: some(.5, 1), half: some(.05, .1), colour: other ? PALE.map(c => c * 2.4) : [GOLD[0] * 2.4, GOLD[1] * 2.4, GOLD[2] * 3], alpha: 1, fall: -.5, drag: 1.5 });
    if (kind === 1) Object.assign(f, { life: some(.8, 1.4), half: some(.06, .11), colour: Math.random() < .5 ? [1, .46, .55] : [.93, .82, .62], alpha: 1, fall: 2.6, drag: 1.8 });
    if (kind === 2) Object.assign(f, { life: some(.45, .8), half: some(.14, .26), colour: [.56, .42, .24], alpha: .5, fall: -.2, drag: 3 });
  }
  function run(s, dt) {
    const speed = Math.hypot(s.vx ?? 0, s.vz ?? 0), k = clamp((speed - 2.5) / 8, 0, 1) * (lv >= 3 ? .35 : 1);
    if (!calm && k > 0 && s.ground && awake) {
      const bx = -s.vx / speed, bz = -s.vz / speed, dry = !(s.depth > 0);
      owedSparks += dt * 16 * k;
      owedPetals += dt * (dry && s.surface === 'land' ? 7 : 0) * k;
      owedDust += dt * (dry ? 12 : 0) * k;
      for (; owedSparks >= 1; owedSparks--) throwUp(0, position.x + bx * .5 + some(-.4, .4), position.y - some(.2, .9), position.z + bz * .5 + some(-.4, .4), bx * some(.3, 1.6), some(.2, 1.4), bz * some(.3, 1.6));
      for (; owedPetals >= 1; owedPetals--) throwUp(1, s.x + some(-.5, .5), s.y + some(.1, .4), s.z + some(-.5, .5), bx * some(.5, 2) + some(-1, 1), some(1, 2.6), bz * some(.5, 2) + some(-1, 1));
      for (; owedDust >= 1; owedDust--) throwUp(2, s.x + bx * .3 + some(-.3, .3), s.y + .12, s.z + bz * .3 + some(-.3, .3), bx * some(.3, 1), some(.1, .5), bz * some(.3, 1));
    }
    let i = 0;
    for (const f of flying) {
      if (f.life > 0 && (f.age += dt) < f.life && !calm) {
        const slow = Math.exp(-f.drag * dt);
        f.vx *= slow; f.vz *= slow; f.vy = f.vy * slow - f.fall * dt;
        f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
        f.turn += f.spin * dt;
        const t = f.age / f.life, grow = f.kind === 2 ? .7 + 1.1 * t : 1;
        motes.set(i, f.x, f.y, f.z, f.half * grow, f.kind, f.colour, f.alpha * Math.min(1, (1 - t) * 2.5) * Math.min(1, f.age * 14), f.turn);
      } else { f.life = 0; motes.off(i); }
      i++;
    }
    if (meal) { // up in an arc, and into its heart
      meal.age += dt;
      const u = Math.min(1, meal.age / MEAL), e = u * u;
      motes.set(72, meal.x + (position.x - meal.x) * e, meal.y + (position.y - meal.y) * e + 2.4 * Math.sin(Math.PI * u), meal.z + (position.z - meal.z) * e, .34 * (1 - .4 * u), 3, [2.5, 1.2, .24], 1, 0);
      if (u >= 1) { meal = null; motes.off(72); flare = 1; }
    }
    motes.done();
  }

  // ---- how it moves ----
  const past = new Float32Array(24); // where the heart was 0, .05 ... .35 s ago, from where it is now
  const trailing = []; // [time, x, y, z] of the heart, the last .4 s
  const squeeze = new B.Vector2(1, 1), size2 = new B.Vector2(1, 1), foot = new B.Vector3(0, -999, 0), slope = new B.Vector2(), grown = new Float32Array(8);
  const right = new B.Vector3(1, 0, 0), up = new B.Vector3(0, 1, 0), back = new B.Vector3(0, 0, 1), above = new B.Vector3();
  let name = '', awake = true, typing = false, written = SAY.agent.length, writeClock = 0;
  let time = 0, rise = null, dip = 0, dipV = 0, squash = 0, squashV = 0, still = 0, fade = 1, size = 1, hover = HOVER, lit = 1, open = 1, pulse = 0;
  let full = false, giggle = Infinity, near = 1, flicker = 1; // full: bright(). giggle: seconds since it began to laugh
  const asked = { mind: 0, bag: 0, tools: 0, rules: 0 }, shown = { ...asked };
  let due = [], flare = 0, left = 1; // left: how much of it there is (dim)

  function grow(dt) {
    for (const d of due) if (time >= d.at) { shown[d.key] = d.value; if (d.more) flare = Math.max(flare, FLARE[d.key] * (calm ? .4 : 1)); }
    due = due.filter(d => time < d.at);
    flare = Math.max(0, flare - dt / .9);
    const to = [shown.rules > 0, shown.mind > 0, shown.mind > 1, shown.mind > 2, shown.mind > 3, shown.tools > 0, shown.tools > 1, Math.min(3, shown.bag) / 3];
    to.forEach((target, i) => {
      const g = damp(grown[i], Number(target), 9, dt);
      grown[i] = g < .004 ? 0 : g;
    });
  }

  function update(s, dt) {
    time += dt;
    // over a step it rises softly, but never so late that it touches
    rise = rise === null || !s.ground || s.y < rise ? s.y : Math.max(s.y - .3, damp(rise, s.y, 14, dt));
    for (let i = 0, h = dt / 4; i < 4; i++) { // springs: the dip of a landing, the gather of a leap
      dipV += (-140 * dip - 11 * dipV) * h;
      dip += dipV * h;
      squashV += (-220 * squash - 16 * squashV) * h;
      squash += squashV * h;
    }
    size = damp(size, awake ? 1 : SMALL, 6, dt);
    hover = damp(hover, awake ? Y.h : LOW, 4, dt);
    open = damp(open, awake ? 1 : 0, 3.5, dt);
    lit = damp(lit, awake ? 1 : Math.min(.9, .45 + .045 * Array.from(name).length), 8, dt);
    pulse = damp(pulse, 0, 8, dt);
    still = s.ground && s.speed < .2 ? still + dt : 0;
    fade = damp(fade, !awake ? 0 : full || still > 1 ? 1 : .35, 6, dt);
    if (calm && full && awake) fade = 1;
    giggle += dt;
    const hop = giggle < HOP * HOPS ? Math.sin((Math.PI * (giggle % HOP)) / HOP) : 0;
    squeeze.set(1 + .14 * hop, 1 - .22 * hop);
    if (awake && written < SAY.agent.length) {
      writeClock += dt;
      written = Math.min(SAY.agent.length, Math.floor(writeClock / .05));
    }

    const bob = calm ? 0 : .03 * Math.sin((time * Math.PI * 2) / 2.2) * (1 - Y.legs); // on legs you stand
    const high = Math.max(rise + hover, AFLOAT) + bob - dip + Y.lift * Y.legs, [nx, ny, nz] = Y.neck;
    position.set(s.x + nx * Y.head, high + ny * Y.head, s.z + nz * Y.head);
    // for the body round you: its feet, how far a landing has bent it, and how long it still talks
    const feet = high - hover + (dip - bob) * Y.legs;
    Object.assign(Y, {
      x: s.x, y: feet, z: s.z, foot: s.y, high: high - feet, heading: s.heading ?? Y.heading,
      speed: Math.hypot(s.vx ?? 0, s.vz ?? 0), ground: s.ground !== false, hover: Boolean(s.hover), squash: (dip / hover) * Y.legs, ride: Boolean(s.ride),
      talk: Math.max(0, Y.talk - dt),
    });

    // the threads follow the path it really took
    const last = trailing[trailing.length - 1];
    if (last && Math.hypot(s.x - last[1], s.z - last[3]) > 3) trailing.length = 0; // it was put somewhere else
    trailing.push([time, position.x, position.y, position.z]);
    while (trailing.length > 2 && trailing[1][0] < time - .4) trailing.shift();
    const here = [position.x, position.y, position.z];
    for (let i = 0, k = trailing.length - 1; i < 8; i++) {
      const t = time - i * .05;
      while (k > 0 && trailing[k - 1][0] >= t) k--;
      const b = trailing[k], a = trailing[Math.max(0, k - 1)];
      const u = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 1;
      for (let j = 0; j < 3; j++) past[i * 3 + j] = a[j + 1] + (b[j + 1] - a[j + 1]) * u - here[j];
    }

    flicker = s.depth > .35 ? (calm ? .8 : .7 + .3 * Math.abs(Math.sin(time * 23) * Math.sin(time * 7.3))) : 1;
    grow(dt);

    // the heart stretches along the way it goes, and squashes
    const v = Math.hypot(s.vx ?? 0, s.vz ?? 0), k = clamp(v / 14.5, 0, 1), sq = clamp(squash, -.2, .25);
    const air = s.ground ? 0 : clamp(Math.abs(s.vy ?? 0) / 14, 0, 1), s1 = size * (1 + .05 * pulse + .16 * flare) * (Y.r / HEART) * (.2 + .8 * left);
    if (v > .5) ball.rotation.y = Math.atan2(s.vx, s.vz);
    ball.scaling.set(s1 * (1 - .05 * k + .5 * sq) * squeeze.x, s1 * (1 - sq + .1 * air) * squeeze.y, s1 * (1 + .15 * k + .5 * sq) * squeeze.x);
    ball.position.copyFrom(position);
    halo.position.copyFrom(position);
    marks.position.copyFrom(position);

    // the light it casts on what is round it
    if (light) {
      light.position.set(position.x, position.y + .45, position.z);
      light.intensity = (awake ? 4 : 1.5) * flicker * (1 + .8 * flare) * near * (1 + .35 * stage.now.gloom); // in the dark it lights further
      light.range = 9 + 5 * stage.now.gloom;
    }

    // where the ring is: on your floor, or on the water. In the air there is none to keep clear
    foot.set(s.x, s.ground ? Math.max(s.y, 0) : -999, s.z);
    if (s.ground && s.surface === 'land' && !(s.depth > 0)) slope.set(heightAt(s.x + .6, s.z) - heightAt(s.x - .6, s.z), heightAt(s.x, s.z + .6) - heightAt(s.x, s.z - .6)).scaleInPlace(1 / 1.2);
    else slope.set(0, 0);

    // the ring under it, on a quad of its own (light.js)
    if (s.ride) floor.hide(); // on Dusty, which is your place: the ring is drawn nearer, and would cover it
    else floor.show(position.x, position.z, s, stage.now.point, dt);

    run(s, dt);
  }

  // the shaders are told how things stand, once the camera is where it will be drawn from
  function face() {
    const eye = scene.activeCamera.position, m = scene.activeCamera.getViewMatrix().m;
    right.set(m[0], m[4], m[8]);
    up.set(m[1], m[5], m[9]);
    back.set(m[2], m[6], m[10]);
    near = .35 + .65 * smooth(3.8, 8.2, B.Vector3.Distance(eye, position));
    const power = lit * flicker * (1 + .8 * flare) * left, t = calm ? 0 : time, k = (Y.r / HEART) * (.2 + .8 * left);
    for (const mat of [glow, glass, silk]) {
      mat.setVector3('uEye', eye);
      mat.setFloat('uNear', near);
      mat.setFloat('uLit', power);
      mat.setFloat('uDeep', 2.6 + (.3 - 2.6) * Y.head);
    }
    glass.setFloat('uIris', Y.iris);
    glow.setVector2('uSize', size2.set(size * squeeze.x * k, size * squeeze.y * k));
    silk.setVector3('uHeart', position);
    for (const mat of [glow, silk]) {
      mat.setVector3('uFoot', foot);
      mat.setVector2('uSlope', slope);
    }
    silk.setArray3('uPast', past);
    silk.setFloat('uTime', t);
    silk.setFloat('uOpen', open);
    silk.setFloat('uSize', size * (1 + .05 * pulse + .16 * flare) * k);
    silk.setVector2('uSquash', squeeze);
    const chalked = fade * (1 - Y.body); // the marks are of things, not of parts: a body has none
    chalk.setVector2('uSize', size2);
    chalk.setFloats('uGrow', grown);
    chalk.setFloat('uFade', chalked);
    chalk.setFloat('uTime', t);
    chalk.setFloat('uNear', near);
    marks.setEnabled(!other && chalked > .02);
    // your name lies on the heart while that is .42 m or more. As a head it has the name over it, while you stand
    const over = Y.r < HEAD;
    plate?.place(over ? above.set(position.x, position.y + Y.r + .42, position.z) : position, over && still < .6 ? '' : name, typing,
      Math.floor(time * 2) % 2 === 0, awake ? written : 0, [squeeze.x, squeeze.y], over ? 1 : k);
  }

  return {
    position,
    update,
    // a light of the grass, at [x, y, z], flies up and into it (the light lesson: it takes one first)
    take([x, y, z]) {
      if (calm) return;
      meal = { x, y, z, age: 0 };
      for (let k = 0; k < 12; k++) throwUp(0, x + some(-.3, .3), y + some(-.3, .3), z + some(-.3, .3), some(-.8, .8), some(1.5, 3.5), some(-.8, .8));
    },
    // what you have now (hud.parts): things in your mind and your bag, tools, rules. New gold comes with a jump of light
    parts(now) {
      for (const key of Object.keys(asked)) {
        const value = now[key] ?? 0, more = value > asked[key];
        if (value === asked[key]) continue;
        asked[key] = value;
        due = due.filter(d => d.key !== key);
        due.push({ key, value, more, at: time + (more && !calm ? WAIT[key] : 0) });
      }
    },
    face,
    // where a mark is in the world, as it faced you in the last frame. part: 'rule', 'mind', 'tool' or 'bag'
    anchor(part, i = 0) {
      const spots = AT[part], [x, y, z] = spots[clamp(i, 0, spots.length - 1)], k = size * (Y.r / HEART);
      return position.add(right.scale(x * k * squeeze.x)).addInPlace(up.scale(y * k * squeeze.y)).addInPlace(back.scale(z * k));
    },
    // the marks in full light, also just after moving
    bright(on) {
      full = Boolean(on);
      if (calm) fade = !awake ? 0 : full || still > 1 ? 1 : .35;
    },
    // three quick squashes, without a sound. Nothing moves with reduced motion
    laugh() { Y.talk = 1.2; if (!calm) giggle = 0; },
    jump() {
      squashV += 4;
      for (let i = 0; i < 6; i++) throwUp(0, position.x + some(-.4, .4), position.y - .6, position.z + some(-.4, .4), some(-1, 1), some(-.5, .8), some(-1, 1));
    },
    land(fall) {
      dipV += 6.3 * clamp(.4 + fall * .25, .4, 1);
      const many = Math.round(clamp(4 + fall * 3, 4, 14) * (lv >= 3 ? .4 : 1));
      for (let i = 0; i < many; i++) {
        const a = (i / many) * Math.PI * 2 + some(0, .4), r = some(1.2, 2.6);
        throwUp(2, position.x + Math.cos(a) * .3, position.y - hover + .12, position.z + Math.sin(a) * .3, Math.cos(a) * r, some(0, .6), Math.sin(a) * r);
      }
    },
    // the name: being typed, or already known
    ask() { name = ''; awake = false; typing = true; written = 0; writeClock = 0; },
    say(typed) { if (typed.length > name.length) pulse = 1; name = typed; Y.talk = 1.2; },
    wake(called) { name = called; awake = true; typing = false; written = 0; writeClock = 0; squashV += 3; },
    known(called) { name = called; awake = true; typing = false; written = SAY.agent.length; size = 1; hover = HOVER; open = 1; lit = 1; },
    // seen or not: its parts, and the ring under it. Then update() and face() draw it while it is seen
    show(on) {
      for (const mesh of meshes) mesh.setEnabled(on && !(other && mesh === square));
      if (!on) { floor.hide(); for (let i = 0; i < 72; i++) motes.off(i); motes.done(); flying.forEach(f => { f.life = 0; }); }
    },
    // how much of it is left: it goes out like a lamp (0: gone)
    dim(k) { left = k; },
  };
}
