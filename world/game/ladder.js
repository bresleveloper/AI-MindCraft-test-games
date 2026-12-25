// The bible's ladder of each faction: which job is next, what it moves, which part it gives, when a blow is offered
// (architecture.md, section 9). RULES' file; only the first part of the big island is in it yet: one red job a faction,
// in any order, each gives the giver one and takes one from the side that the giver hates (critique, C6). The order here
// is the order in which the next one rings: legs first, since DASH helps in the two others (critique, C4).
export const LADDER = [
  { job: 'showroom', of: 'socks', kind: 'red', order: 1, part: 'legs' },
  { job: 'exam', of: 'wardens', kind: 'red', order: 1, part: 'arms' },
  { job: 'lorry', of: 'strays', kind: 'red', order: 1, part: 'heart' },
];
export const FACTIONS = ['wardens', 'strays', 'socks'];
export const rung = id => LADDER.find(r => r.job === id) ?? null;
