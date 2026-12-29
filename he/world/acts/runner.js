// CHASE after somebody on foot (a step whose who is not the lorry; acts/chase.js hands it here). ACTS' file. They wait
// at the start of their route; come near and they run it, round and round, jinking. They are a little slower than you,
// but spurt when you are close, and then have to get their breath: that is your moment. Cut in front of them and they
// turn round. A ping makes them stop to look. Zip leaves stamps behind him. Out of time and they are gone.
// The ringer (the quest of Tirza's ring) is two notes that ring as they go: now and then it falls quiet and you cannot
// see it, until you ping.
import { SAY, clamp, clockText, fill, fxOf, panel, road, walkerOf } from './shared.js';
import { heightAt } from '../world/here.js';

// m/s: as they run, spurting, getting their breath. near: m at which they spurt; spurtFor, tiredFor: s; catch: m;
// start: m at which they are off; stop: s a ping holds them; turn: s before they can turn back again; jink: m aside
export const RUN = { speed: 8.2, spurt: 11.6, tired: 5.4, near: 7.5, spurtFor: 1.5, tiredFor: 1.5, catch: 1.9, start: 26, stop: 1.2, turn: 3, jink: 2.6, quiet: 6 };
export const RINGER = { rings: 5, hush: 3, found: 2.5 }; // s it rings, s it is quiet, s a ping shows it
const BODIES = { you: 'chr_you', ringer: 'npc_sock' };
const MARKS = 16; // stamps kept on the ground

// one stamp on the ground is a footprint (a sole, a heel, three toes; left and right in turn), so that they read as a
// trail to follow and not as red tiles (J2, F2-5). lit: the bright copy that runs along them
function print(ctx, side, lit = false) {
  if (!ctx.kit?.build) return null;
  const b = ctx.kit.build(), BIG = 1.5, x = side ? .36 : -.36, y = lit ? .1 : .04; // big: it is seen from low and far
  const oval = (cx, cz, rx, rz) => Array.from({ length: 14 }, (_, i) => [cx + Math.cos(i / 14 * Math.PI * 2) * rx, cz + Math.sin(i / 14 * Math.PI * 2) * rz]);
  b.paint(lit ? '#FFF1D6' : '#C4344E', lit ? '#FFFFFF' : '#FF9CA8', { glow: lit ? 1 : .8 });
  const flat = (cx, cz, rx, rz) => b.sheet(oval(x + cx * BIG, cz * BIG, rx * BIG, rz * BIG), y, y + .05, { bevel: .02 });
  flat(0, -.16, .27, .38);
  flat(0, .46, .19, .2);
  for (const [tx, tz, r] of [[-.21, -.7, .09], [.02, -.78, .1], [.23, -.68, .09]]) flat(tx, tz, r, r);
  return b.done('stamp mark', { cast: false });
}

// two notes, beamed: what the ring looks like
function notes(ctx) {
  if (!ctx.kit?.build) return null;
  const b = ctx.kit.build();
  for (const x of [-0.45, 0.45]) {
    b.paint('#FFD66B', '#FFF4DA', { glow: 1 }).box(x - 0.14, -0.5, 0, 0.42, 0.32, 0.3, { bevel: 0.14 });
    b.paint('#FFD66B', '#FFF4DA', { glow: 1 }).tube([[x, -0.45, 0], [x, 0.55, 0]], [0.06, 0.06], 6);
  }
  b.paint('#FF9CC8', '#FFD0E4', { glow: 1 }).tube([[-0.45, 0.55, 0], [0.45, 0.55, 0]], [0.12, 0.12], 6);
  return b.done('the ring', { cast: false });
}

export function createRunner(step, ctx) {
  const fx = fxOf(ctx), shown = panel(ctx), ring = road(step.route), limit = step.time ?? 45, says = step.says ?? [];
  const name = step.who === 'you' ? SAY.yourself : step.who === 'ringer' ? SAY.theRing : ({"zip":"זיפ"}[step.who] ?? String(step.who ?? '').toUpperCase());
  const pos = { x: 0, z: 0, dx: 0, dz: 1 };
  ring.at(0, pos);
  const x0 = pos.x, z0 = pos.z;
  const ghost = step.who === 'ringer', note = ghost ? notes(ctx) : null;
  const body = ghost ? null : ctx.cast?.make?.(BODIES[step.who] ?? step.who, { at: [x0, z0] }) ?? null;
  const beam = fx.beam({ at: [x0, heightAt(x0, z0), z0], height: 24, width: 0.9, colour: '#FF5FA8', alpha: 0.35 });
  const halo = fx.hoop(x0, z0, 1.3, { colour: '#FF5FA8', thick: 0.14, dashes: 10 });
  const stamps = [];
  let shine = null; // the lit footprints: [left, right]
  let me = null, state = 'wait', s = 0, dir = 1, time = 0, clock = 0, spurt = 0, tired = 0, stop = 0, turned = 0, look = 0;
  let trod = 0, said = 0, spoke = -RUN.quiet, after = 0, side = 0, cycle = 0, found = 0, chime = 0, wave = 0, hushed = false, x = x0, z = z0, y = heightAt(x0, z0), v = 0, yaw = 0, stamp = 0;

  const say = () => { // not more than one line every few seconds
    if (!says.length || clock - spoke < RUN.quiet) return;
    spoke = clock;
    ctx.line?.(says[said++ % says.length]);
  };
  const gapTo = d => { const p = ring.at(s + d); return Math.hypot(p.x - me.x, p.z - me.z); };

  // one lights up after the other, the oldest first: the way to run
  function glowAlong() {
    const n = stamps.length;
    if (!n) return;
    shine ??= [print(ctx, 0, true), print(ctx, 1, true)];
    shine.forEach(m => m?.setEnabled(false));
    const k = Math.floor(clock * 6) % (n + 3);
    if (k >= n) return;
    const i = n < MARKS ? k : (stamp + k) % MARKS, m = shine[i % 2];
    if (!m) return;
    const { x: px, y: py, z: pz } = stamps[i].position;
    m.position.set(px, py, pz);
    m.rotation.y = stamps[i].rotation.y;
    m.setEnabled(true);
  }

  function stampHere() {
    const m = stamps.length < MARKS ? print(ctx, stamps.length % 2) : stamps[stamp++ % MARKS];
    if (!m) return;
    if (stamps.length < MARKS) stamps.push(m);
    m.position.set(x, heightAt(x, z), z);
    m.rotation.y = yaw;
  }

  // the ringer: it rings, then it is quiet; you hear it from near by, two notes and a pause
  function ringing(dt) {
    cycle += dt;
    found = Math.max(0, found - dt);
    const quiet = state === 'run' && cycle % (RINGER.rings + RINGER.hush) > RINGER.rings;
    if (quiet && !hushed) fx.burst({ at: [x, y + 1.6, z], n: 16, colour: '#6C7FA8', speed: 1.5, up: 1, gravity: 0, length: 0.6 });
    hushed = quiet && !found;
    note?.setEnabled(!hushed);
    note?.position.set(x, y + 1.5 + 0.25 * Math.sin(clock * 5), z);
    if (note) note.rotation.y = clock * 2;
    beam.set({ alpha: hushed ? 0 : 0.35 });
    halo.set({ alpha: hushed ? 0 : 0.7 });
    if (hushed) return;
    if ((wave -= dt) <= 0) { wave = 0.55; fx.ring({ at: [x, y + 1.5, z], size: 4.5, colour: '#FFD66B', length: 0.6, thick: 0.1 }); }
    if (Math.hypot(x - me.x, z - me.z) > 70) return;
    const was = chime;
    chime = (chime + dt) % 1.3;
    if (chime < was) ctx.sound?.('ring');
  }

  function run(dt) {
    const gap = Math.hypot(x - me.x, z - me.z);
    stop = Math.max(0, stop - dt);
    turned = Math.max(0, turned - dt);
    if (spurt > 0) { spurt -= dt; if (spurt <= 0) { tired = RUN.tiredFor; ctx.sound?.('chip', { step: 1 }); } }
    else if (tired > 0) tired -= dt;
    else if (gap < RUN.near && !stop) { spurt = RUN.spurtFor; say(); ctx.sound?.('giggle'); }
    // you are ahead of them on their way: they turn round
    if ((look -= dt) <= 0) {
      look = 0.25;
      if (!turned && !stop && gap > 3 && gapTo(dir * 8) + 4 < gapTo(-dir * 8)) {
        dir = -dir;
        turned = RUN.turn;
        fx.burst({ at: [x, y + 0.3, z], n: 14, colour: '#EAF6FF', speed: 3, up: 1, gravity: 4, length: 0.4 });
        ctx.sound?.('squeak');
      }
    }
    v = stop ? 0 : spurt > 0 ? RUN.spurt : tired > 0 ? RUN.tired : RUN.speed;
    s += dir * v * dt;
    ring.at(s, pos);
    side += ((stop || tired > 0 ? 0 : RUN.jink * Math.sin(clock * 1.7)) - side) * Math.min(1, dt * 3);
    const nx = pos.x - pos.dz * side, nz = pos.z + pos.dx * side;
    trod += Math.hypot(nx - x, nz - z);
    yaw = v ? Math.atan2(-(nx - x), -(nz - z)) : Math.atan2(-(me.x - x), -(me.z - z));
    x = nx;
    z = nz;
    if (trod > 3 && step.who === 'zip') { trod = 0; stampHere(); }
    if (tired > 0 && Math.random() < dt * 8) fx.burst({ at: [x, y + 1.6, z], n: 2, colour: '#EAF6FF', speed: 0.6, up: 1, gravity: 0, length: 0.6 });
  }

  return {
    get target() { return { x, z }; },
    get left() { return state === 'run' ? clamp(1 - time / limit, 0, 1) : null; }, // of the time, for the goal's ring
    get runner() { return { x, y, z, state, speed: v, tired: tired > 0, dir, time }; },
    home: () => null,
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (state === 'done') return;
      clock += dt;
      y = heightAt(x, z);
      const gap = Math.hypot(x - me.x, z - me.z);
      if (state === 'wait') {
        yaw = Math.atan2(-(me.x - x), -(me.z - z));
        if (gap < RUN.start) {
          state = 'run';
          if (gapTo(8) < gapTo(-8)) dir = -1; // away from you
          say();
          ctx.sound?.('giggle');
        }
      } else if (state === 'run') {
        time += dt;
        run(dt);
        if (Math.hypot(x - me.x, z - me.z) < RUN.catch && Math.abs(me.y - y) < 3) {
          state = 'caught';
          after = 0;
          v = 0;
          fx.burst({ at: [x, y + 1.3, z], n: 60, colour: '#FFD66B', speed: 6, up: 5, kind: 1, size: 0.12, length: 1.1 });
          fx.ring({ at: [x, y + 0.2, z], size: 7, colour: '#8FF5E1', length: 0.6 });
          fx.screen?.({ freeze: 0.08, shake: 0.08, length: 0.25 });
          ctx.sound?.('chord');
        } else if (time >= limit) {
          state = 'gone';
          after = 0;
          fx.burst({ at: [x, y + 1.2, z], n: 40, colour: '#6C7FA8', speed: 5, up: 4, length: 0.8 });
          ctx.sound?.('dizzy');
        }
      } else if (state === 'caught') {
        after += dt;
        if (after >= 0.8) { state = 'done'; ctx.win({ light: 0, seen: false, seconds: time }); return; }
      } else if (state === 'gone') {
        after += dt;
        if (after >= 1.2) { state = 'done'; ctx.miss('gone'); return; }
      }
      const hop = state === 'run' && v > RUN.speed ? Math.abs(Math.sin(clock * 9)) * 0.35 : 0;
      glowAlong();
      body?.show?.(state !== 'gone');
      body?.place(x, y + hop, z, yaw);
      body?.clip(v > 7 ? 'run' : v > 0.5 ? 'walk' : 'idle', v > 0.5 ? v : null);
      beam.move(x, z, y);
      halo.move(x, z, y + 0.1);
      if (ghost) ringing(dt);
      const now = state === 'wait' ? null : hushed ? 'hush' : tired > 0 ? 'breath' : null; // what must be heard now
      shown({ title: fill(SAY.catchWho, { who: name }), text: state === 'wait' ? SAY.near : hushed ? SAY.hush : tired > 0 ? SAY.breath : SAY.heels, time: clockText(limit - time), ...(now ? { key: now } : {}) });
    },
    on(e) {
      if (e.type !== 'ping' || state !== 'run' || Math.hypot(e.x - x, e.z - z) > (e.r ?? 25)) return;
      stop = RUN.stop;
      spurt = 0;
      if (ghost) { found = RINGER.found; hushed = false; }
      fx.ring({ at: [x, y + 2.2, z], size: 1.2, colour: '#FFD66B', length: 0.6 });
    },
    end() {
      state = 'done';
      body?.dispose();
      note?.dispose();
      beam.off();
      halo.off();
      stamps.forEach(m => m.dispose());
      shine?.forEach(m => m?.dispose());
      shown(null);
    },
  };
}
