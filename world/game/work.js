// The jobs, one at a time (architecture.md, section 9). RULES' file, pure: it moves state.work along the steps of a job's
// data (data/island/*.json) and says what is to be done. What a job pays is core.js's; which jobs there are and what they
// move is ladder.js's.
import { LADDER } from './ladder.js';

const stepsOf = (book, id) => book.jobs?.[id]?.steps ?? [];
// the first step from `at` on that holds: a step with `if` is skipped when it does not
const from = (steps, at, holds) => steps.slice(at).find(step => holds(step.if)) ?? null;

// the step that is running, or null
export function stepNow(state, book) {
  const doing = state.work.doing;
  return doing ? stepsOf(book, doing.id).find(step => step.id === doing.step) ?? null : null;
}

// the jobs that may ring you: not done, not running. In the order of the ladder
export const offers = (state, book) => LADDER.map(r => r.job).filter(id => book.jobs?.[id] && !state.work.done[id] && state.work.doing?.id !== id);

// Take a job. One at a time: another one that runs is given back. → whether it started
export function start(state, id, book, holds) {
  const step = from(stepsOf(book, id), 0, holds);
  if (!step || state.work.done[id] || state.work.doing?.id === id) return false;
  state.work.doing = { id, step: step.id, misses: 0, broke: false, shown: false };
  return true;
}

// The running step is done: the next one (its `then`, or the one below that holds). → the next step, or null: the job is done
export function won(state, book, holds) {
  const doing = state.work.doing, steps = stepsOf(book, doing.id), now = stepNow(state, book);
  const next = now?.then ? from(steps, steps.findIndex(s => s.id === now.then), holds) : from(steps, steps.indexOf(now) + 1, holds);
  if (next) Object.assign(doing, { step: next.id, misses: 0, shown: false });
  return next;
}

export function missed(state) {
  if (state.work.doing) state.work.doing.misses++;
  return state;
}

export function drop(state) {
  state.work.doing = null;
  return state;
}
