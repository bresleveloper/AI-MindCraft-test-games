// The jobs, one at a time (architecture.md, section 9). RULES' file, pure: it moves state.work along the steps of a job's
// data (data/island/*.json) and says what is to be done. What a job pays is core.js's; which jobs there are and what they
// move is ladder.js's.
import { offers as ladderOffers, repeats } from './ladder.js';

const stepsOf = (book, id) => book.jobs?.[id]?.steps ?? [];
// the first step from `at` on that holds: a step with `if` is skipped when it does not
const from = (steps, at, holds) => steps.slice(at).find(step => holds(step.if)) ?? null;

// the step that is running, or null
export function stepNow(state, book) {
  const doing = state.work.doing;
  return doing ? stepsOf(book, doing.id).find(step => step.id === doing.step) ?? null : null;
}

// the jobs that may ring you now, in the order in which they ring
export const offers = ladderOffers;

// Take a job. One at a time: another one that runs is given back. → whether it started
export function start(state, id, book, holds) {
  const step = from(stepsOf(book, id), 0, holds);
  if (!step || (state.work.done[id] && !repeats(id)) || state.work.doing?.id === id) return false;
  state.work.doing = { id, step: step.id, misses: 0, broke: false, shown: false };
  return true;
}

// The running step is done: the next one (its `then`, or the one below that holds). → the next step, or null: the job is done
export function won(state, book, holds) {
  const doing = state.work.doing, steps = stepsOf(book, doing.id), now = stepNow(state, book);
  const next = now?.then ? from(steps, steps.findIndex(s => s.id === now.then), holds) : from(steps, steps.indexOf(now) + 1, holds);
  if (next) Object.assign(doing, { step: next.id, misses: 0, slipped: false, shown: false });
  return next;
}

// the running job back at its first step (CLEARED): what you did on it is gone, the job is not
export function restart(state, book, holds) {
  const doing = state.work.doing, step = from(stepsOf(book, doing.id), 0, holds);
  if (step) Object.assign(doing, { step: step.id, misses: 0, slipped: false, broke: false, shown: false });
}

export function missed(state) {
  if (state.work.doing) state.work.doing.misses++;
  return state;
}

export function drop(state) {
  state.work.doing = null;
  return state;
}
