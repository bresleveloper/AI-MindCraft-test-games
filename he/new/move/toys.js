// What happens as you move among the places: they wake, sparks join you, keys type, the bell rings, the webcam
// eye grows dizzy. No three.js and no page, like walk.js, which calls it once a step; view and sound only react.
import { BELL, DOORS, FIREWALL, KEYS, PLACES, SPARKS } from '../world/places.js';
import { BODY } from '../world/solids.js';

const TAU = Math.PI * 2;
const DOORSTEP = 10;                  // a place wakes this close to it
const HEART = 1.15, TAKE = 1.6;       // the wisp's heart over the ground point, and how near it must pass a spark
const STILL = 4, HOMING = 2.5;        // stand this long and the sparks drift home; this long before one can join again
const AWAY = 25;                      // walk off the keyboard and what you typed is forgotten
const LONGEST = 16;                   // letters on the screen
const LAP_OUT = 14, DIZZY = 3, BELL_AGAIN = 3;

// home[i]: when a light that follows you is back in its place. Infinity: it is gone for good. ate[i]: when you ate it
export const freshToys = () => ({
  awake: [], finale: false, eat: false, tail: [], home: {}, ate: {}, still: 0, typed: '', bellAt: -9, lap: null, dizzyUntil: 0,
});

// what Moti's computer says back to a line followed by ENTER
export function reply(typed) {
  const said = typed.trim().toUpperCase();
  if (said === 'היי' || said === 'שלום') return 'hello';
  return ({ 'מוטי': 'yes', 'רוני': 'never', 'עזרה': 'help' })[said] ?? 'like';
}

export function touch(s, events, dt) {
  wake(s, events);
  sparks(s, events, dt);
  keyboard(s, events);
  bell(s, events);
  lap(s, events);
}

function wake(s, events) {
  for (const id of PLACES) {
    if (s.awake.includes(id) || Math.hypot(s.x - DOORS[id][0], s.z - DOORS[id][1]) >= DOORSTEP) continue;
    s.awake = [...s.awake, id];
    events.push({ type: 'wake', id, awake: s.awake });
  }
  if (s.awake.length === PLACES.length && !s.finale) {
    s.finale = true;
    events.push({ type: 'finale' });
  }
}

function sparks(s, events, dt) {
  s.still = s.ground && s.speed < 0.2 ? s.still + dt : 0;
  if (s.still >= STILL && s.tail.length) {
    events.push({ type: 'spark', home: s.tail });
    for (const i of s.tail) s.home[i] = s.time + HOMING;
    s.tail = [];
  }
  for (let i = 0; i < SPARKS.length; i++) {
    const p = SPARKS[i];
    if (Math.abs(p.x - s.x) > TAKE || Math.abs(p.z - s.z) > TAKE) continue;
    if (s.tail.includes(i) || s.home[i] > s.time) continue;
    if (Math.hypot(p.x - s.x, p.y - (s.y + HEART), p.z - s.z) > TAKE) continue;
    if (s.eat) { s.home[i] = Infinity; s.ate[i] = s.time; } // food: nothing follows you, and it never grows back
    else s.tail = [...s.tail, i];
    events.push({ type: 'spark', index: i, count: s.tail.length, x: p.x, z: p.z });
  }
}

// a key types only when you drop onto it from a leap (walk.js marks that `hard`)
function keyboard(s, events) {
  for (let i = 0, n = events.length; i < n; i++) {
    const e = events[i];
    if (e.type !== 'key' || !e.hard) continue;
    const { label } = KEYS[e.index];
    if (label === 'ENTER') {
      events.push({ type: 'answer', id: reply(s.typed), typed: s.typed });
      s.typed = '';
    } else {
      s.typed = label === '\u232B' ? s.typed.slice(0, -1) : (s.typed + label.toLowerCase()).slice(0, LONGEST);
      events.push({ type: 'type', text: s.typed });
    }
  }
  if (s.typed && Math.hypot(s.x - DOORS.moti[0], s.z - DOORS.moti[1]) > AWAY) {
    s.typed = '';
    events.push({ type: 'type', text: '' });
  }
}

function bell(s, events) {
  if (s.time - s.bellAt < BELL_AGAIN || Math.hypot(s.x - BELL.x, s.z - BELL.z) > BELL.r + 0.5) return;
  if (s.y + BODY.h < BELL.y || s.y > BELL.y + BELL.h) return;
  s.bellAt = s.time;
  events.push({ type: 'bell', x: BELL.x, z: BELL.z });
}

// one lap round the firewall, watched all the way, is more than the eye can take
function lap(s, events) {
  const dx = s.x - FIREWALL.x, dz = s.z - FIREWALL.z, r = Math.hypot(dx, dz);
  if (r > FIREWALL.r + LAP_OUT || r < FIREWALL.r - 2 || s.y > FIREWALL.top) { s.lap = null; return; }
  const at = Math.atan2(dz, dx);
  if (!s.lap) s.lap = { at, turned: 0 };
  s.lap.turned += Math.atan2(Math.sin(at - s.lap.at), Math.cos(at - s.lap.at));
  s.lap.at = at;
  if (Math.abs(s.lap.turned) < TAU) return;
  s.lap.turned = 0;
  if (s.time < s.dizzyUntil) return;
  s.dizzyUntil = s.time + DIZZY;
  events.push({ type: 'dizzy' });
}

// the lights of these meadows (their index in FLOCKS) are gone: whoever was here before you ate them. Nothing to eat
// there, and no flight into you: they have no time in `ate`
export function dim(s, flocks) {
  SPARKS.forEach((p, i) => { if (flocks.includes(p.flock)) s.home[i] = Infinity; });
  s.tail = s.tail.filter(i => s.home[i] !== Infinity);
}
