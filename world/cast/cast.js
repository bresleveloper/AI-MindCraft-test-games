// Bodies (architecture.md, sections 5 and 8). CAST's file.
//   const cast = await createCast(stage, kit, { factions })   a .glb is fetched once, when it is first asked for;
//                                                    factions: false where no gang ever stands (outside)
//   cast.make(who, { at: [x, z], y, yaw, solid, material }) → body
//     who    a file of assets/ (chr_you npc_warden npc_stray npc_sock npc_moti npc_roni npc_shula npc_dog), a person of
//            the story (vera zip sunny moti roni shula dog), queue (the two delivery robots of AFTER YOU) or a guest
//            (benny rivka noa peleg shalom driver, and the ten of M2), who is a card of glass; with solid: true
//            (outside) a standing body of npc_guests. material: your own shader, made with skinned() of view/digital.js
//            (the warm look outside)
//   cast.knows(who) → whether make() can stand this one up
//   body.place(x, y, z, yaw)    y null: on the ground. yaw as the walker's heading: 0 is north (-z)
//   body.clip('walk', m/s)      idle walk run talk ring sit. The walk runs at the speed you move it, so no foot slides
//   body.look(x, y, z)          turn the head, then the shoulders, there. look(): as it likes again (people look at you
//                               when you are within 8 m). The robot's ring head turns, nods and tilts to what it looks at
//   body.mood(name)             closed talk smile sing · warn act (an eye's edge) · moved (the robot: the ball in the
//                               ring grows) · ask yes known (cards)
//   body.nod() · body.part(number, on) · body.show(on) · body.dispose() · body.mesh (null until loaded) · body.ready
//   cast.update(eye, dt) · cast.wear(model) · cast.hear({ type: 'ping', x, z, r }) · cast.talk(seconds)
// The watch (cast/watch.js) and HAT (cast/hat.js) are stepped by PLAY; their pictures are drawn from here
//   cast.make('hat', { at, yaw })  HAT sitting somewhere (the Long Stair): your light in a hat, turned to you when near
//   cast.hear({ type: 'call', x, z, r })  you called out: every head near turns to you, and nods (M3-4)
import { bodyMaterial, createShades, extrasOf, guestMaterial, hide, instance, loadBox, state } from '../view/digital.js';
import { YOU } from '../view/agent.js';
import { floorAt, heightAt, shown } from '../world/here.js';
import { createGuests } from './guests.js';
import { aim, FITTED, GUESTS } from './model.js';
import { createWorn } from './worn.js';

const NEAR = 60, FAR = 120;   // m: moving in every frame; then in every third; beyond, not drawn
const LOOKS = 8;              // m: within this people look at you
const PATIENCE = 8000;        // ms: how long the loading picture waits for your own body

// one line a faction, measured (art-direction.md, 13): the light round the edge, and a little light of its own
const WARDEN = { rim: [.55, .75, 1, .35], self: .26, shade: .55 };
const STRAY = { rim: [.62, .48, 1, .95], self: .04, shade: .4 };
const SOCK = { rim: [1, .86, .95, .45], self: .13, shade: .45 };
const PERSON = { rim: [.62, .80, 1, .40], self: .10, shade: .42 };
// the mouths are parts of the file, one shown at a time; a file without one of them is given the nearest it has
const EVERY_MOUTH = [41, 42, 43, 44, 52];
const MOUTHS = { closed: 41, open: 42, smile: 43, sing: 42 };
const SPEC = {
  chr_you: { file: 'chr_you', ...PERSON, robot: true },
  npc_warden: { file: 'npc_warden', ...WARDEN, step: true }, // Wardens move as one
  npc_stray: { file: 'npc_stray', ...STRAY },
  npc_sock: { file: 'npc_sock', ...SOCK, rest: 'smile', mouths: { closed: 41, open: 43, smile: 43, sing: 43 } },
  npc_moti: { file: 'npc_moti', ...PERSON, mouths: { ...MOUTHS, sing: 44 } },
  npc_roni: { file: 'npc_roni', ...PERSON },
  npc_shula: { file: 'npc_shula', ...PERSON, mouthful: [51] }, // three screws: not while her mouth is open
  npc_dog: { file: 'npc_dog', ...PERSON, shade: .3, mouths: { ...MOUTHS, smile: 42 } },
};
Object.assign(SPEC, {
  vera: { ...SPEC.npc_warden, on: [51], size: 1.12, step: false }, // her stamp, and she is taller than her clerks
  zip: { ...SPEC.npc_stray, thin: .86 },
  // the only one whose smile is a sticker: it does not move when he talks, and after "no" a straight mouth is under it
  sunny: { ...SPEC.npc_sock, mouths: { closed: 41, shut: 52, open: 52, smile: 52, sing: 52 } },
  moti: SPEC.npc_moti, roni: SPEC.npc_roni, shula: SPEC.npc_shula, dog: SPEC.npc_dog,
  // a delivery robot (AFTER YOU): your make of robot, lit in orange, a parcel on its back, and it waves you through
  courier: { ...SPEC.chr_you, rim: [1, .70, .38, .60], courier: true },
});
const BANDS = ['#FF9F4A', '#8FF5E1']; // the two couriers' parcels
const TURN = 2.6;                     // s: how long one of them waves before the other does

const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const later = ms => new Promise(done => setTimeout(done, ms));
// on the land as it is drawn (it lies in steps), or on whatever stands there
function ground(x, z) {
  const floor = floorAt(x, z, heightAt(x, z));
  return floor.kind === 'land' ? shown(x, z) : floor.y;
}

export async function createCast(stage, kit, { factions = true } = {}) {
  const B = globalThis.BABYLON, { scene } = stage, nothing = () => {};
  const mat = bodyMaterial(stage), shades = createShades(stage), cards = createGuests(stage, ground), worn = createWorn(stage);
  const all = new Set(), turned = new B.Quaternion(), halfway = new B.Quaternion(), inside = new B.Quaternion();
  let time = 0, frame = 0, count = 0, picture = null;
  // who watches where (cast/watch.js): its picture is drawn from here, so that whoever steps the watch gets it for nothing
  const watch = factions ? await Promise.all([import('./watch.js'), import('./watchview.js'), import('../view/effects.js')])
    .catch(e => { console.error(`cast: the watch: ${e?.stack ?? e}`); return null; }) : null;
  // HAT (cast/hat.js): the same, PLAY steps its mind. Its picture is made now, so that its shaders are ready
  let rival = null, rivalPicture = null, rivalView = null;
  const sitting = new Set();
  if (factions) {
    try {
      const [mind, view, fx] = await Promise.all([import('./hat.js'), import('./hatview.js'), import('../view/effects.js')]);
      rival = mind;
      rivalView = () => view.createHatView({ stage, kit, effects: fx.createEffects(stage, kit) });
      rivalPicture = rivalView();
    } catch (e) {
      console.error(`cast: HAT: ${e?.stack ?? e}`);
    }
  }

  // ---- bones that are turned by hand, on top of the clip ----
  const turnOf = node => node.rotationQuaternion ?? B.Quaternion.FromEulerVector(node.rotation);
  function rest(node, holder) {
    node.rotationQuaternion ??= turnOf(node);
    const parent = B.Quaternion.Identity(); // how the parent stands in the body, at rest
    for (let p = node.parent; p && p !== holder; p = p.parent) turnOf(p).multiplyToRef(parent, parent);
    return { node, q: node.rotationQuaternion.clone(), s: node.scaling.clone(), base: node.rotationQuaternion.clone(), parent, back: B.Quaternion.Inverse(parent) };
  }
  // yaw, pitch and roll of the body, whatever way the bone itself lies
  function turn(bone, yaw, pitch, roll) {
    B.Quaternion.RotationYawPitchRollToRef(yaw, pitch, roll, turned);
    bone.back.multiplyToRef(turned, halfway);
    halfway.multiplyToRef(bone.parent, inside);
    inside.multiplyToRef(bone.base, bone.node.rotationQuaternion);
  }

  // ---- what a body shows: its mouth, its lids, what it holds ----
  function dress(one) {
    const { spec } = one, mouths = spec.mouths ?? MOUTHS, parts = new Set(one.extras.hide ?? []);
    for (const part of spec.on ?? []) parts.delete(part);
    for (const part of EVERY_MOUTH) parts.add(part);
    const chatting = one.mood === 'talk' && Math.sin(time * 13 + one.n) + Math.sin(time * 7.3) > .1;
    const mouth = one.mood === 'talk' ? (chatting ? mouths.open : mouths.shut ?? mouths.closed)
      : one.mood === 'smile' || one.mood === 'yes' ? mouths.smile
        : one.mood === 'closed' || one.mood === 'no' ? mouths.closed
          : one.mood === 'sing' ? mouths.sing : mouths[spec.rest ?? 'closed'];
    parts.delete(mouth);
    if (time < one.blinkUntil) parts.delete(45);
    if (one.mood === 'talk' || one.mood === 'sing') for (const part of spec.mouthful ?? []) parts.add(part);
    for (const [part, on] of one.toggles) if (on) parts.delete(part); else parts.add(part);
    hide(one.body.mesh, parts);
  }

  function stand(one) {
    const { holder } = one.body;
    holder.position.set(one.x, one.y + one.hop, one.z);
    holder.rotation.y = one.yaw + Math.PI + one.turned + (one.spec.guest ? one.headYaw : 0); // the bodies face +z
  }

  function wake(one, box) {
    const { spec } = one, body = one.body = instance(stage, box, `body ${one.who}`), s = state(body.mesh);
    one.extras = extrasOf(box);
    body.mesh.material = one.material ?? (spec.guest ? guestMaterial(stage) : mat);
    s.rim = spec.rim;
    s.self = spec.self;
    if (spec.guest) s.limb[2] = spec.guest;
    const size = spec.size ?? 1;
    body.holder.scaling.set(size * (spec.thin ?? 1), size, size * (spec.thin ?? 1));
    for (const node of body.holder.getDescendants(false)) node.computeWorldMatrix?.(true); // parents come first
    one.headAt = body.node('head')?.getAbsolutePosition().y ?? 1.5 * size;
    one.bones = {};
    for (const name of ['chest', 'head', 'ball', 'eyes']) {
      const node = body.node(name);
      if (node) one.bones[name] = rest(node, body.holder);
    }
    one.shade = shades.take();
    one.on = true;
    if (spec.courier) parcel(one);
    animate(one, 0);
    stand(one);
  }

  // a box on the back (the bodies face +z); it goes when the body goes
  function parcel(one) {
    const box = kit.build();
    box.paint('#E9F1FF', one.band, { glow: .15 }).box(0, 0, 0, .52, .56, .3, { bevel: .05 });
    box.paint(one.band, one.band, { glow: .5 }).box(0, .06, 0, .54, .13, .32, { bevel: .02 });
    const mesh = box.done(`parcel ${one.n}`, { cast: false });
    mesh.parent = one.body.holder;
    mesh.position.set(0, 1.26, -.33);
  }

  // the clip, at its own pace
  function animate(one, dt) {
    const { body, spec } = one;
    dress(one);
    if (spec.guest) return;
    if (spec.courier) { // one waves the other through, then the other way round
      const mine = Math.floor(time / TURN) % 2 === one.slot;
      if (mine && one.clipName !== 'wave') one.nodding = .7;
      one.clipName = mine ? 'wave' : 'idle';
    }
    const name = body.groups[one.clipName] ? one.clipName : one.clipName === 'run' && body.groups.walk ? 'walk' : 'idle';
    const clip = body.groups[name] ?? Object.values(body.groups)[0];
    if (!clip) return;
    const own = name === 'walk' ? one.extras.walk_speed : name === 'run' ? one.extras.run_speed : null;
    const rate = own && one.speed !== null ? one.speed / own : 1, long = clip.getLength();
    const turns = spec.step ? time * rate / long : one.phase + dt * rate / long;
    one.phase = turns - Math.floor(turns);
    for (const bone of Object.values(one.bones)) bone.node.rotationQuaternion.copyFrom(bone.q); // a clip may leave one out
    if (!clip.isStarted) {
      clip.start(false);
      clip.pause();
    }
    clip.goToFrame(clip.from + one.phase * (clip.to - clip.from));
    for (const bone of Object.values(one.bones)) bone.base.copyFrom(bone.node.rotationQuaternion);
  }

  // what lives on top of the clip: where it looks, a nod, a start, the breath
  function pose(one, dt) {
    const { spec, bones } = one, me = stage.now.player;
    const startled = time < one.startledUntil ? one.startledBy : null;
    const near = !spec.robot && Math.hypot(me.x - one.x, me.z - one.z) < LOOKS;
    const at = startled ?? one.target ?? (near ? [me.x, me.y + YOU.h, me.z] : null);
    // called by name, one that stands turns round to you, not only its head; then back to its own way
    const calling = startled && time < one.calledUntil && !spec.guest && one.clipName !== 'walk' && one.clipName !== 'run';
    const round = calling ? Math.atan2(-(at[0] - one.x), -(at[2] - one.z)) - one.yaw : 0;
    one.turned = damp(one.turned, Math.atan2(Math.sin(round), Math.cos(round)), 5, dt);
    const want = at ? aim(one.x, one.y + one.headAt, one.z, one.yaw + one.turned, ...at, spec.robot ? 1.9 : spec.guest ? 3.1 : 1.22) : { yaw: 0, pitch: 0 };
    one.headYaw = damp(one.headYaw, want.yaw, spec.guest ? 4 : 9, dt);
    one.headPitch = damp(one.headPitch, want.pitch, 9, dt);
    one.chestYaw = damp(one.chestYaw, spec.robot ? 0 : want.yaw * .35, 3, dt); // the head first, then the shoulders
    // a ring has no face, and a turn about its own middle does not show: it cocks its head far to one side at somebody
    // new, on the neck, and settles to a little of it
    one.tilt = damp(one.tilt, spec.robot && at ? one.side * (.18 + .3 * Math.exp((one.lookedAt - time) * .8)) : 0, 6, dt);
    if (one.nodAt && time >= one.nodAt) { one.nodAt = 0; one.nodding = .7; }
    one.nodding = Math.max(0, one.nodding - dt);
    const nod = one.nodding > 0 ? Math.sin((1 - one.nodding / .7) * Math.PI * 4) * .2 : 0;
    one.startle = Math.max(0, one.startle - dt);
    one.hop = one.startle > 0 && !stage.calm ? Math.sin((1 - one.startle / .45) * Math.PI) * .09 : 0;
    const s = state(one.body.mesh);
    // act: red, warn: amber (an eye of the climb), seen: white (a watcher that has seen you)
    const alarm = one.mood === 'act' ? [1, .2, .16, .9] : one.mood === 'warn' ? [1, .6, .16, .6 + .25 * Math.sin(time * 9)]
      : one.mood === 'seen' ? [1, 1, 1, .5 + .3 * Math.sin(time * 14)] : null;
    for (let i = 0; i < 4; i++) s.flash[i] = alarm?.[i] ?? 0;
    if (spec.guest) {
      const walking = one.clipName === 'walk';
      if (walking) one.phase = (one.phase + dt * (one.speed ?? 1) / 1.1) % 1;
      s.limb[0] = nod + (walking ? 0 : .025 * Math.sin(time * 1.3 + one.n));
      s.limb[1] = walking ? Math.sin(one.phase * Math.PI * 2) * .55 : 0;
    } else {
      if (bones.chest) {
        turn(bones.chest, one.chestYaw, 0, 0);
        const breath = 1 + .012 * Math.sin(time * 1.7 + one.n * 2.1);
        bones.chest.node.scaling.copyFromFloats(bones.chest.s.x * breath, bones.chest.s.y, bones.chest.s.z * breath);
      }
      if (bones.head) turn(bones.head, one.headYaw - one.chestYaw, one.headPitch + nod, one.tilt);
      if (bones.ball) { // the ball in the ring grows when something moves you
        const moved = one.mood === 'moved' || one.mood === 'astonished';
        one.swell = damp(one.swell, moved ? 1.6 : 1, moved ? 12 : 4, dt);
        bones.ball.node.scaling.copyFrom(bones.ball.s).scaleInPlace(one.swell);
      }
      if (bones.eyes) { // a Stray's eyes open wide
        const wide = alarm ? 1.5 : 1;
        bones.eyes.node.scaling.copyFrom(bones.eyes.s).scaleInPlace(wide);
      }
    }
    if (time > one.blinkAt) {
      one.blinkUntil = time + .13;
      one.blinkAt = time + 2.4 + ((one.n * .618 + one.blinks++ * .381) % 1) * 3.5;
    }
    stand(one);
    one.shade.put(one.x, one.y + .03, one.z, spec.shade * (spec.size ?? 1));
  }

  // AFTER YOU (quest-queue.json): two delivery robots face to face, one each side of the narrow gate's mouth, taking it in
  // turns to say "after you". The gate runs east to west (isle/places/checkpoint.js), so they do too, whatever yaw is
  // asked for. One handle for the two; what they play is theirs, whatever clip is asked for
  function couriers({ at = [0, 0], y = null } = {}) {
    const yaw = Math.PI;
    const beside = h => [Math.cos(h) * .95, -Math.sin(h) * .95]; // to the right of whoever looks along h
    const [rx, rz] = beside(yaw);
    const two = [-1, 1].map((s, i) => make('courier', { at: [at[0] + rx * s, at[1] + rz * s], y, yaw: yaw + s * Math.PI / 2, slot: i, band: BANDS[i] }));
    const both = name => (...args) => { for (const one of two) one[name](...args); };
    return {
      who: 'queue', ready: Promise.all(two.map(one => one.ready)), get mesh() { return two[0].mesh; },
      place(x, y, z, h = yaw) {
        const [bx, bz] = beside(h);
        two.forEach((one, i) => one.place(x + bx * (i ? 1 : -1), y, z + bz * (i ? 1 : -1), h + (i ? 1 : -1) * Math.PI / 2));
      },
      clip: nothing, look: both('look'), mood: both('mood'), nod: both('nod'), part: both('part'), show: both('show'), dispose: both('dispose'),
    };
  }

  // HAT sitting and waiting for you: it looks your way when you are near, and tips its hat when it talks
  function seat({ at = [0, 0], y = null, yaw = 0, name = true } = {}) { // name: false where a label over it says who
    const one = { x: at[0], z: at[1], y: y ?? ground(at[0], at[1]), yaw, named: name, shown: true, target: null, talking: false, until: 0, picture: rivalView() };
    sitting.add(one);
    return {
      who: 'hat', ready: Promise.resolve(), get mesh() { return one.picture.mesh; },
      place(x, y, z, h = one.yaw) { Object.assign(one, { x, z, y: y ?? ground(x, z), yaw: h }); },
      clip: nothing, part: nothing,
      look(x, y, z) { one.target = x === undefined || x === null ? null : [x, y, z]; },
      mood(name) { one.talking = name === 'talk'; },
      nod() { one.until = time + 1.4; },
      show(on) { one.shown = on; },
      dispose() { if (sitting.delete(one)) one.picture.dispose(); },
    };
  }
  function seated(dt) {
    for (const one of sitting) {
      const me = stage.now.player, near = Math.hypot(me.x - one.x, me.z - one.z) < 14;
      const at = one.target ?? (near ? [me.x, me.y + YOU.h, me.z] : null);
      one.picture.draw(one.shown && !rival.hatting()?.racing ? {
        x: one.x, y: one.y + 1.45, z: one.z, floor: one.y, tx: -Math.sin(one.yaw), tz: -Math.cos(one.yaw), v: 0, mode: 'sit', t: time,
        ends: 0, lookBack: Boolean(at), you: at, dashing: false, mine: 0, yours: 0, bites: [], ping: null, result: null,
        says: one.talking || time < one.until, greet: false, nameless: !one.named,
      } : null, dt);
    }
  }

  function make(who, { at = [0, 0], y = null, yaw = 0, solid = false, material = null, guest = who, slot = 0, band = null, name = true } = {}) {
    if (who === 'queue') return couriers({ at, y, yaw });
    if (who === 'hat' && rivalView) return seat({ at, y, yaw, name });
    const number = GUESTS.indexOf(guest) + 1;
    if (number && !solid && who !== 'npc_guests') return cards.make(who, { at, y, yaw });
    const spec = number ? { file: 'npc_guests', ...PERSON, guest: number > 6 ? FITTED[number - 7] : number } : SPEC[who]; // the ten of M2 stand in a body like theirs
    if (!spec) {
      console.error(`cast.make: nobody is called ${who}`);
      return { who, ready: Promise.resolve(), mesh: null, place: nothing, clip: nothing, look: nothing, mood: nothing, nod: nothing, part: nothing, show: nothing, dispose: nothing };
    }
    const n = count++;
    const one = {
      who, spec, n, material, slot, band, x: at[0], z: at[1], y: y ?? ground(at[0], at[1]), yaw, body: null, shade: null, extras: {},
      shown: true, on: false, dead: false, clipName: 'idle', speed: null, phase: (n * .37) % 1, since: 0, mood: null, toggles: new Map(),
      target: null, headAt: 1.5, headYaw: 0, headPitch: 0, chestYaw: 0, tilt: 0, side: 1, lookedAt: 0, nodding: 0, swell: 1,
      startle: 0, startledBy: null, startledUntil: 0, hop: 0, blinks: 0, blinkAt: 1 + (n * .618) % 3, blinkUntil: 0, calledUntil: 0, nodAt: 0, turned: 0,
    };
    all.add(one);
    const ready = loadBox(scene, spec.file)
      .then(box => { if (!one.dead) wake(one, box); })
      .catch(e => console.error(`cast: ${who}: ${e?.message ?? e}`));
    return {
      who,
      ready,
      get mesh() { return one.body?.mesh ?? null; },
      place(x, y, z, yaw = one.yaw) {
        Object.assign(one, { x, z, y: y ?? ground(x, z), yaw });
        if (one.body) stand(one);
      },
      clip(name, speed = null) { Object.assign(one, { clipName: name, speed }); },
      look(x, y, z) {
        const next = x === undefined || x === null ? null : [x, y, z];
        if (next && (!one.target || Math.hypot(next[0] - one.target[0], next[2] - one.target[2]) > .5)) Object.assign(one, { side: -one.side, lookedAt: time });
        one.target = next;
      },
      mood(name) {
        if (name === one.mood) return;
        one.mood = name;
        if (name === 'yes') one.nodding = .7;
      },
      nod() { one.nodding = .7; },
      part(number, on) { one.toggles.set(number, on); },
      show(on) { one.shown = on; },
      dispose() {
        one.dead = true;
        all.delete(one);
        one.shade?.free();
        one.body?.dispose();
        one.body = null;
      },
    };
  }

  // your own body is fetched before the first picture, so that every shader is made behind the loading picture: the
  // bodies' one on a body that is never shown, and those of the body you wear
  try {
    await Promise.race([worn.ready, later(PATIENCE)]);
  } catch (e) {
    console.error(`cast: ${e?.message ?? e}`);
  }
  loadBox(scene, 'chr_you').then(box => {
    const unseen = instance(stage, box, 'body unseen');
    unseen.mesh.material = mat;
    unseen.holder.setEnabled(false);
  }).catch(nothing);
  // on a thing without bones (a prop that comes in during an act) the same shader is another program: made now too
  const still = B.MeshBuilder.CreateBox('body still', { size: .01 }, scene);
  still.setVerticesData(B.VertexBuffer.ColorKind, new Float32Array(still.getTotalVertices() * 4));
  Object.assign(still, { material: mat, isPickable: false });
  still.setEnabled(false);
  if (factions) for (const name of ['npc_warden', 'npc_stray', 'npc_sock']) loadBox(scene, name).catch(nothing); // follow in their time

  function watchers(eye, dt) {
    const live = watch?.[0].watching();
    if (!live) return;
    picture ??= watch[1].createWatchView({ stage, kit, cast: { make }, effects: watch[2].createEffects(stage, kit) });
    picture.draw(live, eye, dt);
  }

  return {
    make,
    knows: who => Boolean(who === 'queue' || (who === 'hat' && rivalView) || SPEC[who] || GUESTS.includes(who)),
    wear: model => worn.set(model),
    talk(seconds = 1.2) { YOU.talk = seconds; },
    // a ping makes everybody start, and look where it came from; a call turns every head, and they nod
    hear(e) {
      if (e?.type === 'call') {
        for (const one of all) {
          if (Math.hypot(one.x - e.x, one.z - e.z) > (e.r ?? 40)) continue;
          Object.assign(one, { startledBy: [e.x, stage.now.player.y + 1.2, e.z], startledUntil: time + 3, calledUntil: time + 3, nodAt: time + .6 + (one.n % 5) * .11 });
        }
        cards.hear(e);
        return;
      }
      if (e?.type !== 'ping') return;
      for (const one of all) {
        if (Math.hypot(one.x - e.x, one.z - e.z) > (e.r ?? 25) + 2) continue;
        Object.assign(one, { startle: .45, startledBy: [e.x, stage.now.player.y + 1.2, e.z], startledUntil: time + 1.6 });
      }
      cards.hear(e);
    },
    update(eye, dt) {
      time += dt;
      frame++;
      watchers(eye, dt);
      rivalPicture?.draw(rival.hatting()?.view() ?? null, dt);
      seated(dt);
      for (const one of all) {
        if (!one.body) continue;
        const far = Math.hypot(one.x - eye.x, one.z - eye.z), on = one.shown && far < FAR;
        if (on !== one.on) {
          one.on = on;
          one.body.holder.setEnabled(on);
          if (!on) one.shade.put(0, 0, 0, 0, 0);
        }
        if (!on) continue;
        one.since += dt;
        const seen = !scene.frustumPlanes || one.body.mesh.isInFrustum(scene.frustumPlanes);
        if (seen && (far < NEAR || (frame + one.n) % 3 === 0)) {
          animate(one, one.since);
          one.since = 0;
        }
        pose(one, dt);
      }
      worn.update(dt);
      cards.update(eye, dt);
      shades.flush();
    },
  };
}
