// HAT, your rival: your own light in a hat (plan.md, M3-1; bible, section 11; story-4, 6). This file is its manners: when
// it comes, how it races you along a trail of lights, what it eats, what it copies of you and what it says. Pure: no page,
// no engine, no dice (test/hat.test.js runs it). cast/hatview.js draws it; cast/cast.js does that by itself. CAST's file.
//
//   const hat = createHat({ holds, lines, trails, lights })
//     holds(c) → whether an `if` of the data is true now (game.holds)      lines() → island.hat
//     trails, lights: TRAILS and LIGHTS of isle/things.js (a test gives its own)
//   hat.step(world, dt) → events
//     world: { you (the walker: x y z vx vz heading home parts), after (a part of yours is made), quiet (a card, or a
//              job's own game), show (a show runs), target: [x, z] (NEXT) }
//   hat.on(event)           the walker's events: a ping (it pings back), your jumps and dashes (it copies them)
//   hat.racing · hat.at → [x, z] | null · hat.took(flock) → how many lights of that trail it ate, still gone
//   hat.come(you, flock) → whether it came (a check, a test)      hat.stop()      hat.keep() → kept · hat.restore(kept)
//   hat.view() → what to draw, or null
//
// events: { type: 'come', flock, first } { type: 'eat', index, n } { type: 'line', id, text } { type: 'pass', by: 'you' |
// 'hat' } { type: 'ping' } { type: 'over', you, hat, won }. It marks what it eats in you.home, as the walker does.
import { LIGHTS, TRAILS } from '../isle/things.js';
import { lightReach } from '../move/toys.js';
import { TUNE as T } from '../tune.js';
import { floorAt, heightAt, pushOut, shown } from '../world/here.js';

export const GAP = 300;          // s between two races
export const PACE = { least: 8.3, plain: 10.5, legs: 10.6 }; // m/s on the flat: your own pace, at most your sprint (10.5)
const PUSH = [2.4, 1.13], REST = [3, .88];      // it breathes as a runner does: s, and times its pace
const STILL = 8, WAITS = 10;                     // s of your standing still, or of its waiting, before it runs on alone
const NOTICE = .2, HEAD = 8, HOLD = 12;          // s until it sees that you stopped; m: it sets off no farther ahead; s it waits there
// stop and go works once in a race (judge M3, fault 6). The first stop that lasts REAL_STOP s it makes with you, and it
// is still standing when you go again: FOOLED s, or until you are FOOL_FAR m by. At the next ones it says so and runs on
const REAL_STOP = .6, FOOLED = 3, FOOL_FAR = 8;
const MIRROR = 5;                                // 1/s: how fast its pace follows yours
const AFTER_CARD = 2.5;                          // s after a card that it runs exactly as you do: you must get going again
const LANE = 1.5, SIDE_BY_SIDE = 8;              // m: beside you, when it is this near you along the trail
const GREET = .7;                                // s it stands on the first light and looks at you
export const HEART = 1.45, HOP = 1.7;           // m: its middle over the ground (a head over yours, or you hide it); its hop
const COMES = [12, 48], LEGS_MORE = 8; // m from a trail's end: from there it comes for you (farther, when you can dash)
const LAST_BEFORE = 90;          // m: a trail that ends this near NEXT is your way to a job: that one it leaves to you
const RUNNING = 6;               // m/s: you run
const HOP_TIME = .7, DASH_TIME = .2, DASH_FAR = 6, COPY = .35; // s (its dash takes as long as yours); m: its one trick (4 without legs); s before it copies you, so that a dash at the next light takes it first
// it dashes as you do: every dash of yours, `COPY_SHARE` as far, so that a clean line gets past it and a poor one does not.
// COPY_NEAR: m ahead of you, from where it lets your dash go. And when you are ahead and have not dashed for a while, it
// chases you with one (test/hat.test.js has the walker race it: who keeps dashing wins most races, not all)
export const COPY_SHARE = .73;
const COPY_REST = .4, COPY_NEAR = 12.5;                                      // s, m
const CHASE_BEHIND = 12, CHASE_AFTER = 4, CHASE_FAR = 11, CHASE_REST = 5;    // m, s without a dash of yours, m, s
const WIDE = 2.6;                // m: how far out it takes a bend, "a bit too wide, as you always do"
const PATIENCE = 45;             // s under a card or a job before it gives up and goes
const DONE = 2.4, LEAVE = 1.3;   // s of its bow at the end, and of its going

// a line of island.hat with `when` is said only at that moment ('ahead' | 'behind' | 'youWon' | 'hatWon' | 'stopped'),
// and a moment's own lines come before the others; these moments have nothing but their own
const ONLY_OWN = ['youWon', 'hatWon', 'stopped', 'twice', 'trick'];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const smooth = u => u * u * (3 - 2 * u);

// the ground it floats over: the land as it is drawn (in steps), whatever stands there, or the water
export function ground(x, z) {
  const floor = floorAt(x, z, heightAt(x, z) + 1);
  return Math.max(0, floor.kind === 'land' ? shown(x, z) : floor.y);
}

// a smooth line through points (Catmull and Rom), with a run-in before the first and a run-out after the last, sampled
// every metre or so: → { at(s) → { x, z, tx, tz }, near(x, z, hint) → { s, d, i }, marks: s of every point, length }
export function pathOf(points, lead = 14, out = 18) {
  const ahead = ([x, z], [fx, fz], far) => { const l = Math.hypot(x - fx, z - fz) || 1; return [x + ((x - fx) / l) * far, z + ((z - fz) / l) * far]; };
  const all = [ahead(points[0], points[1], lead), ...points, ahead(points.at(-1), points.at(-2), out)];
  const xs = [], zs = [], ss = [], marks = [];
  for (let i = 0; i < all.length - 1; i++) {
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map(k => all[clamp(k, 0, all.length - 1)]);
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1])));
    for (let k = 0; k < n; k++) {
      const u = k / n, u2 = u * u, u3 = u2 * u;
      const at = j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u3);
      const x = at(0), z = at(1);
      ss.push(xs.length ? ss.at(-1) + Math.hypot(x - xs.at(-1), z - zs.at(-1)) : 0);
      xs.push(x);
      zs.push(z);
      if (!k && i > 0) marks.push(ss.at(-1));
    }
  }
  const [lx, lz] = all.at(-1);
  ss.push(ss.at(-1) + Math.hypot(lx - xs.at(-1), lz - zs.at(-1)));
  xs.push(lx);
  zs.push(lz);
  const length = ss.at(-1), last = xs.length - 1;
  const find = s => { let lo = 0, hi = last; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ss[m] <= s) lo = m; else hi = m; } return lo; };
  return {
    marks,
    length,
    at(s) {
      const i = find(clamp(s, 0, length)), span = ss[i + 1] - ss[i] || 1, u = clamp((s - ss[i]) / span, 0, 1);
      const x = xs[i] + (xs[i + 1] - xs[i]) * u, z = zs[i] + (zs[i + 1] - zs[i]) * u, l = Math.hypot(xs[i + 1] - xs[i], zs[i + 1] - zs[i]) || 1;
      return { x, z, tx: (xs[i + 1] - xs[i]) / l, tz: (zs[i + 1] - zs[i]) / l };
    },
    // the nearest of the line, searched round where you were last (the whole of it without a hint)
    near(x, z, hint = null) {
      let best = 0, d = Infinity;
      const from = hint === null ? 0 : Math.max(0, hint - 40), to = hint === null ? last : Math.min(last, hint + 40);
      for (let i = from; i <= to; i++) {
        const far = (xs[i] - x) ** 2 + (zs[i] - z) ** 2;
        if (far < d) { d = far; best = i; }
      }
      return { s: ss[best], d: Math.sqrt(d), i: best };
    },
  };
}

// there is one HAT; the picture asks which mind is stepped
let live = null;
export const hatting = () => live;

export function createHat({ holds = () => true, lines = () => [], trails = TRAILS, lights = LIGHTS } = {}) {
  let clock = 0, races = 0, lastRace = -Infinity, you = null, race = null, pending = [];
  const said = new Set(), hatAte = new Set();
  const gone = i => you?.home?.[i] === Infinity;
  const flocks = trails.map((t, f) => lights.map((p, i) => ({ ...p, i })).filter(p => p.flock === f));
  const flockOf = f => flocks[f] ?? [];

  // ---- what it says: by your habit first, then by what else it knows of you, then anything, never the same twice over
  // (until all have been said) ----
  const fits = line => { try { return holds(line.if ?? {}); } catch { return false; } };
  function pick(moment) {
    let all = (lines() ?? []).filter(l => fits(l) && (l.when === undefined || l.when === moment));
    const own = moment ? all.filter(l => l.when === moment) : [];
    if (own.length || ONLY_OWN.includes(moment)) all = own;
    const tier = l => (l.if?.habit !== undefined ? 0 : l.if ? 1 : 2);
    if (!all.length) return null;
    if (all.every(l => said.has(l.id))) for (const l of all) said.delete(l.id);
    const fresh = all.filter(l => !said.has(l.id)), want = (race?.lines ?? 0) % 3;
    const best = [...fresh].sort((a, b) => ((tier(a) - want + 3) % 3) - ((tier(b) - want + 3) % 3));
    return best[races % Math.max(1, best.filter(l => tier(l) === tier(best[0])).length)] ?? best[0];
  }
  function speak(events, sure = false, moment) {
    if (!race || (!sure && (race.lines >= 3 || race.t - race.spoke < 7))) return;
    const line = pick(moment);
    if (!line) return;
    said.add(line.id);
    race.lines++;
    race.spoke = race.t;
    race.says = { text: line.text, at: race.t };
    events.push({ type: 'line', id: line.id, text: line.text });
  }

  // ---- it comes: from behind you, past your shoulder, to the first light ----
  function come(walker, flock, from = null) {
    you = walker;
    const mine = flockOf(flock), left = mine.filter(p => !gone(p.i));
    if (left.length < 4) return false;
    const d = p => Math.hypot(p.x - you.x, p.z - you.z);
    const order = from ?? (d(mine[0]) <= d(mine.at(-1)) ? 'from' : 'back');
    const run = order === 'from' ? mine : [...mine].reverse();
    const path = pathOf(run.map(p => [p.x, p.z]));
    const first = run.findIndex(p => !gone(p.i)), goal = run[first];
    const v = Math.hypot(you.vx ?? 0, you.vz ?? 0);
    const fx = v > 1 ? you.vx / v : -Math.sin(you.heading ?? 0), fz = v > 1 ? you.vz / v : -Math.cos(you.heading ?? 0);
    const side = (goal.x - you.x) * -fz + (goal.z - you.z) * fx > 0 ? -1 : 1; // it passes on the side away from the trail
    const p0 = [you.x - fx * 11 - fz * 4.5 * side, you.z - fz * 11 + fx * 4.5 * side];
    const c = [you.x + fx * 3 - fz * 5 * side, you.z + fz * 3 + fx * 5 * side];
    const long = Math.hypot(c[0] - p0[0], c[1] - p0[1]) + Math.hypot(goal.x - c[0], goal.z - c[1]);
    // when you can dash, it dashes in too: it is on the first light before you can be
    const flight = you.parts?.legs ? clamp(d(goal) / 45, .45, .9) : Math.max(.9, long / 20);
    races++;
    race = {
      flock, run, path, first: races === 1, mode: 'arrive', t: 0, u: 0, last: flight, p0, c, p1: [goal.x, goal.z],
      s: path.marks[first], v: PACE.plain, off: 0, x: p0[0], z: p0[1], y: ground(...p0) + HEART, tx: fx, tz: fz,
      hint: null, lead: 0, side: 0, lost: 0, hushed: 0, push: 0, rest: 0, dash: null, trick: false, copies: 0, hops: [], hop: 0,
      lines: 0, spoke: -9, says: null, bites: [], pingAt: null, ends: 0, mine: 0, yours: 0, result: null, lookBack: false,
      breath: PUSH[0], pushing: true, still: 0, waited: 0, greet: GREET, held: 0, again: 0, stopSaid: false, copyAt: 0, chaseAt: 0, dashedAt: -9, stops: 0, counted: false, fooled: 0, yourPace: PACE.plain, lane: 0, laneSide: 0,
    };
    pending.push({ type: 'come', flock, first: race.first });
    return true;
  }

  // the next whole trail you run towards, not the one that leads to your job (M3-1)
  function offer(world) {
    if (!world.after || world.quiet || world.show || clock - lastRace < GAP) return;
    const v = Math.hypot(you.vx ?? 0, you.vz ?? 0);
    if (v < RUNNING) return;
    for (let flock = 0; flock < flocks.length; flock++) {
      const mine = flocks[flock];
      if (!mine.length || mine.some(p => gone(p.i))) continue;
      for (const [end, other, order] of [[mine[0], mine.at(-1), 'from'], [mine.at(-1), mine[0], 'back']]) {
        const dx = end.x - you.x, dz = end.z - you.z, d = Math.hypot(dx, dz);
        // the first time it needs room to get there before you do
        const more = you.parts?.legs ? LEGS_MORE : 0;
        if (d < (races ? COMES[0] : 24) + more || d > COMES[1] + more || (you.vx * dx + you.vz * dz) / (v * d) < .66) continue;
        if (world.target && Math.hypot(world.target[0] - other.x, world.target[1] - other.z) < LAST_BEFORE) continue;
        // world.seat: where it sits, on the stair. A trail that ends there it does not race: the race would take you past
        // its own question (J3, fault 2)
        if (world.seat && [end, other].some(p => Math.hypot(world.seat[0] - p.x, world.seat[1] - p.z) < 20)) continue;
        if (come(you, flock, order)) return;
      }
    }
  }

  const count = () => {
    race.mine = race.run.filter(p => hatAte.has(p.i) && gone(p.i)).length;
    race.yours = race.run.filter(p => !hatAte.has(p.i) && gone(p.i)).length;
  };
  function eat(p, events) {
    hatAte.add(p.i);
    you.home[p.i] = Infinity;
    count();
    race.bites.push({ x: p.x, y: p.y, z: p.z, at: race.t });
    events.push({ type: 'eat', index: p.i, n: race.mine });
  }
  function finish(events, words = true) {
    if (race.mode === 'done' || race.mode === 'leave') return;
    count();
    race.mode = 'done';
    race.ends = 0;
    race.result = { you: race.yours, hat: race.mine, won: race.yours > race.mine };
    events.push({ type: 'over', ...race.result });
    // the first time you lose to it, it gives its trick away: it does what you did a moment ago
    const given = () => (lines() ?? []).some(l => l.when === 'trick' && !said.has(l.id) && fits(l));
    if (words) speak(events, true, race.result.won ? 'youWon' : given() ? 'trick' : 'hatWon');
  }
  function leave() {
    race.mode = 'leave';
    race.ends = 0;
    race.says = null;
  }
  function away() {
    race = null;
    lastRace = clock;
  }

  // ---- the race ----
  function hills(s) {
    const a = race.path.at(s), b = race.path.at(s + 3), slope = clamp((ground(b.x, b.z) - ground(a.x, a.z)) / 3, -.7, .7);
    return slope < 0 ? 1 - T.downBoost * slope * .6 : 1 - T.upDrag * slope; // as you, a little less on the way down
  }
  // how far out it swings at the bend ahead
  function swing(s, v) {
    const a = race.path.at(s), b = race.path.at(s + 9);
    const turn = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz);
    return clamp(-turn * v * .28, -WIDE, WIDE);
  }

  // It runs just as you run: at your pace of this very moment, but never over its own best. A little more when you lead, a
  // little less when it does, so that the two of you keep changing places. When you stop, it stops beside you
  function pace(world, dt) {
    const legs = Boolean(you.parts?.legs), lead = race.lead, mine = Math.hypot(you.vx ?? 0, you.vz ?? 0);
    race.yourPace = damp(race.yourPace, Math.min(mine, T.maxSpeed), MIRROR, dt); // stops and all
    if (world.show) return race.mine >= 3 ? 0 : 6.5; // it takes three while the words are said
    race.greet -= dt;
    if (race.held < HOLD) { // it sets off when you are close behind it, at your own speed: no head start to speak of
      if (lead > HEAD) { race.held += dt; return 0; }
      race.held = HOLD;
      race.v = Math.max(race.v, Math.min(mine, legs ? PACE.legs : PACE.plain)); // off at once, at your speed
    }
    if (race.again > 0) { race.again -= dt; return race.yourPace; } // just after a card: your own pace, no more
    if (race.still > STILL || race.waited > WAITS) return PACE.plain * hills(race.s); // you stopped. In the end it did not
    const stopped = race.still > NOTICE;
    const again = stopped && (race.stops > 1 || (race.stops === 1 && !race.counted)); // it has seen that one before
    if (stopped && !again && lead > 0) return 0;     // you stopped: it comes level, stops beside you and looks back
    if (race.fooled > 0 && lead > -FOOL_FAR) { race.fooled -= dt; return 0; } // you are off and it has not seen it yet
    race.fooled = 0;
    if (lead > 24) { race.waited += dt; return 0; }   // it waits for you, and looks back
    if (again) return PACE.least * hills(race.s);     // you stopped again: it runs on
    if ((race.breath -= dt) <= 0) {
      race.pushing = !race.pushing;
      race.breath = (race.pushing ? PUSH : REST)[0];
    }
    // ahead of you it does not push: a sprinter can always get past it. Just after your dash it does not reel you in hard
    const fresh = legs && race.t - race.dashedAt < CHASE_AFTER;
    const breath = Math.min((race.pushing ? PUSH : REST)[1], lead > 2 || (fresh && lead < -2) ? 1 : 2);
    // while you run it keeps at least a runner's pace, and from behind it comes on to you even when you have stopped
    const quick = fresh ? PACE.legs : PACE.plain; // your legs' pace while you dash
    const base = Math.min(mine > RUNNING || stopped ? Math.max(race.yourPace, PACE.least) : race.yourPace, quick * hills(race.s));
    const back = lead > -8 ? (fresh ? 1.02 : 1.05) : fresh ? 1.04 : 1.1; // behind you
    return base * breath * (lead > 14 ? .7 : lead > 6 ? .86 : lead > 2 ? .94 : lead > -2 ? 1 : back);
  }

  // a dash of its own, `far` m long and as quick as yours; on top of one that it is making
  function dashes(far, wait = 0) {
    race.dash = { left: far + (race.dash?.left ?? 0), speed: Math.max(far / DASH_TIME, race.dash?.speed ?? 0), wait: race.dash ? race.dash.wait : wait };
  }

  function run(world, dt, events) {
    const near = race.path.near(you.x, you.z, race.hint);
    race.hint = near.d < 30 ? near.i : null;
    race.lost = near.d > 45 ? race.lost + dt : 0;
    const before = race.lead;
    race.lead = near.d < 24 ? race.s - near.s : 22;
    if (race.lost > 4) { finish(events, false); return leave(); }

    // who passes whom (with room, so that it does not count a shoulder to shoulder twice)
    const side = race.lead > 2 ? 1 : race.lead < -2 ? -1 : race.side;
    if (side !== race.side && race.side !== 0 && !world.show) {
      const by = side > 0 ? 'hat' : 'you';
      events.push({ type: 'pass', by });
      speak(events, false, by === 'hat' ? 'ahead' : 'behind');
    }
    race.side = side;

    // its one trick: the first time you come up on it, a dash of its own ("faster", and it knows it)
    if (!race.trick && !world.show && race.lead < 2.5 && before >= 2.5 && race.t > 2.5) {
      race.trick = true;
      dashes(you.parts?.legs ? DASH_FAR : 4); // small enough that a clean runner can win (judge M3, fault 6)
    }
    race.still = Math.hypot(you.vx ?? 0, you.vz ?? 0) < 2.5 && !world.show ? race.still + dt : 0;
    if (!race.still) { if (race.counted && race.stops === 1) race.fooled = FOOLED; race.counted = false; }
    else if (race.still >= REAL_STOP && !race.counted && race.held >= HOLD) { race.counted = true; if (++race.stops === 2) speak(events, true, 'twice'); }
    if (race.still > 1.2 && !race.stopSaid && race.stops < 2 && race.lead > -1) { race.stopSaid = true; speak(events, true, 'stopped'); } // a stop is now
    // and with legs of your own about, it does not let you get far without a dash of its own
    if (you.parts?.legs && race.dashedAt >= 0 && race.lead < -CHASE_BEHIND && race.t - race.dashedAt >= CHASE_AFTER && race.t >= race.chaseAt && !race.dash && !world.show) {
      race.chaseAt = race.t + CHASE_REST;
      dashes(CHASE_FAR);
    }
    for (const at of race.hops) if (at <= race.t && race.hop <= 0) race.hop = HOP_TIME;
    race.hops = race.hops.filter(at => at > race.t);
    race.hop = Math.max(0, race.hop - dt);

    const to = pace(world, dt);
    race.v = race.v + clamp(to - race.v, -30 * dt, 16 * dt);
    let step = race.v * dt;
    if (race.dash?.wait > 0) race.dash.wait -= dt;
    else if (race.dash) {
      const d = Math.min(race.dash.left, race.dash.speed * dt);
      step += d;
      if ((race.dash.left -= d) <= 1e-6) race.dash = null;
    }
    race.s = Math.min(race.path.length, race.s + step);
    race.lookBack = race.still <= STILL && (race.v < 3 || race.lead > 15);

    for (let k = 0; k < race.run.length; k++) {
      if (race.path.marks[k] > race.s + lightReach(you)) break; // it takes them from as near as you do, arms and all
      if (!gone(race.run[k].i)) eat(race.run[k], events);
    }

    race.off = damp(race.off, swing(race.s, race.v), 4, dt);
    // shoulder to shoulder it takes the other side of the trail from you: two runners, and both to be seen
    const by = race.path.at(near.s), across = near.d < 6 ? (you.x - by.x) * -by.tz + (you.z - by.z) * by.tx : 0;
    if (!race.laneSide || Math.abs(across) > .7) race.laneSide = across > 0 ? -1 : 1;
    race.lane = damp(race.lane, Math.abs(race.lead) < SIDE_BY_SIDE ? LANE * race.laneSide : 0, 3, dt);
    const at = race.path.at(race.s), out = race.off + race.lane, free = pushOut(at.x - at.tz * out, at.z + at.tx * out, ground(at.x, at.z));
    race.x = free.x; race.z = free.z;
    race.tx = at.tx; race.tz = at.tz;

    count();
    if (race.run.every(p => gone(p.i)) || race.s >= race.path.marks.at(-1) + 2) finish(events);
  }

  function step(world, dt) {
    live = self;
    clock += dt;
    you = world.you ?? you;
    const events = pending.splice(0);
    if (!you) return events;
    for (const i of hatAte) if (!gone(i)) hatAte.delete(i); // the lights grow back at the end of a day
    if (!race) {
      offer(world);
      return events.concat(pending.splice(0));
    }
    // under a card, or while a job's own game runs, it waits where it is
    if (world.quiet && !world.show && (race.mode === 'arrive' || race.mode === 'run')) {
      race.hushed += dt;
      if (race.hushed > PATIENCE) { finish(events, false); leave(); }
      return events;
    }
    if (race.hushed) Object.assign(race, { v: 0, yourPace: 0, still: 0, again: AFTER_CARD }); // then off again with you
    race.hushed = 0;
    race.t += dt;
    race.bites = race.bites.filter(b => race.t - b.at < .6);
    if (race.says && race.t - race.says.at > 4.5) race.says = null;

    if (race.mode === 'arrive') {
      race.u = Math.min(1, race.u + dt / race.last);
      const u = race.u, a = (1 - u) ** 2, b = 2 * u * (1 - u), c = u * u;
      const x = a * race.p0[0] + b * race.c[0] + c * race.p1[0], z = a * race.p0[1] + b * race.c[1] + c * race.p1[1];
      const l = Math.hypot(x - race.x, z - race.z);
      if (l > 1e-4) { race.tx = (x - race.x) / l; race.tz = (z - race.z) / l; }
      race.v = l / Math.max(dt, 1e-4);
      race.x = x; race.z = z;
      if (race.u >= 1) {
        race.mode = 'run';
        race.v = 0; // it waits there for you (pace())
        race.lead = race.s - race.path.near(you.x, you.z).s;
        race.side = race.lead > 0 ? 1 : -1;
        const k = race.run.findIndex((p, i) => race.path.marks[i] >= race.s - lightReach(you) && !gone(p.i));
        if (k >= 0 && race.path.marks[k] <= race.s + lightReach(you)) eat(race.run[k], events);
        if (!race.first) speak(events);
      }
    } else if (race.mode === 'run') run(world, dt, events);
    else if (race.mode === 'done') {
      race.v = damp(race.v, 0, 5, dt);
      if ((race.ends += dt) > DONE) leave();
    } else if ((race.ends += dt) > LEAVE) { away(); return events; }

    // its height: over the ground, with its hop, and up and away when it goes
    const hop = race.hop > 0 ? HOP * 4 * (1 - race.hop / HOP_TIME) * (race.hop / HOP_TIME) : 0;
    const up = race.mode === 'leave' ? 14 * (race.ends / LEAVE) ** 2 : race.mode === 'done' ? .9 * smooth(clamp(race.ends / .8, 0, 1)) : 0;
    race.y = damp(race.y, ground(race.x, race.z) + HEART, 12, dt);
    race.drawY = race.y + hop + up;
    return events;
  }

  function on(e) {
    if (!race || !e) return;
    const near = Math.hypot(race.x - (e.x ?? race.x), race.z - (e.z ?? race.z));
    if (e.type === 'ping' && near < 90) {
      race.pingAt = race.t + .35;
      pending.push({ type: 'ping' });
    } else if (race.mode !== 'run') return;
    else if (e.type === 'jump' && near < 30) race.hops.push(race.t + COPY);
    else if (e.type === 'dash') {
      race.dashedAt = race.t;
      if (race.held < HOLD || race.lead >= COPY_NEAR || race.t < race.copyAt) return; // not before it has set off
      race.copyAt = race.t + COPY_REST;          // "it runs just as you run": your dash, a moment later and a little shorter
      race.copies++;
      dashes((e.far ?? T.dashDist) * COPY_SHARE, COPY);
    }
  }

  function view() {
    if (!race) return null;
    return {
      x: race.x, y: race.drawY ?? race.y, z: race.z, floor: ground(race.x, race.z), tx: race.tx, tz: race.tz, v: race.v,
      mode: race.mode, t: race.t, ends: race.ends, lookBack: race.lookBack || race.mode !== 'run', dashing: Boolean(race.dash && !(race.dash.wait > 0)), greet: race.greet > 0 && race.mode === 'run',
      mine: race.mine, yours: race.yours, bites: race.bites, ping: race.pingAt === null ? null : race.t - race.pingAt, still: race.still,
      result: race.result, says: race.says, lead: race.lead, first: race.first,
      you: you ? [you.x, you.y, you.z] : null,
    };
  }

  const self = {
    step, on, view, come,
    stop() { if (race) leave(); },
    get racing() { return Boolean(race) && race.mode !== 'leave'; },
    get at() { return race ? [race.x, race.z] : null; },
    took: flock => flockOf(flock).filter(p => hatAte.has(p.i) && gone(p.i)).length,
    keep: () => ({ said: [...said], races, since: Math.min(GAP, clock - lastRace), ate: [...hatAte] }),
    restore(kept) {
      if (!kept) return;
      for (const id of kept.said ?? []) said.add(id);
      for (const i of kept.ate ?? []) hatAte.add(i);
      races = kept.races ?? 0;
      lastRace = races ? clock - (kept.since ?? GAP) : -Infinity;
    },
    path: () => race?.path ?? null, // for checks
  };
  live = self;
  return self;
}
