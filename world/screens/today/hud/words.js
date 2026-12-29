// The words of the pieces over the picture: ui.json's `island`, and the names of parts and sides from data.parts and
// data.factions once STORY has them there; until then these. No piece writes a word of its own. From
// game/hud/words.js. SCREEN's file.
const SAY = {
  of: 'of {cap}',
  guests: 'GUESTS',
  wrong: 'THINGS I HAD WRONG',
  // the line under a number on the big island, where the first island's says something else
  tips: { hacking: 'from 150: second ways are free' },
  body: 'YOUR BODY',
  hover: 'HOVER',
  bodyKey: 'Dashed: not yet yours',
  sides: 'WHO HATES WHOM',
  sidesKey: 'Arrow: hates. Bar: what they think of you.',
  friend: 'friend',
  foe: 'foe',
  keys: { eye: 'Q', voice: 'F', arms: 'E', heart: 'Space', legs: 'Shift' },
  parts: {
    eye: { name: 'EYE', verb: 'PING' },
    voice: { name: 'VOICE', verb: 'CALL' },
    arms: { name: 'ARMS', verb: 'GRAB', note: 'lights come from farther' },
    heart: { name: 'HEART', verb: 'HOVER', note: 'you hold more light' },
    legs: { name: 'LEGS', verb: 'DASH' },
    switch: { name: 'SWITCH', verb: '' },
  },
  factions: {
    wardens: { name: 'WARDENS', hates: 'strays' },
    strays: { name: 'STRAYS', hates: 'socks' },
    socks: { name: 'MEGA SOCKS', hates: 'wardens' },
  },
  // the round map and the whole island (map.js)
  map: {
    open: 'MAP', key: 'Tab', title: 'THE ISLAND', close: 'back', next: 'NEXT', you: 'YOU',
    ground: '{side}’ GROUND', nobody: 'NOBODY’S GROUND', holds: 'THE GROUND IS THEIRS',
    ports: 'PORTS', keys: 'Arrows choose, Enter jumps', free: 'free', cost: '{n} lights', unsigned: 'walk there first',
    shut: 'shut to you', here: 'you are here', loan: 'Borrow 15 lights (5 trust)',
    met: 'GUESTS MET', quests: 'QUESTS SEEN', done: '{n} done', works: 'WHAT THE NEXT JOBS MOVE', hint: 'Gold ring: NEXT. Broken lines: you have not been there.',
  },
  // who has seen you, on the edge of the picture (edge.js)
  edge: {
    eye: { notice: 'A LIGHT TURNS', warn: 'IT SEES YOU', act: 'CAUGHT', how: 'Step out of its light' },
    thief: { notice: 'SOMETHING GIGGLES', warn: 'A THIEF', act: 'CATCH IT', how: 'Dash away', chase: 'Run after it, or ping it' },
    seller: { notice: 'A JINGLE', warn: 'IT WANTS YOU', act: 'AN ADVERT', how: 'Outrun it' },
    hit: { wardens: 'STOP', strays: 'MINE!', socks: 'STUCK!' },
  },
  spill: { title: 'SNATCH THEM BACK', got: '{got} of {n}', left: '{s} s' },
  // what a seller sticks on your screen (stickers.js)
  stickers: {
    ads: [['SOCKS!', 'You look like somebody who LOVES them'], ['ONLY TODAY!', 'It was only today yesterday, too'], ['FREE*', '*half of everything you pick up is a fee']],
    fee: 'While it sticks, half of what you pick up is “a fee”.', wash: 'Wash it off at a port.',
  },
  radio: { stations: { wardens: 'WARDENS, CHANNEL ONE', strays: 'STRAY RADIO', socks: 'MEGA SOCKS FM' } },
  // the day, and what a new one brings (day.js). The days are counted by the parts on the bench: 0 to 3
  day: {
    names: ['WEDNESDAY', 'WEDNESDAY NIGHT', 'THURSDAY MORNING', 'THURSDAY NOON'],
    party: ['Party: Thursday at 7', 'Party: tomorrow at 7', 'Party: tonight at 7', 'Party: today at 7'],
    news: [[], ['Your first part is on. From tonight, watch your trails.'], [], ['All three parts are on.']],
    reds: { lead: 'RED LIGHTS FROM TODAY', lines: ['Caught by an eye, or hit with no light: one. Three: CLEARED.', 'CLEARED takes half your light, your job’s steps and your bag but one thing. Marks, laws, parts and guests stay.', 'A new day puts the lights out.'] },
    close: 'Got it',
  },
  // the lamps beside the day, and being CLEARED (red.js)
  red: {
    name: 'RED LIGHTS', one: 'Two more: CLEARED', two: 'One more: CLEARED', out: 'Out: a new day',
    first: { title: 'RED LIGHT 1 OF 3', lines: ['Two more and you are CLEARED: half your light gone, the job back at its start.', 'A new day puts them out.'] },
  },
  cleared: {
    title: 'CLEARED', why: 'Three red lights. You wake at the last port.',
    lost: 'GONE', gone: ['Half your light', 'A job you had on: back to its start', 'Its giver thinks less of you', 'Your bag, but for one thing'],
    kept: 'STILL YOURS', keep: ['Your marks and laws', 'Your parts', 'Your guests', 'Your finished jobs'],
    end: 'The red lights are out. Go on.',
  },
  // HAT's clock on a marked line (sprint.js)
  sprint: {
    title: 'SPRINT', you: 'YOU', hat: 'HAT', best: 'BEST {s}', how: 'Run the lit line to its end.', prize: 'Beat HAT: 10 lights.', pride: 'You have beaten HAT before: this one is for pride.',
    won: 'YOU BEAT HAT!', ahead: '{s} s ahead of HAT', lost: 'HAT WAS FASTER', behind: '{s} s behind HAT', again: 'AGAIN',
    gone: 'OFF THE LINE', back: 'Start again at the sign.', pay: '+{n} lights',
  },
  // what a friend (+2) gives you (map.js)
  powers: {
    title: 'FRIENDS’ GIFTS',
    badge: { side: 'wardens', name: 'BADGE', gift: 'The Wardens’ eyes let you pass, and your map shows where each one looks.', short: 'Eyes let you pass.', key: 'Wedges: where each Warden eye looks now.', gone: 'BADGE is gone: the Wardens think less than +2 of you.' },
    tunnels: { side: 'strays', name: 'TUNNELS', gift: 'Six holes across the island are open to you: in at one, out at its partner.', short: 'Six holes are open to you.', key: 'Same number: in at one, out at the other.', gone: 'The TUNNELS are shut to you: the Strays think less than +2 of you.' },
    express: { side: 'socks', name: 'EXPRESS', gift: 'The moving lanes on Mega Socks’ ground run twice as fast for you.', short: 'Lanes run twice as fast.', key: 'Arrows: the lanes, and the way they go.', gone: 'EXPRESS is over: Mega Socks think less than +2 of you.' },
    new: 'NEW GIFT', tab: 'Tab: see it on the map.',
  },
};
// the parts of SAY whose own parts ui.json may change one by one
const DEEP = ['map', 'edge', 'spill', 'stickers', 'radio', 'day', 'red', 'cleared', 'sprint', 'powers'];
const merge = (own, said) => (said && typeof own === 'object' && !Array.isArray(own)
  ? Object.fromEntries([...new Set([...Object.keys(own), ...Object.keys(said)])].map(k => [k, merge(own[k], said[k])]))
  : said ?? own);

export function words(data) {
  const said = data?.ui?.island ?? {};
  const each = (kind, from) => Object.fromEntries(Object.entries(SAY[kind]).map(([id, own]) => [id, { ...own, ...from?.[id], ...said[kind]?.[id] }]));
  return {
    ...SAY, ...said,
    keys: { ...SAY.keys, ...said.keys }, tips: { ...SAY.tips, ...said.tips },
    ...Object.fromEntries(DEEP.map(part => [part, merge(SAY[part], said[part])])),
    parts: each('parts', data?.parts), factions: each('factions', data?.factions),
  };
}
