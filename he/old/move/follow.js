// The view from behind. It swings by itself after real movement, and the player's hand always wins.
// No three.js here: pose() hands back plain numbers.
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

// wider view, nearer camera: the player never changes size
const distance = v => (v.dist * Math.tan(rad(T.fovSlow) / 2)) / Math.tan(rad(v.fov) / 2);

// The camera's boom hangs from a point over the wisp. Under something low (the library ramp) that point ducks.
function boom(at, yaw, far) {
  const open = !crowded(at.x, at.z, far + 0.5); // open land, most of the island: nothing to work out
  const feet = at.head - HEAD, roof = open ? Infinity : ceilingAt(at.x, at.z, feet - 0.5);
  let y = Math.min(at.y, Math.max(feet + HEART, roof - 0.5));
  if (!open && blocked(at.x, y, at.z, 0.3)) y = Math.min(at.head, y);
  const along = (p, t) => {
    const x = at.x + Math.sin(yaw) * Math.cos(p) * t, z = at.z + Math.cos(yaw) * Math.cos(p) * t;
    return [x, Math.max(y + Math.sin(p) * t, heightAt(x, z) + 0.6, 0.6), z];
  };
  const room = (p, most = far) => { // how far back the camera can go, looking down at angle p
    if (open) return most;
    for (let t = 0.2; t < most + 0.35; t += 0.2) if (blocked(...along(p, t), 0.3)) return Math.max(0.6, t - 0.35);
    return most;
  };
  return { feet, y, along, room, covered: roof < at.y + 3 };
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

export function createView(s) {
  return snap({ pitch: rad(T.camPitch), dist: T.camDist, dragging: false }, s);
}

// jump the view behind the player (start, warp, R)
export function snap(v, s) {
  Object.assign(v, { yaw: s.heading, x: s.x, y: s.y + T.camUp, z: s.z, tilt: 0, fov: T.fovSlow, cut: 0, lift: 0, since: 1e9, idle: 0, pitch: rad(T.camPitch) });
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

export function step(v, s, input, dt, calm = false) {
  const busy = input.up || input.down || input.left || input.right || input.jump || input.jumpHeld || v.dragging;
  v.idle = busy ? 0 : v.idle + dt;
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
