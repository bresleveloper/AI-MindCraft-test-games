// The machines of version 3 (climb.json): a fridge, a printer, a doorbell, a robot vacuum, a router and the gate into
// the Cloud; and the places of step four: a lemonade stall, three socks, a little one and a box. Built the way the rest
// of the world is: glass, flat lights, one sprite name each. `set` shows what game.things() says, and the ring at the
// foot of a door you opened; `flash` lights up a lock once; `solids` are the discs the feet cannot pass; `beam` marks
// the target if it is one of these.
// Metres: +X east, +Z south, Y up. A thing's front faces +Z, turned towards SIZE's `face` if it has one; the gate's
// front faces its spot.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heightAt } from '../world/land.js';
import { col, createHoops, glass, mat, ring, v3, VS } from '../view/light.js';

const TINT = '#7FD6FF';                       // the glass: dim while shut, bright once open
const LENS = col('#E8F6FF'), AMBER = col('#FFB84D'), GREEN = col('#5CF2A5');
const GATE = { x: 93.4, z: -20.8 };           // the door frame at the foot of the Cloud; its spot's circle (90, -19) holds it
const DRIVE = 2.2;                            // the vacuum drives a circle of this radius round its spot
const DASHES = 44;                            // dashes round the shut gate
// the ring at the foot of a door you opened, over 1 so that it glows: gold if they let you in, pink if you forced it
const LET_IN = col('#FFB84D').multiplyScalar(1.5), FORCED = col('#FF4F8B').multiplyScalar(1.7);
const FLASH = 0.9;                            // s a lock lights up when you can try it from now on
// the shut gate's dashes (view/light.js: dotted), which fade with distance as a name does: from across the island they are
// a small dotted box that says nothing
const gateDashes = n => mat(VS, `varying vec2 vUv; uniform float uN,uFade,uGlow; void main(){ if(fract(vUv.x*uN+uTime*.15)>.55) discard; gl_FragColor=vec4(${v3('#E8F6FF')}*1.3*uGlow,uFade); }`,
  { uN: { value: n }, uFade: { value: 1 }, uGlow: { value: 1 } }, { transparent: true, depthWrite: false });
// a name: its picture height in px, its font, the share of that the capitals take, 20 px on a 1080 screen as a share
// of the screen, and its least height in m
const NAME = { px: 160, font: 96, letters: 0.42, share: 20 / 1080, min: 0.9 };
// top: the name stands 1 m above it, or `above` m when it says so. r and reach: the solid disc and the height it stands to.
// The vacuum is not solid. The fridge's name sits low: 1 m up, it covers the word "Pip?" on Moti's screen far behind.
// hoop: the radius of the ring at its foot once it is open. The vacuum's goes with it.
const SIZE = {
  fridge: { top: 3, r: 1.14, reach: 3, above: 0.4, hoop: 1.75 },
  printer: { top: 1.85, r: 1.36, reach: 1.85, hoop: 2 },
  bell: { top: 2.5, r: 0.3, reach: 2.5, hoop: 0.95 },
  router: { top: 1.9, r: 0.95, reach: 0.5, hoop: 1.5 },
  vacuum: { top: 0.28, hoop: 1.15 },
  gate: { top: 4.6, reach: 4.6, hoop: 2.1 },  // two posts, see solidsOf
  // step four. face: [x, z] its front looks to; stand: false, nothing to get up on
  stall: { top: 2.7, r: 1.5, reach: 1.2, above: 0.55, hoop: 2.2, face: [0, 84], stand: false }, // the awning is in the way
  socks: { top: 1.9, r: 0.6, reach: 1.9, above: 0.5, hoop: 1.2, face: [0, 40], stand: false },
  little: { top: 1.6, r: 0.4, reach: 1.6, above: 0.45, hoop: 0.9, face: [0, 84], stand: false },
  box: { top: 2, r: 1, reach: 1.47, above: 0.5, hoop: 1.6, face: [48, 22], stand: false },
};

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const flat = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: col(hex).multiplyScalar(k) });
const font = px => `600 ${px}px Rubik, "Segoe UI", sans-serif`;
const shell = (m, o = {}) => glass(TINT, { body: '#1A3C6A', edge: 1, base: m.ground, awake: 0.6, wake: m.wake, ...o });

// parts in colours of their own, all in one mesh: dye() gives a part its colour, lit 1 for a flat light and 0 for a solid
// with a bright rim, and painted() draws them. uShow: how bright
function dye(geometry, hex, lit = 0, k = 1) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, n = g.attributes.position.count, c = col(hex).multiplyScalar(k);
  g.setAttribute('aColor', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  g.setAttribute('aLit', new THREE.Float32BufferAttribute(new Float32Array(n).fill(lit), 1));
  return g;
}
const painted = () => mat(
  'attribute vec3 aColor; attribute float aLit; varying vec3 vP,vN,vC; varying float vLit; void main(){ vC=aColor; vLit=aLit; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*p; }',
  `varying vec3 vP,vN,vC; varying float vLit; uniform float uShow; void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);
    float fr=pow(max(1.-abs(dot(V,n)),0.),2.), lit=smoothstep(.2,1.,dot(n,SUN)*.5+.5);
    vec3 c=vLit>.5?vC:vC*(.3+.3*lit+.28*max(-dot(n,V),0.)+.14*max(n.y,0.))+vC*fr*.8;
    c=c*uShow+GOLD*(rings(vP.xz)*.25+pool(vP,6.)*.08); gl_FragColor=vec4(haze(c,V,dist),1.); }`,
  { uShow: { value: 1 } }, { side: THREE.DoubleSide });
// thin glass you can see into (the jar)
const clear = hex => mat(VS, `varying vec3 vP,vN; void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; float fr=pow(max(1.-abs(dot(V,normalize(vN))),0.),2.);
  gl_FragColor=vec4(haze(${v3(hex)}*(.3+1.1*fr),V,dist),.14+.6*fr); }`, {}, { transparent: true, depthWrite: false });
// lit dashes round a ring (light.js: dotted), in the colour uTone. uMove 0: they stand still
const crawl = n => mat(VS, `varying vec2 vUv; uniform float uN,uMove; uniform vec3 uTone; void main(){ if(fract(vUv.x*uN+uTime*.15*uMove)>.55) discard; gl_FragColor=vec4(uTone*1.25,1.); }`,
  { uN: { value: n }, uMove: { value: 1 }, uTone: { value: col('#E8F6FF') } });
// you, small: a ball of gold with a bright rim (view/agent.js draws your heart much like it), and the glow round it
const ember = lit => mat(VS, `varying vec3 vP,vN; uniform float uLit; void main(){ float f=clamp(1.-abs(dot(normalize(vP-cameraPosition),normalize(vN))),0.,1.);
  gl_FragColor=vec4(${v3('#1C0F04')}+(GOLD*(.62+.5*f*f+2.4*pow(f,5.))+vec3(1.,.95,.85)*smoothstep(.8,.96,f)*1.4)*uLit,1.); }`, { uLit: lit });
function halo() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), fade = g.createRadialGradient(32, 32, 8, 32, 32, 32);
  for (const [at, a] of [[0, 1], [0.5, 0.32], [1, 0]]) fade.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: col('#FFB84D'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
}
// how near the walker is to a thing, on the floor it stands on
const by = (s, m) => (Math.abs(s.y - m.ground) < 3.5 ? Math.hypot(s.x - m.x, s.z - m.z) : Infinity);

// a fat sock with button eyes, the way a sock is drawn: the cuff on top, the leg, the foot out to one side with a white
// heel and toe. It looks towards +Z, and y 0 is where its stick goes in
function sock(hex) {
  const up = new THREE.Vector3(0, 1, 0), along = new THREE.Vector3(1, -0.3, 0.1).normalize();
  // a point so far along the foot from the ankle
  const on = a => new THREE.Vector3(0, 0.17, 0).addScaledVector(along, a).toArray();
  const knob = (r, at) => new THREE.SphereGeometry(r, 20, 14).translate(...at);
  const button = (r, deep, x) => new THREE.CylinderGeometry(r, r, deep, 18).rotateX(Math.PI / 2).translate(x, 0.4, 0.155);
  return mergeGeometries([
    dye(new THREE.CapsuleGeometry(0.15, 0.3, 6, 24).translate(0, 0.33, 0), hex),                             // the leg
    dye(new THREE.CapsuleGeometry(0.135, 0.24, 6, 20).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, along)).translate(...on(0.12)), hex), // the foot
    dye(knob(0.105, [-0.07, 0.12, 0]), '#F4F0FF'),                                                          // the heel
    dye(knob(0.14, on(0.25)), '#F4F0FF'),                                                                    // the toe
    dye(new THREE.CylinderGeometry(0.165, 0.158, 0.17, 24).translate(0, 0.555, 0), '#F4F0FF'),               // the cuff
    ...[0.52, 0.59].map(y => dye(new THREE.TorusGeometry(0.164, 0.017, 6, 32).rotateX(Math.PI / 2).translate(0, y, 0), hex, 1)), // ribbed
    ...[-0.068, 0.068].flatMap(x => [dye(button(0.062, 0.035, x), '#FFFFFF', 1), dye(button(0.027, 0.045, x), '#0B1030', 1)]),
  ]);
}

// Each builder makes the parts in the machine's own metres and returns anim(), run every frame.
const BUILD = {
  // the small screen on the door breathes once it is open
  fridge(m) {
    const body = mergeGeometries([
      box(1.7, 3, 1.5, 0, 1.5, 0),
      box(1.62, 0.05, 0.04, 0, 1.9, 0.77), // the line between the two doors
      box(0.07, 1.1, 0.09, 0.6, 1.4, 0.8), // the handle
    ]);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.36).translate(-0.35, 2.35, 0.765), flat(TINT));
    const lit = col(TINT);
    return {
      parts: [new THREE.Mesh(body, shell(m)), screen],
      anim({ t, k, stage, calm }) {
        const breath = stage === 'open' && !calm ? 0.6 + 0.4 * Math.sin(t * 1.9) : 1;
        screen.material.color.copy(lit).multiplyScalar(0.12 + 1.1 * k * breath);
      },
    };
  },

  // a box on a stand; while it is open a sheet slides out of the front and back in, every five seconds
  printer(m) {
    const body = mergeGeometries([
      box(1.2, 0.95, 1.0, 0, 0.475, 0),  // the stand
      box(2.2, 0.9, 1.6, 0, 1.4, 0),     // the printer
      box(1.9, 0.06, 0.7, 0, 1.0, 1.15), // the paper tray, out at the front
    ]);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9).rotateX(-Math.PI / 2).translate(0, 1.22, 0), flat('#DCEEFF', 0.9));
    return {
      parts: [new THREE.Mesh(body, shell(m)), sheet],
      anim({ t, stage, calm }) {
        const p = ((t % 5) + 5) % 5;
        const out = stage === 'open' && !calm ? smooth(0, 0.8, p) * (1 - smooth(1.6, 2.4, p)) : 0; // out 0.8 s, held 0.8 s, back 0.8 s
        sheet.position.z = out * 1.2;
      },
    };
  },

  // a post with a box on top; the box turns to you, and its lens looks at you whether it is open or not
  bell(m) {
    const glassy = shell(m);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.7, 12).translate(0, 0.85, 0), glassy);
    const head = new THREE.Group();
    head.position.y = 1.7;
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12).translate(0, 0.4, 0.1), flat('#E8F6FF'));
    head.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.2).translate(0, 0.4, 0), glassy), lens);
    return {
      parts: [post, head],
      anim({ s, dt, k, calm, group }) {
        const want = Math.atan2(s.x - group.position.x, s.z - group.position.z) - group.rotation.y;
        head.rotation.y = calm ? want : head.rotation.y + wrap(want - head.rotation.y) * (1 - Math.exp(-6 * dt));
        lens.material.color.copy(LENS).multiplyScalar(0.25 + 0.9 * k);
      },
    };
  },

  // a disc that drives a circle round its spot; a lit rim on top. It is not solid, so nothing is in its way.
  // still (Dusty, switched off): it stands where it is, and its light goes out over a second. held: its card is open, and it
  // comes to the middle of its circle and stops. The wisp keeps clear of that spot, so you see whom it is about
  vacuum(m) {
    const glassy = shell(m, { edge: 0, body: '#2A5A8E', awake: 0.9 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.28, 40).translate(0, 0.14, 0), glassy);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.035, 8, 48).rotateX(Math.PI / 2).translate(0, 0.28, 0), flat(TINT));
    const lit = col(TINT), glow = col(TINT);
    let at = null, out = m.still ? 1 : 0, wide = DRIVE; // where on its circle it is, how far its light has gone out, how wide it drives
    return {
      parts: [body, rim],
      anim({ t, dt, k, calm, group, still, held }) {
        if (!still) wide = calm ? (held ? 0 : DRIVE) : damp(wide, held ? 0 : DRIVE, held ? 5 : 1.5, dt);
        if (!still) at = t * 0.45;
        else at ??= t * 0.45;
        out = !still ? 0 : calm ? 1 : Math.min(1, out + dt);
        group.position.set(m.x + wide * Math.cos(at), 0, m.z + wide * Math.sin(at));
        group.position.y = heightAt(group.position.x, group.position.z);
        rim.material.color.copy(lit).multiplyScalar((0.5 + 2.2 * k) * (1 - 0.93 * out));
        glassy.uniforms.uGlow.value.copy(glow).multiplyScalar(1 - 0.8 * out);
        glassy.uniforms.uAwake.value = 0.9 * (1 - 0.8 * out);
        m.wake.value *= 1 - out;
      },
    };
  },

  // a box with three antennas, and seven lights on its front: amber and blinking while it is shut, green once open
  router(m) {
    const body = mergeGeometries([
      box(1.6, 0.5, 1.0, 0, 0.25, 0),
      ...[-0.55, 0, 0.55].map((x, i) => new THREE.CylinderGeometry(0.03, 0.03, 1.4, 6).rotateZ((i - 1) * 0.07).translate(x, 1.2, -0.3)),
    ]);
    const leds = mergeGeometries(Array.from({ length: 7 }, (_, i) => new THREE.PlaneGeometry(0.12, 0.1).translate((i - 3) * 0.2, 0.25, 0.505)));
    const colour = new THREE.BufferAttribute(new Float32Array(leds.attributes.position.count * 3), 3);
    leds.setAttribute('color', colour);
    return {
      parts: [new THREE.Mesh(body, shell(m)), new THREE.Mesh(leds, new THREE.MeshBasicMaterial({ vertexColors: true }))],
      anim({ t, stage, calm }) {
        const shut = stage === 'shut';
        for (let i = 0; i < 7; i++) {
          const c = shut ? AMBER : GREEN;
          const k = shut ? (calm ? 0.5 : ((t + i * 0.37) % 1.3 < 0.35 ? 1.2 : 0.05)) : (calm ? 1 : 0.85 + 0.15 * Math.sin(t * 3 + i));
          for (let v = 0; v < 4; v++) colour.setXYZ(i * 4 + v, c.r * k, c.g * k, c.b * k);
        }
        colour.needsUpdate = true;
      },
    };
  },

  // a frame three metres wide: dashes while it is shut, a solid frame and a light in the door once it is open
  gate(m) {
    const corner = [[-1.5, 0], [-1.5, 4.6], [1.5, 4.6], [1.5, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    const path = new THREE.CurvePath();
    for (let i = 0; i < 3; i++) path.add(new THREE.LineCurve3(corner[i], corner[i + 1]));
    const dashes = new THREE.Mesh(new THREE.TubeGeometry(path, 90, 0.06, 6), gateDashes(DASHES));
    const frame = new THREE.Mesh(new THREE.TubeGeometry(path, 90, 0.09, 8), flat('#FFE6BC', 1.6));
    const door = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 4.5).translate(0, 2.3, 0.01), mat(VS, `varying vec3 vP,vN; varying vec2 vUv; void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist;
      vec3 c=${v3('#FFE6BC')}*(.5+.5*vUv.y)*(.9+.1*sin(uTime*2.)); gl_FragColor=vec4(haze(c,V,dist),1.); }`, {}, { side: THREE.DoubleSide }));
    frame.visible = door.visible = false;
    return {
      parts: [dashes, frame, door],
      anim({ stage, far, flash }) {
        const open = stage !== 'shut', near = Math.max(1 - smooth(40, 50, far), flash); // a flash shows from anywhere
        dashes.material.uniforms.uFade.value = near;
        dashes.material.uniforms.uGlow.value = 1 + 2.5 * flash;
        dashes.visible = !open && near > 0;
        frame.visible = door.visible = open;
      },
    };
  },

  // a counter, two posts and an awning in seven stripes, and a glass jar with six small lights that drift.
  // done: the stripes at a third of their light, and the jar empty
  stall(m) {
    const counter = mergeGeometries([
      box(2.4, 1, 0.9, 0, 0.5, 0),
      ...[-1.25, 1.25].map(x => box(0.07, 2.62, 0.07, x, 1.31, -0.4)),
    ]);
    const tilt = Math.atan2(0.35, 1.35); // the awning: higher at the back, its front edge scalloped
    const stripes = painted();
    const awning = mergeGeometries(Array.from({ length: 7 }, (_, i) => {
      const x = (i - 3) * 0.4, hex = i % 2 ? '#F4F0FF' : '#FFE45C', k = i % 2 ? 0.82 : 0.95;
      const scallop = new THREE.Shape().moveTo(-0.2, 0).lineTo(-0.2, -0.08).absellipse(0, -0.08, 0.2, 0.11, Math.PI, 0, false).lineTo(0.2, 0);
      return [
        dye(box(0.4, 0.045, 1.395).rotateX(tilt).translate(x, 2.525, 0.075), hex, 1, k),
        dye(new THREE.ShapeGeometry(scallop, 10).translate(x, 2.352, 0.75), hex, 1, k * 0.8),
      ];
    }).flat());
    const jar = mergeGeometries([
      new THREE.CylinderGeometry(0.3, 0.27, 0.6, 28, 1, true).translate(-0.55, 1.31, 0.1),
      ...[[0.3, 1.61, 0.026], [0.27, 1.02, 0.018]].map(([r, y, thick]) => new THREE.TorusGeometry(r, thick, 8, 32).rotateX(Math.PI / 2).translate(-0.55, y, 0.1)),
    ]);
    const lights = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 1), flat('#FFD48A', 2.1), 6), place = new THREE.Matrix4();
    lights.boundingSphere = new THREE.Sphere(new THREE.Vector3(-0.55, 1.31, 0.1), 0.4); // they stay in the jar
    const glassy = glass('#B7962E', { body: '#15395A', edge: 1, base: m.ground, awake: 0.45, wake: m.wake });
    return {
      parts: [new THREE.Mesh(counter, glassy), new THREE.Mesh(awning, stripes), new THREE.Mesh(jar, clear('#DCF2FF')), lights],
      anim({ t, stage }) {
        const done = stage === 'done';
        stripes.uniforms.uShow.value = done ? 1 / 3 : 1;
        lights.visible = !done;
        for (let i = 0; i < 6; i++) {
          const a = i * 1.047 + t * (i % 2 ? 0.55 : -0.4), r = i % 2 ? 0.17 : 0.08;
          lights.setMatrixAt(i, place.makeTranslation(-0.55 + r * Math.cos(a), 1.12 + 0.075 * i + 0.03 * Math.sin(t * 1.4 + i * 2), 0.1 + r * Math.sin(a)));
        }
        lights.instanceMatrix.needsUpdate = true;
      },
    };
  },

  // three sticks with a fat sock on each. Each sways in its own time, and within 10 m all three turn to you at once.
  // done: only the sticks. With reduced motion they look straight ahead and keep still
  socks(m) {
    const paint = painted();
    // colour, place in the row, how fast and when it sways, and where it looks while you are far
    const three = [['#FF6FD8', -0.7, 1.35, 0, -1.1], ['#5FD4FF', 0, 1.75, 2.2, 0.5], ['#FFE45C', 0.7, 1.1, 4.1, 1.4]].map(([hex, x, speed, phase, away]) => {
      const mesh = new THREE.Mesh(sock(hex), paint);
      mesh.position.set(x, 1.24, 0);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.y = away;
      return { mesh, x, speed, phase, away };
    });
    const sticks = mergeGeometries(three.map(({ x }) => new THREE.CylinderGeometry(0.03, 0.04, 1.5, 8).translate(x, 0.75, 0)));
    return {
      parts: [new THREE.Mesh(sticks, flat('#DCEEFF', 0.8)), ...three.map(one => one.mesh)],
      anim({ s, t, dt, stage, calm, group }) {
        const near = by(s, m) < 10, cos = Math.cos(group.rotation.y), sin = Math.sin(group.rotation.y);
        for (const one of three) {
          one.mesh.visible = stage !== 'done';
          if (calm) { one.mesh.rotation.set(0, 0, 0); continue; }
          const want = near ? wrap(Math.atan2(s.x - group.position.x - one.x * cos, s.z - group.position.z + one.x * sin) - group.rotation.y) : one.away;
          one.mesh.rotation.y += wrap(want - one.mesh.rotation.y) * (1 - Math.exp(-7 * dt));
          one.mesh.rotation.x = 0.06 * Math.sin(t * one.speed * 0.7 + one.phase);
          one.mesh.rotation.z = 0.12 * Math.sin(t * one.speed + one.phase);
        }
      },
    };
  },

  // you, a third of the size, over its stand: a gold ball and two thin dotted rings. It bobs, turns to you, and hops
  // when you are within 8 m. still (asleep): it sits on the stand, dim, its rings lying round it, and breathes slowly
  little(m) {
    const lit = { value: 1 }, dashes = crawl(14), self = new THREE.Group(), glow = halo();
    const day = col('#E8F6FF'), night = col('#A8660F'); // its rings: white while it is awake, a low amber asleep, which the pale stand shows
    const Z = new THREE.Vector3(0, 0, 1), turnedTo = (x, y, z) => new THREE.Quaternion().setFromUnitVectors(Z, new THREE.Vector3(x, y, z).normalize());
    const flatly = turnedTo(0, 1, 0);
    // a ring's size, and how it goes round while it is awake (the way its face looks)
    const orbits = [[0.47, turnedTo(0, 0.86, 0.5)], [0.4, turnedTo(0.8, 0.55, 0.25)]].map(([r, awake]) => ({ mesh: new THREE.Mesh(new THREE.TorusGeometry(r, 0.02, 6, 72), dashes), awake }));
    self.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 40, 28), ember(lit)), glow, ...orbits.map(o => o.mesh));
    return {
      parts: [self],
      anim({ s, t, dt, calm, group, still }) {
        dashes.uniforms.uMove.value = calm || still ? 0 : 1;
        dashes.uniforms.uTone.value = still ? night : day;
        lit.value = still ? 0.42 : 1;
        glow.material.opacity = still ? 0.2 : 0.62;
        glow.scale.setScalar(still ? 1 : 1.35);
        for (const o of orbits) {
          o.mesh.quaternion.copy(still ? flatly : o.awake);
          o.mesh.position.y = still ? -0.2 : 0;
        }
        if (calm || still) self.rotation.y = 0;
        else self.rotation.y += wrap(Math.atan2(s.x - group.position.x, s.z - group.position.z) - group.rotation.y - self.rotation.y) * (1 - Math.exp(-7 * dt));
        const beat = (t % 1.5) / 0.5, hop = !still && !calm && by(s, m) < 8 && beat < 1 ? Math.sin(Math.PI * beat) : 0;
        const wide = still ? 1 + 0.06 * Math.sin(t * 1.5) : 1 - 0.07 * hop;
        self.scale.set(wide, still ? wide * 0.92 : 1 + 0.12 * hop, wide);
        self.position.y = still ? 0.54 : 1.1 + (calm ? 0 : 0.06 * Math.sin(t * 2.2)) + 0.32 * hop;
      },
    };
  },

  // a glass crate on the stand beside Moti's screen, a dark hole in its side and a hat on top. It breathes, fast
  box(m) {
    const crate = new THREE.Group(), tall = 1.2, stand = 0.27;
    crate.position.y = stand; // it swells upward from the top of the stand
    const glassy = glass('#9AD8FF', { body: '#24507C', edge: 1, base: m.ground + stand, awake: 0.55, wake: m.wake });
    const planks = [0.22, 0.98].flatMap(y => [-1, 1].flatMap(d => [box(1.5, 0.028, 0.02, 0, y, 0.606 * d), box(0.02, 0.028, 1.2, 0.756 * d, y, 0)]));
    const braces = [-1, 1].map(d => box(0.02, 0.028, 1.4, 0, 0, 0).rotateX(0.56 * d).translate(0.757 * d, 0.6, 0));
    const marks = mergeGeometries([
      ...[...planks, ...braces].map(g => dye(g, '#9AD8FF', 1, 0.8)),
      dye(new THREE.CircleGeometry(0.1, 28).translate(0.36, 0.6, 0.603), '#01030A', 1),
      dye(new THREE.TorusGeometry(0.117, 0.017, 8, 40).translate(0.36, 0.6, 0.606), '#E8F6FF', 1, 1.2),
    ]);
    crate.add(new THREE.Mesh(box(1.5, tall, 1.2, 0, tall / 2, 0), glassy), new THREE.Mesh(marks, painted()));
    const hat = new THREE.Mesh(mergeGeometries([
      dye(new THREE.CylinderGeometry(0.6, 0.6, 0.045, 40).translate(0, 0.022, 0), '#1C2F86'),
      dye(new THREE.TorusGeometry(0.6, 0.018, 6, 56).rotateX(Math.PI / 2).translate(0, 0.045, 0), '#8FA2FF', 1),
      dye(new THREE.CylinderGeometry(0.29, 0.33, 0.42, 32).translate(0, 0.255, 0), '#1C2F86'),
      dye(new THREE.TorusGeometry(0.29, 0.015, 6, 40).rotateX(Math.PI / 2).translate(0, 0.465, 0), '#8FA2FF', 1),
      dye(new THREE.CylinderGeometry(0.325, 0.337, 0.11, 32, 1, true).translate(0, 0.11, 0), '#FFC14D', 1, 1.25),
    ]), painted());
    hat.rotation.set(0.1, 0, -0.09);
    return {
      parts: [crate, hat],
      anim({ t, stage }) {
        const b = Math.sin(t * 8.2); // t stands at 0 with reduced motion, and so does the box
        crate.scale.set(1 - 0.018 * b, 1 + 0.04 * b, 1 - 0.018 * b);
        hat.position.y = stand + tall * crate.scale.y + 0.05;
        if (stage === 'done') m.wake.value *= 0.55;
      },
    };
  },
};

// the discs the feet cannot pass: a footprint, a bell's post, or the two posts of the gate, 1.5 m either side of its middle
function solidsOf(m) {
  const size = SIZE[m.prop], g = m.ground;
  if (m.prop === 'gate') {
    return [-1.5, 1.5].map(d => ({ id: m.id, x: m.x + d * Math.cos(m.facing), z: m.z - d * Math.sin(m.facing), r: 0.25, bottom: g - 0.8, top: g + size.reach }));
  }
  if (!size.r) return [];
  return [{ id: m.id, x: m.x, z: m.z, r: size.r, bottom: g - 0.8, top: g + size.reach, stand: size.stand ?? true }];
}

// the name: the label from the data, the level after it, in the tint with a dark edge; a ring round it, solid once open
function paintName(m, text, open) {
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = font(NAME.font);
  const width = Math.ceil(probe.measureText(text).width) + 120, c = document.createElement('canvas');
  c.width = width;
  c.height = NAME.px;
  const g = c.getContext('2d'), mid = NAME.px / 2;
  g.strokeStyle = TINT;
  g.lineWidth = 8;
  if (!open) g.setLineDash([16, 14]); // dashes: not yet
  g.beginPath();
  g.roundRect(6, 6, width - 12, NAME.px - 12, mid - 6);
  g.fillStyle = 'rgba(5, 12, 34, .62)'; // or a name is lost on the library's books and on the lit ground
  g.fill();
  g.stroke();
  g.setLineDash([]);
  g.font = font(NAME.font);
  g.textAlign = 'center'; g.direction = 'rtl';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = 14;
  g.strokeStyle = '#05080F';
  g.strokeText(text, width / 2, mid + 4);
  g.fillStyle = TINT;
  g.fillText(text, width / 2, mid + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  m.sprite.material.map?.dispose();
  m.sprite.material.map = tex;
  m.sprite.material.needsUpdate = true;
  m.aspect = width / NAME.px;
  m.named = true;
}

// the name stands above the top (1 m, see SIZE), always at least 20 px high, and fades out between 40 and 50 m
function placeName(m, camera) {
  const p = m.sprite.position.set(m.group.position.x, m.group.position.y + m.top + m.above, m.group.position.z);
  const d = camera.position.distanceTo(p);
  const h = Math.max(NAME.min, (d * 2 * Math.tan(camera.fov * Math.PI / 360) * NAME.share) / NAME.letters);
  m.sprite.scale.set(h * m.aspect, h, 1);
  m.sprite.material.opacity = 1 - smooth(40, 50, d);
  m.sprite.visible = m.present && m.named && m.sprite.material.opacity > 0;
}

function make(t, scene) {
  const size = SIZE[t.prop], gate = t.prop === 'gate';
  const x = gate ? GATE.x : t.at[0], z = gate ? GATE.z : t.at[1];
  const m = {
    id: t.id, prop: t.prop, at: t.at, x, z, ground: heightAt(x, z), top: size.top, above: size.above ?? 1,
    // the gate's front turns to its spot, another's to its `face`, if it has one
    facing: gate ? Math.atan2(t.at[0] - GATE.x, t.at[1] - GATE.z) : size.face ? Math.atan2(size.face[0] - x, size.face[1] - z) : 0,
    stage: t.stage, how: t.how ?? null, still: Boolean(t.still), k: t.stage === 'shut' ? 0 : 1, flash: 0, ping: 0, present: true, named: false, shown: '', aspect: 1,
    wake: { value: 0.15 }, group: new THREE.Group(),
    sprite: new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false })), // over the world: a wall never cuts a name off
  };
  m.group.position.set(x, m.ground, z);
  m.group.rotation.y = m.facing;
  const built = BUILD[t.prop](m);
  m.group.add(...built.parts);
  m.anim = built.anim;
  m.sprite.center.set(0.5, 0);
  m.sprite.visible = false;
  scene.add(m.group, m.sprite);
  m.solids = solidsOf(m);
  return m;
}

export function createMachines(scene, { calm = false } = {}) {
  const machines = new Map(), solids = [];
  let aimed = null, grown = 0; // the machine the beam stands over, and how far it has grown from the ground

  // the beam: gold, r .35, 70 m high, fading upward
  const beamMat = mat(VS, `varying vec3 vP,vN; varying vec2 vUv; uniform float uBase; void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist;
    float h=clamp((vP.y-uBase)/70.,0.,1.), a=pow(1.-h,1.6)*(.85+.15*sin(uTime*3.+vP.x*2.)); gl_FragColor=vec4(GOLD*a*1.4,1.); }`,
  { uBase: { value: 0 } }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 70, 16, 1, true).translate(0, 35, 0), beamMat);
  beam.visible = false;
  scene.add(beam);
  const hoops = createHoops(scene, Object.keys(SIZE).length, { calm });

  return {
    solids, // the list is kept and refilled by set(); add it to the feet after each set() that changes a machine
    // things: game.things(). Shows the machines in it, hides the others, and paints a name when the text or the stage changes
    set(things) {
      for (const m of machines.values()) m.present = false;
      solids.length = 0;
      for (const t of things) {
        if (!t.prop || !SIZE[t.prop]) continue;
        const open = t.stage !== 'shut';
        let m = machines.get(t.id);
        if (!m) machines.set(t.id, (m = make(t, scene)));
        else if (m.stage === 'shut' && open) m.flash = 1; // it has just opened: its lights flash
        m.stage = t.stage;
        m.how = t.how ?? null; // 'ask', 'hack', or null while it is shut
        m.still = Boolean(t.still); // asleep, or switched off
        m.present = true;
        m.group.visible = true;
        const text = t.level == null ? t.label : `${t.label} ${t.level}`, key = `${text}|${open}`;
        if (t.label && m.shown !== key) { m.shown = key; paintName(m, text, open); }
        solids.push(...m.solids);
      }
      for (const m of machines.values()) if (!m.present) { m.group.visible = false; m.sprite.visible = false; }
    },
    // a lock you can try from now on: it lights up once, its name with it, and a ripple runs from its foot
    flash(id) {
      const m = machines.get(id);
      if (!m?.present) return;
      m.ping = 1;
      if (!calm) ring(m.group.position.x, m.group.position.z, 9);
    },
    // nothing is carried away from a machine, so these are never taken
    take() { return false; },
    // the names that stand, for screen.js to keep apart
    names: () => [...machines.values()].filter(m => m.present && m.named),
    // xz: [x, z] of the target, or null. Only a machine's own spot is marked; anything else hides the beam.
    beam(xz) {
      const next = xz ? [...machines.values()].find(m => Math.hypot(m.at[0] - xz[0], m.at[1] - xz[1]) < 0.5) ?? null : null;
      if (next !== aimed) { aimed = next; grown = 0; }
    },
    // s: the walker as drawn (x, z, time); dt; camera for the names' size
    update(s, dt, camera, mine = null) { // mine: the one whose card is open
      const t = calm ? 0 : s.time;
      hoops.clear();
      for (const m of machines.values()) {
        if (!m.present) continue;
        const target = m.stage === 'shut' ? 0 : 1;
        m.k = calm ? target : damp(m.k, target, 4, dt);
        m.flash = Math.max(0, m.flash - dt * 1.4);
        m.ping = Math.max(0, m.ping - dt / FLASH);
        // flash(): up at once and slowly away, or just on and off with reduced motion
        const flash = m.ping && (calm ? 1 : Math.min(1, (1 - m.ping) / 0.12) * Math.min(1, m.ping / 0.6));
        m.wake.value = 0.15 + 0.85 * m.k + 0.9 * m.flash + 1.8 * flash;
        m.sprite.material.color.setScalar(1 + 1.5 * flash);
        m.anim({ s, t, dt, k: m.k, stage: m.stage, still: m.still, held: m.id === mine, calm, group: m.group, flash, far: camera.position.distanceTo(m.group.position) });
        if (m.named) placeName(m, camera);
        if (m.how) hoops.add(m.group.position.x, m.group.position.z, SIZE[m.prop].hoop, m.how === 'ask' ? LET_IN : FORCED, m.k);
      }
      hoops.done();
      // the beam hides within 9 m of the machine; a new target grows from the ground in .6 s
      grown = calm ? 1 : Math.min(1, grown + dt / 0.6);
      beam.visible = Boolean(aimed && aimed.present && Math.hypot(s.x - aimed.x, s.z - aimed.z) > 9);
      if (aimed) {
        beam.position.set(aimed.x, aimed.ground, aimed.z);
        beam.scale.y = smooth(0, 1, grown);
        beamMat.uniforms.uBase.value = aimed.ground;
      }
    },
  };
}
