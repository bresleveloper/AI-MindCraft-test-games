// The machines of version 3 (climb.json): a fridge, a printer, a doorbell, a robot vacuum, a router and the gate into
// the Cloud. Built the way the rest of the world is: glass in one tint, flat lights, one sprite name each. `set` shows
// what game.things() says, and the ring at the foot of a door you opened; `flash` lights up a lock once; `solids` are
// the discs the feet cannot pass; `beam` marks the target if it is one of these.
// Metres: +X east, +Z south, Y up. A machine's front faces +Z, except the gate, whose front faces its spot.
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
};

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const flat = (hex, k = 1) => new THREE.MeshBasicMaterial({ color: col(hex).multiplyScalar(k) });
const font = px => `600 ${px}px Rubik, "Segoe UI", sans-serif`;
const shell = (m, o = {}) => glass(TINT, { body: '#1A3C6A', edge: 1, base: m.ground, awake: 0.6, wake: m.wake, ...o });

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
  vacuum(m) {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.28, 40).translate(0, 0.14, 0), shell(m, { edge: 0, body: '#2A5A8E', awake: 0.9 }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.035, 8, 48).rotateX(Math.PI / 2).translate(0, 0.28, 0), flat(TINT));
    const lit = col(TINT);
    return {
      parts: [body, rim],
      anim({ t, k, group }) {
        const a = t * 0.45;
        group.position.set(m.x + DRIVE * Math.cos(a), 0, m.z + DRIVE * Math.sin(a));
        group.position.y = heightAt(group.position.x, group.position.z);
        rim.material.color.copy(lit).multiplyScalar(0.5 + 2.2 * k);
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
};

// the discs the feet cannot pass: a footprint, a bell's post, or the two posts of the gate, 1.5 m either side of its middle
function solidsOf(m) {
  const size = SIZE[m.prop], g = m.ground;
  if (m.prop === 'gate') {
    return [-1.5, 1.5].map(d => ({ id: m.id, x: m.x + d * Math.cos(m.facing), z: m.z - d * Math.sin(m.facing), r: 0.25, bottom: g - 0.8, top: g + size.reach }));
  }
  if (!size.r) return [];
  return [{ id: m.id, x: m.x, z: m.z, r: size.r, bottom: g - 0.8, top: g + size.reach }];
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
    facing: gate ? Math.atan2(t.at[0] - GATE.x, t.at[1] - GATE.z) : 0, // the gate's front turns to its spot
    stage: t.stage, how: t.how ?? null, k: t.stage === 'shut' ? 0 : 1, flash: 0, ping: 0, present: true, named: false, shown: '', aspect: 1,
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
    update(s, dt, camera) {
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
        m.anim({ s, t, dt, k: m.k, stage: m.stage, calm, group: m.group, flash, far: camera.position.distanceTo(m.group.position) });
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
