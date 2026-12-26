// The words of the pieces over the picture: ui.json's `island`, and the names of parts and sides from data.parts and
// data.factions once STORY has them there; until then these. No piece writes a word of its own. SCREEN's file.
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
    met: 'GUESTS MET', quests: 'QUESTS SEEN', works: 'WHAT THE NEXT JOBS MOVE', hint: 'Gold ring: NEXT. Broken lines: you have not been there.',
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
};
// the parts of SAY whose own parts ui.json may change one by one
const DEEP = ['map', 'edge', 'spill', 'stickers', 'radio'];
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
