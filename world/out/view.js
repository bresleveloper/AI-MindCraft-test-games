// The world outside: the three sets, the light of the day, the people, and the ten beats of the way out. OUT's file.
// What happens is decided by the story (game/shows.js, the rules): this only watches it and stages it. What a screen
// draws of it (the boxes of your eye, the dark, the Window) is told over the link (out/tell.js), and drawn by a set.
//   createOut(stage, cast, g, play) → { update(drawn, dt), late(dt), after(drawn, dt), handle(e), open(), ready, mode, hooks, cue }
// main-out.js calls update before cast.update and late after it (the poses, the crowd, the shades), and after once
// main.js has aimed the camera: there a beat lays its own shot over it. g: what main.js gives a world, and the sound.
import { hide, instance, loadBox } from '../view/digital.js';
import { openUp } from '../world/here.js';
import { stand } from './ground.js';
import { createEffects } from '../view/effects.js';
import { story } from '../game/data.js';
import { createKit } from './kit.js';
import { createTell } from './tell.js';
import { createActor, groundAt, heading, lerp, smooth } from './actor.js';
import { cueOf, progress, reached } from './cue.js';
import { cake as cakeAt, crowd as peopleOf, echoSpots, piecesOf, told, wobbleOf } from './party.js';
import { createProps, promisesAt } from './props.js';
import { W } from './words.js';
import { createLabels } from './labels.js';
import { createHat, STANDS } from './hat.js';
import wake from './beats/1-wake.js';
import door from './beats/2-door.js';
import lane from './beats/3-lane.js';
import kitchen from './beats/4-kitchen.js';
import cake from './beats/5-cake.js';
import gate from './beats/6-gate.js';
import surprise from './beats/7-surprise.js';
import party from './beats/8-party.js';
import photo from './beats/9-photo.js';
import lastLook from './beats/10-window.js';

export const linked = true; // a set of screens draws this world (docs/visual-comm/plan-b.md, 3.8)

const BEATS = [wake, door, lane, kitchen, cake, gate, surprise, party, photo, lastLook];
const byCue = Object.fromEntries(BEATS.flatMap(b => b.cues.map(c => [c, b])));
// the light of the day (art-src\world\view and art-src\mockups\outside): five o'clock rain, seven o'clock, dusk
const AIR = {
  rain: { sun: [-.42, .34, -.84], col: [2.25, 1.55, .86], dusk: 0, wet: 1 },
  garden: { sun: [-.70, .40, .46], col: [2.35, 1.62, .88], dusk: 0, wet: 0 },
  dusk: { sun: [-.80, .15, .50], col: [.40, .19, .13], dusk: 1, wet: 0 },
};
const airOf = p => (p < progress('cake') ? 'rain' : p < progress('photo') ? 'garden' : 'dusk');
const BOX = { x: [-15, 19], y: [-.5, 6], z: [-101, 16.5] }; // what the low sun must reach
const LENS = ['x', 'y', 'z', 'tx', 'ty', 'tz', 'fov', 'sx', 'sy'];

export async function createOut(stage, cast, g, play) {
  const B = globalThis.BABYLON, { scene } = stage;
  const hooks = () => play?.hooks ?? null;
  const kit = createKit(stage), tell = createTell(g.link, g.where), sound = g.sound;
  const tags = document.getElementById('tags'); // the names over things: the picture's own layer
  const test = ['at', 'state', 'part', 'law', 'job', 'step', 'level', 'seed', 'name', 'without'].some(k => g.begin.query.has(k));

  // ---- the set ----
  // Before you play only what the garage and the lane show is fetched (architecture.md 13: at most 1 MB of assets before
  // you play). The kitchen, the garden and who waits in them (the guests and what they hold too) come while the door rolls
  // up, or at once where the story is already farther than the garage
  const NEAR = ['set_lane', 'prop_door'], FAR = ['set_kitchen', 'set_garden', 'prop_cake', 'prop_bus', 'prop_hat', 'npc_guests', 'prop_things'];
  const boxes = {}, anchors = {};
  async function bring(names) {
    const got = await Promise.all(names.map(n => loadBox(scene, n)));
    names.forEach((name, i) => {
      const box = (boxes[name] = got[i]);
      if (!name.startsWith('set_')) return;
      box.addAllToScene();
      for (const mesh of box.meshes) if (mesh.getTotalVertices()) kit.paint(mesh);
      for (const node of [...box.transformNodes, ...box.meshes]) if (!node.getTotalVertices?.()) {
        node.computeWorldMatrix(true);
        const at = node.getAbsolutePosition();
        anchors[`${name === 'set_garden' ? 'garden_' : ''}${node.name}`] = { x: at.x, y: at.y, z: at.z, node };
      }
    });
  }
  await bring(NEAR);
  const props = createProps(stage, kit, boxes, anchors);
  const labels = createLabels(stage, kit, anchors);

  // the roller door goes up slat by slat (its own file, bones): the light comes in
  const roller = instance(stage, boxes.prop_door, 'out door');
  for (const mesh of roller.holder.getChildMeshes(false)) if (mesh.getTotalVertices()) {
    mesh.material = kit.people();
    hide(mesh, []);
    stage.cast(mesh);
  }
  const rise = roller.groups.open ?? Object.values(roller.groups)[0];
  let doorK = -1;
  function setDoor(k) {
    if (Math.abs(k - doorK) < .001) return;
    doorK = k;
    if (rise) {
      if (!rise.isStarted) { rise.start(false); rise.pause(); }
      rise.goToFrame(rise.from + k * (rise.to - rise.from));
    }
    openUp('door', k > .75);
    if (k === 0 || k === 1) stage.again();
  }
  setDoor(0);

  // ---- the people ----
  const people = kit.people();
  const robot = createActor(stage, cast, 'chr_you', { material: kit.robot(), height: 2.09, radius: .34 });
  const moti = createActor(stage, cast, 'moti', { material: people, height: 1.53, radius: .3, lazy: true });
  const roni = createActor(stage, cast, 'roni', { material: people, height: 1.54, radius: .26, lazy: true });
  const shula = createActor(stage, cast, 'shula', { material: people, height: 1.87, radius: .34 });
  const dog = createActor(stage, cast, 'dog', { material: people, height: .92, radius: .24 });
  const actors = [robot, moti, roni, shula, dog];
  await Promise.all(actors.map(a => a.ready));
  // each body's shader is made now: the bodies are not shown when the stage warms, and a beat would stall on the first
  await Promise.all(actors.map(a => a.mesh?.material?.forceCompilationAsync?.(a.mesh).catch(() => {})));
  // HAT, your copy: its body and its hat come with the garden, if the story wants it there
  const hat = createHat(stage, kit, cast);
  actors.push(hat.actor);
  let crowd = null; // the guests: built when their files come (farther)
  const shades = kit.shadows();
  const confetti = kit.confetti();
  kit.sky();
  const rain = kit.rain();
  // CAST's round shades are for the island's flat light; out here the sun lays them long (kit.shadows)
  scene.getMeshByName('body shades')?.setEnabled(false);

  // ---- the sun, the picture ----
  let airName = null;
  function setAir(name) {
    if (name === airName) return;
    airName = name;
    const a = AIR[name];
    kit.air(a);
    aimSun(a.sun);
    stage.again();
  }
  function aimSun(dir) {
    const sun = scene.getLightByName('sun');
    if (!sun) return;
    const d = new B.Vector3(...dir).normalize(), mid = new B.Vector3((BOX.x[0] + BOX.x[1]) / 2, 1, (BOX.z[0] + BOX.z[1]) / 2);
    sun.position.copyFrom(mid.add(d.scale(160)));
    sun.direction.copyFrom(d.scale(-1));
    const view = B.Matrix.LookAtRH(sun.position, mid, B.Axis.Y), v = new B.Vector3();
    const xs = [], ys = [], zs = [];
    for (const x of BOX.x) for (const y of BOX.y) for (const z of BOX.z) {
      B.Vector3.TransformCoordinatesFromFloatsToRef(x, y, z, view, v);
      xs.push(v.x); ys.push(v.y); zs.push(-v.z);
    }
    Object.assign(sun, {
      orthoLeft: Math.min(...xs), orthoRight: Math.max(...xs), orthoBottom: Math.min(...ys), orthoTop: Math.max(...ys),
      shadowMinZ: Math.max(1, Math.min(...zs) - 60), shadowMaxZ: Math.max(...zs) + 5,
    });
    sun.forceProjectionMatrixCompute?.();
  }
  const grade = () => {
    Object.assign(scene.imageProcessingConfiguration, { contrast: 1.12, vignetteWeight: .7, vignetteColor: new B.Color4(.22, .10, .04, 0) });
    const sun = scene.getLightByName('sun'), shadow = sun?.getShadowGenerator?.();
    if (shadow) { shadow.bias = .0004; shadow.normalBias = .015; }
    const pipe = scene.postProcessRenderPipelineManager.supportedPipelines[0];
    if (pipe?.bloomEnabled) { // no glow out here; the soft edge comes after the pipeline again
      const soft = stage.camera._postProcesses.find(p => p?.name === 'soft');
      if (soft) stage.camera.detachPostProcess(soft);
      pipe.bloomEnabled = false;
      if (soft && stage.level < 1) stage.camera.attachPostProcess(soft);
    }
  };
  stage.onLevel(grade);
  // the lanterns and the cake, at dusk; the tenth lamp is the ring of your head
  const lamps = [];
  function hangLamps() {
    lamps.push(...[1, 2, 3, 4, 5, 6, 7, 8].map(i => anchors[`garden_lamp_${i}`]).filter(Boolean).map(a => [a.x, a.y, a.z, 1.5, [1, .62, .30]]));
    lamps.push([props.gardenCake.x, 1.1, props.gardenCake.z, .8, [1, .66, .30]]);
  }

  // ---- the rest of the set ----
  let far = null; // its promise, once asked for
  function farther(tries = 3) {
    far ??= (async () => {
      await bring(FAR);
      props.more();
      labels.hang(props.busNode);
      hangLamps();
      await new Promise(done => setTimeout(done, 16)); // a frame between: this can come while you play
      crowd ??= kit.crowd(boxes.npc_guests, boxes.prop_things);
      await Promise.all([moti.wake(), roni.wake(), hat.wake(boxes.prop_hat)]);
      await Promise.all([moti, roni, hat.actor].map(a => a.mesh?.material?.forceCompilationAsync?.(a.mesh).catch(() => {})));
      // the guests are drawn many at once, so their shader is made now: they are first seen at the surprise
      await Promise.all([...crowd.outlines, ...crowd.hands].map(o => o.mesh.material.forceCompilationAsync(o.mesh, { useInstances: true }).catch(() => {})));
      stage.again();
    })().catch(e => {
      console.error(`out: the garden did not arrive: ${e?.message ?? e}`);
      far = null;
      if (tries > 1) return new Promise(r => setTimeout(r, 2000)).then(() => farther(tries - 1));
      throw e;
    });
    return far;
  }
  const s = hooks()?.state;
  if (g.begin.query.has('at') || progress(reached(s?.flags, s?.read)) >= progress('door')) await farther();

  // ---- where the show waits for you (the tick on your ground ring). Into Roni's garden from the lane or the side street
  // there is a wall in the way: first its gate ----
  const GATE = [-7.6, -70.2], PARTY = [2, -84];
  const inLot = (x, z) => x > -8.2 && z < -62.2; // the garden and the kitchen
  const inKitchen = (x, z) => x > 3.8 && x < 12.3 && z > -70.5; // it opens to the terrace: no gate to it
  const behindWall = (x, z) => Boolean(w.you) && inLot(x, z) && !inKitchen(x, z) && !inLot(w.you.x, w.you.z); // from you
  function whereNext() {
    const wait = w.o?.beat?.wait, at = typeof wait === 'string' && wait.startsWith('go:') ? story.books.outside.spots[wait.slice(3)]?.at : null;
    const you = w.you;
    if (!at) return you && inLot(you.x, you.z) ? PARTY : null;
    return behindWall(at[0], at[1]) ? GATE : at;
  }

  // ---- what the story says now ----
  const party_ = story.books.outside.shows.party;
  let fake = null, worn = '';
  function watch() {
    if (fake) return { flags: {}, read: {}, num: {}, made: {}, laws: {}, guests: [], things: [], wrong: [], climb: {}, promises: {}, card: null, beat: null, ...fake };
    const h = hooks(), state = h?.state ?? {};
    return {
      card: h?.card?.() ?? null, beat: h?.show === 'party' ? party_[h.beat] ?? null : null, flags: state.flags ?? {}, read: state.read ?? {},
      num: state.num ?? {}, made: state.made ?? {}, laws: state.laws ?? {}, guests: state.guests ?? [], name: state.name, things: h?.things?.() ?? [],
      wrong: state.wrong ?? [], climb: state.past?.climb?.flags ?? {}, promises: state.promises ?? {},
    };
  }

  // ---- the stage hand: what the beats work with ----
  const onceDone = new Set();
  const w = {
    stage, kit, tell, sound, g, anchors, props, confetti, crowd: [], echoes: [], robot, moti, roni, shula, dog, actors, setDoor,
    get door() { return doorK; },
    scenes: story.books.outside.scenes,
    o: watch(), cue: null, prev: null, since: 0, cardSince: 0, asked: null, t: 0, dt: 0,
    you: { x: 0, y: 0, z: 8.2, heading: 0 }, memo: {}, boxes: [], extra: [], test,
    warp(x, z, yaw) { g.warp({ x, z, heading: yaw }); },
    say(line) { hooks()?.apply?.({ type: 'beat', beat: { line } }); }, // a line under the picture, and in "what was said"
    // true the first time in this beat
    once(key) { if (onceDone.has(key)) return false; onceDone.add(key); return true; },
    // which option of a card was taken: the card that answers it says what you said or did
    choice() {
      const c = w.o.card;
      if (c?.kind !== 'result' || !c.you?.text) return null;
      const plain = s => String(s ?? '').replace(/[“”"]/g, '').trim(), said = plain(c.you.text);
      const options = w.scenes[w.asked]?.options ?? [];
      const o = options.find(o => plain(o.say ?? o.act) === said) ?? options.find(o => said.includes(plain(o.say ?? o.act)));
      return o ? { scene: w.asked, id: o.id } : null;
    },
    // a point of the world as a box on the screen: half as wide as it is, and how high
    box(key, label, x, y, z, half, height, more = {}) {
      w.boxes.push({ key, label, x, y, z, half, height, ...more });
    },
    photo: null, // the picture taken, a data: address
    hat,
    setAir,
    aim: null,   // places the camera at once (the photo)
  };

  let crowdKey = '';
  function gather() {
    const o = w.o, seats = o.things.filter(t => t.id?.startsWith?.('party:')), avoid = w.echoes.map(e => [e.x, e.z]);
    const key = `${o.num.guests} ${o.guests.join()} ${seats.map(t => t.id).join()} ${avoid.join()}`;
    if (key === crowdKey) return;
    crowdKey = key;
    const old = new Map(w.crowd.map(p => [p.id, p]));
    const kept = p => (old.has(p.id) ? (({ x, z, yaw, y, shown }) => ({ x, z, yaw, y, shown }))(old.get(p.id)) : {});
    w.crowd = peopleOf({ num: o.num, guests: o.guests, things: seats, avoid }).map((p, i) => ({ ...p, hx: p.x, hz: p.z, hyaw: p.yaw, i, phase: i * 1.7, shown: false, ...kept(p) }));
  }

  // where everybody is, when no beat says otherwise: it follows from how far the day has come
  function arrange(p) {
    const o = w.o, you = w.you;
    for (const a of actors) a.clear();
    w.boxes = [];
    w.extra = [];
    // you
    const speed = Math.hypot(you.vx ?? 0, you.vz ?? 0);
    robot.put(you.x, you.z, you.heading, you.y);
    robot.walk(speed < .15 ? 'idle' : speed < 3.3 ? 'walk' : 'run', speed);
    // real floors are not the treadmill's: you wobble as you walk, less for each floor you practised there
    if (speed > .15) robot.tilt = .075 * wobbleOf(o.flags) * Math.sin(w.t * 5.5);
    // Shula stays in her garage until the garden
    if (p < progress('surprise')) shula.put(1.45, 1.05, heading([1.45, 1.05], [you.x, you.z]));
    else shula.put(10.4, -80.1, heading([10.4, -80.1], [3, -84]));
    shula.walk('idle');
    // Pixel: by the robot when it wakes, in the garden after
    if (p <= progress('door')) dog.put(-.95, 7.55, heading([-.95, 7.55], [0, 8.6]));
    else if (p < progress('surprise')) dog.put(9.6, -93.6, 2.4);
    else dog.put(3.0, -79.3, heading([3, -79.3], [you.x, you.z]));
    dog.walk(p >= progress('surprise') ? 'sit' : 'idle');
    // Roni in her kitchen, then at the table
    const at = anchors.at_roni ?? { x: 9.55, y: .12, z: -66.75 };
    if (p <= progress('cake')) roni.put(at.x, at.z, heading([at.x, at.z], [6.9, -65]), at.y);
    else roni.put(8.9, -80.5, heading([8.9, -80.5], [5, -84]));
    roni.walk('idle');
    // Moti at his bell, later with you, later with his phone
    if (p <= progress('gate')) { moti.put(-9.147, -69.641, -Math.PI / 2); moti.ring = .3; }
    moti.walk('idle');
    // the cake
    const c = cakeAt(w.cue, o.flags, w.memo.carried);
    props.cake(c.where, c.fallen);
    props.bus(o.guests.includes('driver')); // the bus, if its driver came
    // HAT, if it lost the race up the stair: at the end of the side lane, lifting its hat when you come or are told of it
    hat.clear();
    if (o.flags.hatRival && p >= progress('surprise') && p < progress('photo')) hat.stand(you, w.t, Math.hypot(you.x - STANDS[0], you.z - STANDS[1]) < 15 || told(o.beat, 'hatRival'));
    // what became of your quests and secrets stands in the garden until the photo
    w.echoes = echoSpots(story.books.outside.echoes, o.things, o.flags);
    // the two promises: the last piece of cake, and an old phone (beats/8-party.js plays their ends)
    const { kevinCake, tirzaRing } = o.promises;
    if (p >= progress('surprise') && p < progress('photo')) props.promises(kevinCake && (kevinCake === 'open' ? 'piece' : 'eaten'), Boolean(tirzaRing));
    props.echoes(p < progress('photo') ? w.echoes : [], w.t);
    // the guests hide until the garden
    gather();
    const out = p >= progress('surprise');
    for (const q of w.crowd) {
      if (out && !q.shown) Object.assign(q, { x: q.hx, z: q.hz, yaw: q.hyaw, shown: true });
      if (!out) q.shown = false;
      Object.assign(q, { y: null, arms: 0, walking: 0, mouth: 43, hidden: false });
    }
    setDoor(p < progress('door') ? 0 : w.cue === 'door' ? Math.max(0, doorK) : 1);
    labels.list(o);
  }

  // ---- after the bodies have moved: the poses, the crowd, the shades, the lamps ----
  let beat = null;
  function late() {
    for (const a of actors) a.late();
    hat.late();
    beat?.late?.(w, w.cue);
    stand([...w.crowd, ...w.extra].filter(q => q.shown && !q.hidden));
    // a promise that nobody kept: the dog did
    const head = w.o.promises?.kevinCake === 'failed' && !w.dogRuns && dog.shown ? dog.node('head') : null;
    if (head) { // on the tip of its nose (.22 m along the head bone's z)
      const at = B.Vector3.TransformCoordinates(new B.Vector3(0, -.011, .185), head.computeWorldMatrix(true));
      props.cream(at.x, at.y + .03, at.z, dog.yaw);
    }
    // the bow tie that came by post (all 42 guests: you have no neck, you wear it), the paper hat for the picture, and
    // two guests' own things: her umbrella stays open, and in his bird seed sat a sparrow
    if (robot.shown && !robot.lie) {
      const neck = w.o.flags.guestsAll ? robot.node('neck')?.getAbsolutePosition() : null;
      if (neck) props.bowtie(neck.x - Math.sin(robot.yaw) * .14, neck.y - .04, neck.z - Math.cos(robot.yaw) * .14, robot.yaw);
      const top = progress(w.cue) >= progress('photo') ? robot.node('head')?.getAbsolutePosition() : null;
      if (top) props.paperHat(top.x + .08, top.y + .24, top.z, robot.yaw, .34);
    }
    for (const q of w.crowd) if (q.shown && !q.hidden && (q.name === 'umbrella' || q.name === 'birdseed')) {
      const y = q.y ?? groundAt(q.x, q.z), size = q.size ?? 1;
      if (q.name === 'birdseed') props.sparrow(q.x, y + size * 1.49, q.z, q.yaw); // on his head
      else props.umbrella(q.x - Math.cos(q.yaw) * .32, y + size * 1.9, q.z + Math.sin(q.yaw) * .32, q.yaw); // in her left hand
    }
    crowd?.begin();
    for (const q of [...w.crowd, ...w.extra]) if (q.shown && !q.hidden) {
      crowd?.put(q.outline, { x: q.x, y: q.y ?? groundAt(q.x, q.z), z: q.z, yaw: q.yaw, size: q.size ?? 1, tilt: q.tilt ?? 0, shirt: q.shirt, trousers: q.trousers, hair: q.hair, phase: q.phase, arms: q.arms, walk: q.walking, mouth: q.mouth, hat: q.hat ?? 0, held: q.held ?? 0 });
    }
    crowd?.flush();
    shades.begin();
    for (const a of actors) if (a.shown) shades.put(a.x, groundAt(a.x, a.z), a.z, a.r, a.h * (1 - .7 * a.lie), 1);
    for (const q of [...w.crowd, ...w.extra]) if (q.shown && !q.hidden) shades.put(q.x, groundAt(q.x, q.z), q.z, .3, 1.6, .85);
    props.shades(shades);
    shades.flush();
    // the lamps, and the ring of your head with them
    if (airName === 'dusk') kit.lamps([...lamps, [robot.x, robot.y + 1.92, robot.z, .62, [1, .70, .30]]]);
  }

  // ---- the things you had wrong: a new one stands at the side for a while (not under a card) ----
  const WRONG = new Map([...(story.books.outside.wrong ?? []), ...(story.books.island.wrong ?? [])].map(x => [x.id, x]));
  let knew = null, fresh = [], wrong = null; // wrong: what stands there now, as the state `out` tells it
  function lines(dt) {
    const ids = w.o.wrong;
    if (!knew) knew = new Set(ids);
    for (const id of ids) if (!knew.has(id)) { knew.add(id); if (WRONG.has(id)) fresh.push({ ...WRONG.get(id), left: 11 }); }
    const hidden = Boolean(w.o.card) || progress(w.cue) >= progress('wave');
    if (!hidden) for (const x of fresh) x.left -= dt;
    fresh = fresh.filter(x => x.left > 0);
    const shown = hidden ? [] : fresh.slice(-2).map(x => ({ was: x.was, is: x.is }));
    wrong = shown.length ? { title: W.wrong, lines: shown, count: String(ids.length) } : null;
  }

  // ---- the camera: a beat's shot over main.js's, gliding from one to the next ----
  let camKey = 'follow', camFrom = null, camT = 9, shown = null;
  const mix = (a, b, k) => Object.fromEntries(LENS.map(key => [key, lerp(a[key] ?? 0, b[key] ?? 0, k)]));
  function shot(follow) {
    const want = beat?.camera?.(w, w.cue) ?? null;
    const key = want ? `${w.cue}:${want.key ?? ''}` : 'follow';
    if (key !== camKey) {
      camFrom = shown ?? follow;
      camKey = key;
      camT = want?.cut || g.calm ? 9 : 0;
    }
    camT += w.dt;
    const card = w.o.card, carded = Boolean(card && card.kind !== 'end' && !card.self);
    const target = want ? { sx: carded ? .15 : 0, sy: 0, ...want } : follow;
    const k = smooth(camT / (want?.glide ?? 1.1));
    shown = k < 1 && camFrom ? mix(camFrom, target, k) : target;
    return shown;
  }
  // the boxes of your eye, where the things are on the screen now
  function boxesNow() {
    const marks = [];
    for (const b of w.boxes) {
      if (b.points) { // round these points of the world, as they lie on the screen
        const on = b.points.map(p => stage.project(p));
        if (on.some(q => !q)) continue;
        const pad = b.pad * on[0].per, x = Math.min(...on.map(q => q.x)) - pad, y = Math.min(...on.map(q => q.y)) - pad, p = b.points[0];
        marks.push({ key: b.key, label: b.label, x, y, w: Math.max(...on.map(q => q.x)) + pad - x, h: Math.max(14, Math.max(...on.map(q => q.y)) + pad - y), gold: b.gold, below: b.below, at: [p.x, p.y, p.z] });
        continue;
      }
      const foot = stage.project({ x: b.x, y: b.y, z: b.z }), head = stage.project({ x: b.x, y: b.y + b.height, z: b.z });
      if (!foot || !head) continue;
      const half = b.half * head.per, h = Math.max(14, foot.y - head.y);
      marks.push({ key: b.key, label: b.label, x: head.x - half, y: head.y, w: half * 2, h, gold: b.gold, below: b.below, at: [b.x, b.y + b.height / 2, b.z] });
    }
    tell.mark(marks);
  }

  w.aim = stage.aim; // for the photo: placed at once
  // out here nothing glows in the sky (architecture.md, 12): the ring on the ground is enough to say where to go. The
  // show's beam comes from the stage's one set of effects (view/effects.js), so it is stilled there, not in MOVE's file
  const fx = createEffects(stage, null);
  fx.beam = () => ({ move() {}, set() {}, off() {} });
  // the show's ring on a spot behind the garden wall lies at the open gate until you are through it, then on the spot
  const rings = new Set(), hoop = fx.hoop.bind(fx);
  fx.hoop = (x, z, r, more) => {
    const h = hoop(x, z, r, more), ring = { h, x, z, r };
    if (!inLot(x, z) || inKitchen(x, z)) return h; // no wall can be between
    rings.add(ring);
    return { move: h.move, set: h.set, off() { rings.delete(ring); h.off(); } };
  };
  function layRings() {
    for (const { h, x, z, r } of rings) {
      const out = behindWall(x, z);
      h.move(out ? GATE[0] : x, out ? GATE[1] : z);
      h.set({ radius: out ? 1.2 : r });
    }
  }

  const self = {
    get target() { return whereNext(); }, // for the tick on your ground ring
    hooks: {
      get fake() { return fake; },
      set fake(v) { fake = v; },
      w,
    },
    get cue() { return w.cue; },
    // the music: quiet from the door to the surprise (only the rain and one bird), the title's under your photo;
    // else as the story has it (undefined)
    get mode() {
      const p = progress(w.cue);
      return p >= progress('window') ? 'title' : p >= progress('door') && p < progress('surprise') ? 'quiet' : undefined;
    },
    // your body as it is drawn, [x, y, z, radius] at its heart (a beat walks it and lays it down where it likes). While
    // you look through its eyes it is a point just ahead of them, low in the middle, where your own words stand: a body
    // there would lie on the camera and cover the whole glass for a set. It has no marks of its own out here: a part of it
    // (where: 'you:mind:0') is a small spot there
    body(part) {
      if (robot.shown) return [robot.x, robot.y + 1.15 - .8 * robot.lie, robot.z, part && part !== 'heart' ? .16 : .7];
      const B = globalThis.BABYLON, e = stage.eye;
      const ahead = new B.Vector3(e.tx - e.x, e.ty - e.y, e.tz - e.z).normalize(), up = B.Vector3.Up().subtract(ahead.scale(ahead.y)).normalize();
      const at = new B.Vector3(e.x, e.y, e.z).add(ahead.scale(2)).subtract(up.scale(2 * Math.tan(e.fov * Math.PI / 360) * .4));
      return [at.x, at.y, at.z, 0];
    },
    // where somebody who speaks has their face, [x, y, z, radius], for the tail of a bubble (main-out.js: where), or null
    speaker(who) {
      const actor = { moti, roni, shula }[who];
      if (actor) return actor.shown ? [actor.x, actor.y + actor.h - .25, actor.z, .35] : null;
      if (who === 'tirza') { const [x, z] = promisesAt().phone; return [x, .6, z, .2]; } // the old phone
      const some = who === 'levi' ? w.extra.filter(q => q.id === 'levi') : who === 'guests' ? w.crowd.filter(q => q.shown) : [];
      if (!some.length) return null;
      const mean = f => some.reduce((sum, q) => sum + f(q), 0) / some.length;
      return [mean(q => q.x), mean(q => q.y ?? groundAt(q.x, q.z)) + 1.6, mean(q => q.z), .35];
    },
    handle(e) { beat?.handle?.(w, e); },
    open() { return Boolean(w.cue && beat?.open?.(w)); }, // Enter or a click on a bubble: → whether the beat took it
    get ready() { return Boolean(w.memo.ready); },        // somebody in reach has something to say
    late() { if (w.cue) late(); },
    // main.js has aimed the camera: the beat's own shot goes over it, then the boxes of your eye lie on what is seen
    after() {
      if (!w.cue) return;
      stage.aim(shot({ ...stage.eye }));
      tell.talk(); // the party fills it, below
      boxesNow();
      beat?.after?.(w, w.cue);
      tell.send(w.cue, wrong);
    },
    update(drawn, dt) {
      w.dt = dt;
      w.t += dt;
      w.you = drawn;
      w.o = watch();
      const card = w.o.card, cardKey = card ? `${card.kind}:${card.id}` : null;
      if (card?.kind === 'scene') w.asked = card.id;
      w.cardSince = cardKey === w.cardKey ? w.cardSince + dt : 0;
      w.cardKey = cardKey;
      const cue = cueOf({ card, beat: w.o.beat, flags: w.o.flags, read: w.o.read, prev: w.cue });
      if (cue !== w.cue) {
        beat?.leave?.(w, cue);
        w.prev = w.cue;
        w.cue = cue;
        w.since = 0;
        onceDone.clear();
        beat = byCue[cue];
        beat.enter?.(w, cue);
      }
      w.since += dt;
      const p = progress(cue);
      lines(dt);
      layRings();
      if (!far && p >= progress('door')) farther().catch(() => {}); // the garage is left: the rest comes now
      // names over places only where they help: at the party (who is who), not over the walk to it or over your photo
      const bare = p < progress('party') || p >= progress('photo');
      if (tags && tags.hidden !== bare) tags.hidden = bare;
      setAir(airOf(p));
      arrange(p);
      beat.frame?.(w, cue);
      if (!hat.worn) hat.wear(w.o.made); // its body came after the story told what you wear
      const made = JSON.stringify(w.o.made);
      if (made !== worn) {
        kit.wear(JSON.parse(worn = made)); // the paint of its makers, and the pieces they built
        for (const [part, on] of piecesOf(w.o.made)) robot.part(part, on);
        hat.wear(w.o.made);
      }
      // the ears
      const inside = p < progress('door'), wet = airName === 'rain';
      sound.update(wet ? (inside ? .25 : 1) : 0, p >= progress('door') && p < progress('surprise') ? 1 : p < progress('photo') && p >= progress('surprise') ? .4 : 0);
      rain.setEnabled(wet);
      for (const a of actors) a.before();
    },
  };
  setAir('rain');
  return self;
}
