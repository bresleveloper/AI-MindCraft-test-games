// Roni's place (docs/plan-babylon-digital.md, 2.4): a thin black monitor with a sharp pink rim, leaning a little away
// from you, that asks for the password; a camera on top whose lens follows you; round it all 48 flames of pink glass over
// a gutter that glows in the ground; in her yard her dog's things; and in the story a bell on a post at the gate. Throw
// yourself at the wall and it ripples; when she opens, it sinks in 1.6 s and leaves a ring, gold (you were let in) or
// pink, and her screen shows her dog.
//   createRoni(stage, kit, { calm, story }) → { awake, shove(x, y, z), dizzy, open(how), noticed(at), update }
import { lin, material } from './shade.js';
import { shown } from '../world/net.js';
import { addSolids } from '../world/solids.js';
import { FIREWALL, MONITOR, RONI } from '../world/places.js';
import { SAY, sign, write } from './text.js';

const HEART = 1.15;                          // the wisp's middle over the ground point
const W = 1024, H = 600, INK = '#FFB3CD', DEEP = '#2A0D26', PINK = '#FF5C96'; // her screen
const SINK = 1.6;                            // seconds for the flames to go into the ground
const RTL = /[\u0590-\u08FF]/.test(SAY.password);
const OW = 22, OH = 12.9;                    // the glass
const FOOT = 6.5, LEAN = .12;                // her monitor leans back (rad) round its lower edge, this high up
const GATE = [-79.2, 41.6];                  // the bell post, beside the way in
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const circle = (r, n, at) => Array.from({ length: n + 1 }, (_, i) => at(Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r));

// ---- what her screen says: the password, and once you are let in, her dog ----
function dark(g) {
  g.fillStyle = DEEP;
  g.fillRect(0, 0, W, H);
  const lit = g.createRadialGradient(W / 2, H * .55, 60, W / 2, H * .55, W * .62);
  lit.addColorStop(0, 'rgba(255,79,139,.17)');
  lit.addColorStop(1, 'rgba(0,0,0,.25)');
  g.fillStyle = lit;
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,79,139,.11)'; // the little lights of a machine that is awake
  for (let j = 0; j < 12; j++) for (let i = 0; i < 20; i++) if ((i * 7 + j * 13) % 5 < 2) g.fillRect(24 + i * 50, 24 + j * 48, 28, 16);
}
// while it asks, the screen is lit: dark letters on pale pink, the brightest thing in her place
function asking(g) {
  const on = g.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, W * .62);
  on.addColorStop(0, '#FFD6E8');
  on.addColorStop(1, '#E58AB0');
  g.fillStyle = on;
  g.fillRect(0, 0, W, H);
  write(g, SAY.password, RTL ? W - 90 : 90, 285, { size: 160, colour: DEEP, align: RTL ? 'end' : 'start', most: W - 180 });
  g.fillStyle = DEEP;
  for (let i = 0; i < 9; i++) g.fillRect(RTL ? W - 160 - i * 98 : 96 + i * 98, 370, 64, 64);
}
function dog(g) {
  const deep = '#FF4F8B';
  const line = (path, fill, width = 22) => {
    const p = new Path2D(path);
    if (fill) { g.fillStyle = fill; g.fill(p); }
    g.lineWidth = width;
    g.stroke(p);
  };
  dark(g);
  g.strokeStyle = INK;
  g.lineCap = g.lineJoin = 'round';
  line('M 386 140 Q 512 82 638 140');                                               // the top of the head
  line('M 386 140 C 268 78 188 232 256 348 C 298 418 362 348 362 236', '#7A2A55');   // two ears
  line('M 638 140 C 756 78 836 232 768 348 C 726 418 662 348 662 236', '#7A2A55');
  line('M 362 236 C 340 440 420 540 512 540 C 604 540 684 440 662 236');            // the jaw
  line('M 444 242 l 0.1 0', null, 56);                                              // two eyes
  line('M 580 242 l 0.1 0', null, 56);
  line('M 466 318 Q 512 292 558 318 Q 548 372 512 378 Q 476 372 466 318 Z', INK);   // a nose
  line('M 512 378 L 512 412');
  line('M 432 400 Q 470 446 512 412 Q 554 446 592 400');                            // a mouth
  line('M 480 436 C 470 530 554 530 544 436', deep);                                // and a tongue
}

// ---------------------------------------------------------------------------------------------------- her computer
// the outline of a rounded rectangle, w x h round (0, cy), at z
const outline = (w, h, cy, z, r) => {
  const out = [];
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], q) => {
    for (let i = 0; i <= 5; i++) {
      const a = (q + i / 5) * TAU / 4;
      out.push([sx * (w / 2 - r) + Math.cos(a) * r, cy + sy * (h / 2 - r) + Math.sin(a) * r, z]);
    }
  });
  return [...out, out[0]];
};

// the monitor, facing east: an upright neck and foot, and on them the thin screen, leaning back
function computer(kit) {
  const B = globalThis.BABYLON, b = kit.build(), y = MONITOR.y - FOOT, sx = RONI.stand.x - RONI.x;
  b.at(RONI.x, 0, RONI.z, RONI.rot);
  b.paint('#1C0C1E', PINK, { power: 1.3 }).box(0, 6, sx - .2, 2.4, 2.4, 1.1, { bevel: .22 });
  b.sheet(Array.from({ length: 36 }, (_, i) => {
    const a = i / 36 * TAU, e = p => Math.sign(p) * Math.abs(p) ** .7;
    return [e(Math.cos(a)) * 5.6, sx + e(Math.sin(a)) * 2.4];
  }), 4.7, 5.44, { bevel: .14 });
  b.paint('#FF7AAE', '#FFFFFF', { glow: .9, power: 0 }).box(0, 5.47, sx + 1.75, 3.2, .05, .12, { bevel: 0, rim: false });
  // its cable, into the ground behind
  const lead = [[2.4, 9.2, -1.7], [2.7, 8, -2.9], [2.9, 6, -3.3], [2.6, 5.45, -4.4], [2.2, 4.4, -5]].map(p => new B.Vector3(...p));
  b.paint('#1A0A1C', PINK, { power: 0 }).tube(B.Curve3.CreateCatmullRomSpline(lead, 8).getPoints().map(v => [v.x, v.y, v.z]), .38, 8);

  b.push([0, FOOT, 0], [-LEAN, 0, 0]);
  b.paint('#0F0712', PINK, { power: 1.5 }).box(0, y, -.5, 23.4, 14.7, 1, { bevel: .22, foot: .8 });
  b.paint('#160A1A', PINK, { power: 1.1 });
  b.box(0, y + OH / 2 + .34, .05, OW + 1.2, .68, .3, { bevel: .08 }).box(0, y - OH / 2 - .42, .05, OW + 1.2, .84, .3, { bevel: .08 });
  for (const s of [-1, 1]) b.box(s * (OW / 2 + .3), y, .05, .6, OH, .3, { bevel: .08 });
  // the sharp pink rim
  b.paint('#FF6FA8', '#FFFFFF', { glow: 1.5, power: 0 }).tube(outline(23.56, 14.86, y, .06, .34), .085, 6);
  b.paint('#FF9CC4', '#FFFFFF', { glow: 2, power: 0 }).box(9.6, y - OH / 2 - .42, .23, .3, .3, .06, { bevel: 0, rim: false });
  b.paint('#6A2A4A', PINK, { power: .5 });
  for (let i = 0; i < 6; i++) b.box(-10.2 + i * .34, y - OH / 2 - .42, .22, .14, .14, .04, { bevel: 0, rim: false });
  // behind: a flat bulge with its vents and a ring
  b.paint('#1A0B1E', PINK, { power: 1.2 }).box(0, y - .5, -1.32, 13, 8.2, .7, { bevel: .3, foot: .75 });
  b.paint('#06020A', '#FF9CC4', { power: .6 });
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(s * 3.5, y + 2.4 - i * .42, -1.68, 3.6, .16, .08, { bevel: .02 });
  b.paint('#FF7AAE', '#FFFFFF', { glow: .7, power: 0 }).tube(circle(1.05, 32, (c, s) => [c, y - 2.2 + s, -1.69]), .08, 6);
  b.paint('#1C0C1E', PINK, { power: 1.2 }).box(0, y + 7.6, -.5, .9, .6, .8, { bevel: .1 }); // where the camera sits
  b.pop();
  b.done('roni');

  // her screen, in the same lean
  const M = B.Matrix.RotationX(-LEAN).multiply(B.Matrix.Translation(0, FOOT, 0))
    .multiply(B.Matrix.RotationY(RONI.rot)).multiply(B.Matrix.Translation(RONI.x, 0, RONI.z));
  const world = (x, up, z) => B.Vector3.TransformCoordinates(new B.Vector3(x, up, z), M);
  return {
    quad: [[-OW / 2, y - OH / 2], [OW / 2, y - OH / 2], [OW / 2, y + OH / 2], [-OW / 2, y + OH / 2]].map(([x, up]) => world(x, up, .07).asArray()),
    normal: B.Vector3.TransformNormal(new B.Vector3(0, 0, 1), M).asArray(),
    camera: world(0, y + 8.55, -.45),
  };
}

// the camera on top: a head of its own, with a real lens, that turns to you. Its pupil is a light in the glass
function webcam(stage, kit, at) {
  const B = globalThis.BABYLON, head = new B.TransformNode('roni webcam', stage.scene), b = kit.build();
  head.position.copyFrom(at);
  head.rotation.y = RONI.rot;
  b.paint('#170B1B', PINK, { power: 1.6 }).box(0, 0, 0, 3.1, 2.1, 1.8, { bevel: .55, foot: .75 });
  b.paint('#2A1030', PINK, { power: 1.2 }).box(0, -1.02, -.1, 1, .3, .9, { bevel: .1 });
  for (const s of [-1, 1]) b.box(s * 1.62, 0, -.1, .2, .9, .9, { bevel: .08 });
  b.paint('#22102A', PINK, { power: 1.4 }).push([0, 0, .86], [Math.PI / 2, 0, 0]).round(0, 0, .88, 0, .44, 28, { bevel: .08 }).pop();
  b.paint('#FFC0D8', '#FFFFFF', { glow: 1.1, power: 0 }).tube(circle(.72, 32, (c, s) => [c, s, 1.32]), .075, 6);
  b.paint('#0B0309', PINK, { power: .7 }).push([0, 0, 1.3], [Math.PI / 2, 0, 0]).round(0, 0, .58, 0, .05, 28, { bevel: .01 }).pop();
  b.paint('#8A3060', '#FFFFFF', { glow: .55, power: 0 }).tube(circle(.4, 28, (c, s) => [c, s, 1.37]), .045, 5);
  b.done('roni head', { parent: head, cast: false });
  const pink = lin(PINK), lamps = kit.lights('roni eye', [[0, 0, 1.45, .2, ...pink, .9], [-.13, .14, 1.55, .05, 1, 1, 1, 0],
    [1.14, .74, .94, .09, ...lin('#FF3060'), .8]], { parent: head });
  let yaw = 0, pitch = .25, spin = 0, stare = 0, clock = 0;
  return {
    dizzy() { spin = 3; },
    stare() { stare = 3; },
    update(state, dt, calm) {
      clock += dt;
      spin -= dt;
      stare = Math.max(0, stare - dt);
      const dx = state.x - head.position.x, dz = state.z - head.position.z, dy = state.y + HEART - head.position.y;
      const off = Math.atan2(dx, dz) - RONI.rot;
      let wantYaw = clamp(Math.atan2(Math.sin(off), Math.cos(off)), -.75, .75), wantPitch = clamp(Math.atan2(-dy, Math.hypot(dx, dz)), -.3, .65);
      const dizzy = spin > 0;
      if (dizzy && !calm) [wantYaw, wantPitch] = [.35 * Math.cos(clock * 9), .2 + .25 * Math.sin(clock * 9)];
      const k = 1 - Math.exp(-(stare > 0 || dizzy ? 12 : 4) * dt);
      yaw += (wantYaw - yaw) * k;
      pitch += (wantPitch - pitch) * k;
      head.rotation.y = RONI.rot + yaw;
      head.rotation.x = pitch;
      // the pupil looks ahead of the head
      let u = clamp((wantYaw - yaw) * .8, -.2, .2), v = clamp((pitch - wantPitch) * .8, -.2, .2);
      if (dizzy && !calm) [u, v] = [.2 * Math.cos(clock * 14), .2 * Math.sin(clock * 14)];
      lamps.set(0, u, v, 1.45, stare > 0 ? .29 : .2, ...pink, .9 + .7 * Math.min(1, stare));
      lamps.set(1, u - .13, v + .14, 1.55, .05, 1, 1, 1, 0);
      lamps.set(2, 1.14, .74, .94, calm || clock % 1.6 < 1.1 ? .09 : 0, ...lin('#FF3060'), .8);
    },
  };
}

// ---------------------------------------------------------------------------------------------------- the wall of fire
// each pane: its edge lit, tongues climbing inside, seen through. q: m from its middle, its phase, its half width, how high
const FLAME_VERTEX = `precision highp float; attribute vec3 position, normal; attribute vec4 c, e, q; uniform mat4 world, viewProjection; uniform highp float uTime;
uniform vec3 uHit; uniform float uHitAt, uSway; varying vec3 vP; varying vec4 vC, vE, vQ;
void main(){
  vec4 w=world*vec4(position,1.);
  float k=q.w*q.w;
  w.xz+=(vec2(-normal.z,normal.x)*sin(uTime*uSway*2.1+q.y+q.w*4.)*.5+normal.xz*sin(uTime*uSway*1.4+q.y*1.7+q.w*3.)*.32)*k;
  float a=uTime-uHitAt;
  if(a>0.&&a<1.4){ float d=distance(w.xyz,uHit)-a*14.; w.xz-=normal.xz*exp(-d*d*.35)*(1.-a/1.4)*.9; }
  vP=w.xyz; vC=c; vE=e; vQ=q; gl_Position=viewProjection*w;
}`;
const FLAME_SHADER = `
varying vec3 vP; varying vec4 vC, vE, vQ; uniform vec3 uHit; uniform float uHitAt, uWake, uSway;
void main(){
  float v=sat(vQ.w), d=max(vQ.z-abs(vQ.x),0.), w=max(fwidth(vQ.x),.004);
  float line=1.-smoothstep(.045,.045+1.5*w,d), near=exp(-d*5.);
  float t=uTime*uSway, across=vQ.x*1.3+vQ.y*5., rise=vP.y-t*2.4;
  float n=vn(vec2(across,rise*.6))*.65+vn(vec2(across*2.3,rise*1.5-t*1.1))*.35;
  float tongue=smoothstep(.55,.85,n+.2*(1.-v))*(1.-v);
  vec3 light=vE.rgb*(line*1.35+near*.2)+mix(vC.rgb,vE.rgb,.4)*tongue*.6+vC.rgb*vC.a*.2*(1.-v);
  float a=uTime-uHitAt; if(a>0.&&a<1.4){ float q=distance(vP,uHit)-a*14.; light+=vE.rgb*exp(-q*q*.5)*(1.-a/1.4)*2.2; }
  light*=(.6+.4*uWake)*(.85+.15*sin(t*3.+vP.x*.7+vP.z*.9-vP.y*1.2));
  float alpha=sat(.25+.3*(1.-v)+.16*tongue+.18*near+.6*line); // the glass between the edges closes the wall
  vec3 V=vP-uEye; float dist=length(V); V/=dist;
  gl_FragColor=vec4(haze(vC.rgb*.3+light/max(alpha,.05),V,dist)*alpha,alpha);
}`;

// 48 flames in two rows round her house
function flames(stage, kit, calm) {
  const B = globalThis.BABYLON, b = kit.build(), rnd = dice(53), { x, z, r, base } = FIREWALL, STEPS = 14;
  const tones = ['#FF4F8B', '#FF5C96', '#FF3D7C', '#FF78B0'];
  let top = 0;
  for (const [radius, off, wide] of [[r + .6, 0, 4.6], [r - .7, .5, 3.6]]) {
    for (let i = 0; i < 24; i++) {
      const a = (i + off) / 24 * TAU, c = Math.cos(a), s = Math.sin(a), tall = 7 + 6 * rnd(), lean = (rnd() - .5) * wide * .7;
      const swing = .25 + .4 * rnd(), p1 = rnd() * TAU, p2 = rnd() * TAU;
      const half = v => Math.max(.02, wide / 2 * (1 - v) ** .55 * (1 + .24 * Math.sin(v * 2.3 * Math.PI + p1) * (1 - v)));
      const mid = v => lean * v * v + swing * Math.sin(v * 1.6 * Math.PI + p2) * v;
      const at = (u, v) => [x + c * radius - s * u, base + v * tall, z + s * radius + c * u];
      b.paint('#7A1848', tones[Math.floor(rnd() * tones.length)], { glow: .5 + .5 * rnd() });
      for (let k = 0; k < STEPS; k++) {
        const v0 = k / STEPS, v1 = (k + 1) / STEPS, h0 = half(v0), h1 = half(v1), m0 = mid(v0), m1 = mid(v1);
        b.quad(at(m0 - h0, v0), at(m0 + h0, v0), at(m1 + h1, v1), at(m1 - h1, v1),
          { n: [c, 0, s], q: [[-h0, p2, h0, v0], [h0, p2, h0, v0], [h1, p2, h1, v1], [-h1, p2, h1, v1]] });
      }
      top = Math.max(top, tall);
    }
  }
  const mesh = b.done('firewall', { cast: false });
  const burn = material(stage, 'flames', FLAME_VERTEX, FLAME_SHADER, { attributes: ['position', 'normal', 'c', 'e', 'q'],
    uniforms: ['uHit', 'uHitAt', 'uWake', 'uSway'], blend: B.Constants.ALPHA_PREMULTIPLIED });
  burn.setFloat('uSway', calm ? 0 : 1);
  mesh.material = burn;
  return { mesh, burn, top: top + base };
}

// ---------------------------------------------------------------------------------------------------- the ground
// a flat strip of light from a to c, w wide, at y
function strip(b, [ax, az], [cx, cz], w, y) {
  const l = Math.hypot(cx - ax, cz - az) || 1, u = -(cz - az) / l * w / 2, v = (cx - ax) / l * w / 2;
  b.quad([ax + u, y, az + v], [cx + u, y, cz + v], [cx - u, y, cz - v], [ax - u, y, az - v], { n: [0, 1, 0], rim: false });
}
// the lips of the gutter, and her yard: traces of light, her dog's bed, bowl, bone and ball, and the box of her net. All
// of it low enough to float over
function yard(stage, kit) {
  const b = kit.build(), { x, z } = FIREWALL, g = shown(x, z);
  b.paint('#1E0A1C', '#A83A68', { power: .6 }); // dim: the light is in the channel between them
  for (const [radius, off] of [[28.2, 0], [25.4, .5]]) {
    for (let i = 0; i < 40; i++) {
      const a = (i + off) / 40 * TAU, long = radius * TAU / 40 * .8;
      b.push([x + radius * Math.cos(a), g + .05, z + radius * Math.sin(a)], [0, -a - Math.PI / 2, 0]).box(0, 0, 0, long, .22, .34, { bevel: .07 }).pop();
    }
  }
  b.paint('#FF6FA8', '#FFFFFF', { glow: .75, power: 0 });
  for (const run of [
    [[-113.5, 41.5], [-110.5, 44.5], [-103, 44.5], [-100, 47.5]],
    [[-113.5, 34.5], [-110.5, 31.5], [-102, 31.5], [-99, 28.5]],
    [[-118.5, 45], [-118.5, 49], [-122, 52.5]],
  ]) {
    for (let i = 1; i < run.length; i++) strip(b, run[i - 1], run[i], .14, g + .03);
    for (const [px, pz] of [run[0], run[run.length - 1]]) b.round(px, pz, .24, g - .05, g + .05, 8, { bevel: .02 });
  }
  // the dog's bed: a soft ring, open to the front, on a cushion
  b.paint('#57204A', '#FF9CC4', { power: .8 }).round(-113, 47, 1.2, g - .1, g + .14, 24, { bevel: .08 });
  const rim = Array.from({ length: 19 }, (_, i) => { const a = .55 + i / 18 * (TAU - 1.1); return [-113 + Math.cos(a) * 1.3, g + .25, 47 + Math.sin(a) * 1.3]; });
  b.paint('#A84880', '#FFB0D0', { power: .8, glow: .06 }).tube(rim, rim.map((_, i) => (i === 0 || i === rim.length - 1 ? .12 : .3)), 8);
  // the bowl, full of little lights
  b.paint('#C2306A', '#FFD0E0', { power: 1, glow: .12 }).round(-110.5, 49, .78, g - .1, g + .42, 22, { bevel: .12 });
  b.paint('#2A0818', PINK, { power: .6 }).round(-110.5, 49, .56, g + .42, g + .44, 22, { bevel: .005 });
  // a bone and a ball
  const lump = (px, py, pz, r) => b.tube(Array.from({ length: 7 }, (_, i) => [px, py - r * Math.cos(i / 6 * Math.PI), pz]), Array.from({ length: 7 }, (_, i) => Math.max(.01, r * Math.sin(i / 6 * Math.PI))), 10);
  b.paint('#D9CBEF', '#FFFFFF', { glow: .12, power: .6 });
  const bone = [-115, 49.5, .9, .42]; // x, z, half length, turn
  const [bx, bz, half, turn] = bone, along = [Math.cos(turn), Math.sin(turn)], side = [-along[1], along[0]];
  b.tube([[bx - along[0] * half, g + .2, bz - along[1] * half], [bx + along[0] * half, g + .2, bz + along[1] * half]], .14, 8);
  for (const e of [-1, 1]) for (const s of [-1, 1]) lump(bx + e * along[0] * half + s * side[0] * .17, g + .2, bz + e * along[1] * half + s * side[1] * .17, .2);
  b.paint('#8A62E0', '#E6D8FF', { glow: .18, power: .6 });
  lump(-109, g + .46, 45, .48);
  b.paint('#FFD0E8', '#FFFFFF', { glow: .9, power: 0 }).tube(circle(.485, 28, (c, s) => [-109 + c, g + .46 + s * .34, 45 + s * .34]), .035, 5);
  // her router
  b.paint('#1C0C1E', PINK, { power: 1.4 }).box(-115, g + .36, 27.5, 1.7, .72, 2.7, { bevel: .14 });
  b.paint('#FF9CC4', '#FFFFFF', { glow: 1.6, power: 0 });
  for (let i = 0; i < 5; i++) b.box(-114.13, g + .36, 26.5 + i * .5, .05, .12, .2, { bevel: 0, rim: false });
  b.paint('#3A1834', PINK, { glow: .2, power: 0 });
  for (const s of [-1, 1]) b.tube([[-115.6, g + .7, 27.5 + s * .9], [-115.9, g + 2.9, 27.5 + s * 1.3]], [.1, .06], 6);
  b.done('roni yard', { cast: false });
  const pink = lin('#FFC8DD');
  kit.lights('roni yard lights', [...[[0, 0], [.24, .1], [-.2, .18], [.06, -.24], [-.18, -.14], [.3, -.14]].map(([u, v]) => [-110.5 + u, g + .5, 49 + v, .07, ...pink, .25]),
    ...[-1, 1].map(s => [-115.9, g + 2.96, 27.5 + s * 1.3, .1, ...lin(PINK), .9])]);
}

// ---- story only: a bell on a post at the gate. The button breathes while you stand there; ring, and the little bell
// of her phone swings ----
function doorbell(stage, kit) {
  const [x, z] = GATE, g = shown(x, z), b = kit.build().at(x, 0, z, Math.PI / 2); // it faces east, to whoever comes
  b.paint('#12050F', PINK, { power: 1.3 }).box(0, g - .1, 0, .9, .6, .9, { bevel: .1 });
  b.box(0, g + .8, 0, .22, 1.4, .22, { bevel: .05 });
  b.box(0, g + 1.88, 0, .82, 1.08, .38, { bevel: .1 });
  b.paint('#2A1030', PINK, { power: 1.3 }).box(0, g + 2.47, .07, .94, .1, .56, { bevel: .03 });
  b.paint('#06020A', '#FF9CC4', { power: 1 });
  for (let i = 0; i < 3; i++) b.box(0, g + 2.04 + i * .09, .2, .42, .04, .02, { bevel: 0 });
  b.paint('#FFC0D8', '#FFFFFF', { glow: .9, power: 0 }).tube(circle(.055, 14, (c, s) => [c, g + 2.33 + s, .2]), .02, 5);
  b.paint('#FF8AB8', '#FFFFFF', { glow: 1.1, power: 0 }).tube(circle(.24, 28, (c, s) => [c, g + 1.7 + s, .2]), .035, 6);
  b.push([0, g + 1.7, .19], [Math.PI / 2, 0, 0]).round(0, 0, .16, 0, .08, 22, { bevel: .03 }).pop();
  // a bracket out to one side, so that the bell shows as a bell
  b.paint('#C2507E', '#FFD0E0', { glow: .2, power: .6 }).tube([[0, g + 2.5, 0], [0, g + 3.22, 0], [.14, g + 3.4, 0], [.92, g + 3.4, 0]], .055, 6);
  b.done('roni bell post');
  addSolids([{ id: 'bell post', x, z, r: .5, bottom: g - 1, top: g + 3.5, stand: false, cam: false }]); // here, not in world/solids.js: there is no post in the climb

  const s = kit.build(); // the bell of a notification, hanging by its top
  s.paint('#FFC4DA', '#FFFFFF', { glow: .5, power: .8 }).tube([0, -.06, -.17, -.32, -.44, -.52].map(u => [0, u, 0]), [.07, .21, .29, .33, .43, .54], 22);
  s.paint('#FFFFFF', '#FFFFFF', { glow: 1.1, power: 0 }).tube(circle(.54, 30, (c, t) => [c, -.52, t]), .04, 6);
  s.tube(Array.from({ length: 5 }, (_, i) => [0, -.46 - i * .045, 0]), [.02, .1, .12, .1, .02], 8);
  const bell = s.done('roni bell', { cast: false });
  bell.position.set(x, g + 3.36, z - .9); // the end of the bracket: local x is north here
  const pink = lin('#FF9CC4'), button = kit.lights('roni bell button', [[x + .3, g + 1.7, z, .12, ...pink, .6]]);
  let clock = 0, rung = -99, seen = null;
  return {
    update(dt, calm) {
      clock += dt;
      const card = stage.now.card;
      if (card !== seen) { if (card === 'hello') rung = clock; seen = card; }
      const t = clock - rung;
      bell.rotation.x = calm ? 0 : .6 * Math.exp(-1.2 * t) * Math.sin(9 * t);
      const waiting = card === 'gate';
      button.set(0, x + .3, g + 1.7, z, waiting && !calm ? .15 + .04 * Math.sin(clock * 5) : .12, ...pink, waiting ? 1 : .6);
    },
  };
}

// ----------------------------------------------------------------------------------------------------
export function createRoni(stage, kit, { calm = false, story = false } = {}) {
  const B = globalThis.BABYLON, desk = computer(kit), board = sign(stage, W, H);
  kit.picture('roni screen', [{ p: desk.quad, n: desk.normal }], board.texture, { level: 1.35 });
  board.draw(asking);
  const camera = webcam(stage, kit, desk.camera), fire = flames(stage, kit, calm);
  yard(stage, kit);
  const bell = story ? doorbell(stage, kit) : null;
  // the gutter the flames stand in, the ring that is left of them, and her floor within it: dark glass with the traces of
  // a circuit in her pink, which stays pink when the ring turns gold (what stands on the floor, stands above it)
  const gutter = kit.mark('firewall ring', 60, 60,
    `float d=length(vM), w=fwidth(d)+.001, run=atan(vM.y,vM.x)*15.;
    vec3 V=vP-uEye; float dist=length(V); V/=dist;
    if(d<25.55){
      vec2 g=vM/2.6, id=floor(g), m=(g-id-.5)*2.6, px=fwidth(vM)+.001;
      float h=h21(id+31.), k=fract(h*17.);
      float east=(1.-step(.55,h))*(1.-smoothstep(.08,.08+px.y,abs(m.y)))*min(1.,.22/px.y);
      float north=step(.4,h)*(1.-step(.88,h))*(1.-smoothstep(.08,.08+px.x,abs(m.x)))*min(1.,.22/px.x);
      float line=max(east,north), dot_=(1.-step(.3,k))*(1.-smoothstep(.24,.24+max(px.x,px.y),length(m)));
      float edge=1.-smoothstep(25.,25.55,d);
      gl_FragColor=vec4(haze(vec3(.0022,.0008,.0055)+vec3(${lin(PINK).map(v => v.toFixed(4)).join(',')})*(.5*line+1.7*dot_),V,dist),(.93+.07*max(line,dot_))*edge);
      return;
    }
    float lips=1.-smoothstep(.05,.05+w,min(abs(d-27.85),abs(d-25.75)));
    float bed=smoothstep(25.7,26.2,d)*(1.-smoothstep(27.4,27.9,d)), glow=exp(-(d-26.8)*(d-26.8)*1.4);
    float pulse=pow(sat(.5+.5*sin(run-uTime*${calm ? '0.' : '3.2'})),6.)*(1.-smoothstep(.1,.55,abs(d-26.8)));
    gl_FragColor=vec4(haze(uCol*(1.15*lips+.45*glow+1.3*pulse+.08*bed),V,dist),sat(lips+.55*bed+.4*glow+.8*pulse)*uK);`,
    { heads: 'uniform vec3 uCol; uniform float uK;', uniforms: ['uCol', 'uK'] });
  gutter.position.set(FIREWALL.x, shown(FIREWALL.x + FIREWALL.r, FIREWALL.z) + .015, FIREWALL.z);
  const colour = new B.Vector3(...lin(PINK));
  gutter.material?.setVector3('uCol', colour);
  gutter.material?.setFloat('uK', .8);

  const hit = new B.Vector3();
  fire.burn.setVector3('uHit', hit);
  fire.burn.setFloat('uHitAt', -99);
  fire.burn.setFloat('uWake', .15);
  let wake = .15, down = null, gone = 0;
  const shove = (x, hy, hz) => {
    hit.set(x, hy, hz);
    fire.burn.setVector3('uHit', hit);
    fire.burn.setFloat('uHitAt', stage.now.time);
  };
  return {
    awake(v) { wake = v; },
    shove,
    dizzy() { camera.dizzy(); },
    // how: 'ask' or 'hack'
    open(how) {
      if (down !== null) return;
      down = calm ? SINK : 0;
      colour.set(...lin(how === 'ask' ? '#FFB84D' : PINK));
      gutter.material?.setVector3('uCol', colour);
      gutter.material?.setFloat('uK', 1);
      board.draw(dog);
    },
    // seen trying: the eye is on you at once, and the hit runs over the flames from where you stand
    noticed({ x, y: at, z: az }) {
      camera.stare();
      const a = Math.atan2(az - FIREWALL.z, x - FIREWALL.x);
      shove(FIREWALL.x + FIREWALL.r * Math.cos(a), at, FIREWALL.z + FIREWALL.r * Math.sin(a));
    },
    update(state, dt) {
      if (down !== null && gone < 1) {
        down += dt;
        gone = Math.min(1, down / SINK);
        fire.mesh.position.y = -(fire.top - FIREWALL.base + 2) * gone * gone * (3 - 2 * gone);
        if (gone === 1) fire.mesh.setEnabled(false);
      }
      fire.burn.setFloat('uWake', Math.min(1.6, wake));
      camera.update(state, dt, calm);
      bell?.update(dt, calm);
    },
  };
}
