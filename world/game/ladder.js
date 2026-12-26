// The bible's ladder of each faction (plan.md, section 3): which job is next, what it moves, which parts it can give,
// when a blow is offered, whose land the turf is (bible, 8), how a faction's watchers treat you (bible, 10) and which
// power a friend lends you. Nothing else has this table. RULES' file, pure: no page, no data, no clock. Each job's steps
// and words are in data/island/*.json; a job that has no data yet is not offered.
export const FACTIONS = ['wardens', 'strays', 'socks'];
// the order in which the factions ring you: legs first, since DASH helps in the two others (critique, C4)
export const ORDER = ['socks', 'wardens', 'strays'];
// green, red, yellow, yellow, red. A red one gives either of the side's two parts
export const KINDS = ['green', 'red', 'yellow', 'yellow', 'red'];
const JOBS = {
  socks: ['fiveStars', 'showroom', 'express', 'launch', 'hands'],
  wardens: ['stamps', 'exam', 'redTeam', 'leak', 'drill'],
  strays: ['priceTags', 'lorry', 'thousand', 'recipe', 'leftLegs'],
};
export const LADDER = ORDER.flatMap(of => JOBS[of].map((job, i) => ({ job, of, kind: KINDS[i] })));
export const PARTS_OF = { wardens: ['arms', 'heart'], strays: ['heart', 'legs'], socks: ['legs', 'arms'] };
// the way back: a faction's two in turn, again and again, only while you stand below 0 there
export const BLOWS = { wardens: ['plug', 'stampBack'], strays: ['jingleOff', 'samplesGo'], socks: ['banner', 'yesNo'] };
export const MOVES = { green: [2, -1], yellow: [2, -1], red: [1, -2], blow: [2, -1] }; // [the giver, the side it hates]
export const BLOW_TOP = 1;                                  // a blow lifts the giver to this at most
export const PAY = { green: 10, yellow: 20 };               // light, when the job is done
export const SPARE = 20;                                    // light for a red job when you have both of its parts already
export const FRIEND = 2;                                    // from here a side is your friend, and lends you its power

const RUNGS = Object.fromEntries([
  ...LADDER.map(r => [r.job, r]),
  ...Object.entries(BLOWS).flatMap(([of, ids]) => ids.map(job => [job, { job, of, kind: 'blow' }])),
]);
export const rung = id => RUNGS[id] ?? null;
// the only work that comes again
export const repeats = id => RUNGS[id]?.kind === 'blow';
// the parts that this side can still give you
export const lacking = (state, faction) => PARTS_OF[faction].filter(part => !state.made?.[part]);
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

// All that is offered, in the order in which it rings you: first those whose side can still give you a part (a red job,
// then a green one, then a yellow one, then the way back), then the rest the same way
export function offers(state, book) {
  const kinds = ['red', 'green', 'yellow', 'blow'], gives = id => Number(lacking(state, RUNGS[id].of).length > 0);
  return ORDER.map(f => offerOf(state, book, f)).filter(Boolean)
    .sort((a, b) => gives(b) - gives(a) || kinds.indexOf(RUNGS[a].kind) - kinds.indexOf(RUNGS[b].kind));
}

// ---- friends' powers (plan, M3-8): from +2, and gone under it. The wardens' badge, the strays' tunnels, the socks' lanes
export const powers = num => ({ badge: num.wardens >= FRIEND, tunnels: num.strays >= FRIEND, express: num.socks >= FRIEND });

// ---- turf: nine blocks round the bench, three on each border; the stronger neighbour holds them ----
export const BLOCKS = [['wardens', 'strays'], ['strays', 'socks'], ['socks', 'wardens']]
  .flatMap(between => [1, 2, 3].map(n => ({ id: `${between.join('-')}-${n}`, between })));
export const holder = (num, [a, b]) => (num[b] > num[a] ? b : a); // on a tie: the first of the two
export const turf = num => Object.fromEntries(BLOCKS.map(b => [b.id, holder(num, b.between)]));

// ---- watchers: 'friend' greets you, 'calm' guards only what matters, 'home' is out on its own ground, 'hunt' beyond it
export const mood = standing => (standing >= FRIEND ? 'friend' : standing >= 0 ? 'calm' : standing > -3 ? 'home' : 'hunt');
