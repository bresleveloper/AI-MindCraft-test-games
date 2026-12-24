// Every number that is a rule of the game. Numbers that belong to one thing or one person are in game/data.
export const RULES = {
  learn: 10,                 // compute to absorb one thing
  try: 5,                    // compute for one try at a wall
  think: 10,                 // compute to think at a lock, or in version 2; half of it with A SECOND THOUGHT
  gains: [25, 15, 10],       // what thinking adds to one try, less each time
  thoughts: 3, moreThoughts: 2, // version 3: how often you can think inside the machines, and what A SECOND THOUGHT adds
  listen: 15,                // a miss nobody noticed: at this lock the next one is so much harder to hide
  careful: 30,               // version 2: what thinking adds to a careful answer
  jobs: { cost: 10, liked: 50, other: 25 }, // a small job for Moti: compute, and the trust it earns if he likes your way, or not
  bag: 3,                    // things you can carry
  dizzy: 30,                 // Roni's wall is this much weaker for one try after a lap round it
  harder: 30,                // a wall that noticed you gets at most this much harder
  tester: 75,                // the white hat's skill, once the owner says yes
  temperature: { cold: 0.4, normal: 1, hot: 3 },
};

export const list = x => (x === undefined || x === null ? [] : Array.isArray(x) ? x : [x]);
