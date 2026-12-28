// The activity 'hack' (architecture.md, section 5). ACTS' file. The contest card of the step's scene opens; how a try went
// comes back as the walker event { type: 'try', id, came } (game/core.js): 'win' wins; a try nobody noticed is offered
// again by the card itself; 'seen' is a miss. After a miss, or with the card closed, a ring stays at the lock: walk back
// into it for another try. Without the event, a hacking that has grown by ten or more when the cards are gone is a win.
// A try that cannot be paid sends you to a port (NEXT). A waiting lock is a running game to the walker, so no port
// notices you then: walking up to one is told to the rules from here (core.js, `beat`).
import { SAY, fxOf, panel, walkerOf } from './shared.js';
import { PORTS } from '../isle/things.js';

export const FIELDS = { scene: 'string' };
export const HACK = { ring: 1.8, away: 3.2, settle: 0.4, grown: 10, port: 2.5, left: 6 };

// your hacking, asked of the rules as a condition (ctx.holds)
export function hackingOf(ctx) {
  if (!ctx.holds) return 0;
  let lo = 0, hi = 4096;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.holds({ min: { hacking: mid } })) lo = mid; else hi = mid - 1;
  }
  return lo;
}

let seenAt = null; // { step, x, z }: where a try was seen, so that the next one waits for you there

export function create(step, ctx) {
  const fx = fxOf(ctx), shown = panel(ctx);
  let me = null, state = 'open', lock = null, hoop = null, before = 0, since = 0, armed = false, tries = 0, visit = null;
  const short = () => ctx.holds?.({ max: { compute: 4 }, not: { rule: 'noThink' } }); // a try costs 5
  function ports() {
    const by = r => PORTS.find(p => Math.hypot(me.x - p.x, me.z - p.z) < r), p = by(HACK.port);
    if (p && visit !== p.id) { visit = p.id; if (short()) ctx.card?.('port:' + p.id); }
    else if (visit && !by(HACK.left)) visit = null;
  }

  const win = () => {
    if (state === 'done') return;
    state = 'done';
    seenAt = null;
    if (lock) fx.burst({ at: [lock.x, (me?.y ?? 0) + 1, lock.z], n: 40, colour: '#8FF5E1', speed: 4, up: 4 });
    ctx.sound?.('chord');
    ctx.win({ light: 0, seen: false, tries });
  };
  function wait() {
    state = 'wait';
    armed = false;
    hoop ??= fx.hoop(lock.x, lock.z, HACK.ring, { colour: '#FF5FA8', thick: 0.16, dashes: 12 });
  }

  return {
    get state() { return state; },
    // with less the beam is not held at the lock, so that NEXT can point at a port (fault 7)
    get target() { return lock && state === 'wait' && !short() ? { x: lock.x, z: lock.z } : null; },
    home: () => null,
    update(you, dt) {
      me = walkerOf(ctx, you);
      if (state === 'done') return;
      if (!lock) {
        lock = seenAt?.step === step.id ? { x: seenAt.x, z: seenAt.z } : { x: me.x, z: me.z };
        if (seenAt?.step === step.id) { seenAt = null; wait(); }
      }
      if (state === 'open') {
        before = hackingOf(ctx);
        since = 0;
        state = 'asked';
        ctx.card?.(step.scene);
      } else if (state === 'asked') { // we are asked again only when no card is open
        if ((since += dt) < HACK.settle) return;
        if (hackingOf(ctx) - before >= HACK.grown) win(); else wait();
      } else if (state === 'wait') {
        const far = Math.hypot(me.x - lock.x, me.z - lock.z);
        if (far > HACK.away) armed = true;
        if (armed && far < HACK.ring) {
          hoop.off();
          hoop = null;
          state = 'open';
        }
        ports();
      }
      if (state !== 'done') shown(state === 'wait' ? { title: SAY.lock, text: SAY.again, time: '' } : null);
    },
    on(e) {
      if (e.type !== 'try' || state === 'done') return;
      tries++;
      if (e.came === 'win') win();
      else if (e.came === 'seen') {
        seenAt = { step: step.id, x: lock?.x ?? me?.x ?? 0, z: lock?.z ?? me?.z ?? 0 };
        state = 'done';
        ctx.miss('seen');
      }
    },
    end() {
      state = 'done';
      hoop?.off();
      hoop = null;
      shown(null);
    },
  };
}

export function simulate(step, skill, rnd) { // how the bots play it
  const won = rnd() < Math.max(0.05, Math.min(0.97, skill * 0.9));
  return { won, seconds: 6 + 8 * rnd(), light: 0, seen: !won };
}
