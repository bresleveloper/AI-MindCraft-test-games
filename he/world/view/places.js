// The places of the island (docs/plan-babylon-digital.md, 2.4): the front of them all, as plan-babylon 1.2 has it. It
// loads each place's own file in a guard, tells it what happens and wakes its lights, and keeps the dashed rings over
// their low plates itself. The dashed outline of the empty plot is the market's. It also loads the crossing
// (sea/view.js), and tells the boat and the Cloud what of the story shows on them.
//   createPlaces(stage, kit, { calm }) → { name, handle, update, open, noticed, signs, face, bare, stands, sail, leave,
//                                          rider, turn }
import { shown } from '../world/net.js';
import { PLINTHS } from '../world/places.js';

const TAU = Math.PI * 2;
const HEART = 1.15; // the wisp's middle over the ground point
const PARTS = [['moti', 'createMoti'], ['roni', 'createRoni'], ['library', 'createLibrary'], ['cloud', 'createCloud'],
  ['terraces', 'createTerraces'], ['darkweb', 'createDarkweb'], ['harbour', 'createHarbour'], ['market', 'createMarket']];
const NONE = Object.fromEntries(['awake', 'name', 'type', 'answer', 'press', 'signs', 'face', 'turn', 'update', 'shove', 'dizzy', 'open', 'noticed',
  'ring', 'bare', 'rock', 'shine', 'hoist', 'leave', 'rider', 'voyage', 'drift', 'copy'].map(name => [name, () => null]));
const DRIFT = { tide: 70, tideWet: 35 }; // m out to sea, while the card of a try without a sail is open

// a low lit plate, a dashed ring over it: "later", or something to be had
function plinthsOf(stage, kit, calm) {
  const b = kit.build();
  b.paint('#16395C', '#BFF4FF', { power: 1.3 }).round(0, 0, 1.3, -.7, .2, 28, { bevel: .07 });
  b.paint('#3E6FA8', '#E8F6FF', { power: 1.1, glow: .1 }).round(0, 0, 1.05, .2, .27, 28, { bevel: .04 });
  const plate = b.done('plinth', { cast: false }); // low, and one comes and goes: no shadow in the one map
  const r = kit.build();
  r.paint('#E8F6FF', '#FFFFFF', { glow: 1.3, power: 0 });
  for (let i = 0; i < 18; i++) r.box(Math.cos(i / 18 * TAU), Math.sin(i / 18 * TAU), 0, .17, .17, .06, { bevel: 0, rim: false });
  const ring = r.done('dashed ring', { cast: false });
  const all = PLINTHS.map((p, i) => {
    const y = Math.max(p.y, shown(p.x, p.z) - .15);
    const one = { p, y, plate: i ? plate.clone(`plinth ${i}`) : plate, ring: i ? ring.clone(`dashed ring ${i}`) : ring, near: 0, spin: .8, bare: false, used: true };
    one.plate.position.set(p.x, y, p.z);
    one.ring.position.set(p.x, y + 2.1, p.z);
    one.ring.rotation.y = one.spin;
    return one;
  });
  const show = one => {
    one.plate.setEnabled(one.used);
    one.ring.setEnabled(one.used && !one.bare);
  };
  let time = 0;
  return {
    bare(points) { // no ring round a plinth with something on it, or close by: "dotted" means "not yet"
      for (const one of all) {
        if (one.bare || !points.some(([x, z]) => Math.hypot(one.p.x - x, one.p.z - z) < 3)) continue;
        one.bare = true;
        one.near = 0;
        show(one);
      }
    },
    stands(used) { // one true or false for each of PLINTHS: an empty stand is gone, for the eye as for the feet
      all.forEach((one, i) => {
        one.used = used[i] !== false;
        show(one);
      });
    },
    // returns how near a dashed place is, 0 to 1, for the sound
    update(s, dt) {
      time += dt;
      let most = 0;
      for (const one of all) {
        if (one.bare || !one.used) continue;
        const close = Math.hypot(s.x - one.p.x, s.z - one.p.z) < 3 && Math.abs(s.y - one.p.y) < 3.5;
        one.near += ((close ? 1 : 0) - one.near) * (1 - Math.exp(-9 * dt));
        if (one.near < .002) one.near = 0;
        most = Math.max(most, one.near);
        if (!calm) one.spin += dt * (.35 + 1.6 * one.near);
        one.ring.rotation.y = one.spin;
        one.ring.position.y = one.y + 2.1 + (calm ? 0 : one.near * .13 * Math.sin(time * 7));
        one.ring.scaling.setAll(1 + .18 * one.near);
      }
      return most;
    },
  };
}

export async function createPlaces(stage, kit, options = {}) {
  // story: version 1, the first day, as boot.js began it (window.__game is there before the world is built)
  const story = Number(globalThis.__game?.begin?.v ?? (typeof location === 'undefined' ? 0 : new URLSearchParams(location.search).get('v'))) === 1;
  const made = {};
  for (const [file, make] of PARTS) { // one that throws is left out, the rest stand
    try {
      made[file] = await (await import(`./${file}.js`))[make](stage, kit, { ...options, story });
    } catch (e) {
      console.error(`view/${file}.js: ${e?.stack ?? e}`);
      made[file] = NONE;
    }
  }
  const { moti, roni, library, cloud, terraces, darkweb, harbour } = made;
  let sea = { name() {}, update() {} };
  if (harbour !== NONE) {
    try {
      sea = (await import('../sea/view.js')).createSeaView(stage, kit, { calm: options.calm ?? stage.calm, harbour, begin: globalThis.__game?.begin });
    } catch (e) {
      console.error(`sea/view.js: ${e?.stack ?? e}`);
    }
  }
  const rules = () => globalThis.__game?.play?.state;  // what the rules keep, for what of it shows out here
  const linked = { moti, library, jetty: harbour, roni, darkweb }; // the five that can be linked: .15 asleep, 1 awake
  const waking = new Map(), broken = new Set();
  const plinths = plinthsOf(stage, kit, options.calm ?? stage.calm);
  let played = false; // the game is on: step one's finale must not give the boat its sail

  return {
    name(called) { moti.name(called); darkweb.name(called); sea.name(called); },
    handle(e) {
      if (e.type === 'type') moti.type(e.text);
      else if (e.type === 'answer') moti.answer(e.id);
      else if (e.type === 'key' && e.hard) moti.press(e.index, e.far);
      else if (e.type === 'wall' && e.id === 'firewall') roni.shove(e.x, e.y + HEART, e.z);
      else if (e.type === 'dizzy') roni.dizzy();
      else if (e.type === 'bell') terraces.ring();
      else if (e.type === 'land' && e.on === 'boat') harbour.rock(e.fall);
      else if (e.type === 'wake') waking.set(e.id, 0);
      else if (e.type === 'finale' && !played) harbour.shine();
    },
    // s: the walker, drawn between two steps. Returns how near a dashed place is, 0 to 1
    update(s, dt) {
      for (const [id, was] of waking) { // waking takes 1.2 s, with a flash of up to 1.6 on the way
        const t = was + dt, k = Math.min(1, t / 1.2);
        linked[id]?.awake(.15 + .85 * k + .9 * Math.sin(Math.PI * k) * (1 - .5 * k));
        if (k < 1) waking.set(id, t);
        else waking.delete(id);
      }
      harbour.drift?.(DRIFT[stage.now.card] ?? 0); // off without a sail: out, and back when the card is gone
      cloud.copy?.(rules()?.flags.copied, globalThis.__game?.begin?.chapter === 'sea'); // it waves as you sail
      try {
        sea.update(s, dt);
      } catch (e) {
        console.error(`sea/view.js update: ${e?.stack ?? e}`);
        sea = { name() {}, update() {} };
      }
      for (const [file, part] of Object.entries(made)) {
        if (broken.has(file)) continue;
        try {
          part.update?.(s, dt);
        } catch (e) { // said once; it must not stop the frame for the others
          broken.add(file);
          console.error(`view/${file}.js update: ${e?.stack ?? e}`);
        }
      }
      return plinths.update(s, dt);
    },

    // ---- the game: what its rules have changed in the world. Step one never calls these ----
    open(id, how) { if (id === 'roni') roni.open(how); },  // the wall sinks. how: 'ask' or 'hack'
    noticed(at) { roni.noticed(at); },                     // at: the wisp
    signs({ moti: mine, tower }) { played = true; moti.signs(mine); darkweb.signs(tower); }, // hud.signs: lines of words
    face(mood) { moti.face(mood); },                       // Moti on his own screen: 'calm', 'happy', 'sad', or null
    turn(on) { moti.turn?.(on); },                         // Moti turns his screen to Tirza and back
    bare(points) { plinths.bare(points); darkweb.bare(); }, // [[x, z]]: something is there now, so no dashed ring
    stands(used) { plinths.stands(used); },                // one true or false for each of PLINTHS: something is on it
    sail() { harbour.hoist(); },                           // the boat has its sail
    leave(far) { harbour.leave(far); },                    // the end of the climb: it leaves with you on board
    rider: () => harbour.rider(),                          // where you sit in it then, and how far you have got on board
  };
}
