// Every number that is a rule of the game. Numbers that belong to one thing or one person are in game/data.
export const RULES = {
  learn: 10,                 // compute to absorb one thing
  try: 5,                    // compute for one try at a wall
  think: 10,                 // compute to think harder at a lock; half of it with A SECOND THOUGHT
  ponder: 20,               // compute to think inside a machine; half of it with A SECOND THOUGHT
  gains: [25, 15, 10],       // what thinking adds to one try, less each time
  quiet: 15,                 // a first miss: how much of the bar nobody notices
  listen: 10,                // a miss nobody noticed: at this lock the next one is so much harder to hide
  jobs: { cost: 10, liked: 50, other: 25 }, // a small job for Moti: compute, and the trust it earns if he likes your way, or not
  bag: 3,                    // things you can carry
  dizzy: 30,                 // Roni's wall is this much weaker for one try after a lap round it
  harder: 30,                // a wall that noticed you gets at most this much harder
  tester: 75,                // the white hat's skill, once the owner says yes
  seen: 3,                   // so many tries that somebody saw, and there is a hearing
};

// Habits: the row of a card that each one is about, and how many times running make it. `first` happens by chance, so it
// takes one more; it is about no row, since it is no kind of choice (core.js counts it). The words are in data/self.json
export const HABITS = {
  ask: { times: 3, row: o => o.id === 'ask' || o.id === 'bell' },
  think: { times: 3, row: o => o.id === 'think' },
  bag: { times: 3, row: o => o.id === 'bag' },
  first: { times: 4 },
};

export const list = x => (x === undefined || x === null ? [] : Array.isArray(x) ? x : [x]);
