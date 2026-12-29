// The engine, the scene and the camera, the hour, the one shadow map, what is done to the whole picture and how much of it
// the machine can take (docs/plan-babylon-digital.md, 2.2, 2.3 and 5; the interface is that of plan-babylon 1.3).
// Everything else gets `stage` from here. Nothing is lit by Babylon: every surface is a material of shade.js, and once a
// frame bind() tells them all the light. Babylon is the global BABYLON, right-handed: +X east, -Z north, Y up.
//
//   const stage = await createStage(canvas, { calm, level, mood });   // level, mood: kept for good when given
//   stage.engine, stage.scene, stage.camera, stage.calm
//   stage.level       // 0 the full picture .. 3 the lightest
//   stage.now         // { time, player: {x,y,z}, gloom, point: [x, z], speed }: main.js writes it each frame. play.js and
//                     // links.js write { card, about, goal, ways: { place: 0 to 1.5 }, lead } too
//   stage.air         // { sunAt, sun, power, top, low, fog, lamp }: the light as it is now. sun, top, low: linear
//                     // [r,g,b]; fog: sRGB; lamp: 0..1, how much the lamps show
//   stage.eye         // { x, y, z, tx, ty, tz, fov, sx, sy }: the camera as it was placed last, fov in degrees
//   stage.aim(eye)    // places it. sx, sy: the picture moved aside, in shares of the screen: the target shows sx left
//                     // of the middle and sy above it. A plain property: a world may wrap it (sea/view.js does)
//   stage.project({x,y,z})        // { x, y, per } in CSS px (per: the px a metre takes there); null behind the camera
//   stage.mood(name, seconds)     // 'gold' 'morning' 'dusk' 'dawn' 'night' 'off'
//   stage.cast(mesh)              // it throws a shadow into the one map
//   stage.castNow(mesh); stage.again()     // for land that comes and goes: cast without waiting; draw the shadows anew
//   stage.follow(x, y, z)         // where the box of the shadows is over a big land (LOOK.follow); true when it moved
//   stage.now.dark, .day, .ping   // 0..1: all black but what the first ping has passed (ping: [x, z, r]); 0..1: from
//                                 // the Window's light to the Door's. Where there is a night (LOOK.night), the sky and
//                                 // the air follow it, a quarter in 4 s (the turning of the light is LAND's to do)
//   stage.onLevel(fn); stage.onMood(fn); stage.onShadows(fn)  // called at once and at each change: fn(level),
//                     // fn(name, air), and fn(true) just before the shadow map is drawn, fn(false) after it
//   stage.render(); await stage.warm(onShare); stage.setLevel(n); stage.resize(w, h); stage.stats(); stage.sample(n)
//   stage.soften      // main.js: the soft lower edge, 0 to 1; 0 while a card is open and in B
//   stage.hush        // main.js: 0 to 1, the world steps back round the wisp (B)

import { PLACE_IDS, WAY_COUNT, bind, given, lin, pools, skyMap } from './shade.js';
import { LOOK } from '../world/here.js';

const RAD = Math.PI / 180;
// one light: the low sun stands on the Window's side, so glass is lit from behind and shadows fall towards you
const { from: FROM, up: UP } = LOOK.sun;
// the box of the shadows: over the whole first island, or (LOOK.follow) a smaller one that follows you in steps of 24 m
const BOX = LOOK.follow ? { orthoLeft: -110, orthoRight: 110, orthoBottom: -68.75, orthoTop: 68.75 } : { orthoLeft: -176, orthoRight: 176, orthoBottom: -112, orthoTop: 110 };
const STEP = 24;
const SUN = [Math.sin(FROM * RAD) * Math.cos(UP * RAD), Math.sin(UP * RAD), -Math.cos(FROM * RAD) * Math.cos(UP * RAD)];
// its colour: gold in the evening, a cool white in a morning, rose at a dawn; and the violet night of the hollow
const LIGHT = [3.4, 2.7, 1.95], MORNING = [2.7, 2.95, 3.15], DAWN = [4.0, 2.4, 1.9], MOON = [.46, .42, 1.1], RED = [3.7, 1.65, 1.3];
// hours: how much of a morning (the sky a third lighter, the Window paler) and of a dawn (the Window opens), how much
// the lamps show, how red (the dusk of the climb is a red Tuesday) and how dim: night, as over the hollow
const MOODS = {
  gold: { day: 0, open: 0, lamp: .6, red: 0, dim: 0 }, morning: { day: 1, open: 0, lamp: .15, red: 0, dim: 0 }, dusk: { day: 0, open: 0, lamp: 1, red: 1, dim: 0 }, dawn: { day: 0, open: 1, lamp: .4, red: 0, dim: 0 },
  night: { day: 0, open: 0, lamp: 1, red: 0, dim: .86 }, off: { day: 0, open: 0, lamp: .25, red: 0, dim: 1 }, // MIDNIGHT, and then the light goes out
};
const SHARE = [1, .85, .75, .65]; // of the screen's own pixels, by level
const MOST = 2.1e6;               // px: never more than this is drawn
const BARE = .4;                  // the share where the browser draws without the graphics card (main.js): each pixel is
                                  // the processor's work, and at this share it draws about twice the frames
// what is close under the camera goes a little soft, as in a photograph of something small; the island itself stays sharp
const SOFT = `precision highp float; varying vec2 vUV; uniform sampler2D textureSampler; uniform vec2 px; uniform float radius;
void main(){
  float r = radius * (1. - smoothstep(.0, .24, vUV.y));
  if (r < .3) { gl_FragColor = texture2D(textureSampler, vUV); return; }
  vec4 sum = vec4(0.); float all = 0.;
  // 24 points on a golden spiral fill a round blur in one pass, with no stripes
  for (int i = 0; i < 24; i++) {
    float d = sqrt((float(i) + .5) / 24.), a = float(i) * 2.39996, g = exp(-2.2 * d * d);
    sum += texture2D(textureSampler, vUV + vec2(cos(a), sin(a)) * (d * r * 1.15) * px) * g; all += g;
  }
  gl_FragColor = sum / all;
}`;

const lerp = (a, b, t) => a + (b - a) * t;

export async function createStage(canvas, { calm = false, level = null, mood = null, software = false } = {}) {
  const B = globalThis.BABYLON;
  // (no depth on the canvas itself: the scene is drawn into the pipeline's own target, which has it)
  const engine = new B.Engine(canvas, false, { stencil: false, depth: false, powerPreference: 'high-performance', audioEngine: false }, false);
  engine.enableOfflineSupport = false;
  // packed assets are unpacked by the file of our own folder: Babylon would fetch it from a third address
  if (B.MeshoptCompression) B.MeshoptCompression.Configuration.decoder.url = new URL('../lib/meshopt_decoder.js', import.meta.url).href;
  // what is painted on a 2D canvas (words, signs, pools of light) stays in the computer's own memory until it is a texture:
  // a canvas that the card holds takes as much of the card again as its texture does
  const canvasFor = engine.createCanvas.bind(engine);
  engine.createCanvas = (w, h) => {
    const c = canvasFor(w, h);
    c.getContext('2d', { willReadFrequently: true });
    return c;
  };
  const scene = new B.Scene(engine);
  scene.useRightHandedSystem = true;
  scene.skipPointerMovePicking = true;
  scene.detachControl(); // the set reads the mouse, and Babylon's own listeners are not wanted
  scene.clearColor.set(.05, .1, .25, 1);
  const camera = new B.TargetCamera('cam', new B.Vector3(0, 12, 100), scene);
  camera.minZ = .5;
  camera.maxZ = 5200;
  scene.activeCamera = camera;

  // Babylon's own sun is there for the shadow map alone
  const sun = new B.DirectionalLight('sun', new B.Vector3(-SUN[0], -SUN[1], -SUN[2]), scene);
  sun.position.set(SUN[0] * 300 + 5, SUN[1] * 300, SUN[2] * 300 + 32);
  Object.assign(sun, { autoUpdateExtends: false, ...BOX, shadowMinZ: 60, shadowMaxZ: 560 });

  // ---- what is done to the whole picture ----
  const pipe = new B.DefaultRenderingPipeline('post', true, scene, [camera]);
  Object.assign(pipe, { fxaaEnabled: true, bloomEnabled: true, bloomThreshold: .95, bloomWeight: .30, bloomKernel: 72, bloomScale: .5 });
  // smaller targets, again after every rebuild of the pipeline: what FXAA reads is tone mapped already, 0 to 1, so a byte a
  // channel holds it; and the light before that fits in 32 bits a pixel, half of what it comes with (no alpha: none is read)
  const slim = () => {
    if (pipe.fxaa) pipe.fxaa._textureType = B.Constants.TEXTURETYPE_UNSIGNED_BYTE;
    for (const pass of camera._postProcesses) if (pass?._textureType === B.Constants.TEXTURETYPE_HALF_FLOAT) {
      pass._textureType = B.Constants.TEXTURETYPE_UNSIGNED_INT_10F_11F_11F_REV;
      pass._textureFormat = B.Constants.TEXTUREFORMAT_RGB;
    }
  };
  slim();
  B.Effect.ShadersStore.softEdgeFragmentShader = SOFT;
  const soft = new B.PostProcess('soft', 'softEdge', ['px', 'radius'], null, 1, camera, B.Texture.BILINEAR_SAMPLINGMODE, engine);
  soft.onApply = effect => {
    effect.setFloat2('px', 1 / engine.getRenderWidth(), 1 / engine.getRenderHeight());
    effect.setFloat('radius', 5 * stage.soften * (engine.getRenderHeight() / 1080));
  };
  const grade = scene.imageProcessingConfiguration;
  Object.assign(grade, { toneMappingEnabled: true, toneMappingType: B.ImageProcessingConfiguration.TONEMAPPING_KHR_PBR_NEUTRAL, exposure: 1, contrast: 1.3,
    vignetteEnabled: true, vignetteWeight: 1.3, vignetteColor: new B.Color4(.01, .03, .12, 0) });

  // ---- one shadow map over the island, drawn once, and again only when something new casts ----
  const casters = new Set(), levelFns = [], moodFns = [], shadowFns = [];
  let shadows = null, size = 0, redraw = true, warmed = false, compiling = null, box = null;
  function makeShadows(px) {
    shadows?.dispose();
    // less high than wide: the island is 350 m across the sun and, seen from it, little more than 200 m from front to back
    size = px;
    shadows = new B.ShadowGenerator({ width: px, height: px * 5 / 8 }, sun, false, null, true);
    // the bias grows with the size of a texel, or the flat glass shows stripes of its own shadow
    Object.assign(shadows, { usePercentageCloserFiltering: true, filteringQuality: B.ShadowGenerator.QUALITY_HIGH, bias: .0012 * 4096 / px, normalBias: .02 * 4096 / px, darkness: 0 });
    for (const mesh of casters) shadows.addShadowCaster(mesh, false);
    const map = shadows.getShadowMap();
    // 16 bits of depth, 8 mm a step over the sun's 500 m, in half the memory of the 32 it comes with
    map.createDepthStencilTexture(B.Constants.LESS, true, false, 1, B.Constants.TEXTUREFORMAT_DEPTH16, 'sun-depth');
    map.onAfterUnbindObservable.addOnce(() => bare(map));
    map.refreshRate = B.RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    map.onBeforeBindObservable.add(() => shadowFns.forEach(fn => fn(true)));
    map.onAfterUnbindObservable.add(() => shadowFns.forEach(fn => fn(false)));
    redraw = true;
    if (warmed) compile();
  }
  // PCF reads the depth alone, so the colour that the map is also drawn into is taken away: it held 64 MB of the card
  function bare(map) {
    const target = map.renderTarget, frame = target?._framebuffer, gl = engine._gl;
    if (!frame) return;
    engine._bindUnboundFramebuffer(frame.underlyingResource ?? frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
    engine._bindUnboundFramebuffer(null);
    target.texture?.dispose();
  }
  // what is not compiled yet would be left out of the map: it is drawn again when everything is
  function compile() {
    compiling ??= shadows.forceCompilationAsync().finally(() => { compiling = null; redraw = true; });
  }

  // ---- the hour and what every material hears of it ----
  let name = mood && MOODS[mood] ? mood : 'gold';
  let from = MOODS[name], to = from, took = 0, lasts = 0;
  const hour = { ...from };
  const now = { time: 0, player: { x: 0, y: 0, z: 84 }, gloom: 0, point: [0, -1], speed: 0, card: null, about: null, goal: null, ways: {}, lead: null, dark: 0, day: 0, ping: [0, 0, 0] };
  const air = { sunAt: SUN, sun: LIGHT.map(v => v / LIGHT[0]), power: 1, top: lin('#0C1E50'), low: lin('#FFD0A0'), fog: [.42, .58, .83], lamp: from.lamp };
  const said = {
    eye: camera.position, sunAt: new B.Vector3(...SUN), sunCol: new B.Vector3(...LIGHT), me: new B.Vector3(), ink: new B.Vector3(), point: new B.Vector2(0, -1),
    time: 0, gloom: 0, level: 0, day: 0, open: 0, red: 0, hush: 0, dark: 0, ping: new B.Vector3(), night: 0, ways: new Float32Array(WAY_COUNT), lead: -1,
    sunM: null, map: new B.Vector2(), pools: pools(scene), sky: skyMap(scene),
    trail: given.trail?.(scene) ?? new B.RawTexture(new Uint8Array(4), 2, 2, B.Engine.TEXTUREFORMAT_R, scene, false, false, B.Texture.NEAREST_SAMPLINGMODE, B.Engine.TEXTURETYPE_UNSIGNED_BYTE),
    shadowMap: () => shadows.getShadowMap(),
  };
  let shown = null; // now.day as the sky has it: the first one at once, then a quarter in 4 s, as the land's (isle/view)
  function light(dt) {
    if (took < lasts) {
      took = Math.min(lasts, took + dt);
      const k = took / lasts, s = k * k * (3 - 2 * k);
      for (const key in hour) hour[key] = lerp(from[key], to[key], s);
    }
    const g = Math.max(now.gloom, hour.dim), h = stage.hush;
    air.power = (1 - .5 * h) * (1 - .2 * g);
    air.lamp = lerp(hour.lamp, 1, g);
    grade.exposure = 1 + .4 * Math.round(now.gloom * 24) / 24; // the hollow is lifted, so that it reads

    const sun = i => lerp(lerp(lerp(lerp(LIGHT[i], MORNING[i], hour.day), DAWN[i], hour.open), RED[i], hour.red), MOON[i], g);
    said.sunCol.set(sun(0), sun(1), sun(2));
    said.me.set(now.player.x, now.player.y + 1.15, now.player.z);
    said.ink.set(...given.ink());
    said.point.set(now.point[0], now.point[1]);
    said.time = now.time;
    said.gloom = g;
    said.level = lv;
    said.day = hour.day;
    said.open = hour.open;
    said.red = hour.red;
    said.hush = h;
    said.dark = now.dark;
    said.ping.set(now.ping[0], now.ping[1], now.ping[2]);
    const day = Math.max(0, Math.min(1, now.day));
    shown = shown === null ? day : shown + Math.max(-dt / 16, Math.min(dt / 16, day - shown));
    said.night = LOOK.night ? 1 - shown : hour.dim; // the first island: MIDNIGHT brings the sky of a night, with its stars
    for (let i = 0; i < PLACE_IDS.length; i++) said.ways[i] = now.ways?.[PLACE_IDS[i]] ?? .45;
    said.lead = PLACE_IDS.indexOf(now.lead);
    said.sunM = shadows.getTransformMatrix();
    said.map.set(size, size * 5 / 8);
    bind(said);
  }

  function setMood(next, seconds = 0) {
    if (!MOODS[next] || next === name || (mood && next !== mood)) return;
    name = next;
    from = { ...hour };
    to = MOODS[next];
    took = 0;
    lasts = Math.max(seconds, 1e-3);
    if (!seconds) light(1);
    moodFns.forEach(fn => fn(name, air));
  }

  // ---- the camera ----
  const eye = { x: 0, y: 12, z: 100, tx: 0, ty: 0, tz: 0, fov: 58, sx: 0, sy: 0 };
  const target = new B.Vector3(), both = new B.Matrix();
  let moved = false; // the projection is our own: the picture is moved aside
  function aim(next) {
    Object.assign(eye, next);
    eye.sx = next.sx ?? 0;
    eye.sy = next.sy ?? 0;
    camera.position.set(eye.x, eye.y, eye.z);
    camera.setTarget(target.set(eye.tx, eye.ty, eye.tz));
    camera.fov = eye.fov * RAD;
    if (eye.sx || eye.sy) {
      const P = B.Matrix.PerspectiveFovRH(camera.fov, engine.getAspectRatio(camera), camera.minZ, camera.maxZ, engine.isNDCHalfZRange);
      camera.freezeProjectionMatrix(P.multiply(B.Matrix.Translation(-2 * eye.sx, 2 * eye.sy, 0)));
      moved = true;
    } else if (moved) {
      camera.unfreezeProjectionMatrix();
      camera.getProjectionMatrix(true);
      moved = false;
    }
  }
  function project({ x, y, z }) {
    const P = camera.getProjectionMatrix();
    camera.getViewMatrix().multiplyToRef(P, both);
    const m = both.m, w = x * m[3] + y * m[7] + z * m[11] + m[15];
    if (!(w > camera.minZ)) return null;
    const W = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight;
    return {
      x: (((x * m[0] + y * m[4] + z * m[8] + m[12]) / w + 1) / 2) * W,
      y: ((1 - (x * m[1] + y * m[5] + z * m[9] + m[13]) / w) / 2) * H,
      per: ((H / 2) * P.m[5]) / w,
    };
  }

  // ---- size and levels ----
  let lv = level ?? 0;
  function resize(w, h) {
    if (w && h) engine.setSize(w, h);
    else {
      const W = canvas.clientWidth || innerWidth, H = canvas.clientHeight || innerHeight, d = devicePixelRatio || 1;
      engine.setHardwareScalingLevel(1 / (d * Math.min(1, Math.sqrt(MOST / (W * H * d * d))) * (software ? BARE : SHARE[lv])));
    }
    aim(eye);
  }
  function setLevel(n) {
    lv = Math.max(0, Math.min(3, Math.round(n)));
    camera.detachPostProcess(soft); // or it would come to stand before what bloom rebuilds
    pipe.bloomEnabled = lv < 3;
    slim();
    if (lv < 1) camera.attachPostProcess(soft);
    const px = lv >= 2 ? 2048 : 3072;
    if (px !== size) makeShadows(px);
    resize();
    levelFns.forEach(fn => fn(lv));
  }

  // ---- drawing ----
  const meter = new B.SceneInstrumentation(scene);
  let last = 0;
  function render() {
    const t = performance.now(), dt = last ? Math.min(.1, (t - last) / 1000) : 0;
    last = t;
    if (redraw) {
      shadows.getShadowMap().resetRefreshCounter();
      redraw = false;
    }
    light(dt);
    engine.beginFrame();
    scene.render();
    engine.endFrame();
  }
  // what is built so far asks for its shaders now, and they are compiled while the rest is built: on Windows the card takes
  // seconds over some, and warm() would otherwise only then ask for them. Nothing is drawn
  function precompile() {
    for (const m of scene.meshes) if (m.subMeshes?.length) try { m.isReady(true); } catch { /* warm() asks again */ }
  }

  // n frames one after another, each waited for: their times in ms, the shortest first
  function sample(n) {
    const gl = engine._gl, pixel = new Uint8Array(4), times = [];
    for (let i = 0; i < n; i++) {
      const t = performance.now();
      render();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      times.push(performance.now() - t);
    }
    return times.sort((a, b) => a - b);
  }
  // what the GPU sees for the first time costs a slow frame or several, so it sees everything once, behind the loading
  // picture: every shader compiled, and one frame with nothing left out
  async function warm(onShare = () => {}) {
    light(0); // the materials have the light before they are asked whether they are ready
    const late = new Promise(done => setTimeout(done, 15000)); // what never gets ready must not keep the door shut
    await Promise.race([scene.whenReadyAsync(), late]);
    onShare(.5);
    await Promise.race([shadows.forceCompilationAsync(), late]);
    onShare(.8);
    // what has thin instances is on or off as its owner likes, and it says so again while the frame is drawn: switched on
    // here with none left, it would be drawn once at the origin and its shader would fail
    const was = scene.meshes.map(m => [m, m.isEnabled(false), m.isVisible, m.alwaysSelectAsActiveMesh, m.isVerticesDataPresent('world0')]);
    for (const [m, , , , thin] of was) {
      if (!thin) m.setEnabled(true);
      m.isVisible = m.alwaysSelectAsActiveMesh = true;
    }
    render();
    for (const [m, on, visible, always, thin] of was) {
      if (!thin) m.setEnabled(on);
      m.isVisible = visible;
      m.alwaysSelectAsActiveMesh = always;
    }
    warmed = true;
    redraw = true;
    render();
  }

  const listen = (list, fn, ...args) => { list.push(fn); fn(...args); };
  const stage = {
    engine, scene, camera, calm, now, air, eye,
    soften: 1,
    hush: 0,
    get level() { return lv; },
    aim,
    project,
    mood: setMood,
    cast(mesh) {
      casters.add(mesh);
      shadows.addShadowCaster(mesh, false);
      mesh.onDisposeObservable.addOnce(() => { casters.delete(mesh); redraw = true; });
      redraw = true;
      if (warmed) compile();
    },
    castNow(mesh) { // the land's near chunks: they come one by one, and the map is drawn anew when their owner says
      casters.add(mesh);
      shadows.addShadowCaster(mesh, false);
      mesh.onDisposeObservable.addOnce(() => casters.delete(mesh));
    },
    again() { redraw = true; },
    // over a big land the box of the shadows moves with you: a step of whole texels, every 24 m
    follow(x, y, z) {
      if (!LOOK.follow || (box && Math.hypot(x - box[0], z - box[1]) < STEP)) return false;
      const right = [Math.cos(FROM * RAD), 0, Math.sin(FROM * RAD)];
      const over = [-Math.sin(FROM * RAD) * Math.sin(UP * RAD), Math.cos(UP * RAD), Math.cos(FROM * RAD) * Math.sin(UP * RAD)];
      const texel = (BOX.orthoRight - BOX.orthoLeft) / size, snap = v => Math.round(v / texel) * texel;
      const a = snap(x * right[0] + z * right[2]), b = snap(x * over[0] + y * over[1] + z * over[2]), c = x * SUN[0] + y * SUN[1] + z * SUN[2];
      box = [x, z];
      sun.position.set(right[0] * a + over[0] * b + SUN[0] * (c + 300), over[1] * b + SUN[1] * (c + 300), right[2] * a + over[2] * b + SUN[2] * (c + 300));
      redraw = true;
      return true;
    },
    onLevel: fn => listen(levelFns, fn, lv),
    onMood: fn => listen(moodFns, fn, name, air),
    onShadows: fn => listen(shadowFns, fn, false),
    render,
    sample,
    precompile,
    warm,
    setLevel,
    resize,
    stats: () => ({
      calls: meter.drawCallsCounter.current, triangles: Math.round(scene.getActiveIndices() / 3),
      geometries: scene.geometries.length, textures: scene.textures.length, level: lv,
      size: [engine.getRenderWidth(), engine.getRenderHeight()],
    }),
  };
  makeShadows(lv >= 2 ? 2048 : 3072);
  setLevel(lv);
  return stage;
}
