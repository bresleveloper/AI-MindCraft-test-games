// The activity 'sneak' (architecture.md, section 5). ACTS' file. Get to `to` while nobody sees you move: a watcher that
// has you in its light while you move is sure within a moment; stand still and you are nothing to it. Near the place you
// go quietly (slower; a dash is still a dash). `eyes` says in words who watches:
//   sellers that walk round the thing and look out   · two eyes that look at it in turn, and a clerk who looks up now and then
//   three eyes on the way, one of them turning       · one or two eyes on the way, as in THE EXAM
// A step whose NEXT says SWAP ends at the thing: press Space while nobody looks at it, and it takes a moment.
// Caught: you are back where you began.
import { CARRY, createEyes, gaze, inCone, layout } from './carry.js';
import { SAY, clamp, fill, fxOf, intents, panel, spotOf, walkerOf } from './shared.js';
import { heightAt } from '../world/here.js';

export const FIELDS = { to: 'point|spot', eyes: 'string', time: 'number' };

// slow: m/s within `quiet` m of the place; moves: m/s that they see; grace: s of moving in the light before they are sure;
// calm: s at the start when nobody sees yet; reach: m that counts as there; swap: s it takes; back: m you are put back
export const SNEAK = { slow: 7, quiet: 26, moves: 0.9, grace: 0.3, calm: 1.2, reach: 2.6, swap: 1.1, back: 24 };
const TAU = Math.PI * 2;
const heading = (dx, dz) => Math.atan2(-dx, -dz); // as the walker's: 0 is north
const turnTo = (a, b) => ((b - a + 3 * Math.PI) % TAU) - Math.PI;
const mod = (n, m) => ((n % m) + m) % m;

// looks at `look` from `from` to `until` of every `period` s, else at `away`; turns back over the `warn` s before
function rhythm(look, away, from, until, period, warn = 0.8) {
  return t => {
    const u = mod(t - from, period), long = until - from;
    if (u < long) return { dir: look, state: 'look', sees: u > 0.15 };
    if (u > period - warn) return { dir: away + turnTo(away, look) * ((u - (period - warn)) / warn), state: 'warn', sees: false };
    if (u < long + 0.35) return { dir: look + turnTo(look, away) * ((u - long) / 0.35), state: 'turn', sees: false };
    return { dir: away, state: 'away', sees: false };
  };
}

// who watches, and how: { eyes (for createEyes), range, half, voice }. from, to: [x, z] where you begin and the place
export function watchers(step, from, to) {
  const words = step.eyes ?? '', [tx, tz] = to, back = Math.atan2(from[0] - tx, from[1] - tz);
  const at = (angle, r) => [tx + Math.sin(angle) * r, tz + Math.cos(angle) * r];
  const eye = ([x, z], more) => ({ x, z, y: heightAt(x, z), ...more });
  const longer = step.easier ? CARRY.longer : 0; // Tirza's offer: the warning before a look starts sooner
  if (/circle|sellers/i.test(words) && !/no eyes/i.test(words)) { // three who walk round it and sing: they look out, and now and then one looks in
    const n = Number(/five/i.test(words) ? 5 : 3);
    return {
      range: 17, half: 0.55, voice: 'socks', eyes: Array.from({ length: n }, (_, i) => {
        const start = back - 1.6 + (i * TAU) / n; // one of them is on its way to your side as you begin
        return eye(at(start, 7), {
          bare: true, body: 'npc_sock',
          gaze(t) {
            const a = start + 0.65 * t, out = heading(Math.sin(a), Math.cos(a)), u = mod(t + (i * 9) / n + 2, 9);
            [this.x, this.z] = at(a, 7);
            if (u < 1.3) return { dir: out + Math.PI, state: 'look', sees: u > 0.15 };
            if (u > 8.1 - longer) return { dir: out + Math.PI * ((u - (8.1 - longer)) / (0.9 + longer)), state: 'warn', sees: false };
            return { dir: out, state: 'look', sees: true };
          },
        });
      }),
    };
  }
  if (/two eyes/i.test(words)) { // one at either side, turn and turn about; and a clerk behind the desk
    const eyes = [1, -1].map((side, i) => {
      const [x, z] = at(back + (side * Math.PI) / 2, 10), look = heading(tx - x, tz - z);
      return eye([x, z], { gaze: rhythm(look, look + 2.4 * side, i * 4, i * 4 + 2.3, 8, 0.8 + longer) });
    });
    if (/clerk/i.test(words)) {
      const [x, z] = at(back + Math.PI, 5), look = heading(tx - x, tz - z);
      eyes.push(eye([x, z], { bare: true, body: 'npc_warden', gaze: rhythm(look, look + Math.PI, 14.6, 15.9, 16, 0.9 + longer) }));
    }
    return { range: 14, half: 0.42, voice: 'wardens', eyes };
  }
  const long = Math.hypot(from[0] - tx, from[1] - tz);
  if (/corridor|three/i.test(words)) { // on the way: one down the way, one at the door, one that turns between them
    const part = (share, side) => [tx + (from[0] - tx) * share + Math.cos(back) * side, tz + (from[1] - tz) * share - Math.sin(back) * side];
    const [ax, az] = part(0.7, 8), [bx, bz] = part(0, 7), [cx, cz] = part(0.4, -8);
    const across = heading(part(0.7, 0)[0] - ax, part(0.7, 0)[1] - az), door = heading(tx - bx, tz - bz);
    const one = heading(ax - cx, az - cz), two = heading(bx - cx, bz - cz);
    return {
      range: 15, half: 0.42, voice: 'wardens', eyes: [
        eye([ax, az], { gaze: rhythm(across, across + 2.4, 0, 2, 5, 0.8 + longer) }),
        eye([bx, bz], { gaze: rhythm(door, door - 2.4, 2.5, 4.5, 6, 0.8 + longer) }),
        eye([cx, cz], { gaze: t => ({ dir: one + turnTo(one, two) * (0.5 - 0.5 * Math.cos(t * 0.8)), state: 'look', sees: true }) }),
      ],
    };
  }
  const way = layout({ ...step, from, to: [tx, tz] });
  return { range: 13, half: 0.42, voice: 'wardens', eyes: long < 4 ? [] : way.eyes };
}

export function create(step, ctx) {
  const fx = fxOf(ctx), shown = panel(ctx), goal = spotOf(ctx, step.to), swaps = /swap/i.test(step.english?.next ?? step.next ?? '');
  const marks = [], add = m => (marks.push(m), m);
  add(fx.hoop(goal.x, goal.z, SNEAK.reach, { colour: '#FFB84D', thick: 0.16, dashes: 14 }));
  add(fx.beam({ at: [goal.x, heightAt(goal.x, goal.z), goal.z], height: 16, width: 0.8, colour: '#FFB84D', alpha: 0.25 }));
  let me = null, watch = null, set = null, from = null, state = 'sneak', meter = null, sure = 0, time = 0, swap = 0, after = 0, space = null, armed = false;
  const bodies = [];

  function begin() {
    from = [me.x, me.z];
    if (Math.hypot(from[0] - goal.x, from[1] - goal.z) < 12) { // you stand right by it: the way in starts farther off
      const a = Math.atan2(from[0] - goal.x, from[1] - goal.z) || 0;
      from = [goal.x + Math.sin(a) * SNEAK.back, goal.z + Math.cos(a) * SNEAK.back];
    }
    set = watchers(step, from, [goal.x, goal.z]);
    watch = createEyes(ctx, fx, set.eyes, { range: set.range, half: set.half });
    for (const eye of watch.eyes) {
      const body = eye.body ? ctx.cast?.make?.(eye.body, { at: [eye.x, eye.z] }) : null;
      bodies.push(body);
    }
    meter = add(fx.gauge(me.x, me.z, 1.9, { colour: '#FF4D4D', thick: 0.22 }));
  }
  // would anybody see (x, z) `ahead` s from now? (a look, not the warning before it)
  function seenAt(x, z, ahead = 0) {
    return Boolean(watch) && watch.eyes.some(eye => {
      const e = { ...eye }, t = watch.time + ahead, now = e.gaze ? e.gaze(t) : gaze(e, t);
      return now.sees && inCone(e, now.dir, { x, z }, set.range, set.half);
    });
  }
  function caught() {
    state = 'caught';
    after = 0;
    me.slow = 0;
    fx.burst({ at: [me.x, me.y + 1.2, me.z], n: 36, colour: '#FF4D4D', speed: 4, up: 3, gravity: 6, length: 0.7 });
    fx.ring({ at: [me.x, me.y + 0.2, me.z], size: 6, colour: '#FF4D4D', length: 0.5, thick: 0.3 });
    fx.screen({ shake: 0.09, length: 0.25, freeze: 0.08 });
    ctx.sound?.('caught', { voice: set.voice });
  }
  function press() { // Space at the thing
    if (state === 'sneak' && swaps && !swap && Math.hypot(me.x - goal.x, me.z - goal.z) < SNEAK.reach) {
      swap = 1e-6;
      ctx.sound?.('chip', { step: 4 });
    }
  }

  return {
    press,
    seenAt,
    // s until somebody looks at the thing (at most `most`)
    freeFor(most = 3) {
      for (let t = 0; t < most; t += 0.1) if (seenAt(goal.x, goal.z, t)) return t;
      return most;
    },
    home: () => (from ? { x: from[0], z: from[1], heading: heading(goal.x - from[0], goal.z - from[1]) } : null),
    get target() { return { x: goal.x, z: goal.z }; },
    get watchers() { return watch?.eyes.map(eye => ({ x: eye.x, z: eye.z, ...eye.now })) ?? []; },
    get sure() { return sure; },
    get swapping() { return swap; },
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (state === 'done') return;
      if (!watch) begin();
      time += dt;
      const calm = time < SNEAK.calm;
      const far = Math.hypot(me.x - goal.x, me.z - goal.z);
      me.slow = state === 'sneak' && far < SNEAK.quiet ? SNEAK.slow : 0;
      const seen = watch.update(dt, me, swap ? [me, goal] : [me]);
      const moving = Math.hypot(me.vx, me.vz) > SNEAK.moves || Boolean(me.dash) || swap > 0;
      if (state === 'sneak') {
        sure = !calm && seen.length && moving ? sure + dt / SNEAK.grace : Math.max(0, sure - dt * 1.5);
        meter.set({ x: me.x, z: me.z, share: clamp(sure, 0, 1) });
        const there = far < SNEAK.reach;
        if (there && swaps) { // Space is ours while you stand at it
          space ??= intents(ctx.link, ['jump'], press);
          space.tick();
          if (!armed) { armed = true; ctx.sound?.('spark', { step: 5 }); }
        }
        if (swap) {
          swap += dt;
          if (far > SNEAK.reach + 1) swap = 0;
          if (Math.random() < dt * 12) fx.burst({ at: [goal.x, heightAt(goal.x, goal.z) + 1.3, goal.z], n: 2, colour: '#FFB84D', speed: 1, up: 1.5 });
        }
        if (sure >= 1) caught();
        else if (swap >= SNEAK.swap || (there && !swaps)) {
          state = 'done';
          me.slow = 0;
          fx.ring({ at: [goal.x, heightAt(goal.x, goal.z) + 0.3, goal.z], size: 5, colour: '#8FF5E1', length: 0.6 });
          fx.burst({ at: [goal.x, heightAt(goal.x, goal.z) + 1.2, goal.z], n: 30, colour: '#FFB84D', speed: 3, up: 4 });
          ctx.sound?.('chord');
          ctx.win({ light: 0, seen: false, seconds: time });
        }
      } else if (state === 'caught') {
        after += dt;
        if (after >= 0.7) {
          state = 'done';
          ctx.warp?.({ x: from[0], z: from[1], heading: heading(goal.x - from[0], goal.z - from[1]) });
          ctx.miss('seen');
        }
      }
      watch.eyes.forEach((eye, i) => {
        const body = bodies[i];
        if (!body) return;
        body.place(eye.x, null, eye.z, eye.now.dir);
        body.clip(eye.body === 'npc_sock' ? 'walk' : 'idle', eye.body === 'npc_sock' ? 3.8 : null);
        body.mood(eye.now.state === 'warn' ? 'warn' : eye.now.sees ? 'act' : eye.body === 'npc_sock' ? 'sing' : 'closed');
      });
      if (state === 'sneak') {
        const there = far < SNEAK.reach, at = swaps && there ? (swap ? 'swap' : 'press') : null; // what must be heard now
        shown({ title: SAY.quietly, text: at ? (swap ? SAY.swapping : SAY.press) : SAY.still, time: there ? '' : fill(SAY.metres, { n: Math.round(far) }), ...(at ? { key: at } : {}) });
      }
    },
    on(e) { if (e.type === 'ping') watch?.ping(e); },
    end() {
      state = 'done';
      marks.forEach(m => m.off());
      watch?.off();
      bodies.forEach(b => b?.dispose());
      space?.off();
      if (me) me.slow = 0;
      shown(null);
    },
  };
}

export function simulate(step, skill, rnd) { // how the bots play it
  const won = rnd() < clamp(skill * 0.9, 0.05, 0.97);
  return { won, seconds: won ? 16 + 14 * rnd() : 8 + 10 * rnd(), light: 0, seen: false };
}
