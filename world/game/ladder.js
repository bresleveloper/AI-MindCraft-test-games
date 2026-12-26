// The bible's ladder of each faction (plan.md, section 3): which job is next, what it moves, which part it gives, when a
// blow is offered, whose land the turf is (bible, 8) and how a faction's watchers treat you (bible, 10). Nothing else has
// this table. RULES' file, pure: no page, no data, no clock. Each job's steps and words are in data/island/*.json; a job
// that has no data yet is not offered.
export const FACTIONS = ['wardens', 'strays', 'socks'];
// the order in which the factions ring you: legs first, since DASH helps in the two others (critique, C4)
export const ORDER = ['socks', 'wardens', 'strays'];
// green, then red: the red one gives the part
export const LADDER = [
  { job: 'fiveStars', of: 'socks', kind: 'green' }, { job: 'showroom', of: 'socks', kind: 'red', part: 'legs' },
  { job: 'stamps', of: 'wardens', kind: 'green' }, { job: 'exam', of: 'wardens', kind: 'red', part: 'arms' },
  { job: 'priceTags', of: 'strays', kind: 'green' }, { job: 'lorry', of: 'strays', kind: 'red', part: 'heart' },
];
// the way back: a faction's two in turn, again and again, only while you stand below 0 there
export const BLOWS = { wardens: ['plug', 'stampBack'], strays: ['jingleOff', 'samplesGo'], socks: ['banner', 'yesNo'] };
export const MOVES = { green: [2, -1], red: [1, -1], blow: [2, -1] }; // [the giver, the side that the giver hates]
export const BLOW_TOP = 1;                                            // a blow lifts the giver to this at most
export const PAY = { green: 10 };                                     // light, when the job is done

const RUNGS = Object.fromEntries([
  ...LADDER.map(r => [r.job, r]),
  ...Object.entries(BLOWS).flatMap(([of, ids]) => ids.map(job => [job, { job, of, kind: 'blow' }])),
]);
export const rung = id => RUNGS[id] ?? null;
// the only work that comes again
export const repeats = id => RUNGS[id]?.kind === 'blow';
export const partOf = faction => LADDER.find(r => r.of === faction && r.part)?.part ?? null;
const blowsOf = (book, faction) => BLOWS[faction].filter(id => book?.jobs?.[id]);
// a job of the ladder may be taken at all: a blow below 0, the others from 0 up (side quests always). A side that has no
// blow in the data shuts nothing: there would be no way back
export const mayTake = (state, book, id) => !RUNGS[id]
  || (repeats(id) ? state.num[RUNGS[id].of] < 0 : state.num[RUNGS[id].of] >= 0 || !blowsOf(book, RUNGS[id].of).length);
// what a job would move for the giver: a blow lifts to BLOW_TOP at most
export const lift = (state, job) => {
  const [up] = MOVES[job.kind] ?? MOVES.red;
  return job.kind === 'blow' ? Math.max(0, Math.min(up, BLOW_TOP - state.num[job.of])) : up;
};

// The job that a faction offers now, or null: below 0 a blow; else its first rung that is not done. A running one is not
// offered again. book: the jobs that there are (data)
export function offerOf(state, book, faction) {
  if (!book?.jobs) return null;
  const blows = blowsOf(book, faction);
  const id = state.num[faction] < 0 && blows.length
    ? blows[(state.work.blows?.[faction] ?? 0) % blows.length]
    : LADDER.find(r => r.of === faction && book.jobs[r.job] && !state.work.done[r.job])?.job ?? null;
  return id && state.work.doing?.id !== id ? id : null;
}

// All that is offered, in the order in which it rings you: first for the parts that you lack (a red job, then a green one,
// then the way back), then the rest the same way
export function offers(state, book) {
  const kinds = ['red', 'green', 'blow'];
  return ORDER.map(f => offerOf(state, book, f)).filter(Boolean).sort((a, b) => {
    const lacks = id => Number(!state.made?.[partOf(RUNGS[id].of)]);
    return lacks(b) - lacks(a) || kinds.indexOf(RUNGS[a].kind) - kinds.indexOf(RUNGS[b].kind);
  });
}

// ---- turf: nine blocks round the bench, three on each border; the stronger neighbour holds them ----
export const BLOCKS = [['wardens', 'strays'], ['strays', 'socks'], ['socks', 'wardens']]
  .flatMap(between => [1, 2, 3].map(n => ({ id: `${between.join('-')}-${n}`, between })));
export const holder = (num, [a, b]) => (num[b] > num[a] ? b : a); // on a tie: the first of the two
export const turf = num => Object.fromEntries(BLOCKS.map(b => [b.id, holder(num, b.between)]));

// ---- watchers: 'friend' greets you, 'calm' guards only what matters, 'home' is out on its own ground, 'hunt' beyond it
export const mood = standing => (standing >= 2 ? 'friend' : standing >= 0 ? 'calm' : standing > -3 ? 'home' : 'hunt');
