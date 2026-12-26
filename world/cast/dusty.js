// The one Dusty (story-5, 3; plan.md, M4-4), drawn: assets/prop_dusty.glb. CAST's file; how it drives is move/dusty.js.
//   createDustyView(stage, kit, { mat, shades, ground }) → { make({ at, yaw }) → body, know(holds, name), hear(e),
//                                                          update(eye, dt), ride: whether you sit on it now }
// At home it sweeps the grass in small rounds, and when you come it turns its back: the note is there. A helper it was
// taught to be comes to meet you. Switched off in the climb it stands dark beside a chair, until the hair is out of its
// wheel; then its light opens and it turns once. Under you it goes where you drive; when the time is up it finds the
// chair. Afterwards it goes home by itself.
import { extrasOf, hide, instance, loadBox, state } from '../view/digital.js';
import { YOU } from '../view/agent.js';
import { sign, write } from '../view/text.js';
import { ahead, DUSTY, RIDE, riding } from '../move/dusty.js';

const FAR = 120, AFTER = { time: 4.5, off: 5 }, RIM = [.62, .80, 1, .40];
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const heading = (dx, dz) => Math.atan2(-dx, -dz);

export function createDustyView(stage, kit, { mat, shades, ground, effects = () => null }) {
  const home = { x: DUSTY.at[0], z: DUSTY.at[1], yaw: DUSTY.yaw };
  const d = { x: home.x, y: 0, z: home.z, yaw: home.yaw, speed: 0 };
  let body = null, extras = {}, shade = null, chair = null, chairAt = null, fallen = 0, notes = {}, shown = true;
  let puff = 0, mode = 'home', time = 0, since = 0, phase = 0, how = 'off', dark = false, mended = 0, holds = () => false, name = () => null, asked = -9, flags = {};
  d.y = ground(d.x, d.z);

  const ready = loadBox(stage.scene, 'prop_dusty').then(box => {
    body = instance(stage, box, 'dusty');
    extras = extrasOf(box);
    body.mesh.material = mat;
    Object.assign(state(body.mesh), { rim: RIM, self: .12 });
    for (const m of body.holder.getChildMeshes(false)) if (m.getTotalVertices()) m.material = mat;
    shade = shades.take();
    chair = build();
    write2();
  }).catch(e => console.error(`cast: dusty: ${e?.message ?? e}`));

  // the only chair on the hill, of boxes; it stands at its base, faces +z
  function build() {
    const box = kit.build();
    box.paint('#D9A066', '#FFE7C2', { glow: .12 }).box(0, .5, 0, .52, .07, .5, { bevel: .02 }).box(0, 1.02, -.22, .52, .12, .06, { bevel: .02 });
    box.paint('#B97C45', '#FFE7C2', { glow: .08 });
    for (const [x, z] of [[-.21, -.2], [.21, -.2], [-.21, .2], [.21, .2]]) box.box(x, .24, z, .06, .48, .06);
    for (const x of [-.21, .21]) box.box(x, .78, -.22, .06, .5, .06);
    const mesh = box.done('the chair', { cast: false });
    mesh.setEnabled(false);
    return mesh;
  }

  // the note on its back: what it was told to remember (climb). Both notes are made with the body; the one with your
  // name is drawn again when the name is known, or changed
  function write2() {
    if (!body || !extras.note) return;
    if (!notes.draw) {
      const { at, normal: n, up: u, size: [w, h] } = extras.note;
      const corner = (a, b) => [at[0] - a * w * .62, at[1] + b * u[1] * h * .62 + .004, at[2] + b * u[2] * h * .62];
      const one = key => {
        const sheet = sign(stage, 256, 160);
        notes[key] = kit.picture(`dusty note ${key}`, [{ p: [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], n }], sheet.texture, { glass: false, level: 1, parent: body.holder });
        notes[key].setEnabled(false);
        return lines => sheet.draw(g => {
          g.fillStyle = '#FFF6DE';
          g.fillRect(0, 0, 256, 160);
          lines.forEach((line, i) => write(g, line, 128, 64 + i * 58, { size: 46, weight: 800, colour: '#27305C', align: 'center', most: 236 }));
        });
      };
      one('chair')(['HERE IS', 'A CHAIR']);
      notes.draw = one('lights');
    }
    const me = String(name() ?? '').toUpperCase();
    if (me === notes.me) return;
    notes.me = me;
    notes.draw([`BRING ${me}`, 'THE LIGHTS']);
  }

  function look() {
    if (time - asked < 1) return;
    asked = time;
    write2();
    flags = { off: holds({ flag: 'climb:dustyOff' }), mended: holds({ flag: 'dustyMended' }), helper: holds({ flag: 'climb:helper' }), chair: holds({ flag: 'climb:did_vacuum' }) };
  }

  // what is drawn of it: lit or dark, the hair in its wheel, its note
  function dress() {
    const note = flags.helper ? 'lights' : flags.chair ? 'chair' : null;
    hide(body.mesh, [...(dark ? [54] : [45, 51]), ...(note ? [] : [53])]);
    notes.chair?.setEnabled(note === 'chair');
    notes.lights?.setEnabled(note === 'lights');
  }

  // go toward (x, z) at so many m/s, round nothing: only where it can; false when it cannot
  function roll(x, z, pace, dt) {
    const h = heading(x - d.x, z - d.z), far = Math.hypot(x - d.x, z - d.z);
    if (far < .15) return false;
    d.yaw = wrap(d.yaw + Math.max(-RIDE.turn * dt, Math.min(RIDE.turn * dt, wrap(h - d.yaw))));
    if (!ahead(d.x, d.z, d.y, d.yaw, .8)) return false;
    const step = Math.min(far, pace * dt);
    d.x -= Math.sin(d.yaw) * step;
    d.z -= Math.cos(d.yaw) * step;
    d.speed = step / Math.max(dt, 1e-4);
    return true;
  }

  function live(dt) {
    const r = riding(), me = stage.now.player;
    d.speed = 0;
    if (r) { // under you: your feet are on its cushion
      const h = YOU.heading;
      mode = 'ridden';
      Object.assign(d, { x: YOU.x - Math.sin(h) * RIDE.back, z: YOU.z - Math.cos(h) * RIDE.back, yaw: h, speed: r.speed });
      d.y = damp(d.y, ground(YOU.x, YOU.z), 14, dt);
      puff += dt * r.speed;
      if (puff > 1.4) { // what its brush throws up behind it
        puff = 0;
        effects()?.burst({ at: [d.x + Math.sin(h) * .55, d.y + .12, d.z + Math.cos(h) * .55], n: 4, size: .12, colour: '#B9CBE8', speed: .9, up: .9, gravity: 2.4, length: .55 });
      }
      return;
    }
    since += dt;
    if (mode === 'ridden') Object.assign((mode = 'stopped', d), { y: ground(d.x, d.z) });
    if (dark && mode !== 'home') Object.assign((mode = 'home', chairAt = null, d), { x: home.x, z: home.z });
    if (mode === 'stopped') {
      if (how === 'time') { // it has hit the chair: back a little, and the chair goes over
        const u = Math.min(1, since / .6);
        fallen = u * u;
        if (since < .25) { d.x += Math.sin(d.yaw) * .7 * dt; d.z += Math.cos(d.yaw) * .7 * dt; }
        if (since > 2 && since < 2.9) d.yaw = wrap(d.yaw + Math.PI * 2 / .9 * dt);
      }
      if (since > AFTER[how]) { mode = 'leaving'; since = 0; }
    } else if (mode === 'leaving') {
      const eye = Math.hypot(d.x - me.x, d.z - me.z), there = !roll(home.x, home.z, 3.5, dt);
      if (eye > 40 || since > 9 || (there && since > 1)) { Object.assign(d, { x: home.x, z: home.z, yaw: home.yaw }); mode = 'home'; chairAt = null; }
    } else if (dark) {
      Object.assign(d, { x: home.x, z: home.z, yaw: home.yaw });
    } else if (mended > 0) { // the light opens like an eye, and it turns round once
      mended = Math.max(0, mended - dt);
      d.yaw = wrap(home.yaw + (1 - mended / 1.8) * Math.PI * 2);
    } else {
      const near = Math.hypot(me.x - home.x, me.z - home.z), from = heading(home.x - me.x, home.z - me.z); // its back to you
      if (near < 9) {
        if (flags.helper && near > 2.2) { // "Dusty comes at once"
          const k = Math.min(2.4, near - 1.8) / near;
          if (!roll(home.x + (me.x - home.x) * k, home.z + (me.z - home.z) * k, 2.4, dt)) d.yaw = wrap(d.yaw + wrap(from - d.yaw) * (1 - Math.exp(-3 * dt)));
        } else d.yaw = wrap(d.yaw + wrap(from - d.yaw) * (1 - Math.exp(-3 * dt)));
      } else if (!stage.calm) { // it cleans the grass: small rounds, nobody asked it to
        const a = time * .45;
        roll(home.x + Math.sin(a) * 1.3, home.z + Math.cos(a) * 1.3, .9, dt);
      }
    }
    d.y = damp(d.y, ground(d.x, d.z), 14, dt);
  }

  return {
    ready,
    get ride() { return mode === 'ridden'; },
    know(fn, called) { holds = fn; name = called ?? name; asked = -9; write2(); },
    make({ at, yaw } = {}) { // the handle: there is only the one
      if (at) Object.assign(home, { x: at[0], z: at[1], yaw: yaw ?? home.yaw });
      if (at && mode === 'home') Object.assign(d, { x: home.x, z: home.z, yaw: home.yaw, y: ground(home.x, home.z) });
      return {
        who: 'dusty', ready, get mesh() { return body?.mesh ?? null; },
        place(x, y, z, h = home.yaw) { Object.assign(home, { x, z, yaw: h }); },
        clip() {}, look() {}, mood() {}, nod() {}, part() {}, show(on) { shown = on; }, dispose() {},
      };
    },
    hear(e) {
      if (e?.type !== 'ride') return;
      if (e.now === 'stop') {
        how = e.how;
        since = 0;
        fallen = 0;
        if (how === 'time') chairAt = { x: e.x - Math.sin(e.heading) * (RIDE.back + .95), z: e.z - Math.cos(e.heading) * (RIDE.back + .95), yaw: e.heading + Math.PI };
      } else chairAt = null;
    },
    update(eye, dt) {
      time += dt;
      look();
      const now = flags.off && !flags.mended;
      if (dark && !now) mended = 1.8;
      dark = now;
      live(dt);
      if (!body) return;
      const on = shown && (mode === 'ridden' || Math.hypot(d.x - eye.x, d.z - eye.z) < FAR);
      body.holder.setEnabled(on);
      if (!on) { shade.put(0, 0, 0, 0, 0); chair.setEnabled(false); return; }
      body.holder.position.set(d.x, d.y, d.z);
      body.holder.rotation.y = d.yaw + Math.PI;
      shade.put(d.x, d.y + .03, d.z, .85, .45);
      dress();
      const clip = body.groups[mode === 'ridden' || d.speed > .2 ? 'drive' : 'idle'] ?? Object.values(body.groups)[0];
      if (clip && !dark) {
        const rate = mode === 'ridden' || d.speed > .2 ? Math.max(.6, Math.min(3.2, d.speed / (extras.drive_speed ?? 1.4))) : 1;
        phase = (phase + dt * rate / clip.getLength()) % 1;
        if (!clip.isStarted) { clip.start(false); clip.pause(); }
        clip.goToFrame(clip.from + phase * (clip.to - clip.from));
      }
      const beside = dark && mode === 'home' ? { x: home.x - Math.cos(home.yaw) * 1.25, z: home.z + Math.sin(home.yaw) * 1.25, yaw: home.yaw + Math.PI + .5 } : null;
      const seat = beside ?? (mode === 'stopped' || mode === 'leaving' ? chairAt : null);
      chair.setEnabled(Boolean(seat));
      if (seat) {
        const tip = beside ? 0 : fallen;
        chair.position.set(seat.x, ground(seat.x, seat.z) + tip * .26, seat.z);
        chair.rotation.set(-tip * Math.PI / 2, seat.yaw, 0);
      }
    },
  };
}
