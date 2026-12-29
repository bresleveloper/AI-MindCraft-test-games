// sill: its picture, built within 260 m and put away beyond 330 m (architecture.md, section 5). DRESS's file.
// The Window behind the ledge is isle/view/window.js's. Here: Tirza, the old flip phone, up out of the water on the
// ledge (her look from the first island, view/home/tirza.js, without her sand), dripping into a puddle. In the first show
// something splashes against the ledge twice and there she is: after its third card (stage.now.card), or when you walk up.
// And DEAR RONI, Moti's letter on an easel by the Window (game/data/island/quest-letter.json, spot [30, 562]): there once
// you have a part of your own, empty until you have helped him.
import { material } from '../../../view/shade.js';
import { sign, write } from '../../../view/text.js';
import { heightAt } from '../../land.js';
import { signs } from '../toys.js';

const AT = [-28, 548];                       // the story's spot 'tirza' (game/data/island/road.json)
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };

// her drops: where from (her own metres), how often, and when in the round
const DRIPS = [[.64, 1.45, -.05, 1.7, 0], [-.86, 1.36, -.3, 2.3, .4], [.86, 1.36, -.3, 1.9, .75], [-.62, .12, .95, 1.4, .2], [.5, .1, 1.05, 2.1, .55], [-.9, .9, .05, 1.2, .85]];
const FALL = .5; // s a drop takes to reach the ledge
const BURST = 22;

// ---- shapes of glass ----
// a rounded slab standing in x and y, d thick, its front +z; p: its middle
function slab(b, p, [w, h, d], { r = Math.min(w, h) * .2, bevel = .06, steps = 4 } = {}) {
  const rr = Math.max(.001, Math.min(r, w / 2 - .001, h / 2 - .001)), outline = [];
  [[w / 2 - rr, h / 2 - rr], [rr - w / 2, h / 2 - rr], [rr - w / 2, rr - h / 2], [w / 2 - rr, rr - h / 2]].forEach(([cx, cy], q) => {
    for (let i = 0; i <= steps; i++) { const a = (q + i / steps) * PI / 2; outline.push([cx + rr * Math.cos(a), -(cy + rr * Math.sin(a))]); }
  });
  b.push(p).push([0, 0, 0], [PI / 2, 0, 0]).sheet(outline, -d / 2, d / 2, { bevel, bottom: true, foot: .8 }).pop().pop();
}
function ball(b, [x, y, z], r, seg = 10) {
  const [rx, ry, rz] = Array.isArray(r) ? r : [r, r, r], rows = Math.max(4, Math.round(seg * .6));
  const at = (i, j) => {
    const a = i / seg * TAU, t = j / rows * PI, n = [Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a)];
    return { p: [x + n[0] * rx, y + n[1] * ry, z + n[2] * rz], n: unit([n[0] / rx, n[1] / ry, n[2] / rz]) };
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    b.quad(q[0].p, q[1].p, q[2].p, q[3].p, { rim: false, n: q.map(v => v.n) });
  }
}
// a ring facing you ('z'), sideways ('x') or lying flat ('y')
function hoop(b, [x, y, z], R, r, axis = 'z', seg = 24) {
  const [u, v, w] = axis === 'y' ? [[1, 0, 0], [0, 0, 1], [0, 1, 0]] : axis === 'z' ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : [[0, 0, 1], [0, 1, 0], [1, 0, 0]];
  const at = i => { const a = TAU * i / seg; return [0, 1, 2].map(j => [x, y, z][j] + (u[j] * Math.cos(a) + v[j] * Math.sin(a)) * R); };
  b.tube(Array.from({ length: seg + 1 }, (_, i) => at(i)), r, 5);
}

// her puddle: wet and dark with the sky in it, the rings of her drops and the two big ones of the splash
const PUDDLE_VERTEX = `precision highp float; attribute vec3 position; uniform mat4 world, viewProjection; varying vec3 vP; varying vec2 vM;
void main(){ vec4 p=world*vec4(position,1.); vP=p.xyz; vM=position.xz; gl_Position=viewProjection*p; }`;
const PUDDLE_FRAGMENT = `
varying vec3 vP; varying vec2 vM; uniform float uT; uniform vec2 uSplash;
float round1(vec2 at, float R, float w){ return 1.-smoothstep(.0,w,abs(length(vM-at)-R)); }
void main(){
  float r=length(vM), a=atan(vM.y,vM.x+1e-4);
  float edge=2.3+.3*sin(a*3.+1.)+.18*sin(a*7.)+.1*sin(a*13.+2.), wet=1.-smoothstep(edge-.18,edge,r), line=0.;
  ${DRIPS.map(([x, , z, every, phase]) => `{ float age=fract(uT/${every.toFixed(2)}+${phase.toFixed(2)})*${every.toFixed(2)}; if(age<1.) line+=(round1(vec2(${x.toFixed(2)},${z.toFixed(2)}),age*.95,.055)+.5*round1(vec2(${x.toFixed(2)},${z.toFixed(2)}),age*.5,.045))*(1.-age); }`).join('\n  ')}
  for(int i=0;i<2;i++){ float s=i==0?uSplash.x:uSplash.y; if(s<0.||s>1.8) continue; float R=.6+s*3.4;
    line+=(round1(vec2(0.),R,.14)+.6*round1(vec2(0.),R*.62,.1))*(1.-s/1.8)*1.3; }
  vec3 V=vP-uEye; float dist=length(V); V/=dist;
  float F=.08+.92*pow(1.-clamp(-V.y,0.,1.),4.);
  vec3 c=mix(vec3(.003,.016,.035),skyAt(normalize(vec3(V.x,abs(V.y)+.05,V.z))),.25+F*.55);
  c+=vec3(.3,.7,.95)*smoothstep(edge-.3,edge-.1,r)*wet*.35+vec3(.55,.92,1.)*min(line,1.3)*.85;
  float al=max(wet*.78,min(line,1.)*.85);
  gl_FragColor=vec4(haze(c,V,dist)*al,al);
}`;

// her screen: the notes she keeps for you, in your own handwriting
function paintScreen(g) {
  const W = 384, H = 320, sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#17103A');
  sky.addColorStop(1, '#2C2064');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#DCCBFF';
  for (let i = 0; i < 4; i++) g.fillRect(24 + i * 17, 46 - i * 9, 11, 10 + i * 9);
  g.strokeStyle = '#DCCBFF';
  g.lineWidth = 5;
  g.strokeRect(290, 20, 68, 40);
  g.beginPath(); g.moveTo(290, 20); g.lineTo(324, 45); g.lineTo(358, 20); g.stroke();
  g.fillStyle = '#F4EEFF';
  g.beginPath(); g.roundRect(56, 80, 272, 212, 16); g.fill();
  g.fillStyle = '#FF8FD8';
  g.fillRect(84, 80, 8, 212);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 6; i++) {
    const y = 122 + i * 30;
    g.fillStyle = 'rgba(120, 100, 200, .22)';
    g.fillRect(70, y + 7, 244, 2);
    g.strokeStyle = '#33246E';
    g.lineWidth = 4;
    g.lineCap = 'round';
    let x = 104;
    const to = i === 5 ? 200 : 260 + rnd() * 44;
    while (x < to) { // words: a little wave each
      const w = 18 + rnd() * 30;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 6; k <= w; k += 6) g.quadraticCurveTo(x + k - 3, y - 10 + rnd() * 14, x + k, y - rnd() * 3);
      g.stroke();
      x += w + 12;
    }
  }
}

// ---- DEAR RONI ----
const SHEET = { x: 30, z: 564, w: 2.3, h: 2.8, low: .75, turn: Math.atan2(0 - 30, 540 - 564) }; // it faces the Sill
export const WORDS = { dear: 'DEAR RONI,', printer: 'THE PRINTTER WORKS AGAIN.' };
const paintLetter = written => (g, w, h) => {
  g.fillStyle = '#F4F7FF';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#9CC6FF';
  g.fillRect(w * .11, 0, Math.max(2, w * .008), h);
  write(g, WORDS.dear, w * .16, h * .15, { size: Math.round(h * .085), weight: 700, colour: '#1B2450', most: w * .78 });
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 11; i++) {
    const y = Math.round(h * (.25 + i * .064));
    g.fillStyle = 'rgba(40, 60, 150, .2)';
    g.fillRect(w * .16, y + 4, w * .76, 2);
    if (!written) continue;
    if (i === 2) { // the best mistake, underlined, and not in red
      const wide = write(g, WORDS.printer, w * .16, y, { size: Math.round(h * .043), weight: 700, colour: '#1B2450', most: w * .76 });
      g.fillStyle = '#1E6FFF';
      g.fillRect(w * .16, y + 6, wide, 3);
      continue;
    }
    g.strokeStyle = '#33407A';
    g.lineWidth = Math.max(2, w * .009);
    g.lineCap = 'round';
    let x = w * .16;
    const to = w * (i === 10 ? .5 : .76 + rnd() * .14);
    while (x < to) { // handwriting: a little wave for each word
      const long = w * (.05 + rnd() * .09);
      g.beginPath();
      g.moveTo(x, y - 3);
      for (let k = 7; k <= long; k += 7) g.quadraticCurveTo(x + k - 3.5, y - 12 + rnd() * 16, x + k, y - 2 - rnd() * 4);
      g.stroke();
      x += long + w * .035;
    }
  }
};

function easel(stage, kit) {
  const { x, z, w, h, low, turn } = SHEET, y = heightAt(x, z), s = Math.sin(turn), c = Math.cos(turn);
  const at = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
  const b = kit.build();
  b.at(x, y, z, turn);
  b.paint('#C3CEEE', '#E6F0FF', { glow: .2, power: 1.1 });
  for (const k of [-1, 1]) b.tube([[k * (w / 2 + .18), 0, .2], [k * (w / 2 + .09), low + h + .22, -.1]], .055, 6); // beside the sheet
  b.tube([[0, 0, -1.25], [0, low + h + .2, -.14]], .05, 6);
  b.box(0, low - .05, .07, w + .36, .09, .2, { bevel: .02 });
  b.box(0, low + h + .13, -.09, w + .28, .09, .09, { bevel: .02 });
  b.paint('#27305C', '#8FA6DA', { glow: .15 }).box(0, low + h / 2, -.05, w + .06, h + .06, .06, { bevel: 0 }); // its back
  // the sheets he threw away, at its foot
  b.paint('#E6ECFF', '#FFFFFF', { glow: .18 });
  for (const [px, pz, r] of [[-1.45, .55, .14], [-.95, 1.05, .11], [1.35, .85, .16], [1.75, .2, .12], [.55, 1.3, .1], [-1.9, .15, .13], [.9, -.55, .12]]) ball(b, [px, r * .8, pz], [r, r * .82, r * .94], 6);
  b.here();
  const frame = b.done('isle letter easel', { cast: false });
  const face = (written, name) => signs(stage, kit, name, [{ x: at(0, 0, .0)[0], y: y + low + h / 2, z: at(0, 0, .0)[2], face: turn + PI, w, h, paint: paintLetter(written) }], { level: .92 });
  const empty = face(false, 'isle letter empty'), full = face(true, 'isle letter written');
  const cur = kit.build();
  cur.at(x, y, z, turn);
  cur.paint('#1E6FFF', '#CFE2FF', { glow: 1.4 }).box(-w / 2 + .42, low + h * .775, .03, .045, .2, .012, { bevel: 0 });
  cur.here();
  const cursor = cur.done('isle letter cursor', { cast: false });
  const lamp = kit.lights('isle letter lamp', [[...at(0, low + h + .28, .25), .07, 1.2, 1.5, 2.2, .9]]);
  let shown = null;
  return {
    update(you, clock) {
      const p = you.parts ?? {}, there = Boolean(p.legs || p.arms || p.heart || p.voice), done = Boolean(you.gifts?.letter);
      const now = there ? (done ? 2 : 1) : 0;
      if (now !== shown) {
        shown = now;
        for (const m of [frame, lamp.mesh]) m.setEnabled(now > 0);
        empty.mesh.setEnabled(now === 1);
        full.mesh.setEnabled(now === 2);
      }
      cursor.setEnabled(now === 1 && clock % 1.1 < .6);
    },
    dispose() {
      for (const m of [frame, cursor, lamp.mesh]) m.dispose();
      empty.dispose();
      full.dispose();
    },
  };
}

export function* build({ stage, kit }) {
  const B = globalThis.BABYLON, scene = stage.scene, [X, Z] = AT, ground = heightAt(X, Z);
  const node = new B.TransformNode('isle tirza', scene);
  node.position.set(X, ground, Z);
  node.scaling.setAll(1.15);
  const body = new B.TransformNode('isle tirza body', scene);
  body.parent = node;

  // the hinge; the lower half lies back from it, the upper one stands up from it
  const H = [0, 1.42, -.3], A = 52 * PI / 180, L = 6 * PI / 180, LOW = 2.14, UP = 1.92;
  const low = [0, H[1] - Math.sin(A) * LOW / 2, H[2] + Math.cos(A) * LOW / 2], up = [0, H[1] + Math.cos(L) * UP / 2, H[2] - Math.sin(L) * UP / 2];
  const lid = (x, y, z) => [x, up[1] + y * Math.cos(L) + z * Math.sin(L), up[2] - y * Math.sin(L) + z * Math.cos(L)];
  const b = kit.build();
  const dress = (hex, { rim = hex, k = .34, glow = .12, power = 1 } = {}) => b.paint(hex, rim, { k, glow, power });
  const lit = (hex, glow = 1.1) => b.paint(hex, hex, { k: .6, glow, power: 0 });
  // the lower half: lilac glass, a darker face plate, the lit keys
  b.push(low, [A - PI / 2, 0, 0]);
  dress('#A885F5', { rim: '#E6D8FF', k: .3, glow: .14, power: 1.2 });
  slab(b, [0, 0, 0], [1.62, LOW, .3], { r: .38, bevel: .085, steps: 5 });
  dress('#54409A', { rim: '#C3ACFF', k: .4, glow: .1, power: .6 });
  slab(b, [0, .03, .156], [1.36, 1.86, .02], { r: .24, bevel: .008 });
  const key = (x, y, sx, sy, hex, glow = .6, k = .6) => { dress(hex, { rim: '#FFFFFF', k, glow, power: .75 }); slab(b, [x, y, .19], [sx, sy, .075], { r: sy * .46, bevel: .028, steps: 3 }); };
  key(-.45, .8, .34, .11, '#A993EA', .3);
  key(.45, .8, .34, .11, '#A993EA', .3);
  key(-.47, .6, .3, .18, '#5CF2A5', 1, .45);
  key(.47, .6, .3, .18, '#FF5C7A', 1, .45);
  dress('#EFE6FF', { k: .55, glow: .8, power: .6 });
  hoop(b, [0, .66, .2], .18, .042, 'z', 30);
  ball(b, [0, .66, .19], [.088, .088, .05], 14);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) key((c - 1) * .43, .34 - r * .25, .34, .18, '#C9B4FF', .6);
  lit('#E6D8FF', .9);
  for (const x of [-.1, 0, .1]) ball(b, [x, -.86, .165], [.02, .02, .012], 6);
  b.pop();
  yield;
  // the hinge: a barrel with rings of light
  dress('#6E55C8', { rim: '#E6D8FF', k: .4, glow: .15 });
  b.tube([[-.88, H[1], H[2]], [.88, H[1], H[2]]], .168, 18);
  lit('#F1EAFF', .9);
  for (const x of [-.8, -.3, .3, .8]) hoop(b, [x, H[1], H[2]], .173, Math.abs(x) > .5 ? .024 : .012, 'x');
  // the upper half: the frame of her screen, where she hears, her eye, her feeler
  b.push(up, [-L, 0, 0]);
  dress('#BA9DFF', { rim: '#F2ECFF', k: .3, glow: .14, power: 1.25 });
  slab(b, [0, 0, 0], [1.62, UP, .26], { r: .38, bevel: .085, steps: 5 });
  dress('#1A1236', { rim: '#C9A2FF', k: .9, glow: 0, power: .75 });
  slab(b, [0, -.08, .13], [1.38, 1.18, .035], { r: .1, bevel: .012 });
  dress('#0C0818', { rim: '#D9C8FF', k: 1, glow: 0, power: .95 });
  for (let i = 0; i < 3; i++) b.box(0, .66 + i * .085, .133, .44 - i * .1, .036, .024, { bevel: .008 });
  dress('#0C0818', { k: 1, glow: 0, power: 0 });
  ball(b, [.45, .72, .128], [.056, .056, .03], 12);
  lit('#C9A2FF', 1);
  hoop(b, [.45, .72, .136], .068, .012);
  lit('#FFFFFF', 1.4);
  ball(b, [.432, .742, .158], [.014, .014, .008], 6);
  dress('#8E6BE0', { rim: '#E6D8FF', k: .42, glow: .25, power: .8 });
  b.tube([[.54, .9, -.03], [.63, 1.38, -.05]], [.058, .036], 8);
  lit('#E6D8FF', .8);
  for (const k of [.25, .5, .75]) hoop(b, [.54 + .09 * k, .9 + .48 * k, -.03 - .02 * k], .058 - .02 * k, .008, 'y', 14);
  lit('#F5F0FF', 1.5);
  ball(b, [.64, 1.45, -.052], .085, 12);
  dress('#C9A2FF', { k: .45, glow: .4 });
  for (const [y, h] of [[.34, .2], [.04, .32]]) b.box(-.83, y, -.02, .06, h, .12, { bevel: .025 });
  hoop(b, [-.86, .6, .03], .062, .018, 'z', 18);
  b.pop();
  b.done('isle tirza glass', { parent: body, cast: false });
  yield;
  const glass = sign(stage, 384, 320);
  glass.draw(paintScreen);
  const corners = [lid(-.62, -.59, .1495), lid(.62, -.59, .1495), lid(.62, .43, .1495), lid(-.62, .43, .1495)];
  kit.picture('isle tirza screen', [{ p: corners, n: [0, Math.sin(L), Math.cos(L)] }], glass.texture, { level: 1.3, parent: body });
  // a charm on a string, at her ear
  const charm = new B.TransformNode('isle tirza charm', scene);
  charm.parent = body;
  charm.position.set(...lid(-.9, .56, .04));
  const c = kit.build();
  c.paint('#E6D8FF', '#E6D8FF', { glow: .5, power: 0, k: .6 }).tube([[0, 0, 0], [0, -.48, 0]], .011, 5);
  c.paint('#FF8FD8', '#FF8FD8', { glow: .9, power: 0, k: .5 });
  ball(c, [-.056, -.54, 0], .072, 12);
  ball(c, [.056, -.54, 0], .072, 12);
  c.tube([[0, -.555, 0], [0, -.69, 0]], [.112, .004], 14);
  c.done('isle tirza charm', { parent: charm, cast: false });
  const lamps = kit.lights('isle tirza lamps', [[...lid(-.53, .6, .16), .03, .25, 1.6, .8, .7], [...lid(.64, 1.45, .04), .05, 1.5, 1.3, 1.9, .9]], { parent: body });
  yield;
  // her drops and the splash, and the puddle under her
  const water = kit.lights('isle tirza water', Array.from({ length: DRIPS.length + 2 * BURST }, () => [0, 0, 0, 0, .6, 1.1, 1.4, .4]), { parent: node });
  const puddle = new B.Mesh('isle tirza puddle', scene), data = new B.VertexData();
  Object.assign(data, { positions: [-6, .035, 6, 6, .035, 6, 6, .035, -6, -6, .035, -6], indices: [0, 1, 2, 0, 2, 3] });
  data.applyToMesh(puddle);
  const wet = material(stage, 'isle puddle', PUDDLE_VERTEX, PUDDLE_FRAGMENT, { attributes: ['position'], uniforms: ['uT', 'uSplash'], blend: B.Constants.ALPHA_PREMULTIPLIED });
  wet.zOffset = -2;
  Object.assign(puddle, { material: wet, isPickable: false, parent: node, alphaIndex: 0 });
  const splash = new B.Vector2(-1, -1);
  wet.setVector2('uSplash', splash);
  wet.setFloat('uT', 0);

  const seeds = Array.from({ length: 2 * BURST }, (_, i) => {
    const r = Math.sin(i * 91.7) * 43758.5453, q = r - Math.floor(r), s = Math.sin(i * 17.3) * 9733.1, v = s - Math.floor(s);
    return { a: (i % BURST) / BURST * TAU + q * .25, out: 1.1 + v * 1.8, up: 3.2 + q * 3, size: .05 + v * .05 };
  });
  yield;
  const letter = easel(stage, kit);
  let clock = 0, hidden = null, seen = false, since = 10, yaw = Math.atan2(-AT[0], 540 - AT[1]);
  node.rotation.y = yaw;
  return {
    update(you, dt) {
      clock += dt;
      letter.update(you, clock);
      const near = Math.hypot(you.x - X, you.z - Z), card = stage.now.card;
      // at the start of everything she is still in the water (the show calls her up)
      hidden ??= you.parts?.eye === false;
      if (card === 'sillTree') seen = true;
      if (hidden && ((seen && !card) || card === 'sillNotes' || near < 12 || you.parts?.eye)) { hidden = false; since = 0; }
      node.setEnabled(!hidden);
      if (hidden) return;
      since += dt;
      // two splashes, then she comes up between them
      splash.set(since < 2 ? since : -1, since > .55 && since < 2.55 ? since - .55 : -1);
      wet.setVector2('uSplash', splash);
      wet.setFloat('uT', clock);
      const up = clamp((since - .35) / .8, 0, 1), k = up - 1, rise = 1 + 2.2 * k * k * k + 1.2 * k * k; // a little over, and back
      body.position.y = -2.4 * (1 - rise);
      body.scaling.y = 1 + .08 * Math.sin(up * PI * 2) * (1 - up);
      body.setEnabled(since > .35);
      // she turns to you, slowly
      const want = near < 40 ? Math.atan2(you.x - X, you.z - Z) : Math.atan2(-AT[0], 540 - AT[1]);
      yaw += clamp(Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)), -1.6 * dt, 1.6 * dt);
      node.rotation.y = yaw;
      charm.rotation.z = Math.sin(clock * 2.1) * .14 + Math.sin(clock * 5.3) * .03;
      // the drops
      DRIPS.forEach(([x, y, z, every, phase], i) => {
        const t = ((clock / every + phase) % 1) * every - (every - FALL), fallen = y - .5 * 2 * y / (FALL * FALL) * t * t;
        water.set(i, x, t > 0 ? Math.max(.05, fallen) : y, z, t > -.25 && since > 1.1 ? (t > 0 ? .045 : .045 * (1 + t * 4)) : 0, .75, 1.25, 1.6, .45);
      });
      for (let i = 0; i < 2 * BURST; i++) {
        const s = seeds[i], t = since - (i < BURST ? 0 : .55), y = s.up * t - 4.9 * t * t, r = 1 + s.out * t;
        water.set(DRIPS.length + i, Math.cos(s.a) * r, Math.max(0, y) + .05, Math.sin(s.a) * r, t > 0 && y > -.05 ? s.size : 0, .65, 1.15, 1.5, .25);
      }
    },
    set() {}, handle() {},
    dispose() {
      puddle.dispose(); wet.dispose(); water.mesh.dispose(); lamps.mesh.dispose(); glass.texture.dispose(); letter.dispose();
      node.dispose(false, false);
    },
  };
}
