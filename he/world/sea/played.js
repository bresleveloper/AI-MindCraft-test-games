// The crossing, played (plan, M2-1; story-3, 1). acts/sail.js sails the boat (course.js: voyage); this draws it: the
// boat and its sail, the camera behind it, what the gates and the eye do as you pass, the look back at all of it as
// the glass begins, and the sounds of the water. Before the sail begins the boat drifts out by itself. HOME's file.
//   createPlayed(stage, kit, { calm, harbour, swap }) → { update(dt) → shot or null }
import { WATERS, courseOf, crossed, litAt, inFog, spotAt, through, voyage, waterAt, windAt } from './course.js';
import { createGates, prime } from './gates.js';
import { createAir } from './air.js';
import { soundNow } from '../audio.js';
import { BOAT } from '../world/places.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;
const sm = (a, b, t) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const ease = (now, to, rate, dt) => now + (to - now) * (1 - Math.exp(-rate * dt));
const turned = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
// the camera behind the boat, by water: m back, m up, m ahead it looks and how high, degrees of view
const CHASE = {
  gates: { dist: 18, h: 10, ahead: 18, ty: 3.6, fov: 58 }, // high enough to look over your own sail
  eye: { dist: 19, h: 12, ahead: 22, ty: 4.5, fov: 62 },
  glass: { dist: 15, h: 5.6, ahead: 66, ty: 9, fov: 58 },
};
const ARRIVE = { x: 0, y: 24, z: -1085, tx: 0, ty: 92, tz: -1295 }; // before the glass, to hold all of it
const LOOKS = { lit: '#FFC46B', half: '#BFD4FF', dark: '#8FF5E1' };
const FLASH = 'position:fixed;inset:0;pointer-events:none;z-index:1;opacity:0;background:radial-gradient(circle at 50% 55%,rgba(226,240,255,.96),rgba(120,150,210,.92))';

export function createPlayed(stage, kit, { calm = false, harbour, swap }) {
  const air = createAir(stage, kit);
  prime(kit).setEnabled(false);
  let course = null, gates = null;
  let since = 0, intro = -1, gone = 0, shown = null, was = null, heading = 0, heel = 0, camYaw = 0, anchor = BOAT.x;
  let look = null, looked = false, arrived = 0, came = false, shake = 0, kick = 0, alarm = 0, seen = 0;
  let typing = 2, keys = 0, cam = null, veil = null;
  const cfg = { ...CHASE.gates };
  const sound = (name, more) => soundNow()?.play(name, more);

  // the white of the fog that carries you back: at once, and then it thins
  function carried() {
    if (!veil) {
      veil = document.createElement('div');
      veil.style.cssText = FLASH;
      document.getElementById('game')?.before(veil) ?? document.body.append(veil);
    }
    veil.style.transition = 'none';
    veil.style.opacity = calm ? '.5' : '.9';
    requestAnimationFrame(() => requestAnimationFrame(() => { veil.style.transition = 'opacity .9s ease-out'; veil.style.opacity = '0'; }));
    cam = null;
    was = null;
  }

  // not under the title, the question of your name or the menu
  const covered = () => {
    const game = document.getElementById('game');
    return Boolean(document.querySelector('.start.night:not(.leaving)')) || game?.classList.contains('asking') || game?.classList.contains('sheeted');
  };

  function begin() {
    const state = globalThis.__game?.play?.state;
    if (!state) return false;
    course = voyage.course = courseOf(state);
    gates = createGates(stage, kit, course);
    air.lay(course);
    return true;
  }

  // out of the harbour, before the sail is yours: the boat gathers way, and stops short of the first gate
  function drifting(dt) {
    const far = 44, v = gone < far ? Math.min(6.5, (voyage.boat?.speed ?? 0) + 1.7 * dt) : Math.max(0, (voyage.boat?.speed ?? 0) - 3 * dt);
    gone += v * dt;
    const k = sm(0, 1, gone / far);
    return { x: mix(BOAT.x, 8, k), z: BOAT.z - gone, heading: v > .2 ? -.17 * Math.sin(Math.PI * clamp(gone / far, 0, 1)) : 0, speed: v, lean: 0, letGo: 0, drift: true };
  }

  function passGate(g) {
    if (!gates.pass(g.id)) return;
    air.ring(g.x, g.z, LOOKS[g.kind]);
    sound('passed', { step: course.gates.findIndex(x => x.id === g.id) });
    kick = 1;
  }

  function hear(boat) {
    for (const e of voyage.events.splice(0)) {
      if (e.type === 'gate') {
        const g = course.gates.find(x => x.id === e.id);
        if (g) passGate(g);
      } else if (e.type === 'miss') {
        if (e.why === 'seen') { seen = 1.4; continue; }
        shake = .7;
        if (e.why === 'chain') {
          const g = course.gates.filter(x => x.chain).sort((a, b) => Math.abs(a.z - boat.z) - Math.abs(b.z - boat.z))[0];
          if (g) { gates.shake(g.id); air.ring(g.x - g.half / 2, g.z, '#FF5A6A'); }
          sound('chain');
        } else sound('splash');
      }
    }
  }

  // the camera goes through a gate as you did, never through a post of it
  function threaded(x, z) {
    let out = x;
    for (const g of course.gates) {
      const k = 1 - sm(3, 13, Math.abs(z - g.z));
      if (k > 0) out = mix(out, clamp(out, g.x - g.half + 2.6, g.x + g.half - 2.6), k);
    }
    return out;
  }

  // the camera round the boat: turn 0 behind it, PI ahead of it looking back
  const round = (boat, turn, { r, h, ahead, ty, fov }) => ({
    x: boat.x + r * Math.sin(turn), y: h, z: boat.z + r * Math.cos(turn),
    tx: boat.x - ahead * Math.sin(turn), ty, tz: boat.z - ahead * Math.cos(turn), fov,
  });

  function shot(boat, water, dt) {
    // behind the boat: it turns less than the boat does, and slides after it from side to side
    const want = CHASE[water];
    for (const key in cfg) cfg[key] = ease(cfg[key], want[key], 1.4, dt);
    const near = water === 'glass' ? clamp((WATERS.glass.from - boat.z) / (WATERS.glass.from + 1280), 0, 1) : 0;
    anchor = cam ? ease(anchor, boat.x, 3.6, dt) : boat.x;
    camYaw = ease(camYaw, boat.heading * .45, 3, dt);
    const fx = Math.sin(camYaw), fz = -Math.cos(camYaw), fast = calm ? 0 : clamp((boat.speed - 8.5) / 6.5, 0, 1);
    const dist = cfg.dist + 1.5 * fast, h = cfg.h - 2 * near * near, ty = cfg.ty + 20 * near * near;
    const cz = boat.z - fz * dist, cx = threaded(anchor - fx * dist, cz);
    let s = {
      x: cx, y: h, z: cz, tx: anchor + fx * cfg.ahead, ty, tz: boat.z + fz * cfg.ahead,
      fov: cfg.fov + 8 * near + 9 * fast + (calm ? 0 : 5 * kick),
    };
    // out of the harbour: back at the island, as it gets small, and on round to the sea (sooner if the sail is yours)
    if (intro >= 0) {
      const k = calm ? Number(intro >= 3.5 || voyage.t > 0) : Math.max(sm(2.6, 4.6, intro), sm(0, 1.4, voyage.t));
      if (k < 1) s = round(boat, Math.PI * (1 + k), { r: mix(23, dist, k), h: mix(8, h, k), ahead: mix(70, cfg.ahead, k), ty: mix(9, ty, k), fov: mix(56, s.fov, k) });
    }
    // as the glass begins: all that you came through, once, and the window behind your back
    if (look !== null) {
      const out = calm ? Number(look < 6) : sm(0, 2.2, look) - sm(5.3, 7.6, look), turn = calm ? Math.PI * out : Math.PI * (sm(0, 2.2, look) + sm(5.3, 7.6, look));
      s = round(boat, turn, { r: mix(dist, 40, out), h: mix(h, 14, out), ahead: mix(cfg.ahead, 90, out), ty: mix(ty, 5, out), fov: mix(s.fov, 40, out) });
    }
    const aspect = stage.engine.getAspectRatio(stage.camera);
    s.fov = Math.min(84, s.fov * Math.max(1, 1.45 / aspect));
    if (arrived > 0) { // there: far enough to hold all of the glass, and you small before it
      const k = sm(0, 1, arrived), wide = Math.min(84, 360 / Math.PI * Math.atan(.34 / aspect));
      for (const key in ARRIVE) s[key] = mix(s[key], ARRIVE[key], k);
      s.fov = mix(s.fov, Math.max(60, wide), k);
    }
    if (!cam || calm) cam = { ...s };
    else for (const key in s) cam[key] = ease(cam[key], s[key], 7, dt);
    const out = { ...cam, k: calm ? 1 : sm(0, 1.3, since) };
    if (shake > 0 && !calm) {
      out.x += Math.sin(since * 41) * shake * .5;
      out.y += Math.sin(since * 53) * shake * .35;
    }
    return out;
  }

  return {
    update(dt) {
      if (!course && !begin()) return null;
      const card = stage.now.card, atGlass = card === 'glass' || card === 'glassHack';
      const waiting = covered() || (voyage.t === 0 && Boolean(card) && !atGlass);
      if (waiting && since === 0) return null;
      if (!waiting) since += dt;

      // where the boat is: at the glass of a saved game; drifting out; or where it is sailed
      if (atGlass && (!voyage.boat || voyage.boat.z > -1250)) voyage.boat = { x: 0, z: -1280, heading: 0, speed: 0, lean: 0, letGo: 0 };
      else if (!atGlass && !waiting && voyage.t === 0 && (!voyage.boat || voyage.boat.drift)) {
        voyage.boat = drifting(dt);
        intro = Math.max(0, intro);
      }
      if (intro >= 0 && !waiting) intro += dt;
      const boat = voyage.boat;
      if (!boat) return null;
      const water = waterAt(boat.z);
      if (was && Math.abs(boat.z - was.z) > 9) carried(); // back to the last gate, or on in the fog's arms
      if (was) for (const g of crossed(course, was.z, boat.z)) if (through(g, boat.x) === 'ok') passGate(g);
      hear(boat);

      // the pose: it heels as it turns, lifts its bow as it runs, and its sail swings across
      const rate = dt > 0 ? turned(boat.heading, heading) / dt : 0;
      heading = boat.heading;
      heel = ease(heel, clamp(rate * .4, -.3, .3) + (boat.speed > 1 ? .05 : 0), 5, dt);
      shown = {
        x: boat.x, z: boat.z, turn: -boat.heading, heel,
        pitch: .028 * clamp((boat.speed - 8) / 7, 0, 1) - .055 * (boat.lean ?? 0),
        boom: -clamp(boat.heading * .7, -.75, .75) + (boat.letGo ?? 0) * (.55 + .22 * Math.sin(since * 17)),
      };
      harbour.pose(shown);

      // the eye: its light on the water, and whether it has you
      const spot = boat.z < WATERS.gates.to + 60 && boat.z > WATERS.eye.to - 30 ? spotAt(course, voyage.t, boat.z) : null;
      const lit = Boolean(spot) && litAt(course, voyage.t, boat.x, boat.z);
      seen = Math.max(0, seen - dt);
      alarm = ease(alarm, lit || seen > 0 ? 1 : 0, lit || seen > 0 ? 14 : 3, dt);

      // the look back as the glass begins, and the window that becomes a phone behind you
      if (!looked && water === 'glass') {
        looked = true;
        if (boat.z < WATERS.glass.from - 120 || atGlass) swap(); // a game that goes on from here
        else { look = 0; sound('vast'); }
      }
      if (look !== null) {
        look += waiting ? 0 : dt;
        if (look > 3.3) swap();
        if (look > 7.6) look = null;
      }
      const there = atGlass || boat.z < -1262;
      if (there && !came) { came = true; swap(); sound('arrive'); }
      arrived = clamp(arrived + (there ? dt / 3.5 : -dt), 0, 1);
      shake = Math.max(0, shake - dt);
      kick = Math.max(0, kick - dt * 1.8);

      // somebody behind the glass types: heard from far, and louder as you come
      if (water === 'glass' && !waiting) {
        if ((typing -= dt) <= 0) {
          const close = clamp((WATERS.glass.from - boat.z) / 240, 0, 1);
          sound('thock', { loud: .2 + .8 * close, pan: Math.sin(keys * 2.3) * .3 });
          typing = ++keys % 5 ? .13 + .14 * Math.abs(Math.sin(keys * 7.7)) : 1.1 + 1.2 * Math.abs(Math.sin(keys * 3.1));
        }
      }

      const next = course.gates.find(g => g.z < boat.z - .5 && !gates.passed.has(g.id));
      // over the eye's water the night is deeper: its light and the fog stand out
      const dark = sm(WATERS.gates.to + 90, WATERS.gates.to - 30, boat.z) * (1 - sm(WATERS.eye.to + 30, WATERS.eye.to - 50, boat.z));
      stage.now.gloom = Math.max(stage.now.gloom, (course.eye.asleep ? .3 : .55) * dark);
      gates.update(dt, calm ? 0 : since, boat, next?.id);
      air.update(dt, { t: since, boat, spot, alarm, water });

      const speaker = soundNow();
      speaker?.boat?.(waiting ? 0 : boat.speed, windAt(course, boat.x, boat.z), inFog(course, boat.x, boat.z));
      speaker?.eyeNear?.(spot && water !== 'glass' && !waiting ? clamp(1 - Math.hypot(boat.x - spot.x, boat.z - spot.z) / 48, 0, 1) : 0);

      was = { x: boat.x, z: boat.z };
      return shot(boat, water, dt);
    },
  };
}
