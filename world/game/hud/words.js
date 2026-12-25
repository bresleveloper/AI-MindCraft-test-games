// The words of the pieces over the picture: ui.json's `island`, and the names of parts and sides from data.parts and
// data.factions once STORY has them there; until then these. No piece writes a word of its own. SCREEN's file.
const SAY = {
  of: 'of {cap}',
  guests: 'GUESTS',
  wrong: 'THINGS I HAD WRONG',
  // the line under a number on the big island, where the first island's says something else
  tips: { hacking: 'from 150: second ways are free' },
  body: 'YOUR BODY',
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
};

export function words(data) {
  const said = data?.ui?.island ?? {};
  const each = (kind, from) => Object.fromEntries(Object.entries(SAY[kind]).map(([id, own]) => [id, { ...own, ...from?.[id], ...said[kind]?.[id] }]));
  return {
    ...SAY, ...said,
    keys: { ...SAY.keys, ...said.keys }, tips: { ...SAY.tips, ...said.tips },
    parts: each('parts', data?.parts), factions: each('factions', data?.factions),
  };
}
