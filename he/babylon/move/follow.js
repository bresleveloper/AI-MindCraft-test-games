// The view from behind. It swings by itself after real movement, and the player's hand always wins.
// No engine here: pose() hands back plain numbers.
import { TUNE as T } from '../tune.js';
import { heightAt } from '../world/land.js';
import { blocked, ceilingAt, crowded } from '../world/solids.js';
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

// the card's thing: the view turns to it, and again whenever it has left the middle of the picture. Your hand wins: not
// while it drags, and if it has dragged during this card not until it has been still for 10 s
function attend(v, s, card, dt, calm) {
  v.close += ((card?.low && card.about ? 1 : 0) - v.close) * (calm ? 1 : toward(3, dt));
  const at = card?.about;
  if (!at) { Object.assign(v, { seen: null, turning: false }); return; }
  const key = `${Math.round(at[0])} ${Math.round(at[1])}`;
  if (v.seen !== key) Object.assign(v, { seen: key, turning: true, dragged: false });
  if (v.dragging) { Object.assign(v, { turning: false, dragged: true }); return; }
  if (v.dragged && v.since < T.idleAfter) return;
  if (!v.turning && Math.abs(across(v, at, card.aspect ?? 16 / 9)) <= MIDDLE) return;
  if (Math.hypot(s.x - at[0], s.z - at[1]) < 0.5) { v.turning = false; return; } // you stand on it: there is no way to it
  // to face it; past a low one, so that it is left of the wisp
  const to = wrap(Math.atan2(s.x - at[0], s.z - at[1]) - (card.low ? rad(T.camPast) : 0));
  const off = wrap(fitted(v, over(v, s), to) - v.yaw);
  v.yaw = v.free = wrap(v.yaw + off * (calm ? 1 : toward(6, dt)));
  v.turning = Math.abs(off) > 0.004;
}

export function createView(s) {
  return snap({ pitch: rad(T.camPitch), dist: T.camDist, dragging: false }, s);
}

// jump the view behind the player (start, warp, R)
export function snap(v, s) {
  Object.assign(v, { yaw: s.heading, x: s.x, y: s.y + T.camUp, z: s.z, tilt: 0, fov: T.fovSlow, cut: 0, lift: 0, since: 1e9, idle: 0, pitch: rad(T.camPitch) });
  Object.assign(v, { close: 0, seen: null, turning: false, dragged: false });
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

// card: what is open on the screen, see above
export function step(v, s, input, dt, calm = false, card = null) {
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
