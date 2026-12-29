// WHAT DESIGN B PUTS INTO THE WORLD (docs/visual-comm/plan-b.md, 5.6): the slabs you are asked to step on, the arrowheads
// along your way, the ring at the goal and the beam over it. The picture draws them, the set asks for them (the service
// `mark` of the contract). One draw call each. The slabs are Moti's keys (view/moti.js) made small and plain.
//
//   createFloor(stage, { calm }) → { mark(id, spec), update(you, dt), probe(), end() }
//   mark(id, spec), null takes it away:
//     'goal'     { path: [[x, z]], ring: [x, z, r], beam, faint, left, free }    beam: true (over the ring), [x, z], or not at all
//                left: 0..1 of a job's time (not given: all of it). The ring empties with it, clockwise from its far side
//                free: m before the ring where the arrowheads end (not given: 3)
//                high: m the ring is lifted off the ground, round a light that floats over the grass (not given: 0)
//     'slab:…'   { at: [x, z], yaw, size: [w, d], glyph, tone: 'now|plain|learnt', down }
//                yaw: your view's (0 looks north). glyph: 'up' 'down' 'left' 'right' (an arrow), or a word, drawn as it is
//   update(you, dt): once a frame, before drawing. you: the walker { x, y, z, vx, vz, ground, depth }
//   point(id): where a slab lies, for where('slab:up'): [x, y, z, half its width], or null while there is none
//   probe(): what stands there now, as data
import { floorAt, shown } from '../world/here.js';
import { material } from './shade.js';
import { sign, FONT } from './text.js';

const HIGH = .18, BEVEL = .045, FOOT = -.07, SINK = .14, DOWN = .06, UP = .15; // the slab, and how it goes down and comes back
const HEAD = { gap: 1.8, first: 1.6, near: 1.1, end: 15, free: 3, most: 10 };     // the arrowheads
const BAND = .075;                                                             // half the ring's width, its dark rim in it
const BEAM = { high: 24, wide: 1.4, px: 50 };
const TURN = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }; // the arrows of the atlas
const DEPTH = 1.7;                                                             // a word lies this much longer in depth, which the view shortens

// ---- colours, as the screen is to show them. The stage tone maps (PBR neutral), then gammas, then adds contrast 1.3, so
// the shader has to give what comes out as this colour ----
const contrast = v => v + .3 * (v * v * (3 - 2 * v) - v);
export function linearFor(hex) {
  const flat = t => { let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (contrast(m) < t) lo = m; else hi = m; } return lo; };
  let c = [1, 3, 5].map(i => Math.min(.93, flat(parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2));
  const top = Math.max(...c);
  if (top >= .76) { // the shoulder of the tone curve, undone
    const d = .24, peak = d * d / (1 - top) - d + .76, g = 1 - 1 / (.15 * (peak - top) + 1);
    c = c.map(v => Math.max(0, (v - top * g) / (1 - g)) * peak / top);
  }
  const m = Math.min(...c), x = m < .04 ? Math.sqrt(m / 6.25) : m + .04;
  return c.map(v => v + x - m);
}
const col = hex => `vec3(${linearFor(hex).map(v => v.toFixed(4)).join(',')})`;

// ---- the slabs: top, bevelled edge, sides, and under the one that is now a pool of gold light ----
// The top of the one that is now is the warm end of the gold for areas (5.3), not #FFC46B: it stood off too little at the title
const SLAB_VERTEX = `precision highp float; attribute vec3 position; attribute vec4 a0, a1, a2; uniform mat4 viewProjection; varying vec4 v0, v1, v2;
void main(){ v0=a0; v1=a1; v2=a2; gl_Position=viewProjection*vec4(position,1.); }`;
const SLAB_FRAGMENT = `
varying vec4 v0, v1, v2; uniform sampler2D uGlyph; uniform float uLit;
const vec3 NTOP=${col('#FFB84D')}, NSIDE=${col('#A86A1C')}, NEDGE=${col('#FFE7BE')}, INKX=${col('#14203F')};
const vec3 PTOP=${col('#26396B')}, PSIDE=${col('#0A1430')}, PEDGE=${col('#C8DEFF')}, WHITEX=${col('#EAF4FF')}, MINTX=${col('#8FF5E1')};
void main(){
  float part=v1.x, tone=v1.y;
  bool gold=tone>.5&&tone<1.5, learnt=tone>1.5;
  vec3 top=gold?NTOP:PTOP, side=gold?NSIDE:PSIDE, edge=learnt?MINTX:gold?NEDGE:PEDGE, ink=learnt?MINTX:gold?INKX:WHITEX;
  float n=floor(v1.z+.5); vec2 g=v0.xy/v2.xy, cell=vec2(mod(n,4.),floor(n/4.+.01)); // rounded: it is not quite whole here
  vec2 uv=vec2((cell.x+.5+g.x*.5)/4.,1.-(cell.y+.5+g.y*.5)/2.);
  float mark=texture2D(uGlyph,uv).a*step(max(abs(g.x),abs(g.y)),.999);
  if(part>2.5){
    vec2 q=max(abs(v0.xy)-v0.zw,0.); float far=length(q);
    gl_FragColor=vec4(GOLD*.55*exp(-far*far/.14)*(1.-smoothstep(.45,.8,far))*uLit,0.); return;
  }
  vec3 c;
  if(part<.5){
    vec2 e=v0.zw-abs(v0.xy); float d=min(e.x,e.y), px=max(fwidth(d),.002);
    c=mix(top,edge,1.-smoothstep(.095-px,.095+px,d));
    c=mix(c,ink,mark);
  } else if(part<1.5) c=edge;
  else c=side*(.78+.22*v1.w);
  gl_FragColor=vec4(c*uLit,1.);
}`;

// ---- the arrowheads: a light chevron with a night rim, lying on the ground; a brighter wave runs towards the goal.
// Flat things on the land are drawn as if 1.2 m nearer to your eye (at the same place on the screen): the lips of the
// steps in the land do not hide them then ----
const NEARER = 'vec3 nearer(vec3 p){ return p+normalize(uEye-p)*1.2; }';
const HEAD_VERTEX = `precision highp float; attribute vec3 position; attribute vec4 a0; uniform mat4 viewProjection; uniform vec3 uEye; varying vec4 v0; ${NEARER}
void main(){ v0=a0; gl_Position=viewProjection*vec4(nearer(position),1.); }`;
const HEAD_FRAGMENT = `
#define LONG 1.45
varying vec4 v0; uniform float uFade, uWave;
float leg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
void main(){
  vec2 p=v0.xy*vec2(1.,1./LONG); float d=min(leg(p,vec2(0.,.22),vec2(-.34,-.14)),leg(p,vec2(0.,.22),vec2(.34,-.14)))-.11;
  float px=max(fwidth(d),.004), body=1.-smoothstep(-px,px,d), rim=1.-smoothstep(.044-px,.044+px,d);
  float far=distance(v0.zw,uMe.xz), at=mod(uTime,2.)*9.5-1., boost=uWave*exp(-(far-at)*(far-at)/1.4);
  vec3 c=mix(${col('#0A1430')},mix(${col('#FFE0A6')},${col('#FFF3D6')}*1.35,boost),body);
  float a=rim*uFade; gl_FragColor=vec4(c*a,a);
}`;

// ---- the ring at the goal: gold with a dark rim each side, breathing. While a job runs, what is left of its time is what
// is left of the gold: a hand goes round it clockwise, as you see it, from the far side, and leaves a dim track ----
const RING_VERTEX = `precision highp float; attribute vec3 position; attribute vec4 a0; uniform mat4 viewProjection; uniform vec3 uRing, uEye; uniform float uTime, uBreath; varying float vV; varying vec2 vC; ${NEARER}
void main(){ float r=uRing.z*(1.+.04*uBreath*sin(uTime*3.14159))+a0.z*${BAND.toFixed(4)}; vV=a0.z; vC=a0.xy; gl_Position=viewProjection*vec4(nearer(vec3(uRing.x+a0.x*r,position.y,uRing.y+a0.y*r)),1.); }`;
const RING_FRAGMENT = `
varying float vV; varying vec2 vC; uniform vec3 uRing; uniform float uFade, uLeft;
void main(){ float a=abs(vV), px=max(fwidth(a),.05); vec3 night=${col('#0A1430')}, c=mix(${col('#FFC46B')},night,smoothstep(.62-px,.62+px,a));
  float fill=step(.999,uLeft);
  if(uLeft>.001&&uLeft<.999){
    vec2 far=normalize(uRing.xy-uEye.xz), right=vec2(-far.y,far.x);
    float t=fract(atan(dot(vC,right),dot(vC,far))/6.28319), w=max(length(fwidth(vC)),.002);
    fill=smoothstep(-w,w,6.28319*min(t-(1.-uLeft),1.-t));
  }
  float k=uFade*(1.-smoothstep(1.-px,1.,a)); gl_FragColor=mix(vec4(night*.45,.45),vec4(c,1.),fill)*k; }`;

// ---- the beam over the goal: a white core, a thin dark strip each side, a gold glow; always turned to you ----
const BEAM_VERTEX = `precision highp float; attribute vec3 position; uniform mat4 viewProjection; uniform vec3 uBase, uEye; uniform vec2 uSize; varying vec2 vB;
void main(){ vec3 to=vec3(uEye.x-uBase.x,0.,uEye.z-uBase.z), r=normalize(cross(vec3(0.,1.,0.),to));
  vB=position.xy; gl_Position=viewProjection*vec4(uBase+r*position.x*uSize.x*.5+vec3(0.,position.y*uSize.y,0.),1.); }`;
const BEAM_FRAGMENT = `
varying vec2 vB; uniform float uFade;
void main(){
  float a=abs(vB.x), px=max(fwidth(a),.02), fade=1.-pow(clamp(vB.y,0.,1.),1.6);
  float core=1.-smoothstep(.22-px,.22+px,a), strip=smoothstep(.22-px,.22+px,a)*(1.-smoothstep(.38-px,.38+px,a));
  float glow=exp(-(a-.38)*(a-.38)/.09)*(1.-smoothstep(.75,1.,a))*(1.-core)*(1.-strip);
  vec3 c=${col('#FFF3D6')}*core*.96+${col('#0A1430')}*strip*.55+GOLD*glow*.75;
  float k=uFade*fade; gl_FragColor=vec4(c*k,(core*.96+strip*.55+glow*.3)*k);
}`;

// the height of what lies at x, z, seen from a height `from`: the land as it is drawn, a floor or the top of a thing, or
// the sea
function ground(x, z, from) {
  const f = floorAt(x, z, from);
  if (f.kind === 'sea') return 0;
  return f.kind === 'land' ? Math.max(shown(x, z), f.y) : f.y;
}

export function createFloor(stage, { calm = stage.calm } = {}) {
  const B = globalThis.BABYLON, { scene } = stage;
  const meshOf = (name, mat, order) => {
    const mesh = new B.Mesh(name, scene);
    Object.assign(mesh, { material: mat, isPickable: false, alwaysSelectAsActiveMesh: true, doNotSyncBoundingInfo: true, alphaIndex: order });
    mesh.setEnabled(false);
    return mesh;
  };
  const shader = (name, vertex, fragment, attributes, uniforms, samplers = []) =>
    material(stage, name, vertex, fragment, { attributes, uniforms, samplers, blend: B.Constants.ALPHA_PREMULTIPLIED });

  // ---- the slabs ----
  const atlas = sign(stage, 1024, 512), words = [];
  const slabMat = shader('floor slabs', SLAB_VERTEX, SLAB_FRAGMENT, ['position', 'a0', 'a1', 'a2'], ['uLit'], ['uGlyph']);
  slabMat.setTexture('uGlyph', atlas.texture);
  Object.assign(slabMat, { disableDepthWrite: false, forceDepthWrite: true }); // solid things, only their pool of light is see-through
  const slabMesh = meshOf('floor slabs', slabMat, 3);
  const slabs = new Map(); // id → { spec, tone, down, hit, sink, key, order, from, to, y }
  let stale = false, positions = null, baseY = null;

  // the cell of the atlas for a glyph, painted when a new word comes. → [cell, w, d]: the square it fills on the slab, in m.
  // An arrow is drawn long in depth, which the view shortens
  function cellOf(glyph, [w, d]) {
    if (glyph in TURN) return [Object.keys(TURN).indexOf(glyph), ...(glyph === 'up' || glyph === 'down' ? [w * .46, d * .66] : [w * .48, d * .64])];
    let i = words.findIndex(word => word.text === glyph);
    if (i < 0) { i = words.push({ text: glyph, aspect: 3 }) - 1; paint(); }
    // a word takes half of the slab's depth, or less where it would be wider than four fifths of the slab
    const deep = Math.min(d * .5, w * .8 * DEPTH / words[i].aspect);
    return [4 + (i % 4), deep * words[i].aspect / DEPTH, deep];
  }
  function paint() {
    atlas.draw(g => {
      g.strokeStyle = g.fillStyle = '#FFFFFF';
      g.lineCap = g.lineJoin = 'round';
      const cell = (i, fn) => {
        g.save();
        g.translate((i % 4 + .5) * 256, (Math.floor(i / 4) + .5) * 256);
        fn();
        g.restore();
      };
      Object.values(TURN).forEach((turn, i) => cell(i, () => {
        g.scale(256, 256);
        g.rotate(turn);
        g.lineWidth = .14;
        g.beginPath();
        g.moveTo(0, .36); g.lineTo(0, -.33);
        g.moveTo(-.28, -.06); g.lineTo(0, -.35); g.lineTo(.28, -.06);
        g.stroke();
      }));
      words.slice(0, 4).forEach((word, i) => cell(4 + i, () => { // stretched over its whole cell, whatever its shape
        g.font = `700 100px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'alphabetic';
        g.direction = /[\u0590-\u08FF]/.test(word.text) ? 'rtl' : 'ltr';
        const m = g.measureText(word.text), up = m.actualBoundingBoxAscent, under = m.actualBoundingBoxDescent;
        word.aspect = m.width / Math.max(1, up + under);
        g.scale(244 / m.width, 232 / Math.max(1, up + under));
        g.fillText(word.text, 0, (up - under) / 2);
      }));
    });
  }
  paint();

  // a slab lies on the highest of its middle and corners; where the land falls away from you (a terrace, a step) it stays
  // at your level as far as 1.1 m over the land, so that it can be read
  function heightOf(you, world, [hw, hd], from) {
    const g = ground(...world(0, 0), from);
    let y = g;
    for (const [lx, lz] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) y = Math.max(y, Math.min(g + .25, ground(...world(lx, lz), from)));
    return Math.max(y, Math.min(ground(you.x, you.z, from), g + 1.1));
  }
  function buildSlabs(you, from) {
    const P = [], A0 = [], A1 = [], A2 = [], I = [], glows = [], solids = [];
    const vert = (x, y, z, a0, a1, a2) => { P.push(x, y, z); A0.push(...a0); A1.push(...a1); A2.push(...a2); return P.length / 3 - 1; };
    const list = [...slabs.values()].sort((a, b) => a.order - b.order);
    for (const slab of list) {
      const { at: [cx, cz], yaw = 0, size = [1.5, 1.2], glyph = '' } = slab.spec, [w, d] = size;
      const hw = w / 2, hd = d / 2, c = Math.cos(yaw), s = Math.sin(yaw);
      const world = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
      const [cell, gw, gd] = cellOf(glyph, size);
      const tone = slab.tone === 'now' ? 1 : slab.tone === 'learnt' ? 2 : 0;
      const a2 = [gw / 2, gd / 2, 0, 0];
      slab.y ??= heightOf(you, world, [hw, hd], from);
      const y = slab.y;
      if (tone === 1) { // the pool of light: a sheet on the ground round it
        const R = .8, N = 6, at = [];
        for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
          const lx = -hw - R + (i / N) * (w + 2 * R), lz = -hd - R + (j / N) * (d + 2 * R), [x, z] = world(lx, lz);
          at.push(vert(x, Math.min(ground(x, z, from), y + .1) + .025, z, [lx, lz, hw, hd], [3, tone, 0, 0], a2));
        }
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
          const o = j * (N + 1) + i;
          glows.push(at[o], at[o + 1], at[o + N + 2], at[o], at[o + N + 2], at[o + N + 1]);
        }
      }
      slab.from = P.length / 3;
      const put = (lx, ly, lz, part, light = 1) => { const [x, z] = world(lx, lz); return vert(x, y + ly, z, [lx, lz, hw, hd], [part, tone, cell, light], a2); };
      const quad = (a, b2, c2, e) => solids.push(a, b2, c2, a, c2, e);
      const b = BEVEL, out = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]], in_ = [[-hw + b, -hd + b], [hw - b, -hd + b], [hw - b, hd - b], [-hw + b, hd - b]];
      for (let i = 0; i < 4; i++) { // the sides (the near one lit, the flanks a shade darker), then the bevel
        const j = (i + 1) % 4, light = i === 2 ? 1 : i === 0 ? .6 : .35;
        quad(put(out[i][0], FOOT, out[i][1], 2, light), put(out[j][0], FOOT, out[j][1], 2, light), put(out[j][0], HIGH - b, out[j][1], 2, light), put(out[i][0], HIGH - b, out[i][1], 2, light));
        quad(put(out[i][0], HIGH - b, out[i][1], 1), put(out[j][0], HIGH - b, out[j][1], 1), put(in_[j][0], HIGH, in_[j][1], 1), put(in_[i][0], HIGH, in_[i][1], 1));
      }
      quad(put(in_[0][0], HIGH, in_[0][1], 0), put(in_[1][0], HIGH, in_[1][1], 0), put(in_[2][0], HIGH, in_[2][1], 0), put(in_[3][0], HIGH, in_[3][1], 0));
      slab.to = P.length / 3;
    }
    I.push(...glows, ...solids);
    if (!I.length) { slabMesh.setEnabled(false); return; }
    positions = new Float32Array(P);
    baseY = P.filter((_, i) => i % 3 === 1);
    const data = new B.VertexData();
    Object.assign(data, { positions, indices: I });
    data.applyToMesh(slabMesh, true);
    for (const [kind, list_] of [['a0', A0], ['a1', A1], ['a2', A2]]) slabMesh.setVerticesData(kind, new Float32Array(list_), false, 4);
    for (const slab of slabs.values()) sinkTo(slab);
    slabMesh.updateVerticesData('position', positions);
    slabMesh.setEnabled(true);
  }
  function sinkTo(slab) {
    for (let v = slab.from; v < slab.to; v++) positions[v * 3 + 1] = baseY[v] - slab.sink;
  }
  function moveSlabs(dt) {
    let moved = false;
    for (const slab of slabs.values()) {
      slab.hit = Math.max(0, slab.hit - dt);
      const to = slab.down || slab.hit > 0 ? SINK : 0;
      if (slab.sink === to) continue;
      slab.sink = calm ? to : to > slab.sink ? Math.min(to, slab.sink + dt * SINK / DOWN) : Math.max(to, slab.sink - dt * SINK / UP);
      if (positions && slab.to) { sinkTo(slab); moved = true; }
    }
    if (moved) slabMesh.updateVerticesData('position', positions);
  }

  // ---- the arrowheads ----
  const headMat = shader('floor arrowheads', HEAD_VERTEX, HEAD_FRAGMENT, ['position', 'a0'], ['uFade', 'uWave']);
  const headMesh = meshOf('floor arrowheads', headMat, 3.1);
  const headAt = new Float32Array(HEAD.most * 12), headA = new Float32Array(HEAD.most * 16); // one quad each
  {
    const I = [];
    for (let h = 0; h < HEAD.most; h++) I.push(h * 4, h * 4 + 1, h * 4 + 2, h * 4, h * 4 + 2, h * 4 + 3);
    const data = new B.VertexData();
    Object.assign(data, { positions: headAt, indices: I });
    data.applyToMesh(headMesh, true);
    headMesh.setVerticesData('a0', headA, true, 4);
  }
  let heads = [], headKey = '', fade = 0, away = 0, air = 0;

  // lengths along a path, the nearest place of it to a point, and the point and way at a length
  function walk(path) {
    const cum = [0];
    for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const total = cum[cum.length - 1];
    const nearest = (x, z) => {
      let best = { s: 0, d: Infinity };
      for (let i = 1; i < path.length; i++) {
        const [ax, az] = path[i - 1], dx = path[i][0] - ax, dz = path[i][1] - az, len = cum[i] - cum[i - 1];
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (len * len || 1))), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d < best.d) best = { s: cum[i - 1] + t * len, d };
      }
      return best;
    };
    const point = s => {
      let i = 1;
      while (i < path.length - 1 && cum[i] < s) i++;
      const len = cum[i] - cum[i - 1] || 1, t = Math.max(0, Math.min(1, (s - cum[i - 1]) / len));
      return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * t, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * t];
    };
    return { total, nearest, point };
  }
  function placeHeads(goal, you) {
    const path = goal?.path;
    if (!path || path.length < 2) { heads = []; return; }
    const way = walk(path), here = way.nearest(you.x, you.z).s;
    const ring = goal.ring, end = path[path.length - 1];
    let last = Math.min(way.total, here + HEAD.end);
    if (ring && Math.hypot(end[0] - ring[0], end[1] - ring[1]) < 2) last = Math.min(last, way.total - (ring[2] ?? 1.3) - (goal.free ?? HEAD.free));
    const make = s => {
      const [x, z] = way.point(s), [ax, az] = way.point(Math.max(0, s - .5)), [bx, bz] = way.point(Math.min(way.total, s + .5)), l = Math.hypot(bx - ax, bz - az) || 1;
      return { x, z, s, dx: (bx - ax) / l, dz: (bz - az) / l };
    };
    // those that lie on the way still, stay where they are; the rest is filled in
    heads = heads.map(h => ({ h, at: way.nearest(h.x, h.z) })).filter(({ at }) => at.d < .5 && at.s >= here + HEAD.near && at.s <= last + .1)
      .map(({ h, at }) => Object.assign(make(at.s), { x: h.x, z: h.z })).sort((a, b) => a.s - b.s)
      .filter((h, i, all) => !i || h.s - all[i - 1].s > 1.2);
    if (!heads.length) { if (last >= here + HEAD.first) heads.push(make(here + HEAD.first)); else return; }
    for (let s = heads[0].s - HEAD.gap; s >= here + HEAD.first - .05; s -= HEAD.gap) heads.unshift(make(s));
    for (let s = heads[heads.length - 1].s + HEAD.gap; s <= last && heads.length < HEAD.most; s += HEAD.gap) heads.push(make(s));
    heads.length = Math.min(heads.length, HEAD.most);
  }
  function drawHeads(you) {
    const key = heads.map(h => `${h.x.toFixed(2)},${h.z.toFixed(2)},${h.dx.toFixed(2)},${h.dz.toFixed(2)}`).join(';');
    if (key === headKey) return;
    headKey = key;
    headAt.fill(0);
    heads.forEach((h, n) => {
      const rx = -h.dz, rz = h.dx, from = you.y + 1.2; // right of the way it points
      const corners = [[-.54, -.46], [.54, -.46], [.54, .59], [-.54, .59]].map(([lx, ly]) => ({ lx, ly, x: h.x + rx * lx + h.dx * ly, z: h.z + rz * lx + h.dz * ly }));
      // it lies flat, on the highest ground under it: a step's edge under it does not break its shape
      const top = (x, z) => Math.max(0, ground(x, z, from)); // in the shallows they lie on the water
      const low = top(h.x, h.z), y = Math.min(low + .65, Math.max(low, ...corners.map(c => top(c.x, c.z)))) + .035;
      corners.forEach(({ lx, ly, x, z }, i) => {
        headAt.set([x, y, z], (n * 4 + i) * 3);
        headA.set([lx, ly, h.x, h.z], (n * 4 + i) * 4);
      });
    });
    headMesh.updateVerticesData('position', headAt);
    headMesh.updateVerticesData('a0', headA);
  }

  // ---- the ring and the beam ----
  const ringMat = shader('floor ring', RING_VERTEX, RING_FRAGMENT, ['position', 'a0'], ['uRing', 'uBreath', 'uFade', 'uLeft']);
  const ringMesh = meshOf('floor ring', ringMat, 3.2);
  const beamMat = shader('floor beam', BEAM_VERTEX, BEAM_FRAGMENT, ['position'], ['uBase', 'uSize', 'uFade']);
  const beamMesh = meshOf('floor beam', beamMat, 3.3);
  {
    const data = new B.VertexData();
    Object.assign(data, { positions: [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], indices: [0, 1, 2, 0, 2, 3] });
    data.applyToMesh(beamMesh);
  }
  const SEG = 72;
  let ringKey = '';
  function drawRing([cx, cz, r = 1.3], from, high = 0) {
    const key = `${cx.toFixed(2)},${cz.toFixed(2)},${r},${high}`;
    if (key === ringKey) return;
    ringKey = key;
    const P = [], A = [], I = [], turn = i => (i / SEG) * Math.PI * 2;
    const under = Array.from({ length: SEG }, (_, i) => ground(cx + Math.cos(turn(i)) * r, cz + Math.sin(turn(i)) * r, from));
    // a small ring lies in the plane that fits the ground under it: a step's edge does not break its round, which is a
    // clock. The wide one round a meadow goes with the ground
    const fit = fn => under.reduce((sum, y, i) => sum + y * fn(turn(i)), 0) / SEG, mid = fit(() => 1), east = 2 * fit(Math.cos), south = 2 * fit(Math.sin);
    for (let i = 0; i <= SEG; i++) {
      const c = Math.cos(turn(i)), s = Math.sin(turn(i)), y = (r <= 3 ? mid + east * c + south * s : under[i % SEG]) + .05 + high;
      for (const v of [-1, 1]) { P.push(cx, y, cz); A.push(c, s, v, 0); }
      if (i < SEG) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    }
    const data = new B.VertexData();
    Object.assign(data, { positions: P, indices: I });
    data.applyToMesh(ringMesh);
    ringMesh.setVerticesData('a0', A, false, 4);
    ringMat.setVector3('uRing', new B.Vector3(cx, cz, r));
  }

  let goal = null, beam = null, order = 0, lastY = null, lit = -1;
  const base = new B.Vector3(), size = new B.Vector2();

  function mark(id, spec) {
    if (id === 'goal') {
      goal = spec ? { ...spec } : null;
      if (!spec) { heads = []; headKey = ringKey = ''; beam = null; for (const m of [headMesh, ringMesh, beamMesh]) m.setEnabled(false); }
      return;
    }
    if (!id.startsWith('slab:')) return;
    const was = slabs.get(id);
    if (!spec) { if (slabs.delete(id)) stale = true; return; }
    const key = JSON.stringify([spec.at, spec.yaw, spec.size, spec.glyph, spec.tone]), place = JSON.stringify([spec.at, spec.size]);
    const slab = was ?? { sink: 0, hit: 0, down: false, order: order++, from: 0, to: 0 };
    if (spec.down && !slab.down) slab.hit = calm ? 0 : DOWN;
    Object.assign(slab, { spec: { ...spec }, down: Boolean(spec.down), tone: spec.tone ?? 'plain' });
    if (slab.place !== place) { slab.place = place; slab.y = null; } // its height is measured anew where it moved
    if (slab.key !== key) { slab.key = key; stale = true; }
    slabs.set(id, slab);
  }

  function update(you, dt) {
    const from = you.y + 1.4;
    // what lies on the ground was measured from the height you were at: measured again when you are far above or below
    if (lastY === null) lastY = you.y;
    else if (Math.abs(you.y - lastY) > 3) { lastY = you.y; stale = true; headKey = ringKey = ''; for (const slab of slabs.values()) slab.y = null; }
    const lift = 1 / (1 + .4 * Math.round((stage.now.gloom ?? 0) * 24) / 24); // the stage lifts a dark place: not these
    if (lift !== lit) { lit = lift; slabMat.setFloat('uLit', lit); }
    if (stale) { stale = false; buildSlabs(you, from); }
    moveSlabs(dt);

    if (!goal) return;
    placeHeads(goal, you);
    // they step back in the air and in deep water; in the shallows they stay, for there you need them (J2, F1-1). Walked
    // away from for 3 s, they fade to a third
    air = you.ground === false ? air + dt : 0;
    let to = 0;
    if (air < .25 && !(you.depth > 1.2)) to = goal.faint ? 1 / 3 : 1;
    if (goal.path?.length > 1) {
      const way = walk(goal.path), here = way.nearest(you.x, you.z).s, [ax, az] = way.point(here + 4), dx = ax - you.x, dz = az - you.z, l = Math.hypot(dx, dz) || 1;
      away = ((you.vx ?? 0) * dx + (you.vz ?? 0) * dz) / l < -1 ? away + dt : 0;
      if (away > 3) to = Math.min(to, 1 / 3);
    }
    fade = calm ? to : fade + (to - fade) * (1 - Math.exp(-8 * dt));
    drawHeads(you);
    headMat.setFloat('uFade', fade);
    headMat.setFloat('uWave', calm ? 0 : 1);
    headMesh.setEnabled(heads.length > 0 && fade > .01);

    const ring = goal.ring;
    if (ring) {
      drawRing(ring, from, goal.high ?? 0);
      ringMat.setFloat('uBreath', calm ? 0 : 1);
      ringMat.setFloat('uFade', 1);
      ringMat.setFloat('uLeft', goal.left ?? 1);
    }
    ringMesh.setEnabled(Boolean(ring));
    const spot = Array.isArray(goal.beam) ? goal.beam : goal.beam && ring ? ring : null;
    beam = null;
    if (spot) {
      base.set(spot[0], ground(spot[0], spot[1], from) - .2, spot[1]);
      const seen = stage.project({ x: base.x, y: base.y + 2, z: base.z });
      const wide = Math.max(BEAM.wide, seen ? BEAM.px / seen.per : 0);
      beamMat.setVector3('uBase', base);
      beamMat.setVector2('uSize', size.set(wide, BEAM.high));
      beamMat.setFloat('uFade', 1);
      beam = { at: [spot[0], spot[1]], wide };
    }
    beamMesh.setEnabled(Boolean(spot));
  }

  return {
    mark,
    update,
    point(id) {
      const s = slabs.get(id);
      return s && typeof s.y === 'number' ? [s.spec.at[0], s.y + HIGH, s.spec.at[1], (s.spec.size ?? [1.5, 1.2])[0] / 2] : null;
    },
    probe: () => ({
      slabs: [...slabs.entries()].map(([id, s]) => ({ id, at: s.spec.at, y: s.y, size: s.spec.size, tone: s.tone, down: s.down, sink: s.sink })),
      heads: heads.map(h => [h.x, h.z]), headFade: fade, ring: goal?.ring ?? null, left: goal?.left ?? 1, beam,
    }),
    end() {
      for (const mesh of [slabMesh, headMesh, ringMesh, beamMesh]) mesh.dispose();
      for (const mat of [slabMat, headMat, ringMat, beamMat]) mat.dispose();
      atlas.texture.dispose();
    },
  };
}
