// The activity 'hold' (architecture.md, section 5; plan.md, M3-2). ACTS' file. Things to keep: cables with their lamps,
// eyes to keep busy. Each has a ring that runs down; be at it and it fills. Keep every ring alive for `time` seconds: the
// clock starts at your first touch, and the rings run a little faster as it goes on. One about to go slips for a moment
// before it is lost: run for it. Arms hold on to the cable you left until you reach the next one (for eyes a voice does
// that); a ping reaches an eye from farther away, and a call reaches it too. One alone (a dial) wanders.
import { SAY, clamp, clockText, fill, fxOf, panel, settle, walkerOf } from './shared.js';
import { heightAt } from '../world/here.js';

// lasts: s a ring lasts, instead of the round of them. friendAt: s into it that the first of `friends` whose `if` holds
// comes and takes one ({ who: a body of the cast, or tirza; n: how many of them; line }); after it the others run `after`
// times as fast (judge M3, fault 1: THE BLACKOUT)
export const FIELDS = { what: 'string', at: 'points', time: 'number', says: 'strings', lasts: 'number', friendAt: 'number', after: 'number', friends: 'list' };
const FRIEND = { npc_warden: '#EAF6FF', zip: '#C9A2FF', sunny: '#FF9F4A', tirza: '#C9A2FF' }; // the light over whoever holds one for you

// near: m; refill: rings a second while you are at it; speed, spare: how long a ring lasts = the round of them at this
// speed (m/s) plus this (s); alone: of a single one; slip: s it slips before it is lost; hurry: the rings run this much
// faster by the end; reach: the most a ping or a call reaches, m
export const HOLD = { near: 3.2, refill: 2.5, speed: 8, spare: 3, each: 3.5, alone: 3.5, slip: 1.6, hurry: 0.25, warn: 0.3, wander: 6, reach: 28 };
const WHITE = '#EAF6FF', MINT = '#8FF5E1', GOLD = '#FFB84D', PINK = '#FF5FA8';

// the shortest closed round of the points (they are few)
export function roundOf(at) {
  if (at.length < 2) return 0;
  let best = Infinity;
  const go = (last, left, so) => {
    if (so >= best) return;
    if (!left.length) { best = Math.min(best, so + Math.hypot(at[last][0] - at[0][0], at[last][1] - at[0][1])); return; }
    for (const i of left) go(i, left.filter(k => k !== i), so + Math.hypot(at[last][0] - at[i][0], at[last][1] - at[i][1]));
  };
  go(0, at.map((_, i) => i).slice(1), 0);
  return best;
}
export const lastsOf = step => (step.at.length > 1 ? Math.max(roundOf(step.at) / HOLD.speed + HOLD.spare, step.at.length * HOLD.each) : HOLD.alone);
// which part gives you a second hand here
export const helper = step => (/eye/i.test(step.what ?? '') ? 'voice' : 'arms');

// Tirza, on one hinge, up the whole hill: a tin with its lid up, and nearly a battery
function tin(ctx, x, z) {
  const b = ctx.kit?.build?.();
  if (!b) return null;
  b.paint('#4B3F7A', '#C9A2FF', { glow: 0.7 }).box(0, 0.45, 0, 1, 0.7, 0.75, { bevel: 0.12 });
  b.paint('#6C5A9E', '#C9A2FF', { glow: 0.9 }).box(0, 1.02, -0.32, 1.05, 0.14, 0.7, { bevel: 0.05 });
  b.paint('#8FF5E1', '#FFFFFF', { glow: 1.5 }).box(0, 0.5, 0.4, 0.45, 0.2, 0.05);
  const mesh = b.done('hold tirza', { cast: false });
  mesh.position.set(x, heightAt(x, z), z);
  return { dispose: () => mesh.dispose() };
}

export function create(step, ctx) {
  const fx = fxOf(ctx), shown = panel(ctx), rnd = ctx.rnd ?? Math.random, marks = [], add = mark => (marks.push(mark), mark);
  const at = step.at.map(([x, z]) => settle(x, z)), total = step.time ?? 30, lasts = step.lasts ?? lastsOf(step), says = step.says ?? [], alone = at.length === 1;
  const friend = (step.friends ?? []).find(f => !f.if || ctx.holds?.(f.if)) ?? null, bodies = [];
  let taken = -1; // the one that the friend holds
  const stations = at.map(([x, z]) => {
    const y = heightAt(x, z);
    return {
      x, z, y, home: [x, z], full: 1, slip: 0, rate: 1, shown: '',
      beam: add(fx.beam({ at: [x, y, z], height: 9, width: 1.1, colour: MINT, alpha: 0.55 })),
      ring: add(fx.gauge(x, z, HOLD.near + 0.5, { colour: MINT, thick: 0.3 })),
      hoop: add(fx.hoop(x, z, HOLD.near, { colour: MINT, thick: 0.08, dashes: 12 })),
    };
  });
  let me = null, armed = false, done = false, time = 0, last = -1, now = -1, hand = -1, said = 0, change = 0;

  const draw = (s, i) => {
    const low = s.full < HOLD.warn, colour = time >= total ? WHITE : s.held ? GOLD : s.slip ? PINK : low ? GOLD : i === hand ? WHITE : MINT;
    const blink = s.slip && Math.floor(s.slip * 8) % 2 ? 0.2 : 1;
    s.ring.set({ x: s.x, z: s.z, share: armed ? clamp(s.full, 0.001, 1) : 1, colour });
    const key = `${colour} ${blink} ${Math.round(time / total * 8)}`;
    if (key !== s.shown) { s.shown = key; s.beam.set({ colour, alpha: (0.4 + 0.45 * (time / total)) * blink }); s.hoop.set({ colour }); }
  };
  stations.forEach(draw);

  // the friend comes: it takes the lower of the two that lie farthest apart, so that the two left are the near pair
  function arrive() {
    const apart = stations.map(s => stations.reduce((sum, t) => sum + Math.hypot(s.x - t.x, s.z - t.z), 0)), most = Math.max(...apart);
    taken = stations.map((_, i) => i).filter(i => apart[i] > most - 1).sort((a, b) => stations[a].full - stations[b].full)[0];
    const s = stations[taken], colour = FRIEND[friend.who] ?? GOLD, n = friend.n ?? 1;
    Object.assign(s, { full: 1, slip: 0, held: true });
    if (last === taken) last = -1;
    add(fx.hoop(s.x, s.z, HOLD.near + 1.4, { colour, thick: 0.22 }));
    add(fx.beam({ at: [s.x, s.y, s.z], height: 16, width: 2.6, colour, alpha: 0.35 }));
    fx.burst({ at: [s.x, s.y + 2, s.z], n: 40, colour, speed: 6, up: 4, gravity: 6, length: 0.9 });
    for (let i = 0; i < n; i++) { // they stand round it, facing it
      const a = (i / n) * Math.PI * 2 + 0.7, r = 1.8 + (i % 2) * 0.7, x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r;
      const body = friend.who === 'tirza' ? tin(ctx, x, z) : ctx.cast?.make?.(friend.who, { at: [x, z], yaw: Math.atan2(x - s.x, z - s.z) });
      if (body) bodies.push(body);
    }
    ctx.sound?.('chord');
    ctx.line(friend.line);
  }

  function touch(i) {
    const s = stations[i];
    armed = true;
    s.slip = 0;
    if (last === i || s.held) return;
    last = i;
    fx.burst({ at: [s.x, s.y + 1.4, s.z], n: 20, colour: MINT, speed: 4, up: 3, gravity: 7, length: 0.5 });
    ctx.sound?.('spark', { step: 4 + i * 2 });
  }
  function miss() {
    done = true;
    ctx.sound?.('dizzy');
    ctx.miss('time');
  }

  return {
    stations,
    get state() { return { armed, time, now, hand }; },
    home: () => { // where you stand to begin: a few paces from the first one, facing it
      const [x, z] = at[0], mid = at.reduce(([a, b], [c, d]) => [a + c / at.length, b + d / at.length], [0, 0]);
      const dx = mid[0] - x, dz = mid[1] - z, long = Math.hypot(dx, dz);
      const [ux, uz] = long > 1 ? [dx / long, dz / long] : [0, 1];
      return { x: x + ux * 6, z: z + uz * 6, heading: Math.atan2(ux, uz) };
    },
    get target() { // NEXT points at the one that needs you most
      let best = 0, least = Infinity;
      stations.forEach((s, i) => {
        const k = s.held ? Infinity : armed ? (i === now || i === hand ? 2 : s.full - (s.slip ? 1 : 0)) : me ? Math.hypot(s.x - me.x, s.z - me.z) : i;
        if (k < least) { least = k; best = i; }
      });
      return { x: stations[best].x, z: stations[best].z };
    },
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (done) return;
      if (alone) { // one alone wanders round its place
        const s = stations[0], a = armed ? time * 0.9 : 0;
        s.x = s.home[0] + Math.sin(a) * HOLD.wander * Math.min(1, time / 4);
        s.z = s.home[1] + Math.sin(a * 2) * HOLD.wander * 0.6 * Math.min(1, time / 4);
        s.beam.move(s.x, s.z, s.y);
        s.hoop.move(s.x, s.z);
      }
      now = -1;
      stations.forEach((s, i) => { if (Math.hypot(me.x - s.x, me.z - s.z) < HOLD.near) now = i; });
      if (now >= 0) touch(now);
      hand = now < 0 && !alone && me.parts?.[helper(step)] ? last : -1; // the second hand stays on the one you left

      if (armed) {
        time += dt;
        if ((change -= dt) <= 0) { // they do not all run down alike: somebody always wobbles
          change = 3;
          for (const s of stations) s.rate = at.length > 3 ? 0.75 + 0.5 * rnd() : 1;
        }
        if (friend && taken < 0 && time >= (step.friendAt ?? total / 2)) arrive();
        const hurry = (1 + HOLD.hurry * (time / total)) * (taken < 0 ? 1 : step.after ?? 1);
        for (let i = 0; i < stations.length; i++) {
          const s = stations[i];
          if (s.held) continue;
          if (i === now) { s.full = Math.min(1, s.full + HOLD.refill * dt); s.slip = 0; continue; }
          if (i === hand) continue;
          if (s.full > 0) {
            const before = s.full;
            s.full = Math.max(0, s.full - (dt * hurry * s.rate) / lasts);
            if (before >= HOLD.warn && s.full < HOLD.warn) ctx.sound?.('chip', { step: i });
            continue;
          }
          if (!s.slip) { ctx.sound?.('whirr'); }
          s.slip += dt;
          if (s.slip > HOLD.slip) { stations.forEach(draw); miss(); return; }
        }
        if (said < says.length && time >= (total * 0.92 * (said + 1)) / says.length) ctx.line(says[said++]);
      }
      stations.forEach(draw);
      if (armed && time >= total) {
        done = true;
        for (const s of stations) fx.ring({ at: [s.x, s.y + 0.3, s.z], size: 9, colour: WHITE, length: 0.9 });
        ctx.sound?.('answer');
        ctx.win({ light: 0, seen: false, seconds: time });
        return;
      }
      const slipping = stations.some(s => s.slip);
      shown({
        title: (step.what ?? SAY.hold).toUpperCase(),
        text: !armed ? SAY.holdStart : slipping ? SAY.holdSlip : taken >= 0 ? SAY.holdFriend : me.parts?.[helper(step)] && !alone ? SAY[helper(step) === 'arms' ? 'holdArms' : 'holdVoice'] : fill(SAY.holdKeep, { n: at.length }),
        time: clockText(total - time),
      });
    },
    on(e) {
      if (done || !armed || (e.type !== 'ping' && e.type !== 'call') || helper(step) !== 'voice') return;
      const reach = Math.min(e.r ?? HOLD.reach, HOLD.reach);
      stations.forEach(s => {
        if (s.full < 1 && Math.hypot(s.x - e.x, s.z - e.z) < reach) {
          s.full = 1; s.slip = 0;
          fx.ring({ at: [s.x, s.y + 0.3, s.z], size: 5, colour: MINT, length: 0.5 });
        }
      });
    },
    end() {
      done = true;
      marks.forEach(mark => mark.off());
      bodies.forEach(body => body.dispose());
      shown(null);
    },
  };
}

export function simulate(step, skill, rnd) { // how the bots play it: a try is won skill times in one
  const won = rnd() < skill, total = step.time ?? 30;
  return { won, seconds: won ? total + roundOf(step.at) / 12 : total * (0.3 + 0.6 * rnd()), light: 0, seen: false };
}
