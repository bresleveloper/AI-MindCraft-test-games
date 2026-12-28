// The view from behind. It swings by itself after real movement, and the player's hand always wins.
// Beside it the camera of the shows: look(v, name, seconds) goes to a fixed place (LOOK.shots) or to a spot, and back.
// No engine here: pose() hands back plain numbers.
import { TUNE as T } from '../tune.js';
import { blocked, ceilingAt, crowded, heightAt, LOOK, SPOTS } from '../world/here.js';
import { wrap } from './walk.js';

const rad = d => (d * Math.PI) / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const toward = (rate, dt) => 1 - Math.exp(-rate * dt);
const HEART = 1.15, HEAD = 1.7; // above the feet: the middle of the wisp, and near its top
const WALL_NEAR = 2.2;          // closer than this behind you and the camera leans to get round the thing
const LEAN = rad(10), FLATTEST = rad(-20), STEEPEST = rad(80);
const STUCK = 1.5, SLIDE = 3;   // no lean helps: the view slides round the wisp, at this many radians a second
const NEAREST = .85;            // just outside the wisp's glass
const PACE = 0.4;               // m between the points along the arm that are asked whether something is there
const CLEAR = 2.5, LOW = 0.6;   // m the camera keeps over the ground; LOW under a roof, or when squeezed close in

// ---- what a card is about ----
// main.js hands step() the open card, or null while none is open:
//   { about: [x, z] or null, low: that thing is lower than 1.5 m, aspect: width / height of the picture (16/9 if not said) }
// B, your own cards and the ending are open cards about nothing (about: null). While one is open the view does not turn
// by itself (and waits 10 s after), and it keeps what the card is about in the middle 60% of the picture. Past a low thing it comes nearer and looks a little to the right of it, so that it stands
// free on the wisp's left: the card is on the right
const MIDDLE = 0.6;             // of the camera's own picture, before the card moves it aside
const BEYOND = 4, CLEAR_OF = 1.6, SHIFT = 2.5; // m: the thing shows some 4 m beyond the wisp; how far clear of it, at most

// how far back the camera hangs now: nearer while a card is about something low
const reach = v => v.dist + (Math.min(v.dist, T.camCard) - v.dist) * v.close;
// wider view, nearer camera: the player never changes size
const distance = v => (reach(v) * Math.tan(rad(T.fovSlow) / 2)) / Math.tan(rad(v.fov) / 2);

// metres that the wisp is drawn to the right of where it is (to the left under 0), so that it does not cover the thing
export function aside(v, x, z, at, low = false) {
  if (!at) return 0;
  const far = reach(v), seen = (far / (far + BEYOND)) * ((at[0] - x) * Math.cos(v.yaw) - (at[1] - z) * Math.sin(v.yaw));
  if (low) return clamp(seen + CLEAR_OF, 0, SHIFT); // the thing stays on the left of it
  return seen > -0.35 ? Math.min(0, seen - CLEAR_OF) : Math.max(0, seen + CLEAR_OF); // to the left if it can
}

// The camera's boom hangs from a point over the wisp. Under something low (the library ramp) that point ducks.
function boom(at, yaw, far) {
  const open = !crowded(at.x, at.z, far + 0.5); // open land, most of the island: nothing to work out
  const feet = at.head - HEAD, roof = open ? Infinity : ceilingAt(at.x, at.z, feet - 0.5);
  let y = Math.min(at.y, Math.max(feet + HEART, roof - 0.5));
  if (!open && blocked(at.x, y, at.z, 0.3)) y = Math.min(at.head, y);
  const covered = roof < at.y + 3;
  const along = (p, t) => {
    const x = at.x + Math.sin(yaw) * Math.cos(p) * t, z = at.z + Math.cos(yaw) * Math.cos(p) * t;
    const over = covered ? LOW : LOW + (CLEAR - LOW) * smooth(1.5, 4, t);
    return [x, Math.max(y + Math.sin(p) * t, heightAt(x, z) + over, 0.6), z];
  };
  const room = (p, most = far) => { // how far back the camera can go, looking down at angle p
    if (open) return most;
    for (let t = 0.2; t < most + 0.55; t += PACE) if (blocked(...along(p, t), 0.3)) return Math.max(0.6, t - 0.55);
    return most;
  };
  return { feet, y, along, room, covered };
}

// the angle nearest the wanted one with `enough` room behind: up over a wall, flatter under a roof
function lean(b, pitch, enough, look) {
  const ways = b.covered ? [-1, 1] : [1, -1];
  let best = pitch, most = b.room(pitch, look);
  for (let i = 1; i <= 10 && most < enough; i++) { // counted, never "until the angle gets there"
    for (const way of ways) {
      const p = clamp(pitch + way * i * LEAN, FLATTEST, STEEPEST), there = b.room(p, look);
      if (there > most) { most = there; best = p; }
      if (most >= enough) break;
    }
  }
  return { pitch: best, room: most };
}

const angle = v => clamp(v.pitch + v.tilt, rad(T.camPitchMin), rad(T.camPitchMax));
// is there `enough` room behind at this heading, leaning as needed? (looks no further than it has to)
const fits = (v, at, yaw, enough) => lean(boom(at, yaw, distance(v)), angle(v), enough, enough).room >= enough;

// Nowhere to hang the camera (under the ramp with the library at your back): the shortest way round that has room.
function wayOut(v, at) {
  for (let i = 1; i <= 12; i++) {
    const turn = rad(15) * i;
    for (const way of [turn, -turn]) if (fits(v, at, v.yaw + way, WALL_NEAR)) return way;
  }
  return 0;
}

const over = (v, s) => ({ x: v.x, y: v.y, z: v.z, head: s.y + HEAD }); // what the boom hangs over

// where a point shows across the picture: -1 the left edge, 1 the right one, Infinity behind the camera
function across(v, at, aspect) {
  const back = distance(v) * Math.cos(angle(v)), sin = Math.sin(v.yaw), cos = Math.cos(v.yaw);
  const dx = at[0] - v.x - sin * back, dz = at[1] - v.z - cos * back, ahead = -(dx * sin + dz * cos);
  return ahead > 0 ? (dx * cos - dz * sin) / ahead / (Math.tan(rad(v.fov) / 2) * aspect) : Infinity;
}

// the heading nearest the wanted one with room behind it
function fitted(v, at, yaw) {
  for (let i = 0; i <= 18; i++) {
    const turned = wrap(yaw + rad(5) * (i % 2 ? -1 : 1) * Math.ceil(i / 2)); // 5 degrees at a time, to one side and the other
    if (fits(v, at, turned, STUCK)) return turned;
  }
  return v.yaw;
}

// a place may say from which side a card about something there is looked at: SPOTS[..].view, a heading (0: from the
// south, looking north). Zip sits at the open front of a slab that leans out over him: from any other side the camera
// sees a roof. The view may turn SWAY off that side, to keep what the card is about in the picture
const SWAY = rad(35);
const sideOf = at => Object.values(SPOTS).find(p => p.view !== undefined && Math.hypot(p.x - at[0], p.z - at[1]) < 1)?.view;

// the card's thing: the view turns to it, and again whenever it has left the middle of the picture. Your hand wins: not
// while it drags, and if it has dragged during this card not until it has been still for 10 s
function attend(v, s, card, dt, calm) {
  v.close += ((card?.low && card.about ? 1 : 0) - v.close) * (calm ? 1 : toward(3, dt));
  const at = card?.about;
  if (!at) { Object.assign(v, { seen: null, turning: false }); return; }
  const key = `${Math.round(at[0])} ${Math.round(at[1])}`;
  if (v.seen !== key) Object.assign(v, { seen: key, side: sideOf(at), turning: true, dragged: false });
  if (v.dragging) { Object.assign(v, { turning: false, dragged: true }); return; }
  if (v.dragged && v.since < T.idleAfter) return;
  const sided = v.side !== undefined, wrong = sided && Math.abs(wrap(v.yaw - v.side)) > SWAY + 0.01;
  if (!v.turning && !wrong && Math.abs(across(v, at, card.aspect ?? 16 / 9)) <= MIDDLE) return;
  const on = Math.hypot(s.x - at[0], s.z - at[1]) < 0.5;
  if (on && !sided) { v.turning = false; return; } // you stand on it: there is no way to it
  // to face it; past a low one, so that it is left of the wisp; and from its own side, where the place says one
  let to = wrap(Math.atan2(s.x - at[0], s.z - at[1]) - (card.low ? rad(T.camPast) : 0));
  if (sided) to = on ? v.side : wrap(v.side + clamp(wrap(to - v.side), -SWAY, SWAY));
  const off = wrap(fitted(v, over(v, s), to) - v.yaw);
  v.yaw = v.free = wrap(v.yaw + off * (calm ? 1 : toward(6, dt)));
  v.turning = Math.abs(off) > 0.004;
}

export function createView(s) {
  return snap({ pitch: rad(T.camPitch), dist: T.camDist, dragging: false, show: null, calm: false }, s);
}

// jump the view behind the player (start, warp, R)
export function snap(v, s) {
  Object.assign(v, { yaw: s.heading, x: s.x, y: s.y + T.camUp, z: s.z, tilt: 0, fov: T.fovSlow, cut: 0, lift: 0, since: 1e9, idle: 0, pitch: rad(T.camPitch) });
  Object.assign(v, { close: 0, seen: null, turning: false, dragged: false, shown: null, kick: 0, still: 0, dashing: false, heading: s.heading });
  if (!fits(v, over(v, s), v.yaw, STUCK)) v.yaw = wrap(v.yaw + wayOut(v, over(v, s)));
  Object.assign(v, { free: v.yaw, slide: null, look: 0 });
  return v;
}

export function drag(v, dYaw, dPitch) {
  v.yaw = wrap(v.yaw + dYaw);
  v.pitch = clamp(v.pitch + dPitch, rad(T.camPitchMin), rad(T.camPitchMax));
  v.since = 0; v.idle = 0;
}

export function zoom(v, d) {
  v.dist = clamp(v.dist + d, T.camMin, T.camMax);
  v.idle = 0;
}

// ---- the camera of the shows ----
// 'behind' (back to you) 'window' 'whole' 'island' 'giant' 'door' (their places: LOOK.shots, in isle/map.js and
// out/ground.js), 'eyes' (through your own), a spot's name or [x, z]; for so many seconds, then back behind you (without
// a number: until the next look). It glides there, or cuts with calm. → false where there is no such place
const GLIDE = { behind: 1, window: 1.2, island: 1.2, giant: 1.5, door: 1.5, whole: 2.2, eyes: 0.6 }, SPOT = 1.2; // s
const DISTANT = 100, OVER = 1.2; // m: a view this long must not have your own light in its lens; the lens over the land

const spotOf = name => (Array.isArray(name) ? { x: name[0], z: name[1] } : SPOTS[name]);
const known = name => name === 'eyes' || Boolean(LOOK.shots?.[name]) || Boolean(spotOf(name));

function glide(v, name, seconds) {
  v.show = { name, from: v.shown, time: 0, glide: v.calm ? 0 : GLIDE[name] ?? SPOT, hold: seconds, auto: false };
}

export function look(v, name, seconds = Infinity) {
  if (!name || name === 'behind') {
    if (v.show && v.show.name !== 'behind') glide(v, 'behind', Infinity);
    return true;
  }
  if (!known(name)) return false;
  if (v.show && String(v.show.name) === String(name)) Object.assign(v.show, { hold: v.show.time + seconds, auto: false });
  else glide(v, name, seconds);
  return true;
}

// where the camera of a show stands. at: you, as pose() has it
function shot(v, name, at) {
  if (name === 'eyes') {
    const fx = -Math.sin(v.heading), fz = -Math.cos(v.heading), y = at.head - 0.1;
    return { x: at.x + fx * NEAREST, y, z: at.z + fz * NEAREST, tx: at.x + fx * 10, ty: y - 0.4, tz: at.z + fz * 10, fov: 62 };
  }
  const fixed = LOOK.shots?.[name];
  if (fixed) {
    let [x, y, z] = fixed.from, [tx, ty, tz] = fixed.to;
    const lift = Math.max(0, heightAt(x, z) + OVER - y); // never from inside the land, whoever wrote the numbers
    y += lift; ty += lift;
    const dx = tx - x, dz = tz - z, long = Math.hypot(dx, dz);
    if (long > DISTANT) { // you stand in the lens: it goes on, past you
      const fx = dx / long, fz = dz / long, ahead = (at.x - x) * fx + (at.z - z) * fz;
      if (ahead > -1 && ahead < 18 && Math.abs((at.x - x) * fz - (at.z - z) * fx) < 6) {
        x += fx * (ahead + 3); z += fz * (ahead + 3);
        y = Math.max(y, heightAt(x, z) + OVER);
      }
    }
    return { x, y, z, tx, ty, tz, fov: fixed.fov };
  }
  const spot = spotOf(name), dx = at.x - spot.x, dz = at.z - spot.z, long = Math.hypot(dx, dz);
  const [ux, uz] = long > 1 ? [dx / long, dz / long] : [Math.sin(v.yaw), Math.cos(v.yaw)]; // from your side of it
  const ground = heightAt(spot.x, spot.z), x = spot.x + ux * 11, z = spot.z + uz * 11;
  return { x, y: Math.max(ground + 5, heightAt(x, z) + OVER), z, tx: spot.x, ty: ground + 1.5, tz: spot.z, fov: 46 };
}

const blend = (a, b, k) => Object.fromEntries(Object.keys(b).map(key => [key, a[key] + (b[key] - a[key]) * k]));

// stand still at the edge of the Sill and look north, and the island is shown to you by itself (art direction, section 8)
const atEdge = s => s.y > 20 && Math.abs(s.x) < 45 && Math.abs(wrap(s.heading)) < 1.1 && heightAt(s.x, s.z - 14) < s.y - 8;

function shows(v, s, input, dt, card) {
  const busy = input.up || input.down || input.left || input.right || input.jump || v.dragging || card;
  v.still = !busy && s.ground && Math.hypot(s.vx, s.vz) < 0.2 ? v.still + dt : 0;
  if (v.show) {
    v.show.time += dt;
    v.idle = 0; // no idle turn behind a show
    if (v.show.auto && !v.still) glide(v, 'behind', Infinity);
    else if (v.show.name !== 'behind' && v.show.time >= v.show.hold) glide(v, 'behind', Infinity);
    else if (v.show.name === 'behind' && v.show.time >= v.show.glide) v.show = null;
  } else if (v.still > 3 && v.since > 3 && LOOK.shots?.island && atEdge(s)) {
    glide(v, 'island', Infinity);
    v.show.auto = true;
  }
}

// ---- what view/effects.js asks of the camera: a shake (m), a swell of the picture (degrees), a hold (s) ----
export const jolt = { shake: 0, shakeFor: 1, shakeLeft: 0, zoom: 0, zoomFor: 1, zoomLeft: 0, hold: 0 };

function jolted(v, p, dt) {
  let { x, y, fov } = p;
  if (!v.calm) {
    fov += v.kick;
    if (jolt.shakeLeft > 0) {
      const k = (jolt.shake * jolt.shakeLeft) / jolt.shakeFor, t = jolt.shakeLeft * 90;
      x += Math.sin(t) * k;
      y += Math.cos(t * 1.3) * k;
    }
    if (jolt.zoomLeft > 0) fov += jolt.zoom * Math.sin((Math.PI * jolt.zoomLeft) / jolt.zoomFor);
  }
  jolt.shakeLeft = Math.max(0, jolt.shakeLeft - dt);
  jolt.zoomLeft = Math.max(0, jolt.zoomLeft - dt);
  return { ...p, x, y, fov };
}

// card: what is open on the screen, see above
export function step(v, s, input, dt, calm = false, card = null) {
  if (Math.hypot(s.x - v.x, s.z - v.z) > 30) snap(v, s); // you came out of a hole: the view is there with you
  Object.assign(v, { calm, heading: s.heading });
  if (s.dash && !v.dashing) v.kick = s.dashes === 1 ? 6 : 3; // the picture opens with a dash, the first one most
  v.dashing = Boolean(s.dash);
  v.kick = Math.max(0, v.kick - 12 * dt);
  shows(v, s, input, dt, card);
  const busy = input.up || input.down || input.left || input.right || input.jump || input.jumpHeld || v.dragging;
  v.idle = busy || card ? 0 : v.idle + dt; // no turning by itself over a card, and 10 s of peace after it
  v.since = v.dragging ? 0 : v.since + dt;
  const free = !v.dragging && v.since >= T.swingWait;
  const speed = Math.hypot(s.vx, s.vz);
  if (s.curve && !v.dragging) v.yaw = wrap(v.yaw + s.curve);

  if (input.classic) { // stay behind the character
    if (!v.dragging) v.yaw = wrap(v.yaw + s.turnRate * dt);
    if (free && (s.turnRate || (input.up && speed > 0.8))) v.yaw = wrap(v.yaw + wrap(s.heading - v.yaw) * toward(3, dt));
  } else if (free && speed > 0.8) {
    const off = wrap(Math.atan2(-s.vx, -s.vz) - v.yaw);
    const ease = clamp((v.since - T.swingWait) / 0.6, 0, 1); // no jerk when it takes over again
    v.yaw = wrap(v.yaw + T.swing * Math.sin(off) * Math.min(1, speed / T.run) * ease * dt);
  }
  if (!calm && v.idle > T.idleAfter) v.yaw = wrap(v.yaw + rad(T.idleSpin) * dt);

  // chase: quick sideways, softer up and down, softest in the air
  const side = toward(T.camSide, dt), vert = toward(s.ground ? T.camVert : T.camAir, dt);
  v.x += (s.x - v.x) * side;
  v.z += (s.z - v.z) * side;
  v.y += (s.y + T.camUp - v.y) * vert;
  v.y = clamp(v.y, s.y + T.camUp - 2.2, s.y + T.camUp + 2.6); // never lose the player off the screen

  // never into the wisp: with no room at all the view slides round it, and a drag stops as at a wall
  const at = over(v, s), tight = yaw => !fits(v, at, yaw, STUCK);
  if (!tight(v.yaw)) Object.assign(v, { free: v.yaw, slide: null });
  else if (v.since < 0.05 && !tight(v.free)) v.yaw = v.free;
  else {
    v.look -= dt; // where to slide to is asked again only if it stops being good, and not every step
    if (v.slide === null || (v.look <= 0 && tight(v.slide))) Object.assign(v, { slide: wrap(v.yaw + wayOut(v, at)), look: 0.25 });
    v.yaw = wrap(v.yaw + clamp(wrap(v.slide - v.yaw), -SLIDE * dt, SLIDE * dt));
  }

  // look further down before a drop, up on a climb
  const ahead = Math.max(0, heightAt(s.x - Math.sin(v.yaw) * 12, s.z - Math.cos(v.yaw) * 12));
  const drop = s.y - ahead;
  const tilt = rad(7) * smooth(1.6, 2.8, drop) - rad(4) * smooth(0.9, 2.2, -drop);
  v.tilt += (tilt - v.tilt) * toward(2, dt);

  const fast = calm ? 0 : smooth(T.run, T.maxSpeed, speed);
  v.fov += (T.fovSlow + (T.fovFast - T.fovSlow) * fast - v.fov) * toward(4, dt);
  attend(v, s, card, dt, calm);
}

// where the camera is: at = { x, y, z (aim point), yaw, head (the player's head height) }
export function pose(v, at, dt) {
  if (jolt.hold > 0 && v.shown && !v.calm) { jolt.hold -= dt; return { ...v.shown }; }
  let p = behind(v, at, dt);
  if (v.show) {
    const now = performance.now();
    if (dt === 0) v.show.time += Math.min(0.05, (now - (v.wall ?? now)) / 1000); // held, a card is open: the show goes on
    v.wall = now;
    const to = v.show.name === 'behind' ? p : shot(v, v.show.name, at);
    p = blend(v.show.from ?? to, to, v.show.glide ? smooth(0, v.show.glide, v.show.time) : 1);
  }
  v.shown = p;
  return jolted(v, p, dt);
}

// the camera behind you
function behind(v, at, dt) {
  const pitch = clamp(v.pitch + v.tilt, rad(T.camPitchMin), rad(T.camPitchMax));
  const far = distance(v), b = boom(at, at.yaw, far);
  const enough = b.covered ? far * 0.75 : WALL_NEAR, best = lean(b, pitch, enough, enough), lift = best.pitch - pitch;
  const eased = Math.abs(lift) > Math.abs(v.lift) || lift * v.lift < 0 ? lift : v.lift + (lift - v.lift) * toward(3, dt);
  let room = b.room(pitch + eased); // round at once, back gently, but never gently through an angle with no room
  v.lift = room < Math.min(best.room, WALL_NEAR) ? lift : eased;
  if (v.lift !== eased) room = b.room(pitch + v.lift);
  const cut = far - room;
  v.cut = cut > v.cut ? cut : v.cut + (cut - v.cut) * toward(3, dt); // in at once, out gently
  // the closer the camera, the lower it hangs: at arm's length it circles the wisp's heart, never inside it
  const heart = b.feet + HEART, want = Math.max(far - v.cut, Math.min(room, STUCK), NEAREST), a = pitch + v.lift;
  const near = want >= 4 ? b : boom({ ...at, y: heart + (b.y - heart) * smooth(1.2, 4, want) }, at.yaw, far);
  let t = Math.min(want, near === b ? room : near.room(a));
  if (t < NEAREST && !blocked(...near.along(a, NEAREST), 0)) t = NEAREST;
  let [x, y, z] = near.along(a, t);
  // the last word: never inside anything. Straight over the wisp there is room
  if (blocked(x, y, z, 0.05)) [x, y, z] = boom({ ...at, y: heart }, at.yaw, far).along(STEEPEST, STUCK);
  return { x, y, z, tx: at.x, ty: near.y, tz: at.z, fov: v.fov };
}
