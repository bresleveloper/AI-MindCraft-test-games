// The watch made visible (cast/watch.js): the cones of light on the ground, the clerks, the thieves and the sellers, the
// tall grass a thief lies in and the pink ring under you. The eyes on their poles are DRESS's. CAST's file.
//   const picture = createWatchView({ stage, kit, cast, effects })    cast/cast.js makes it, on the big island only
//   picture.draw(watch, eye, dt)                                      each frame; eye: where the camera is
import { shown } from '../world/here.js';

const SEE = 100, DROP = 140; // m from the camera: bodies and grass stand within; put away beyond
const BODIES = { clerk: 'npc_warden', thief: 'npc_stray', seller: 'npc_sock' };
// the cone on the ground, by how it stands: colour and strength. White is a Warden that has seen you; mint is one that has
// seen your badge and looks elsewhere (BADGE)
const CONE = { calm: ['#7FA8FF', .17], notice: ['#CFE0FF', .30], warn: ['#FFFFFF', .34], act: ['#FFFFFF', .62], badge: ['#8FF5E1', .2] };
// a clerk is small: his light is white from the start, and an open eye stands over him while he watches (J2, F2-5)
const CLERK = { calm: ['#FFFFFF', .2], notice: ['#FFFFFF', .32] }, EYE_AT = 2.8;
const TICKS = [0, .3, .56, .78, .95, 1.08]; // s into the warning: the cone flashes with each tick of audio.js
const BLADES = 150; // of one patch of tall grass

const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const far = (a, x, z) => Math.hypot(a.x - x, a.z - z);
// the same scatter every time, from the post's name
function dice(name) {
  let n = 7;
  for (const c of name) n = (n * 31 + c.charCodeAt(0)) % 2147483647;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

export function createWatchView({ stage, kit, cast, effects }) {
  const things = new Map(); // id → { body, grass, fan, alpha, since }
  let ring = null, steps = -1, idle = 0, time = 0;
  const put = t => { t.body?.dispose(); t.fan?.off(); t.grass?.dispose(); t.loot?.off(); t.eye?.dispose(); }; // all of one watcher's goes

  // the open eye: white almond, dark round middle, a glint. Both ways round, and it turns to the camera
  function openEye(name) {
    const b = kit.build(), W = .62, H = .36, N = 12, lid = x => H * (1 - (x / W) ** 2);
    const disc = (r, z, s) => {
      for (let k = 0; k < 10; k++) {
        const p = i => [Math.cos(i / 10 * Math.PI * 2) * r * s, Math.sin(i / 10 * Math.PI * 2) * r, z];
        b.quad([0, 0, z], p(k), p(k + .5), p(k + 1), { n: [0, 0, s], rim: false });
      }
    };
    for (const s of [1, -1]) {
      b.paint('#FFFFFF', '#FFFFFF', { glow: 1 });
      for (let i = 0; i < N; i++) {
        const x0 = -W + 2 * W * i / N, x1 = x0 + 2 * W / N;
        b.quad([x0 * s, -lid(x0), 0], [x1 * s, -lid(x1), 0], [x1 * s, lid(x1), 0], [x0 * s, lid(x0), 0], { n: [0, 0, s], rim: false });
      }
      b.paint('#14204A', '#14204A');
      disc(.21, .02 * s, s);
      b.paint('#FFFFFF', '#FFFFFF', { glow: 1 });
      disc(.065, .04 * s, s);
    }
    const mesh = b.done(name, { cast: false });
    mesh.billboardMode = globalThis.BABYLON.Mesh.BILLBOARDMODE_ALL;
    return mesh;
  }

  // tall grass: blades dark at the foot with lime edges, both ways round (a thief hides in it)
  function grass(w) {
    const rnd = dice(w.id), b = kit.build(), [hx, hz] = w.home, r = w.r;
    for (let i = 0; i < BLADES; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r, x = hx + Math.cos(a) * d, z = hz + Math.sin(a) * d, y = shown(x, z);
      const high = .95 + rnd() * .6, wide = .09 + rnd() * .05, turn = rnd() * Math.PI, lx = (rnd() - .5) * .55, lz = (rnd() - .5) * .55;
      const dx = Math.cos(turn) * wide, dz = Math.sin(turn) * wide;
      const foot = [[x - dx, y - .05, z - dz], [x + dx, y - .05, z + dz]], tip = [[x + lx + dx * .15, y + high, z + lz + dz * .15], [x + lx - dx * .15, y + high, z + lz - dz * .15]];
      b.paint(rnd() < .3 ? '#2F5E4A' : '#241A52', rnd() < .5 ? '#B8F53C' : '#5CC98A', { glow: .1, power: .8 });
      b.quad(foot[0], foot[1], tip[0], tip[1], { shades: [.6, .6, 1, 1] });
      b.quad(foot[1], foot[0], tip[1], tip[0], { shades: [.6, .6, 1, 1] });
    }
    return b.done(`tall grass ${w.id}`, { cast: false });
  }

  // what a thief runs off with: your lights, circling it, so it is seen among the grass and known for what it did
  function loot(t, w, at) {
    if (w.state !== 'flee') { t.loot?.off(); t.loot = null; return; }
    t.loot ??= effects.dots([0, 1, 2].map(() => [w.x, w.y + 1.4, w.z]), { colour: '#FFC24D', size: .45 });
    for (let i = 0; i < 3; i++) {
      const a = at * 7 + i * 2.09;
      t.loot.at(i, w.x + Math.cos(a) * .7, w.y + 1.5 + .18 * Math.sin(a * 1.7), w.z + Math.sin(a) * .7);
    }
  }

  function clip(body, w) {
    if (w.state === 'warn') return body.clip('warn');
    if (w.state === 'act' || w.state === 'flee' || w.state === 'chase') return body.clip('act');
    body.clip(w.speed > .1 ? 'walk' : 'idle', w.speed > .1 ? w.speed : null);
  }

  function one(w, eye, dt, off) {
    let t = things.get(w.id);
    const d = far(w, eye.x, eye.z), want = d < (t ? DROP : SEE);
    if (!want) {
      if (t) { put(t); things.delete(w.id); }
      return;
    }
    if (!t) things.set(w.id, (t = { body: null, grass: null, fan: null, loot: null, alpha: 0, mood: null, state: '' }));
    if (w.kind === 'thief') { t.grass ??= grass(w); loot(t, off ? { ...w, state: 'asleep' } : w, time); }

    const state = off ? 'asleep' : w.state;
    if (BODIES[w.kind]) {
      t.body ??= cast.make(BODIES[w.kind], { at: [w.x, w.z], yaw: w.heading });
      t.body.place(w.x, null, w.z, w.heading);
      clip(t.body, { ...w, state });
      // white when it has seen you (a Stray's eyes open wide with it); a seller only goes on smiling
      const mood = w.kind !== 'seller' && (state === 'warn' || state === 'act' || state === 'notice') ? 'seen' : null;
      if (mood !== t.mood) t.body.mood((t.mood = mood));
      if ((state === 'friend' || state === 'badge') && t.state !== state) t.body.nod();
    }
    t.state = state;

    const look = w.cone && !off ? (w.kind === 'clerk' && CLERK[state]) || CONE[state] : null;
    if (w.kind === 'clerk') {
      if (look) (t.eye ??= openEye(`eye over ${w.id}`)).position.set(w.x, shown(w.x, w.z) + EYE_AT, w.z);
      t.eye?.setEnabled(Boolean(look));
    }
    if (!look) { // asleep, friend or off duty: it goes out softly
      if (t.fan) {
        t.alpha = damp(t.alpha, 0, 8, dt);
        if (t.alpha < .01) { t.fan.off(); t.fan = null; }
        else t.fan.set({ alpha: t.alpha });
      }
      return;
    }
    let [colour, alpha] = look;
    if (state === 'warn') { // each tick a flash
      const beat = TICKS.reduce((k, at) => Math.max(k, w.since >= at ? Math.max(0, 1 - (w.since - at) / .12) : 0), 0);
      alpha += .34 * beat;
    }
    t.alpha = state === 'warn' || state === 'act' ? alpha : damp(t.alpha, alpha, 10, dt);
    const c = w.cone;
    if (!t.fan) t.fan = effects.fan(c.x, c.z, c.dir, c.half, c.range, { colour, alpha: t.alpha });
    else t.fan.set({ x: c.x, z: c.z, dir: c.dir, half: c.half, range: c.range, colour, alpha: t.alpha });
  }

  // under you, while a seller is after you: a pink ring draws itself round your feet, full when it comes for you, with a
  // white one round it (pink never alone on the ground). Moving, so it is no part of the Socks' own dotted ground
  function pink(at, t) {
    if (!at) {
      ring?.forEach(h => h.off());
      ring = null;
      return;
    }
    ring ??= [effects.gauge(at.x, at.z, 1.3, { colour: '#FF7FB5', thick: .2 }), effects.hoop(at.x, at.z, 1.65, { colour: '#FFFFFF', thick: .05, alpha: .8 })];
    ring[0].set({ x: at.x, z: at.z, share: Math.max(.03, at.share) });
    ring[1].move(at.x, at.z); ring[1].set({ radius: 1.65 + .08 * Math.sin(t * 9) });
  }

  return {
    draw(watch, eye, dt) {
      time += dt;
      const view = watch.view();
      // not asked for a while, with time passing: an errand or a show runs, so nothing is on watch
      idle = view.steps === steps ? idle + dt : 0;
      steps = view.steps;
      const off = idle > .35;
      const seen = new Set();
      for (const w of view.list) { seen.add(w.id); one(w, eye, dt, off); }
      for (const [id, t] of things) if (!seen.has(id)) { put(t); things.delete(id); }
      pink(off ? null : view.ring, time);
    },
  };
}
