// The places: what stands there, their toys and their screens. Positions come from world/places.js, the table the
// feet use; what happened comes from walk.step, or in the game from its rules (the methods at the end of
// createPlaces). Nothing here decides anything, it only shows it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heightAt } from '../world/land.js';
import {
  BELL, BOAT, CLOUD, cloudLump, EYES, FIREWALL, JETTY, KEY, KEYS, LIBRARY, MONITOR, MOTI, PLACES, PLATES, PLINTHS, PLOT,
  RONI, SERVERS, TOWER,
} from '../world/places.js';
import { col, dotted, glass, mat, U, v3, VS } from './light.js';

const RTL = /^[^\p{L}]*[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/u;
const HEART = 1.15; // the wisp's middle over the ground point
const BOARD = 0.7, AWAY = 12; // s: you leap into the boat, and it is on its way
const OUT = 0.95;              // how far the sail stands out to the side: from behind, along the boat, it would be a line
const flat = (hex, k = 1, opts) => new THREE.MeshBasicMaterial({ color: col(hex).multiplyScalar(k), ...opts });
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const font = (px, family = 'Rubik, "Segoe UI", sans-serif') => `600 ${px}px ${family}`;

// a canvas to draw a screen on, and the texture that shows it
function screen(width = 1024, height = 600) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { g: canvas.getContext('2d'), texture };
}

export function createPlaces(scene, { calm = false } = {}) {
  const add = (geometry, material, x = 0, y = 0, z = 0, ry = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    scene.add(mesh);
    return mesh;
  };
  const merged = (list, material) => add(mergeGeometries(list), material);

  // one glow for each place that can be linked: .15 asleep, 1 awake
  const wake = Object.fromEntries(PLACES.map(id => [id, { value: 0.15 }]));
  const waking = new Map();

  const lib = library(add, wake.library);
  const pc = moti(add, wake.moti, calm);
  cloud(add, merged);
  const gate = roni(add, scene, wake.roni, calm);
  const top = plates(add, merged, scene);
  const site = tower(add, merged, wake.darkweb, calm);
  const pier = jetty(add, scene, wake.jetty, calm);
  const marks = dots(add, scene);
  const night = eyes(scene);
  let played = false; // the game is on: step one's finale must not give the boat its sail

  return {
    name(called) { pc.name(called); site.name(called); },
    handle(e) {
      if (e.type === 'type') pc.type(e.text);
      else if (e.type === 'answer') pc.answer(e.id);
      else if (e.type === 'key' && e.hard) pc.press(e.index);
      else if (e.type === 'wall' && e.id === 'firewall') gate.shove(e.x, e.y + HEART, e.z);
      else if (e.type === 'dizzy') gate.dizzy();
      else if (e.type === 'bell') top.ring();
      else if (e.type === 'land' && e.on === 'boat') pier.rock(e.fall);
      else if (e.type === 'wake') waking.set(e.id, 0);
      else if (e.type === 'finale' && !played) pier.shine();
    },
    // s: the walker, drawn between two steps. Returns how near a dotted place is, 0 to 1.
    update(s, dt) {
      for (const [id, was] of waking) { // waking takes 1.2 s, with a flash on the way
        const t = was + dt, k = Math.min(1, t / 1.2);
        wake[id].value = 0.15 + 0.85 * k + 0.9 * Math.sin(Math.PI * k) * (1 - 0.5 * k);
        if (k < 1) waking.set(id, t);
        else waking.delete(id);
      }
      lib.update(s, dt);
      pc.update(s, dt);
      gate.update(s, dt);
      top.update(dt);
      site.update(s.time);
      pier.update(dt);
      night.update(s, dt);
      return marks.update(s, dt);
    },
    // a still for ?shot=
    still(s, awake) {
      for (const id of awake) wake[id].value = 1;
      const at = { ...s, key: -1, ground: true, surface: 'land', time: U.uTime.value };
      lib.update(at, 1);
      gate.update(at, 10);
      night.update(at, 1);
      marks.update(at, 1);
    },

    // ---- the game: what its rules have changed in the world. Step one never calls these ----
    // the wall sinks, and her screen shows the dog. how: 'ask' or 'hack', for the colour of the ring it leaves
    open(id, how) { if (id === 'roni') gate.open(how); },
    noticed(at) { gate.noticed(at); },                          // at: the wisp. The eye snaps to it, the wall ripples
    signs({ moti, tower }) { played = true; pc.signs(moti); site.signs(tower); }, // hud.signs: lines of words
    face(mood) { pc.face(mood); },                              // Moti on his own screen: 'calm', 'happy', 'sad', or null
    bare(points) { marks.strip(points); site.bare(); },         // [[x, z]]: something is there now, so no dotted ring. Nor the dotted door
    stands(used) { marks.stands(used); },                       // one true or false for each of PLINTHS: something is on it
    sail() { pier.hoist(); },                                   // the boat has its sail
    leave(far) { pier.leave(far); },                            // the end of the climb: it leaves with you on board, this many metres
    rider: () => pier.rider(),                                  // where you sit in it then, and how far you have got on board, 0 to 1
  };
}

const plain = text => text; // right to left, a canvas needs the isolates

// ---- lit shelves inside a ramp; each shelf lights as you climb past it ----
function library(add, wake) {
  const { x, z, r, out, base, top, from, turns, thick, head } = LIBRARY;
  const lit = new Float32Array(10);
  add(new THREE.CylinderGeometry(r, r, top - base, 72, 1, true), mat(VS, `varying vec3 vP,vN; varying vec2 vUv; uniform float uShelf[10], uWake; float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);} void main(){
    vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; float lv=(vP.y-${base.toFixed(1)})/2.8, a=vUv.x*150.; vec2 id=vec2(floor(a),floor(lv)); float q=h1(id), tall=.45+.42*h1(id+7.), y=fract(lv), g=fract(a);
    float book=step(.1,g)*step(g,.9)*step(.08,y)*step(y,tall); vec3 bc=mix(${v3('#7FB4FF')},${v3('#F4F0FF')},q*q); vec3 c=${v3('#0E1C40')}+bc*book*(.18+1.1*q*q*q); c+=${v3('#BFD9FF')}*(1.-smoothstep(.0,.05,y))*.8;
    float on=uShelf[int(clamp(id.y,0.,9.))]; c+=bc*book*(on*.7+uWake*.22)+GOLD*on*(book*.3+(1.-smoothstep(.0,.08,y))*1.2);
    gl_FragColor=vec4(haze(c,V,dist),1.); }`, { uShelf: { value: lit }, uWake: wake }), x, (base + top) / 2, z);

  const pos = [], uv = [], index = [], steps = 220, span = turns * Math.PI * 2, last = steps + Math.round((head * steps) / span);
  const section = (t, lift) => { // past t = 1 it is the landing: flat, at roof height
    const a = from + t * span, y = base + (top - base) * Math.min(1, t) + lift, c = Math.cos(a), s = Math.sin(a);
    return [[x + c * r, y, z + s * r], [x + c * out, y, z + s * out], [x + c * out, y - thick, z + s * out], [x + c * r, y - thick, z + s * r]];
  };
  for (let i = 0; i <= last; i++) {
    for (const p of section(i / steps, 0.02)) pos.push(...p);
    uv.push(0.5, 0, 0.5, 1, 0.5, 0, 0.5, 0.5);
    if (i) {
      const b = i * 4, a = b - 4;
      for (const [m, n] of [[0, 1], [1, 2], [2, 3]]) index.push(a + m, a + n, b + m, b + m, a + n, b + n);
    }
  }
  const end = last * 4; // close both ends
  index.push(0, 2, 1, 0, 3, 2, end, end + 1, end + 2, end, end + 2, end + 3);
  const ramp = new THREE.BufferGeometry();
  ramp.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  ramp.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  ramp.setIndex(index);
  ramp.computeVertexNormals();
  add(ramp, mat(VS, `varying vec3 vP,vN; varying vec2 vUv; uniform float uWake; void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; float side=1.-abs(normalize(vN).y);
    vec3 c=mix(${v3('#24407E')},${v3('#DCEBFF')}*(1.5+uWake*.5),side); c+=GOLD*(pool(vP,9.)*.3+under(vP)*smoothstep(.6,.9,1.-side)*1.3+rings(vP.xz)*.2); gl_FragColor=vec4(haze(c,V,dist),1.); }`,
  { uWake: wake }, { side: THREE.DoubleSide }));

  add(new THREE.CircleGeometry(r, 72).rotateX(-Math.PI / 2), mat(VS, `varying vec3 vP,vN; void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist;
    float q=distance(vP.xz,vec2(${x.toFixed(1)},${z.toFixed(1)})), f=q/1.5, w=fwidth(f), l=1.-smoothstep(.03,.03+1.5*w,min(fract(f),1.-fract(f)));
    vec3 c=${v3('#2B4F92')}+${v3('#DCEBFF')}*l*.6; c+=GOLD*(pool(vP,9.)*.3+under(vP)*1.3+rings(vP.xz)*(.2+l)); gl_FragColor=vec4(haze(c,V,dist),1.); }`), x, top, z);

  return {
    update(s, dt) {
      const here = Math.hypot(s.x - x, s.z - z) < out + 1.5 && s.y > base + 0.5;
      const reached = here ? Math.floor((s.y - base) / 2.8) + 1 : 0;
      for (let i = 0; i < lit.length; i++) lit[i] = i < reached ? Math.min(1, lit[i] + dt * 4) : Math.max(0, lit[i] - dt / 40);
    },
  };
}

// the back of a computer: vent slots, a screwed-on plate, and a cable that leaves a socket and lies on the ground
function behind(add, x, z, ry, tint, cable) {
  const dx = -Math.sin(ry), dz = -Math.cos(ry), out = MONITOR.d / 2 + 0.02, W = 21, H = 12;
  const [sx, sy, sz] = cable[0]; // the socket, in the panel's own metres: its right hand points along (-cos, 0, sin)
  const socket = new THREE.Vector2(0.5 + ((x - sx) * Math.cos(ry) + (sz - z) * Math.sin(ry)) / W, 0.5 + (sy - MONITOR.y) / H);
  add(new THREE.PlaneGeometry(W, H), mat(VS, `varying vec3 vP,vN; varying vec2 vUv; uniform vec3 uTint; uniform vec2 uSocket; void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist;
    vec2 m=(vUv-.5)*vec2(${W}.,${H}.);
    float row=m.y/.55, w=fwidth(row), slot=smoothstep(.5-w,.5+w,abs(fract(row)-.5)*2.)*step(abs(m.x),7.5)*step(1.4,m.y)*step(m.y,4.7);
    vec2 q=abs(m-vec2(0.,-1.9)); float plate=step(q.x,5.2)*step(q.y,2.3), screw=1.-smoothstep(.16,.24,length(q-vec2(4.7,1.8)));
    float s=length(m-(uSocket-.5)*vec2(${W}.,${H}.)), hole=1.-smoothstep(.55,.65,s), collar=(1.-smoothstep(.1,.18,abs(s-.75)));
    vec3 c=mix(${v3('#1B2E52')},${v3('#22385F')},plate); c=mix(c,vec3(.003,.006,.016),max(slot,hole)); c+=uTint*(screw*.35+collar*.6+slot*.04); gl_FragColor=vec4(haze(c,V,dist),1.); }`,
  { uTint: { value: col(tint) }, uSocket: { value: socket } }), x + dx * out, MONITOR.y, z + dz * out, ry + Math.PI);
  const path = new THREE.CatmullRomCurve3(cable.map(([cx, cy, cz]) => new THREE.Vector3(cx, cy ?? heightAt(cx, cz) + 0.3, cz)));
  add(new THREE.TubeGeometry(path, 60, 0.34, 8), glass(tint, { body: '#0C1630', awake: 0.3, base: 4 }));
}

// ---- Moti: a monitor as big as a house, a keyboard you run on ----
const ANSWERS = {
  hello: name => ['שלום,', `${name}.`],
  yes: () => ['כן?'],
  never: () => ['רוני לא', 'פותחת.'],
  help: () => ['לך. קפוץ.', 'תרים מבט.'],
  like: () => ['יפה אתה', 'מקליד.'],
};

// his face, when he is talking to you: round glasses, eyes that follow you (gx, gy: -1 to 1), brows, a nose far too large
function portrait(g, mood, gx, gy, shut) {
  const ink = '#A8FFD0';
  const draw = (path, width, stroke = ink, fill = null) => {
    const p = new Path2D(path);
    if (fill) { g.fillStyle = fill; g.fill(p); }
    g.strokeStyle = stroke;
    g.lineWidth = width;
    g.stroke(p);
  };
  const dot = (x, y, rx, ry, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  g.save();
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = '#0B3B3A';
  g.fillRect(0, 0, 1024, 600);
  for (const x of [338, 686]) {
    if (shut) draw(`M ${x - 58} 232 q 58 24 116 0`, 16);
    else {
      dot(x, 232, 70, 50, '#E9FFF4');
      dot(x + gx * 36, 232 + gy * 22, 28, 28, '#05241F');
      dot(x + gx * 36 + 10, 232 + gy * 22 - 10, 8, 8, '#FFFFFF');
    }
    draw(`M ${x - 108} 232 a 108 108 0 1 0 216 0 a 108 108 0 1 0 -216 0`, 22);
  }
  draw('M 446 222 Q 512 190 578 222 M 230 222 L 120 190 M 794 222 L 904 190', 20);
  draw({
    calm: 'M 256 98 Q 338 78 420 98 M 604 98 Q 686 78 768 98',
    happy: 'M 250 76 Q 338 6 426 76 M 598 76 Q 686 6 774 76',          // up
    sad: 'M 244 78 Q 330 92 432 150 M 780 78 Q 694 92 592 150',        // down, and it frowns
  }[mood], 38);
  draw('M 482 236 C 482 310 372 372 400 440 C 422 494 478 472 512 496 C 546 472 602 494 624 440 C 652 372 542 310 542 236', 20, ink, '#177363');
  draw('M 436 446 q 22 -26 44 0 M 544 446 q 22 -26 44 0', 16);
  draw({ calm: 'M 396 546 Q 512 556 628 546', happy: 'M 340 508 Q 512 644 684 508', sad: 'M 390 570 Q 512 492 634 570' }[mood], 26);
  g.restore();
}

function moti(add, wake, calm) {
  const green = '#5CF2A5';
  add(new THREE.BoxGeometry(MONITOR.w, MONITOR.h, MONITOR.d), glass(green, { body: '#1B4A5C', edge: 1, base: 4, wake }), MOTI.x, MONITOR.y, MOTI.z);
  add(new THREE.BoxGeometry(6, 4, 2), glass(green, { base: 4, wake }), MOTI.stand.x, 5.4, MOTI.stand.z);
  behind(add, MOTI.x, MOTI.z, MOTI.rot, green, [[53, 10, -26.25], [53.2, 7, -28], [54, null, -30.5], [58, null, -31.5], [59, null, -35], [64, null, -38]]);

  // the screen: "hello?" while you have no name, then "hello," over "you?"; what you type; what it says back
  const { g: pen, texture } = screen();
  let called = '', typed = '', said = null, until = 0, now = 0;
  let sign = null, mood = null, gaze = [0, 0], shut = false; // in the game: his words, or his face
  const write = (text, y, size, ofName = '') => {
    pen.font = font(size);
    pen.direction = 'rtl'; pen.textAlign = 'right';
    const wide = pen.measureText(text).width;
    if (wide > 850) pen.font = font(Math.floor((size * 850) / wide));
    pen.fillText(text, 934, y);
    return Math.min(wide, 850);
  };
  const paint = () => {
    texture.needsUpdate = true;
    if (mood) return portrait(pen, mood, gaze[0], gaze[1], shut);
    pen.fillStyle = '#0B3B3A';
    pen.fillRect(0, 0, 1024, 600);
    pen.fillStyle = '#A8FFD0';
    pen.textAlign = 'left';
    if (said) {
      const lines = ANSWERS[said](called || 'אף אחד');
      if (lines.length === 1) write(lines[0], 340, 160);
      else { write(lines[0], 270, 130); write(lines[1], 430, 130, said === 'hello' ? called : ''); }
    } else if (typed) {
      const above = sign ? sign.join(' ') : called ? `שלום, ${called}?` : 'שלום?';
      write(above, 180, 80, sign ? above : called);
      const wide = write(`> ${typed}`, 410, 140);
      pen.fillRect(934 - wide - 14 - 56, 310, 56, 108);
    } else if (sign) { // hud.signs, laid out as the hello is
      if (sign.length === 1) write(sign[0], 340, 160, sign[0]);
      else sign.forEach((line, i) => write(line, 400 + i * 150, 130, line));
    } else if (!called) {
      write('שלום?', 300, 130);
      pen.fillRect(858, 370, 70, 110);
    } else {
      write('שלום,', 270, 130);
      write(`${called}?`, 430, 130, called);
    }
  };
  paint();
  add(new THREE.PlaneGeometry(22, 12.9), flat('#FFFFFF', 1.25, { map: texture }), MOTI.x, MONITOR.y, MOTI.z + MONITOR.d / 2 + 0.02);
  const keys = keyboard(add);

  return {
    name(as) { called = as && `\u2068${as}\u2069`; said = null; paint(); },
    type(text) { typed = text; said = null; paint(); },
    answer(id) { said = id; typed = ''; until = now + 7; paint(); },
    press: keys.press,
    signs(lines) {
      const next = lines.map(plain);
      if (next.join('\n') === sign?.join('\n')) return;
      sign = next; typed = ''; said = null; paint();
    },
    face(as) { if (as !== mood) { mood = as; paint(); } },
    update(s, dt) {
      now = s.time;
      if (said && now > until) { said = null; paint(); }
      if (mood) { // painted again only when his eyes have moved, or he blinks
        const look = v => Math.round(Math.max(-1, Math.min(1, v / 14)) * 8) / 8;
        const x = look(s.x - MOTI.x), y = look(MONITOR.y - (s.y + HEART)), blink = !calm && now % 4.3 > 4.15;
        if (x !== gaze[0] || y !== gaze[1] || blink !== shut) { gaze = [x, y]; shut = blink; paint(); }
      }
      keys.update(s, dt);
    },
  };
}

// one mesh of keys and one of letters; each key sinks by its own number in uDown
function keyboard(add) {
  const down = new Float32Array(KEYS.length), kick = new Float32Array(KEYS.length);
  const uDown = { value: down };
  const VSK = `attribute float aKey; uniform float uDown[${KEYS.length}]; varying vec3 vP,vN; varying vec2 vUv; varying float vDown; void main(){ vUv=uv; vDown=uDown[int(aKey+.5)];
    vec4 p=modelMatrix*vec4(position,1.); p.y-=vDown; vP=p.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*p; }`;
  const numbered = (g, i) => g.setAttribute('aKey', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1));

  add(mergeGeometries(KEYS.map((k, i) => {
    const g = new THREE.BoxGeometry(k.w, KEY.h, KEY.size, Math.max(2, Math.round(k.w / (KEY.size / 2))), 1, 1);
    const at = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal;
    // uv measured from the nearest end, so a wide key gets an edge as thin as the others
    for (let v = 0; v < at.count; v++) if (Math.abs(n.getX(v)) < 0.5) uv.setX(v, Math.min(0.5, (k.w / 2 - Math.abs(at.getX(v))) / KEY.size));
    return numbered(g.translate(k.x, KEY.y, k.z), i);
  })), glass('#5CF2A5', { vs: VSK, edge: 1, body: '#1F5A66', awake: 0.15, base: 4, uniforms: { uDown } })).frustumCulled = false;

  const COLS = 6, ROWS = 5, CELL = 128;
  const { g: pen, texture } = screen(COLS * CELL, ROWS * CELL);
  pen.fillStyle = '#FFFFFF';
  pen.strokeStyle = '#000000'; // a dark edge round each letter, so it reads on the bright key
  pen.lineWidth = 13;
  pen.lineJoin = 'round';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  add(mergeGeometries(KEYS.map((k, i) => {
    const cx = (i % COLS) * CELL + CELL / 2, cy = Math.floor(i / COLS) * CELL + CELL / 2;
    pen.font = font(k.label.length > 1 ? 36 : 84, 'Rubik, "Segoe UI Symbol", "Segoe UI", sans-serif');
    if (k.label === ' ') {
      pen.strokeRect(cx - 50, cy + 14, 100, 9);
      pen.fillRect(cx - 50, cy + 14, 100, 9);
    } else {
      pen.strokeText(k.label, cx, cy + 4);
      pen.fillText(k.label, cx, cy + 4);
    }
    const g = new THREE.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2).translate(k.x, KEY.y + KEY.h / 2 + 0.012, k.z), uv = g.attributes.uv;
    for (let v = 0; v < uv.count; v++) uv.setXY(v, ((i % COLS) + uv.getX(v)) / COLS, 1 - (Math.floor(i / COLS) + 1 - uv.getY(v)) / ROWS);
    return numbered(g, i);
  })), mat(VSK, `varying vec3 vP; varying vec2 vUv; varying float vDown; uniform sampler2D uMap; void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist;
    vec4 t=texture2D(uMap,vUv); vec3 ink=mix(${v3('#05241F')},${v3('#EFFFF6')}*(1.+vDown*5.)+GOLD*(pool(vP,6.)*.4),t.r); gl_FragColor=vec4(haze(ink,V,dist),t.a*.95); }`,
  { uMap: { value: texture }, uDown }, { transparent: true, depthWrite: false })).frustumCulled = false;

  return {
    press(index) { kick[index] = 0.16; },
    update(s, dt) {
      for (let i = 0; i < down.length; i++) {
        kick[i] = damp(kick[i], 0, 7, dt);
        down[i] = damp(down[i], (s.ground && s.key === i ? 0.2 : 0) + kick[i], 30, dt);
      }
    },
  };
}

// what her screen shows once the wall is down: a dog, in ten lines
function dog(g) {
  const ink = '#FFB3CD', deep = '#FF4F8B';
  const line = (path, fill, width = 20) => {
    const p = new Path2D(path);
    if (fill) { g.fillStyle = fill; g.fill(p); }
    g.lineWidth = width;
    g.stroke(p);
  };
  g.save();
  g.fillStyle = '#2A0D26';
  g.fillRect(0, 0, 1024, 600);
  g.strokeStyle = ink;
  g.lineCap = g.lineJoin = 'round';
  line('M 386 140 Q 512 82 638 140');                                               // the top of the head
  line('M 386 140 C 268 78 188 232 256 348 C 298 418 362 348 362 236', '#7A2A55');   // two ears
  line('M 638 140 C 756 78 836 232 768 348 C 726 418 662 348 662 236', '#7A2A55');
  line('M 362 236 C 340 440 420 540 512 540 C 604 540 684 440 662 236');            // the jaw
  line('M 444 242 l 0.1 0', null, 54);                                              // two eyes
  line('M 580 242 l 0.1 0', null, 54);
  line('M 466 318 Q 512 292 558 318 Q 548 372 512 378 Q 476 372 466 318 Z', ink);   // a nose
  line('M 512 378 L 512 412');
  line('M 432 400 Q 470 446 512 412 Q 554 446 592 400');                            // a mouth
  line('M 480 436 C 470 530 554 530 544 436', deep);                                // and a tongue
  g.restore();
}

const SINK = 1.6; // seconds for the flames to go into the ground

function roni(add, scene, wake, calm) {
  const pink = '#FF4F8B', body = '#3A2350';
  add(new THREE.BoxGeometry(MONITOR.w, MONITOR.h, MONITOR.d), glass(pink, { body, edge: 1, base: 4, wake }), RONI.x, MONITOR.y, RONI.z, RONI.rot);
  add(new THREE.BoxGeometry(6, 4, 2), glass(pink, { body, base: 4, wake }), RONI.stand.x, 5.4, RONI.stand.z, RONI.rot);
  behind(add, RONI.x, RONI.z, RONI.rot, pink, [[-119.35, 10, 41], [-121, 7, 41.5], [-123, null, 43], [-124, null, 47], [-128, null, 49]]);
  const { g: pen, texture } = screen();
  pen.fillStyle = '#2A0D26';
  pen.fillRect(0, 0, 1024, 600);
  pen.fillStyle = '#FFB3CD';
  pen.font = font(96);
  pen.direction = 'rtl'; pen.textAlign = 'right'; pen.fillText('סיסמה:', 934, 300);
  for (let i = 0; i < 9; i++) pen.fillRect(888 - i * 66, 385, 40, 40);
  add(new THREE.PlaneGeometry(22, 12.9), flat('#FFFFFF', 1.2, { map: texture }), RONI.x + MONITOR.d / 2 + 0.02, MONITOR.y, RONI.z, RONI.rot);

  // the webcam eye: a ball that turns to you, on top of the monitor
  const eye = new THREE.Group();
  eye.position.set(-117.6, 23.6, RONI.z);
  eye.add(new THREE.Mesh(new THREE.SphereGeometry(2.1, 32, 20), glass(pink, { body: '#4A1838', awake: 1, wake })));
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(1.05, 24, 16), flat('#FFC2D8', 1.3));
  pupil.position.set(1.4, -0.1, 0);
  eye.add(pupil);
  scene.add(eye);

  const height = FIREWALL.top - FIREWALL.base;
  const uHit = { value: new THREE.Vector4(0, 0, 0, -99) };
  const flames = add(new THREE.CylinderGeometry(FIREWALL.r, FIREWALL.r, height, 120, 1, true), mat(VS, `varying vec3 vP; varying vec2 vUv; uniform vec4 uHit; uniform float uWake;
    float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1,0),vec2(12.9,78.2)),dot(i+vec2(0,1),vec2(12.9,78.2)),dot(i+vec2(1,1),vec2(12.9,78.2))))*43758.5); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
    void main(){ float n=n1(vec2(vUv.x*110.,vUv.y*2.4-uTime*1.1))*.6+n1(vec2(vUv.x*260.,vUv.y*5.-uTime*2.))*.4; float a=smoothstep(vUv.y*1.05+.16,vUv.y*1.05+.52,n), k=smoothstep(.16,.0,abs(a-.35));
      vec3 c=${v3('#FF2E6E')}*(.75+.5*a+uWake*.15)+${v3('#FFC2D8')}*k*.9; float o=a*.42+k*.4+exp(-max(vUv.y,0.)*30.)*.55;
      // where you hit it, a ripple runs out over the wall
      float age=uTime-uHit.w, d=distance(vP,uHit.xyz), q=(d-age*15.)/1.1, rip=(exp(-q*q)+exp(-d*d/5.)*max(0.,1.-age*3.))*max(0.,1.-age/1.1)*step(0.,age);
      c+=${v3('#FFD9E6')}*rip*1.7; gl_FragColor=vec4(c,min(1.,o+rip*.7)); }`, { uHit, uWake: wake }, { transparent: true, side: THREE.DoubleSide, depthWrite: false }),
  FIREWALL.x, (FIREWALL.base + FIREWALL.top) / 2, FIREWALL.z);

  let spin = 0, yaw = 0, pitch = 0, stare = 0;
  let down = null, left = null; // seconds since the wall began to sink, and the ring it leaves
  const shove = (x, y, z) => uHit.value.set(x, y, z, U.uTime.value);
  return {
    shove,
    dizzy() { spin = 3; },
    open(how) {
      if (down !== null) return;
      down = calm ? SINK : 0;
      const round = Array.from({ length: 96 }, (_, i) => {
        const a = (i / 96) * Math.PI * 2, x = FIREWALL.x + FIREWALL.r * Math.cos(a), z = FIREWALL.z + FIREWALL.r * Math.sin(a);
        return new THREE.Vector3(x, heightAt(x, z) + 0.1, z);
      });
      left = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(round, true), 192, 0.12, 6, true), // gold: you were let in
        flat(how === 'ask' ? '#FFB84D' : '#FF4F8B', how === 'ask' ? 1.5 : 1.15, { transparent: true, opacity: 0, depthWrite: false }));
      dog(pen);
      texture.needsUpdate = true;
    },
    // seen trying: the eye is on you at once, and the hit runs over the flames from where you stand
    noticed({ x, y, z }) {
      const dx = x - eye.position.x, dz = z - eye.position.z, a = Math.atan2(z - FIREWALL.z, x - FIREWALL.x);
      yaw = Math.atan2(-dz, dx);
      pitch = Math.atan2(y - eye.position.y, Math.hypot(dx, dz));
      stare = 1;
      shove(FIREWALL.x + FIREWALL.r * Math.cos(a), y, FIREWALL.z + FIREWALL.r * Math.sin(a));
    },
    update(s, dt) {
      const dx = s.x - eye.position.x, dz = s.z - eye.position.z;
      yaw += wrap(Math.atan2(-dz, dx) - yaw) * (1 - Math.exp(-7 * dt));
      pitch = damp(pitch, Math.atan2(s.y + HEART - eye.position.y, Math.hypot(dx, dz)), 7, dt);
      eye.rotation.set(0, yaw, pitch, 'YZX');
      spin = Math.max(0, spin - dt);
      const wild = Math.min(1, spin * 2), t = U.uTime.value * 12;
      pupil.position.set(1.4 - 0.15 * wild, -0.1 + 0.8 * wild * Math.sin(t), 0.8 * wild * Math.cos(t));
      stare = Math.max(0, stare - dt / 1.2);
      pupil.scale.setScalar(1 + 0.8 * stare);
      if (down === null || down > SINK + 0.1) return;
      down += dt;
      const gone = Math.min(1, down / SINK), k = 1 - gone * gone * (3 - 2 * gone);
      flames.visible = k > 0;
      flames.scale.y = Math.max(0.001, k);
      flames.position.y = FIREWALL.base + (height * k) / 2;
      left.material.opacity = 0.75 * gone;
    },
  };
}

// ---- the Cloud: sheer glass, light running down it, nothing to stand on ----
function cloud(add, merged) {
  const cliff = new THREE.CylinderGeometry(CLOUD.topR, CLOUD.bottomR, CLOUD.h, 140, 1);
  const p = cliff.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = cloudLump(Math.atan2(p.getZ(i), p.getX(i)));
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  cliff.computeVertexNormals();
  add(cliff, mat(VS, `varying vec3 vP,vN; varying vec2 vUv; float h1(float p){return fract(sin(p*127.1)*43758.5);} void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; vec3 n=normalize(vN);
    float a=vUv.x*190., id=floor(a), r=h1(id), g=abs(fract(a)-.5); float drop=pow(max(fract(vP.y*.018*(1.+r)+uTime*(.1+.22*r)+r*9.),0.),7.)*step(.62,h1(id+3.)); float lit=smoothstep(.1,1.,dot(n,SUN)*.5+.5);
    vec3 c=${v3('#223A78')}*mix(.35,1.7,lit)+sky(reflect(V,n))*.25; c+=${v3('#E6F4FF')}*drop*(1.-smoothstep(.1,.34,g))*1.7; c+=${v3('#E6F4FF')}*smoothstep(43.,46.5,vP.y)*.9; gl_FragColor=vec4(haze(c,V,dist),1.); }`),
  CLOUD.x, CLOUD.h / 2, CLOUD.z);
  merged(SERVERS.map(([dx, dz, h]) => new THREE.BoxGeometry(6, h, 6).translate(CLOUD.x + dx, CLOUD.h + h / 2, CLOUD.z + dz)),
    glass('#FFFFFF', { body: '#6E86C8', level: 1.6, base: CLOUD.h, awake: 1 }));
}

// ---- eight glass plates to climb, and a bell over the top one ----
function plates(add, merged, scene) {
  merged(PLATES.map(p => new THREE.CylinderGeometry(p.r, p.r, p.top - p.bottom, 7).rotateY(p.rot).translate(p.x, (p.bottom + p.top) / 2, p.z)),
    glass('#8FF5E1', { body: '#2C6A8A', level: 1.8, base: PLATES[0].bottom, awake: 0.5 }));

  const profile = [[0, 0], [0.26, -0.04], [0.48, -0.24], [0.57, -0.62], [0.64, -1], [0.82, -1.28], [1.02, -1.46], [0.9, -1.5]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const bell = new THREE.Group(); // hung from nothing, at its crown
  bell.position.set(BELL.x, BELL.y + BELL.h, BELL.z);
  const voice = { value: 0.15 };
  bell.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 40), glass('#E8FFF6', { body: '#3A86A8', awake: 1, base: BELL.y, wake: voice, opts: { side: THREE.DoubleSide } })));
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.04, 8, 60).rotateX(Math.PI / 2), flat('#E8FFF6', 1.7));
  lip.position.y = -1.47;
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), flat('#FFE2B0', 2.6));
  clapper.position.y = -1.34;
  bell.add(lip, clapper);
  scene.add(bell);

  let since = 99;
  return {
    ring() { since = 0; },
    update(dt) {
      since += dt;
      const fade = Math.exp(-1.3 * since);
      bell.rotation.z = 0.45 * Math.sin(since * 8.5) * fade;
      clapper.position.x = -0.35 * Math.sin(since * 8.5 + 1) * fade;
      voice.value = 0.15 + 2.2 * fade;
    },
  };
}

// ---- the hackers' site: stolen screens, stacked badly, and one that knows your name ----
function stolen(g) { // eight pictures of other people's things, four to a row, 512 x 320 each
  const lime = '#B6FF2E', violet = '#7A3CFF', pale = '#D9C8FF';
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const hex = n => Array.from({ length: n }, () => Math.floor(rnd() * 16).toString(16)).join('').toUpperCase();
  const draw = [
    () => { for (let r = 0; r < 9; r++) { g.fillStyle = r % 4 === 2 ? pale : lime; g.fillText(`${hex(4)}  ${hex(2)} ${hex(2)} ${hex(2)} ${hex(2)} ${hex(2)}`, 30, 44 + r * 32); } },
    () => { g.strokeStyle = lime; g.lineWidth = 22; g.beginPath(); g.arc(256, 120, 62, Math.PI, Math.PI * 1.85); g.stroke(); g.fillStyle = violet; g.fillRect(170, 140, 172, 128); g.fillStyle = lime; g.fillRect(244, 180, 24, 52); },
    () => { for (let i = 0; i < 22; i++) { const h = 30 + rnd() * 220; g.fillStyle = i % 5 === 3 ? lime : violet; g.fillRect(26 + i * 21, 290 - h, 14, h); } },
    () => { g.strokeStyle = lime; g.lineWidth = 12; g.beginPath(); g.moveTo(70, 160); g.quadraticCurveTo(256, -10, 442, 160); g.quadraticCurveTo(256, 330, 70, 160); g.stroke(); g.fillStyle = violet; g.beginPath(); g.arc(256, 160, 68, 0, 7); g.fill(); g.fillStyle = lime; g.beginPath(); g.arc(256, 160, 24, 0, 7); g.fill(); },
    () => { g.fillStyle = lime; g.font = '600 34px Rubik'; g.direction = 'rtl'; g.textAlign = 'right'; ['> לסרוק', 'נמצאו 5 דלתות', '> לדפוק', 'אין תשובה', '> לדפוק חזק יותר', '> _'].forEach((t, i) => g.fillText(t, 482, 52 + i * 46)); },
    () => { for (let i = 0; i < 520; i++) { const x = rnd() * 480 + 16, y = rnd() * 280 + 20; if (Math.sin(x * 0.021 + 1) * Math.cos(y * 0.033) + Math.sin(x * 0.011 - y * 0.02) < 0.35) continue; g.fillStyle = violet; g.fillRect(x, y, 7, 7); } g.strokeStyle = lime; g.lineWidth = 6; for (const [x, y] of [[120, 90], [300, 200], [410, 110]]) { g.beginPath(); g.arc(x, y, 18, 0, 7); g.stroke(); } },
    () => { g.fillStyle = violet; g.beginPath(); g.arc(256, 124, 58, 0, 7); g.fill(); g.beginPath(); g.ellipse(256, 290, 112, 90, 0, Math.PI, 0); g.fill(); g.strokeStyle = lime; g.lineWidth = 8; for (const [x, y, dx, dy] of [[146, 40, 1, 1], [366, 40, -1, 1], [146, 250, 1, -1], [366, 250, -1, -1]]) { g.beginPath(); g.moveTo(x + 40 * dx, y); g.lineTo(x, y); g.lineTo(x, y + 40 * dy); g.stroke(); } },
    () => { g.fillStyle = pale; g.font = '600 34px Rubik'; g.direction = 'rtl'; g.textAlign = 'right'; g.fillText('סיסמה', 472, 70); for (let i = 0; i < 9; i++) { g.fillStyle = i < 5 ? lime : violet; g.beginPath(); g.arc(450 - i * 48, 140, 15, 0, 7); g.fill(); } g.strokeStyle = violet; g.lineWidth = 8; g.strokeRect(40, 210, 432, 52); g.fillStyle = lime; g.fillRect(194, 218, 270, 36); },
  ];
  draw.forEach((picture, i) => {
    g.save();
    g.translate((i % 4) * 512, Math.floor(i / 4) * 320);
    g.fillStyle = '#0D0A1C';
    g.fillRect(0, 0, 512, 320);
    g.font = '600 34px Consolas, monospace';
    picture();
    g.strokeStyle = violet;
    g.lineWidth = 8;
    g.strokeRect(4, 4, 504, 312);
    g.restore();
  });
}

function tower(add, merged, wake, calm) {
  for (const lime of [true, false]) { // the dead monitors they are bolted to
    merged(TOWER.filter(b => b.lime === lime).map(b => new THREE.BoxGeometry(b.w, 3.4, 1.4).rotateY(b.rot).translate(b.x, b.y, b.z)),
      glass(lime ? '#B6FF2E' : '#7A3CFF', { body: '#0A0814', edge: 1, base: 1, awake: 0.25, wake }));
  }
  const atlas = screen(2048, 640);
  stolen(atlas.g);
  const faces = merged(TOWER.map((b, i) => {
    const g = new THREE.PlaneGeometry(b.w - 0.4, 2.9), uv = g.attributes.uv, tile = (i * 3) % 8;
    for (let v = 0; v < uv.count; v++) uv.setXY(v, ((tile % 4) + uv.getX(v)) / 4, 1 - (Math.floor(tile / 4) + 1 - uv.getY(v)) / 2);
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(new Float32Array(uv.count).fill(i * 1.7 + 0.3), 1));
    return g.rotateY(b.rot + Math.PI).translate(b.x - Math.sin(b.rot) * 0.72, b.y, b.z - Math.cos(b.rot) * 0.72);
  }), mat(`attribute float aSeed; varying vec3 vP; varying vec2 vUv; varying float vSeed; void main(){ vUv=uv; vSeed=aSeed; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    `varying vec3 vP; varying vec2 vUv; varying float vSeed; uniform sampler2D uMap; uniform float uCalm, uWake; void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist;
    float t=floor(uTime*9.), h=fract(sin(vSeed*91.7+t*13.7)*43758.5), off=step(.95,h)*(1.-uCalm);
    float band=step(abs(fract(vP.y*.23-uTime*.31+vSeed*.37)-.5),.025)*(1.-uCalm); vec2 uv=vUv+vec2(band*.008,0.);
    float row=vP.y*34., scan=1.-.22*(1.-smoothstep(1.,2.6,fwidth(row)))*(.5+.5*sin(row));
    vec3 c=texture2D(uMap,uv).rgb*scan*(1.+.14*sin(uTime*13.+vSeed*7.)*(1.-uCalm))*(1.-.8*off)*(1.+.6*band)*(1.05+.45*uWake); gl_FragColor=vec4(haze(c,V,dist),1.); }`,
    { uMap: { value: atlas.texture }, uCalm: { value: calm ? 1 : 0 }, uWake: wake }));
  faces.frustumCulled = false;

  const { g: pen, texture } = screen(1024, 576);
  let called = 'אף אחד', phase = 0, sign = null; // sign: in the game, what hud.signs says
  const line = (text, y, size) => {
    pen.font = font(size);
    pen.direction = 'rtl';
    const wide = pen.measureText(text).width;
    if (wide > 900) pen.font = font(Math.floor((size * 900) / wide));
    pen.fillText(text, 512, y);
  };
  const paint = () => {
    pen.fillStyle = '#0D0A1C';
    pen.fillRect(0, 0, 1024, 576);
    pen.strokeStyle = '#7A3CFF';
    pen.lineWidth = 16;
    pen.strokeRect(8, 8, 1008, 560);
    pen.fillStyle = '#B6FF2E';
    pen.textAlign = 'center';
    if (sign) {
      const [rows, sizes] = [[[345], [190]], [[250, 430], [140, 130]], [[200, 355, 475], [140, 104, 104]]][sign.length - 1];
      sign.forEach((text, i) => line(text, rows[i], sizes[i]));
    } else if (phase === 0) {
      line(`\u2068${called.toLocaleUpperCase()}\u2069.`, 200, 140);
      line('רוצה ללמוד', 355, 104);
      line('משהו?', 475, 104);
    } else line('עוד לא.', 345, 190);
    texture.needsUpdate = true;
  };
  paint();
  add(new THREE.PlaneGeometry(6.6, 3.71), flat('#FFFFFF', 1.15, { map: texture }), 11.4, 9.1, 167.6, Math.PI + 0.07).rotation.z = 0.03;

  // a door that is only dots: not yet
  const way = new THREE.CurvePath(), y = heightAt(12, 168.2);
  const corner = [[-1.15, 0], [-1.15, 3.1], [1.15, 3.1], [1.15, 0]].map(([a, b]) => new THREE.Vector3(a, b, 0));
  for (let i = 0; i < 3; i++) way.add(new THREE.LineCurve3(corner[i], corner[i + 1]));
  const door = add(new THREE.TubeGeometry(way, 160, 0.06, 5), dotted(26, 1.4), 12, y, 168.2);

  return {
    bare() { door.visible = false; }, // the game: its dashes ran across the screens
    name(as) { called = as || 'אף אחד'; paint(); },
    signs(lines) {
      const next = lines.map(plain).slice(0, 3);
      if (next.join('\n') !== sign?.join('\n')) { sign = next; paint(); }
    },
    update(time) {
      const next = Math.floor(time / 3.6) % 2;
      if (next !== phase) { phase = next; if (!sign) paint(); }
    },
  };
}

// ---- the jetty, and a boat with no sail ----
function jetty(add, scene, wake, calm) {
  const planks = new THREE.InstancedMesh(new THREE.BoxGeometry(JETTY.w, 0.22, 0.84),
    glass('#5FD4FF', { inst: 1, edge: 1, body: '#1D4C74', awake: 0.25, wake }), JETTY.planks);
  const m = new THREE.Matrix4();
  for (let i = 0; i < JETTY.planks; i++) planks.setMatrixAt(i, m.makeTranslation(JETTY.x, JETTY.top - 0.11, JETTY.from - i));
  scene.add(planks);

  const pointed = g => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - 0.55 * Math.abs(p.getZ(i)) ** 1.6));
    g.computeVertexNormals();
    return g;
  };
  const { x, z, a, b } = BOAT, LEVEL = 1.1;
  const boat = new THREE.Group(); // it rolls about its own waterline
  boat.position.set(x, LEVEL, z);
  scene.add(boat);
  const part = (geometry, material, px, py, pz) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(px, py - LEVEL, pz);
    boat.add(mesh);
    return mesh;
  };
  const deck = mat(VS, `varying vec3 vP; void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist;
    gl_FragColor=vec4(haze(${v3('#173F63')}+GOLD*under(vP)*1.3,V,dist),1.); }`); // your ring shows on the deck too
  part(pointed(new THREE.CircleGeometry(0.93, 40).rotateX(-Math.PI / 2)), deck, 0, BOAT.deck - 0.02, 0).scale.set(a, 1, b);
  part(pointed(new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)),
    glass('#5FD4FF', { body: '#1D4C74', awake: 0.9, wake, opts: { side: THREE.DoubleSide } }), 0, 1.1, 0).scale.set(a, 1.3, b);
  part(pointed(new THREE.TorusGeometry(1, 0.035, 6, 60).rotateX(Math.PI / 2)), flat('#5FD4FF', 1.4), 0, 1.1, 0).scale.set(a, 1, b);
  part(new THREE.CylinderGeometry(0.06, 0.09, 8.4), glass('#5FD4FF', { awake: 1, wake }), 0, 4.6, -0.4);
  const sail = new THREE.CurvePath();
  const corner = [[0, 2.2, 0.1], [0, 8.6, 0.1], [0, 2.6, 4], [0, 2.2, 0.1]].map(p => new THREE.Vector3(...p));
  for (let i = 0; i < 3; i++) sail.add(new THREE.LineCurve3(corner[i], corner[i + 1]));
  const dash = dotted(44);
  const outline = part(new THREE.TubeGeometry(sail, 120, 0.045, 5), dash, 0, 0, -0.4);
  outline.rotation.y = OUT;
  // the light the sail will be, after the finale
  const cloth = new THREE.BufferGeometry().setFromPoints(corner.slice(0, 3));
  const glow = flat('#FFE6BC', 1.2, { transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  part(cloth, glow, 0, 0, -0.4).rotation.y = OUT;

  let since = 99, size = 0, lit = false, hoisted = false;
  let way = null; // { far, t }: it is on its way
  const seat = new THREE.Vector3();
  return {
    rock(fall) { since = 0; size = Math.min(0.2, 0.09 + 0.02 * fall); },
    shine() { lit = true; },
    leave(far) { way ??= { far, t: 0 }; },
    rider: () => way && { at: boat.localToWorld(seat.set(0, BOAT.deck - LEVEL, 1.7)), k: Math.min(1, way.t / BOARD) },
    // you have the sail: the dots close into a line, and there is cloth in it. Solid, not glowing: it is a thing now
    hoist() {
      if (hoisted) return;
      hoisted = true;
      outline.material = flat('#FFF0CF', 1.6);
      Object.assign(glow, { blending: THREE.NormalBlending, opacity: calm ? 0.85 : 0, needsUpdate: true });
    },
    update(dt) {
      since += dt;
      const roll = size * Math.sin(since * 3.4) * Math.exp(-0.8 * since);
      boat.rotation.z = roll;
      boat.rotation.x = roll * 0.3;
      boat.position.y = LEVEL - Math.abs(roll) * 0.9;
      if (way) { // the wind takes it faster and faster; without a sail the water turns it, and lets go of it
        way.t += dt;
        const k = Math.max(0, Math.min(1, (way.t - BOARD) / AWAY)), go = hoisted ? k * k : k * (2 - k);
        boat.position.z = z - way.far * go;
        boat.rotation.y = hoisted ? 0 : 1.1 * go;
      }
      if (hoisted) glow.opacity = Math.min(0.85, glow.opacity + dt);
      else if (lit) glow.opacity = Math.min(0.28, glow.opacity + dt * 0.1); // it glows, it doesn't glare from the end of the jetty
    },
  };
}

// ---- dotted places: a low plinth and a ring of dashes, which turns to you and hums ----
function dots(add, scene) {
  const discs = PLINTHS.map(p =>
    add(new THREE.CylinderGeometry(1.15, 1.35, 0.3, 48), glass('#CFE8FF', { body: '#28527A', awake: 0.3, base: p.y, level: 0.28 }), p.x, p.y + 0.12, p.z));
  const phase = new Float32Array(PLINTHS.length), near = new Float32Array(PLINTHS.length), turn = new Float32Array(PLINTHS.length).fill(0.5);
  const hoop = new THREE.TorusGeometry(0.75, 0.03, 6, 80);
  const aPhase = new THREE.InstancedBufferAttribute(phase, 1), aNear = new THREE.InstancedBufferAttribute(near, 1);
  hoop.setAttribute('aPhase', aPhase);
  hoop.setAttribute('aNear', aNear);
  const rings = new THREE.InstancedMesh(hoop, mat(
    'attribute float aPhase, aNear; varying vec2 vUv; varying float vNear; varying float vPhase; void main(){ vUv=uv; vNear=aNear; vPhase=aPhase; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }',
    `varying vec2 vUv; varying float vNear, vPhase; void main(){ if(fract(vUv.x*26.+vPhase)>.55) discard; gl_FragColor=vec4(${v3('#E8F6FF')}*(1.25+vNear*1.2),1.); }`), PLINTHS.length);
  rings.frustumCulled = false;
  scene.add(rings);

  // the empty plot: a square of dots, lying on the ground
  const edge = [[-1, -1], [1, -1], [1, 1], [-1, 1]], square = new THREE.CurvePath();
  const at = (i, t) => {
    const [ax, az] = edge[i % 4], [bx, bz] = edge[(i + 1) % 4];
    const px = PLOT.x + (PLOT.side / 2) * (ax + (bx - ax) * t), pz = PLOT.z + (PLOT.side / 2) * (az + (bz - az) * t);
    return new THREE.Vector3(px, heightAt(px, pz) + 0.14, pz);
  };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) square.add(new THREE.LineCurve3(at(i, j / 8), at(i, (j + 1) / 8)));
  add(new THREE.TubeGeometry(square, 480, 0.09, 5), dotted(64));

  const dummy = new THREE.Object3D(), bare = new Uint8Array(PLINTHS.length);
  return {
    // no ring over a plinth with something on it, or close by (the bell at Roni's gate): "dotted" means "not yet"
    strip(points) {
      PLINTHS.forEach((p, i) => { if (points.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 3)) bare[i] = 1; });
    },
    // the game: an empty stand is only a white disc lying about, so it shows while something stands on it
    stands(used) { discs.forEach((disc, i) => { disc.visible = used[i]; }); },
    update(s, dt) {
      let most = 0;
      PLINTHS.forEach((p, i) => {
        const close = !bare[i] && Math.hypot(s.x - p.x, s.z - p.z) < 3 && Math.abs(s.y - p.y) < 3.5;
        near[i] = bare[i] ? 0 : damp(near[i], close ? 1 : 0, 9, dt);
        turn[i] += wrap((close ? Math.atan2(s.x - p.x, s.z - p.z) : 0.5) - turn[i]) * (1 - Math.exp(-8 * dt));
        phase[i] = (phase[i] + dt * (0.15 + near[i] * 3)) % 1;
        dummy.position.set(p.x, p.y + 1.55, p.z);
        dummy.rotation.y = turn[i];
        dummy.scale.setScalar(bare[i] ? 0 : 1 + 0.14 * near[i]);
        dummy.updateMatrix();
        rings.setMatrixAt(i, dummy.matrix);
        most = Math.max(most, near[i]);
      });
      rings.instanceMatrix.needsUpdate = aPhase.needsUpdate = aNear.needsUpdate = true;
      return most;
    },
  };
}

// ---- eyes in the dark: they blink, and shut when you, or your ring, come near ----
function eyes(scene) {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 10, 8), flat('#B6FF2E', 1.4), EYES.length * 2);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const shut = new Float32Array(EYES.length), open = new Float32Array(EYES.length).fill(1);
  const dummy = new THREE.Object3D();
  const reached = (e, now) => U.uRipple.value.some(r => {
    const age = now - r.z, size = r.w, bell = size > 100;
    if (size <= 0 || age < 0 || age > (bell ? 4 : Math.min(4, Math.max(0.8, 0.5 + size * 0.2)))) return false;
    const radius = bell ? 90 * age : size * (1 - Math.exp(-2.2 * age));
    return Math.abs(Math.hypot(e.x - r.x, e.z - r.y) - radius) < 1.5 + radius * 0.05;
  });
  return {
    update(s, dt) {
      EYES.forEach((e, i) => {
        if (Math.hypot(s.x - e.x, s.z - e.z) < 9) shut[i] = s.time + 0.8;
        else if (reached(e, U.uTime.value)) shut[i] = s.time + 1.4;
        const blinking = (s.time + i * 1.37) % (3.1 + (i % 5) * 0.7) < 0.13;
        open[i] = damp(open[i], s.time < shut[i] || blinking ? 0 : 1, 22, dt);
        for (const k of [0, 1]) {
          dummy.position.set(e.x + (k - 0.5) * 0.55 * Math.sin(e.a), e.y, e.z - (k - 0.5) * 0.55 * Math.cos(e.a));
          dummy.scale.set(1, 0.03 + 0.75 * open[i], 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(i * 2 + k, dummy.matrix);
        }
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
