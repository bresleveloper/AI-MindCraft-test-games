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
  // the big island's light (bible, 10): a blow, a hit, a port and a loan
  blow: 15,                  // light for a blow, or all you have: two sides must never close the way back
  red: 15,                   // light for a red job, or all you have: what gives you a part costs you
  hit: 10,                   // light that flies out of you when something gets you
  bounty: 5,                 // light more when you catch the thief
  stickers: 3,               // the most stickers on your screen: while one sticks, half of what you pick up is a fee
  jump: 5,                   // light for a jump between ports
  ports: { checkpoint: 'wardens', feed: 'socks', underside: 'strays' }, // the ports on a side's ground: free to its friends, shut to its foes
  loan: 15, loanTrust: 5, loanBelow: 10, // under 10 light a port lends 15, for 5 trust
  // red lights (plan, M3-3; bible, 10): from the morning of this day, how many clear you, and what one costs your trust
  redDay: 2, reds: 3, redTrust: 5,
  // Roni's presents (plan, M4-5), at 10, 20, 30 and 42 guests (data/island/gifts.json sets the flags): guestsTen, one
  // more place in the bag; guestsTwenty, ten more light that you can hold; guestsThirty, the ports are free; guestsAll,
  // a bow tie (out/ draws it)
  pocket: 1, jar: 10,
  // what a side quest leaves behind, where the rules hand it out (plan, M4-2): after WRITE TO TWO OTHERS a bottle with
  // light lies on a beach of the Lag, once a day (at: [x, z]); after SIGNED: M. the forum stones name so many guests
  bottle: { at: [-420, -300], r: 3, light: 5 }, stones: 2,
  // Roni at the Door (plan, M3-6): what an answer does to your trust; where the Long Stair's three landings are, when the
  // data does not say, and how near its line is on one (a band across the whole stair: game/hand.js, away)
  door: { own: 5, explain: 0, deny: -10 }, landings: [[0, -420], [0, -449], [0, -478]], landing: 10,
  // M5: another way on the big island gets dearer each time it is paid for (counted per game), the last price stays
  ways: [15, 20, 25, 30],
  portsOwe: 25,              // owe more than this and no port jumps you (never with 30 guests)
  clean: 10,                 // light for a contest won at the first try: no miss, no other way, no broken limit
  easierAt: 3,               // times CLEARED after which Tirza offers longer warnings, once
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
