// HAT drawn: a light like yours, a little newer, in a tall hat with the price still on (plan.md, M3-1; art-direction.md).
// cast/hat.js is its mind; this is only the picture. CAST's file.
//   const picture = createHatView({ stage, kit, effects })     cast/cast.js makes it when HAT first comes
//   picture.draw(view, dt)                                     view: hat.view(), or null (all is put away)
import { YOU } from '../view/agent.js';
import { createMotes } from '../view/light.js';
import { bodyMaterial, createShades, instance, loadBox, state } from '../view/digital.js';
import { FONT } from '../view/text.js';

const R = .6;                                  // m: its ball (yours is .7: newer is smaller)
const HAT_SIZE = 1.6, HAT_AT = 1.05;           // times the file's hat; where it sits, in radii: the tag must hang clear
const STRANDS = 5, POINTS = 18, LONG = .42;    // its threads: how many, how smooth, how many s behind they reach
const SEE = 140;                               // m: beyond this from the camera it is not drawn
const CLOSE = [3.5, 5];                        // m from the camera: its hat shrinks away (it would fill the picture)
const PRICE = 'חינם*';                         // it came with the update (out/ writes the same on Thursday)
const GOLD = [.81, .53, .10];                  // its tint, #E8C15A, linear

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

const HEART_VERTEX = `precision highp float; attribute vec3 position, normal; uniform mat4 world, viewProjection; varying vec3 vP, vN;
void main() { vec4 p = world * vec4(position, 1.); vP = p.xyz; vN = mat3(world) * normal; gl_Position = viewProjection * p; }`;
// as your own heart, a little bluer and brighter, with a line that runs up it: an update, always going on
const HEART_FRAGMENT = `precision highp float; uniform vec3 uEye; uniform float uTime, uIris, uFlash; varying vec3 vP, vN;
void main() {
  vec3 n = normalize(vN);
  float f = clamp(1. - abs(dot(normalize(uEye - vP), n)), 0., 1.);
  vec3 c = mix(vec3(.022, .009, .075), vec3(.10, .045, .33), f * f);
  vec3 gold = vec3(.81, .53, .10) * (.2 * f * f + 1.4 * f * f * f * f * f);
  vec3 rim = vec3(1.55, 1.5, 1.38) * smoothstep(.66, .9, f);
  float y = fract(uTime * .45) * 2.6 - 1.3, line = exp(-pow((n.y - y) * 16., 2.));
  float from = sqrt(max(0., 1. - (1. - f) * (1. - f))), aa = fwidth(from), ring = uIris * (1. - smoothstep(.06 - aa, .08 + aa, abs(from - .6)));
  gl_FragColor = vec4(c + gold + rim + vec3(.9, .72, .3) * line * (.35 + f) + vec3(1.3, 1.15, .8) * uFlash * (.25 + f) + vec3(1., .72, .2) * 2.2 * ring, 1.);
}`;
const HALO_VERTEX = `precision highp float; attribute vec3 position; uniform mat4 world, view, viewProjection; uniform vec3 uEye; uniform float uSize; varying vec2 vO;
void main() {
  vec3 heart = world[3].xyz, right = vec3(view[0][0], view[1][0], view[2][0]), up = vec3(view[0][1], view[1][1], view[2][1]);
  vec3 p = heart + (right * position.x + up * position.y) * uSize;
  vec4 clip = viewProjection * vec4(p, 1.), far = viewProjection * vec4(p - normalize(uEye - heart) * .55, 1.); // behind its hat
  gl_Position = vec4(clip.xy, far.z / far.w * clip.w, clip.w);
  vO = position.xy;
}`;
const HALO_FRAGMENT = `precision highp float; uniform float uLit; varying vec2 vO;
void main() {
  float r = length(vO), a = exp(-pow(max(r - .7, 0.) / .5, 1.1)) * smoothstep(.64, .74, r) * (1. - smoothstep(1.35, 2.1, r)) * smoothstep(-1.3, -.2, vO.y) * uLit;
  gl_FragColor = vec4(vec3(1.2, .92, .42) * a * .46, a * .28);
}`;
const PAINT_VERTEX = `precision highp float; attribute vec3 position; attribute vec4 color; uniform mat4 viewProjection; varying vec4 vPaint;
void main() { vPaint = color; gl_Position = viewProjection * vec4(position, 1.); }`;
const PAINT_FRAGMENT = `precision highp float; varying vec4 vPaint; void main() { gl_FragColor = vec4(vPaint.rgb * vPaint.a, vPaint.a * .75); }`;
const TAG_VERTEX = `precision highp float; attribute vec3 position; attribute vec2 uv; uniform mat4 worldViewProjection; varying vec2 vUv;
void main() { vUv = uv; gl_Position = worldViewProjection * vec4(position, 1.); }`;
const TAG_FRAGMENT = `precision highp float; uniform sampler2D uText; uniform float uDim; varying vec2 vUv;
void main() { vec4 t = texture2D(uText, vUv); if (t.a < .2) discard; gl_FragColor = vec4(t.rgb * uDim, 1.); }`;

export function createHatView({ stage, kit, effects }) {
  const B = globalThis.BABYLON, { scene } = stage;
  const own = mesh => { mesh.isPickable = false; mesh.alwaysSelectAsActiveMesh = mesh.doNotSyncBoundingInfo = true; return mesh; };
  const shader = (name, vertexSource, fragmentSource, attributes, uniforms, { see = false, samplers = [] } = {}) => {
    const m = new B.ShaderMaterial(name, scene, { vertexSource, fragmentSource }, { attributes, uniforms, samplers, needAlphaBlending: see });
    if (see) Object.assign(m, { alphaMode: B.Engine.ALPHA_PREMULTIPLIED, disableDepthWrite: true, backFaceCulling: false });
    return m;
  };

  // ---- the light: a ball, its glow, its threads ----
  const ball = own(B.MeshBuilder.CreateSphere('hat heart', { diameter: R * 2, segments: 28 }, scene));
  const glass = ball.material = shader('hat heart', HEART_VERTEX, HEART_FRAGMENT, ['position', 'normal'], ['world', 'viewProjection', 'uEye', 'uTime', 'uIris', 'uFlash']);
  const halo = own(B.MeshBuilder.CreatePlane('hat halo', { size: 4 }, scene));
  const glow = halo.material = shader('hat halo', HALO_VERTEX, HALO_FRAGMENT, ['position'], ['world', 'view', 'viewProjection', 'uEye', 'uSize', 'uLit'], { see: true });
  halo.alphaIndex = Infinity;
  const count = STRANDS * POINTS * 2, positions = new Float32Array(count * 3), colours = new Float32Array(count * 4), indices = [];
  for (let s = 0; s < STRANDS; s++) {
    for (let k = 0; k < POINTS - 1; k++) { const a = (s * POINTS + k) * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const threads = own(new B.Mesh('hat threads', scene)), data = new B.VertexData();
  Object.assign(data, { positions, colors: colours, indices });
  data.applyToMesh(threads, true);
  threads.material = shader('hat threads', PAINT_VERTEX, PAINT_FRAGMENT, ['position', 'color'], ['viewProjection'], { see: true });
  threads.alphaIndex = Infinity;

  // ---- the hat (it is a model; the price is written here) ----
  let hat = null, tag = null, gone = false;
  const hatRoot = new B.TransformNode('hat on hat', scene);
  loadBox(scene, 'prop_hat').then(box => {
    if (gone) return;
    const one = instance(stage, box, 'hat hat');
    one.holder.parent = hatRoot;
    one.mesh.material = bodyMaterial(stage);
    Object.assign(state(one.mesh), { rim: [1, .84, .52, .42], self: .05 }); // a tall dark shape
    hat = one;
    const at = [...box.transformNodes, ...box.meshes].map(n => n.metadata?.gltf?.extras?.tag).find(Boolean);
    if (at) tag = price(at);
  }).catch(e => console.error(`hat: ${e?.message ?? e}`));

  // the card on its string: in the holder the file's x is turned round (the loader's mirror)
  function price({ at: [x, y, z], normal: [nx, ny, nz], size: [w, h] }) {
    const texture = new B.DynamicTexture('hat price', { width: 192, height: 136 }, scene, true);
    const g = texture.getContext();
    g.clearRect(0, 0, 192, 136);
    g.fillStyle = '#2A2433';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `700 62px ${FONT}`;
    g.direction = 'rtl';
    g.fillText(PRICE, 96, 60);
    g.font = `600 17px ${FONT}`;
    g.fillText('*בינתיים', 96, 108);
    texture.hasAlpha = true;
    texture.update();
    const card = own(B.MeshBuilder.CreatePlane('hat price', { width: w, height: h }, scene));
    const m = card.material = shader('hat price', TAG_VERTEX, TAG_FRAGMENT, ['position', 'uv'], ['worldViewProjection', 'uDim'], { samplers: ['uText'] });
    m.setTexture('uText', texture);
    m.setFloat('uDim', .96);
    card.parent = hatRoot;
    const n = new B.Vector3(-nx, ny, nz).normalize();
    card.position.set(-x + n.x * .004, y + n.y * .004, z + n.z * .004);
    card.rotation.set(Math.asin(n.y), Math.atan2(-n.x, -n.z), 0); // a plane faces -z until it is turned
    return { card, m, texture };
  }

  const shades = createShades(stage, 1), shade = shades.take();
  const motes = createMotes(stage, 'hat motes', 24, { far: SEE + 40 });

  // ---- its name and the score, as text of the page ----
  const tags = document.getElementById('tags') ?? document.body;
  const box = document.createElement('div');
  Object.assign(box.style, { position: 'absolute', left: '0', top: '0', width: 'max-content', whiteSpace: 'nowrap', textAlign: 'center', fontFamily: FONT, fontWeight: '600',
    color: '#FFF3CF', textShadow: '0 0 1px #190A02, 0 0 3px #190A02, 0 0 8px rgba(25,10,2,.85)', display: 'none', pointerEvents: 'none', lineHeight: '1.1' });
  box.className = 'hat-name';
  const first = box.appendChild(document.createElement('div')), second = box.appendChild(document.createElement('div'));
  first.textContent = 'גרסה 2';
  Object.assign(second.style, { fontSize: '1.05em', color: '#FFD873' });
  tags.append(box);
  let labelled = '';

  // ---- the frame by frame ----
  const trail = []; // where the heart was: [t, x, y, z]
  let time = 0, shown = false, yaw = 0, lean = 0, pitch = 0, squash = 0, flash = 0, grow = 0, seenBites = new Set(), pinged = -1, wasMode = '';

  function hide() {
    if (!shown) return;
    shown = false;
    for (const mesh of [ball, halo, threads]) mesh.setEnabled(false);
    hatRoot.setEnabled(false);
    box.style.display = 'none';
    shade.put(0, 0, 0, 0, 0);
    shades.flush();
    for (let i = 0; i < 24; i++) motes.off(i);
    motes.done();
    trail.length = 0;
  }
  const show = () => {
    if (shown) return;
    shown = true;
    for (const mesh of [ball, halo, threads]) mesh.setEnabled(true);
    hatRoot.setEnabled(true);
  };
  for (const mesh of [ball, halo, threads]) mesh.setEnabled(false);
  hatRoot.setEnabled(false);

  function draw(v, dt) {
    time += dt;
    const eye = stage.camera.position;
    if (!v || Math.hypot(v.x - eye.x, v.z - eye.z) > SEE) { hide(); wasMode = ''; seenBites = new Set(); return; }
    if (v.mode !== wasMode) {
      if (v.mode === 'arrive') { grow = 0; effects.ring({ at: [v.x, v.floor, v.z], size: 5, colour: '#E8C15A', length: .7 }); effects.burst({ at: [v.x, v.y, v.z], n: 16, colour: '#FFE7A8', speed: 3, up: 1, gravity: 2 }); }
      if (v.mode === 'leave') effects.burst({ at: [v.x, v.y, v.z], n: 26, colour: '#FFE7A8', speed: 4, up: 3, gravity: 4, length: .9 });
      wasMode = v.mode;
    }
    show();
    // the size: it pops in, gulps each light, shrinks away when it goes
    grow = damp(grow, v.mode === 'leave' ? Math.max(0, 1 - v.ends / 1.1) : 1, v.mode === 'leave' ? 12 : 9, dt);
    for (const bite of v.bites) {
      const key = `${bite.x},${bite.z}`;
      if (seenBites.has(key)) continue;
      seenBites.add(key);
      squash = 1;
      flash = 1;
      effects.burst({ at: [bite.x, bite.y, bite.z], n: 7, colour: '#FFD873', speed: 2.5, up: 1.6, gravity: 5, length: .45 });
    }
    squash = Math.max(0, squash - dt * 5);
    flash = Math.max(0, flash - dt * 4);
    const pop = 1 + .26 * Math.sin(Math.PI * squash) * (stage.calm ? .3 : 1), k = grow * pop;

    // where it looks: the way it goes, or back at you
    const toYou = v.you && Math.atan2(v.you[0] - v.x, v.you[2] - v.z), back = (v.lookBack || v.greet) && toYou !== null;
    const want = back ? toYou : Math.atan2(v.tx, v.tz);
    const turn = turnTo(yaw, want);
    yaw += turn * (1 - Math.exp(-(back ? 8 : 12) * dt));
    // it leans into its speed and its turns; its hat lags
    lean = damp(lean, clamp(turn * Math.min(v.v, 16) * .05, -.35, .35), 6, dt);
    pitch = damp(pitch, clamp((v.v - 3) * .018, 0, .24) + (v.dashing ? .2 : 0), 8, dt);
    const bob = stage.calm ? 0 : Math.sin(time * 5.6) * .045;
    const y = v.y + bob;
    ball.position.set(v.x, y, v.z);
    ball.rotation.y = Math.atan2(v.tx, v.tz);
    const stretch = v.dashing ? .45 : clamp(v.v / 60, 0, .16);
    ball.scaling.set(k * (1 - stretch * .4), k * (1 - .1 * Math.sin(Math.PI * squash)), k * (1 + stretch));
    halo.position.copyFrom(ball.position);

    // the hat: on its head, tipped when it has something to say to you, lifted off in a bow at the end
    let tip = 0, lift = 0;
    if (v.mode === 'done') {
      const u = clamp(v.ends / .9, 0, 1), won = v.result && !v.result.won; // you lost: it hops; you won: it takes off its hat
      if (won) lift = Math.abs(Math.sin(v.ends * 7)) * .25 * (1 - clamp(v.ends - 1.4, 0, 1));
      else { tip = Math.sin(Math.min(u, 1) * Math.PI) * .75; lift = Math.sin(Math.min(u, 1) * Math.PI) * .42; }
    } else if (v.says && back) tip = .25 + .12 * Math.sin(time * 9);
    hatRoot.position.set(v.x, y + (R * HAT_AT + lift) * k, v.z);
    hatRoot.rotation.set(-pitch * .45 + tip * .5, yaw, lean + tip * .3 + (stage.calm ? 0 : Math.sin(time * 4.1) * .03));
    const room = Math.hypot(eye.x - v.x, eye.y - hatRoot.position.y, eye.z - v.z);
    hatRoot.scaling.setAll(HAT_SIZE * k * clamp((room - CLOSE[0]) / (CLOSE[1] - CLOSE[0]), 0, 1)); // the shader has no fade

    // threads: where it was, wound round
    trail.push([time, v.x, y, v.z]);
    while (trail.length > 2 && trail[1][0] < time - LONG - .1) trail.shift();
    const right = [-v.tz, v.tx], moving = clamp(v.v / 6 + .25, .25, 1) * grow;
    let at = trail.length - 1;
    for (let s = 0; s < STRANDS; s++) {
      at = trail.length - 1;
      let prev = null;
      for (let i = 0; i < POINTS; i++) {
        const age = (i / (POINTS - 1)) * LONG, t = time - age;
        while (at > 0 && trail[at - 1][0] >= t) at--;
        const b = trail[at], a = trail[Math.max(0, at - 1)], u = b[0] > a[0] ? clamp((t - a[0]) / (b[0] - a[0]), 0, 1) : 1;
        const fade = 1 - i / (POINTS - 1), ang = (s / STRANDS) * Math.PI * 2 + time * 4.2 - age * 13, r = R * (.92 - .45 * (1 - fade)) * k;
        const px = a[1] + (b[1] - a[1]) * u + right[0] * Math.cos(ang) * r, py = a[2] + (b[2] - a[2]) * u + Math.sin(ang) * r * .8, pz = a[3] + (b[3] - a[3]) * u + right[1] * Math.cos(ang) * r;
        // its width: across the line of sight and across the way it runs
        const d = prev ? [px - prev[0], py - prev[1], pz - prev[2]] : [v.tx, 0, v.tz];
        const see = [eye.x - px, eye.y - py, eye.z - pz];
        let w = [d[1] * see[2] - d[2] * see[1], d[2] * see[0] - d[0] * see[2], d[0] * see[1] - d[1] * see[0]];
        const l = Math.hypot(...w) || 1, width = .045 * fade * k;
        w = w.map(c => (c / l) * width);
        const o = (s * POINTS + i) * 6;
        positions.set([px - w[0], py - w[1], pz - w[2], px + w[0], py + w[1], pz + w[2]], o);
        const alpha = fade * fade * moving * (i ? .95 : .2);
        colours.set([GOLD[0] * 2.2, GOLD[1] * 2.2, GOLD[2] * 2.6, alpha, GOLD[0] * 2.2, GOLD[1] * 2.2, GOLD[2] * 2.6, alpha], (s * POINTS + i) * 8);
        prev = [px, py, pz];
      }
    }
    threads.updateVerticesData('position', positions);
    threads.updateVerticesData('color', colours);

    // the lights it takes fly into it
    let n = 0;
    for (const bite of v.bites) {
      const u = clamp((v.t - bite.at) / .28, 0, 1);
      if (u >= 1 || n >= 8) continue;
      const e = u * u;
      motes.set(n++, bite.x + (v.x - bite.x) * e, bite.y + (y - bite.y) * e + Math.sin(u * Math.PI) * .4, bite.z + (v.z - bite.z) * e, .2 * (1 - .5 * u), 0, [2.4, 1.9, .8], 1, time * 6);
    }
    for (; n < 8; n++) motes.off(n);
    motes.done();

    // your ping answered, a little faster and a little higher
    if (v.ping !== null && v.ping >= 0 && v.ping < .2 && pinged !== Math.floor(v.t - v.ping)) {
      pinged = Math.floor(v.t - v.ping);
      effects.ring({ at: [v.x, v.floor, v.z], size: 14, colour: '#E8C15A', length: .55 });
    }

    shade.put(v.x, v.floor + .05, v.z, .75 * grow, .55);
    shades.flush();

    glass.setVector3('uEye', eye);
    glass.setFloat('uTime', time);
    glass.setFloat('uIris', YOU.iris);
    glass.setFloat('uFlash', flash + (v.dashing ? .7 : 0));
    glow.setVector3('uEye', eye);
    glow.setFloat('uSize', k);
    glow.setFloat('uLit', 1 + flash * .6);

    // name and score
    const p = stage.project({ x: v.x, y: y + 1.75 * k, z: v.z });
    const far = Math.hypot(v.x - eye.x, v.z - eye.z);
    box.style.display = p && far < 70 && grow > .5 && v.mode !== 'arrive' && !v.nameless && !covered(p) ? 'block' : 'none'; // never over YOUR BODY or a panel
    if (p) {
      const size = clamp(p.per * .24, 12, 21);
      box.style.fontSize = `${size.toFixed(1)}px`;
      box.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
      const label = `${v.mine} : ${v.yours} you`;
      if (label !== labelled) second.textContent = labelled = label;
      second.style.display = v.mode === 'sit' ? 'none' : 'block';
    }
  }

  // behind you, near the camera, its name would sit on the outline of you, or on another panel: then it is not shown.
  // What is on the glass, the set of screens says (`cover`; game/isle.js keeps it on the stage)
  function covered(p) {
    const wide = box.offsetWidth || 110, tall = box.offsetHeight || 40;
    return (stage.now?.cover ?? []).some(r => p.x + wide / 2 > r.left && p.x - wide / 2 < r.right && p.y > r.top && p.y - tall < r.bottom);
  }

  function dispose() {
    gone = true;
    hide();
    for (const mesh of [ball, halo, threads]) mesh.dispose(false, true);
    hat?.dispose();
    tag?.card.dispose();
    tag?.m.dispose();
    tag?.texture.dispose();
    hatRoot.dispose();
    box.remove();
  }

  // its shaders are made while the page loads, not at your first race
  for (const [mesh, m] of [[ball, glass], [halo, glow], [threads, threads.material]]) m.forceCompilation(mesh);
  return { draw, dispose, get mesh() { return ball; } };
}
