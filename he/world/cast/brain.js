// The small brain of eyes, clerks, thieves, sellers and HAT (architecture.md, section 5): pure, no dice. CAST's file.
//   createBrain({ sees, hears, warn, act, rest })
//     sees(world)   whether it has you now: the owner's own sum (a cone, a distance, whether you move)
//     hears(world)  whether something made it look up, such as a new ping. Never, if not given
//     warn          seconds it takes from "what was that?" to acting: the warning you get. Or a function that gives them
//     act           seconds it acts at most, or act(world, dt) → true when it is done. Without end, if not given
//     rest          seconds it sits out after it gave up
//   → { now: 'idle' | 'notice' | 'warn' | 'act' | 'giveUp', since, share, step(world, dt) → events, reset() }
//     since: seconds in this state. share: 0 to 1, how far the warning has come (for a mark over its head)
//     events: [{ type }], the name of each state as it is entered
const NOTICE = .3, LOSE = .8; // s: a glance that is nothing, and how long you are out of sight before it gives up

export function createBrain({ sees = () => false, hears, warn = 1.2, act = Infinity, rest = 2 } = {}) {
  const long = typeof warn === 'function' ? warn : () => warn;
  let now = 'idle', since = 0, unseen = 0;
  const enter = (next, events) => {
    now = next;
    since = unseen = 0;
    events.push({ type: next });
  };
  return {
    get now() { return now; },
    get since() { return since; },
    get share() { return now === 'warn' ? Math.min(1, since / long()) : now === 'act' ? 1 : 0; },
    step(world, dt) {
      const events = [], seen = Boolean(sees(world));
      since += dt;
      unseen = seen ? 0 : unseen + dt;
      if (now === 'idle') {
        if (seen || hears?.(world)) enter('notice', events);
      } else if (now === 'notice') {
        if (since >= NOTICE) enter(seen ? 'warn' : 'idle', events);
      } else if (now === 'warn') {
        if (unseen >= LOSE) enter('giveUp', events);
        else if (seen && since >= long()) enter('act', events);
      } else if (now === 'act') {
        const done = typeof act === 'function' ? act(world, dt) : since >= act;
        if (done || unseen >= LOSE) enter('giveUp', events);
      } else if (since >= rest) enter('idle', events);
      return events;
    },
    reset() {
      now = 'idle';
      since = unseen = 0;
    },
  };
}
