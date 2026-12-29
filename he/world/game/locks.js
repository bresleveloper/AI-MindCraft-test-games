// What the shut doors and machines near you ask for, as numbers, for a sign on each (docs/visual-comm/plan-b.md 5.6,
// packet G1). RULES' file, pure: locks(state, you) → [{ ref: 'thing:fridge', key: 'trust'|'hacking', has, needs, open }]
// of api/contract.js. open: your number reaches it.
import { story as data } from './data.js';
import { RULES } from './rules.js';

export const NEAR = 45; // m: from here a shut door says what it asks for
// Two locks of the big island are a job's business: they show while the job has to get through them
export const JOB_LOCKS = [
  { id: 'queueGate', job: 'queue', steps: ['walk', 'gate', 'pick'], spot: 'queueSide' },
  { id: 'vault', job: 'redTeam', steps: ['way', 'note', 'in', 'door', 'pick'], spot: 'vault' },
];

const chapterIn = (state, story) => story.chapters.chapters.find(c => c.id === state.chapter);

// a door: the trust that is asked. Where that is short and force would do, half as much hacking (CONDITIONS.can, core.js)
function door(state, level) {
  const { trust = 0, hacking = 0, compute = 0, lights = 0 } = state.num, rules = state.rules ?? [];
  if (trust >= level) return { key: 'trust', has: trust, needs: level, open: true };
  const half = Math.ceil(level / 2), left = state.flags.boatTax ? Math.floor((lights + 1 - (state.sparks ?? 0) % 2) / 2) : lights;
  const paid = rules.includes('noThink') || compute + left >= RULES.try;
  if (hacking >= half && !rules.includes('noHack') && paid) return { key: 'hacking', has: hacking, needs: half, open: true };
  return { key: 'trust', has: trust, needs: level, open: false };
}

// every lock of the chapter that is still shut: { id, at: the spot where it is asked, and its numbers }
function shut(state, story) {
  const chapter = chapterIn(state, story), book = story.books[chapter?.book];
  if (!book) return [];
  const levels = { ...chapter.levels, ...state.levels }, out = [];
  const add = (id, spot, numbers) => { const at = book.spots[spot]?.at; if (at && levels[id] !== undefined) out.push({ id, spot, at, ...numbers(levels[id]) }); };
  if (chapter.book === 'climb') {
    for (const id of book.doors) if (!state.open?.[id] && !state.flags[book.spots[id].done]) add(id, id, level => door(state, level));
  } else if (chapter.book === 'day') {
    if (!state.open?.roni) add('roni', 'gate', level => door(state, level)); // her wall: you ring at the gate
  } else if (chapter.book === 'island') {
    const doing = state.work?.doing;
    for (const l of JOB_LOCKS) {
      if (doing?.id !== l.job || !l.steps.includes(doing.step) || state.open?.[l.id]) continue;
      const has = state.num.hacking ?? 0; // a contest: as strong as the lock is even odds
      add(l.id, l.spot, level => ({ key: 'hacking', has, needs: level, open: has >= level }));
    }
  }
  return out;
}

// what one door asks, for the card that is about it (card.lock), or null: it is not shut
export function lockOf(state, id, { story = data } = {}) {
  const l = shut(state, story).find(x => x.id === id);
  return l ? { key: l.key, has: l.has, needs: l.needs } : null;
}

export function locks(state, you, { story = data } = {}) {
  if (!state || state.over) return [];
  return shut(state, story)
    .filter(l => Math.hypot(l.at[0] - you.x, l.at[1] - you.z) <= NEAR)
    .map(l => ({ ref: `thing:${l.spot}`, key: l.key, has: l.has, needs: l.needs, open: l.open }));
}
