// THE CONTRACT between the game and any set of screens, version 1 (docs/visual-comm/plan-b.md, packet A0).
// Whoever builds a set needs this file, api/link.js and nothing else of the game.
// A set is made with create(root, link, { dir: 'ltr'|'rtl', calm, store: { get(key), set(key, text) }, words, canvas }) (CREATE). words: the game's
// fixed labels as plain data in the language of the copy, { ui, parts, factions, guests, endings }, each as the game's data files have it (ui is
// ui.json plus people: people.json under the key `people`, as game/data.js joins them; a set names speakers from it). canvas: the element the
// world is drawn on, or null. A set makes its own keys on it, inside create() (createKeys of screens/shared/keys.js), and takes them away in
// end(). The shell makes no keys and no mouse handlers for a set
//
// How to read a shape:  's' text · 'n' number · 'n|Infinity' a number, or Infinity · 'b' true or false · '01' a number from 0 to 1
//   '*' any plain data · 'a|b' one of these words · [x] a list of x · { key: x, 'key?': y } an object, where 'key?' may be missing
//   maybe(x) x or null · either(x, y) one of them

export const API = 1;
export const maybe = shape => ({ maybe: shape });
export const either = (...shapes) => ({ either: shapes });
const obj = Object.getPrototypeOf({});

// What is wrong with a value? → [] or a list of sentences. Keys that the shape does not know are wrong too: that is how a
// typing mistake, or a field somebody added on the quiet, is found
export function wrong(shape, v, at = '') {
  const no = what => [`${at || 'the message'}: ${what}, but it is ${v === null ? 'null' : v === undefined ? 'missing' : Array.isArray(v) ? 'a list' : `${typeof v} ${JSON.stringify(v)?.slice(0, 40)}`}`];
  if (shape === '*') return v === undefined || typeof v === 'function' ? no('must be plain data') : [];
  if (typeof shape === 'string') {
    if (shape === 's') return typeof v === 'string' ? [] : no('must be text');
    if (shape === 'n') return Number.isFinite(v) ? [] : no('must be a number');
    if (shape === 'n|Infinity') return Number.isFinite(v) || v === Infinity ? [] : no('must be a number or Infinity');
    if (shape === '01') return Number.isFinite(v) && v >= 0 && v <= 1 ? [] : no('must be from 0 to 1');
    if (shape === 'b') return typeof v === 'boolean' ? [] : no('must be true or false');
    return shape.split('|').includes(v) ? [] : no(`must be one of ${shape}`);
  }
  if (Array.isArray(shape)) return Array.isArray(v) ? v.flatMap((x, i) => wrong(shape[0], x, `${at}[${i}]`)) : no('must be a list');
  if ('maybe' in shape && Object.keys(shape).length === 1) return v === null ? [] : wrong(shape.maybe, v, at);
  if ('either' in shape && Object.keys(shape).length === 1) return shape.either.some(s => !wrong(s, v, at).length) ? [] : no('fits none of its shapes');
  if (v === null || typeof v !== 'object' || Array.isArray(v) || (Object.getPrototypeOf(v) !== obj && Object.getPrototypeOf(v) !== null)) return no('must be a plain object');
  const out = [], known = new Set();
  for (const key of Object.keys(shape)) {
    const name = key.replace(/\?$/, ''), here = at ? `${at}.${name}` : name;
    known.add(name);
    if (v[name] === undefined) { if (!key.endsWith('?')) out.push(`${here}: is missing`); } else out.push(...wrong(shape[key], v[name], here));
  }
  for (const key of Object.keys(v)) if (!known.has(key) && v[key] !== undefined) out.push(`${at ? `${at}.` : ''}${key}: the contract does not know it`);
  return out;
}

const NUMBER = { key: 'trust|hacking|compute', name: 's', tip: 's', value: 'n', low: 'b', left: maybe('s'), 'hide?': 'b' }; // hide: not yet
const DELTA = { key: 'compute|trust|hacking|wardens|strays|socks', name: 's', by: 'n' };
const SAID = { kind: 'told|speech|slip', text: 's', 'how?': 's' };                    // slip: it slips out before you can stop
const BIG = { value: 'n', name: 's', tip: 's' };                                      // a number of the big island
export const LINES = 'line|aside|heard|told|real';                                    // real: IN REAL AI
export const DOORS = 'day|climb|sill';
export const PAGES = 'back|friday|wednesday|replay|start';                            // where an answer of an end card, or "leave this game", goes
export const CREATE = ['dir', 'calm', 'store', 'words', 'canvas'];                    // what create()'s third argument holds
// Keys belong to the set, so words that come from the game name what a key does, in braces: "Press {up} and off you go."
// The set puts its own key, or the button of a controller, in that place
export const CAPS = ['up', 'down', 'left', 'right', 'jump', 'look', 'open', 'leave', 'goOn', 'mind', 'home', 'ping', 'dash', 'grab', 'call', 'menu', 'log', 'map', 'pick'];

// One answer of a card
export const OPTION = {
  id: 's', key: 's', label: 's', tag: 's',                                            // tag: price or gain, in words
  note: maybe('s'), 'gain?': maybe('s'), first: maybe('s'), why: maybe('s'), open: 'b', // gain: what a thing gives you, on every row
  shut: maybe({ how: 'rule|training|cant|done|poor', text: 's' }),                    // why it cannot be chosen
  say: 'b', stay: 'b',                                                                // say: you say it aloud. stay: the card stays open
  seal: maybe('s'),                                                                   // it binds you for good
  group: maybe('s'), 'head?': maybe('s'), 'level?': 'n',
  mark: maybe({ part: 'bag|mind|rule|tool', i: 'n' }),                                // the circle round you that it would fill
  'page?': PAGES,                                                                     // it opens a page: picking it asks for `page`
};

// ---- STATES: what is true now. Every one of them may also be null: it is not there ----
export const STATES = {
  // before the world, and round it
  title: {
    share: '01', ready: 'b', still: 's',
    doors: [{ id: DOORS, key: 's', name: 's', tag: 's', what: 's', time: 's', played: 'b' }],
    again: maybe({ door: 's', title: 's', when: 's', name: 's', tell: ['s'] }),       // the saved game. door: its chapter, any of them
    endings: maybe([{ id: 's', title: 's', riddle: 's', seen: 'b' }]),
    'heading?': 's',                                                                  // the line over the pictures of the endings
    notes: [{ id: 'broken|noSave|touch', text: 's' }],
  },
  warning: { kind: 'none|software|slow', text: 's', fix: ['s'], still: maybe('s'), anyway: 'b' }, // anyway: "Play anyway" is offered
  failed: { text: 's' },
  curtain: { id: 's', title: 's', when: 's', still: 's', lines: ['s'], light: 'b' },  // between two chapters
  settings: { chapter: 's', world: 'home|sea|isle|out', name: 's', muted: 'b', music: '01', sounds: '01', saves: 'b', calm: 'b', seasoned: 'b' }, // seasoned: an ending has been seen
  // the first minutes, and every key that is new
  ask: { why: 'start|rename', kept: 's' },                                            // the name is asked
  lesson: { id: 's', intent: 's', say: 's', go: 's', by: 'other|echo|nobody', shown: 'b', done: 'b' }, // shown: it is being acted out now
  first: { phase: 'lessons|race|over', ahead: 'n', won: maybe('b') },                 // ahead: metres; under 0 you lead
  // while you walk
  hud: {
    numbers: [NUMBER], parts: { mind: 'n', bag: 'n', tools: 'n', rules: 'n' }, traits: [{ text: 's', rule: 'b' }],
    job: either('s', maybe({ id: 's', title: 's', text: 's', misses: 'n', other: maybe({ cost: 'n', text: 's' }) })),
    // no id: the line of an activity, not a place of the story. far: m to it, null: not measured. follow: say "follow the beam" after it
    next: maybe({ 'id?': 's', text: 's', 'short?': 's', 'lights?': 'b', 'also?': maybe('s'), 'far?': maybe('n'), 'follow?': 'b' }),
    'target?': maybe(['n']), 'tint?': maybe('s'), 'help?': maybe('s'), signs: { moti: ['s'], tower: ['s'] }, ads: 'b',
    wrong: [{ id: 's', was: 's', is: 's' }],                                          // things you had wrong
    // the big island
    'light?': { ...BIG, cap: maybe('n'), low: 'b', 'owe?': { n: 'n', text: 's' } }, 'trust?': BIG, 'hacking?': BIG, 'goal?': 's',
    'guests?': maybe({ n: 'n', of: 'n' }), 'standing?': maybe({ wardens: 'n', strays: 'n', socks: 'n' }), 'red?': maybe({ n: 'n', of: 'n' }),
    'day?': 'n', 'map?': 'b', 'stickers?': 'n', 'powers?': { badge: 'b', tunnels: 'b', express: 'b' }, 'body?': maybe('*'), 'turf?': '*', 'ports?': ['*'], 'asks?': maybe('*'),
  },
  goal: { id: 's', sign: 's', go: 's', text: 's', also: maybe('s'), at: maybe(['n']), path: [['n']], lights: 'b', left: maybe('n'), 'lap?': 'n' }, // the ONE goal. sign: at most 3 words. go: at most 7. path: its first 15 m, on ground you can walk. left: 0..1 of its time. lap: 0..1 of the lap she asked for, then `at` is ahead of you round her wall: no ring, no beam
  locks: [{ ref: 's', key: 'trust|hacking', has: 'n', needs: 'n', open: 'b' }],       // shut doors and machines near you, for a sign on them
  near: { ref: 's', name: 's', opens: 'talk|look', 'poor?': 'b' },                    // what `open` would open here. poor: every row behind it is shut for want of compute
  ring: { who: 's', 'ref?': 's' },                                                    // a telephone rings. who calls; ref: it in the picture
  can: ['s'],                                                                         // the caps (CAPS) that do something now
  // from: a ref, or null: nobody in the picture. why: what it says of real AI, shown under the line
  // tale: of what was before you came: any other line takes its place, and a set may hide it while much else is up
  line: { id: 'n', who: maybe('s'), name: 's', tint: 's', text: 's', talk: [SAID], kind: LINES, from: maybe('s'), chips: [DELTA], secs: 'n', loud: 'b', 'why?': 's', 'tale?': 'b' },
  log: [{ who: maybe('s'), name: 's', tint: 's', text: 's', 'talk?': [SAID], kind: 's' }],             // the last 30, the newest last
  film: { id: 's', beat: 's', goOn: 'b', hint: maybe('s') },                          // goOn: it can be hurried
  // YOUR JOB, while an activity runs. time: s left, or words that are shown as they are ("12 m", "Corks 1 of 3", "0:45")
  // act: an activity's own panel (not Dusty's, not the candle's). key: its line must be heard now, and names its words
  job: { title: 's', text: 's', time: maybe(either('n', 's')), 'low?': 'b', 'count?': maybe({ n: 'n', of: 'n' }), 'act?': 'b', 'key?': 's' },
  // marks: who and what stands on the first island's map. name: at most four have one. lock: a door and its state. errand: somebody waits
  // eyes: where each Warden eye and clerk of the atlas looks now (BADGE draws its wedge there; without it the wedge stands as built)
  map: { all: 'b', 'marks?': [{ id: 's', at: ['n'], name: maybe('s'), tint: 's', lock: maybe('shut|ask|hack|over') }], 'eyes?': [{ id: 's', x: 'n', z: 'n', yaw: 'n' }], 'errand?': 'b', 'target?': '*', 'next?': '*', 'turf?': '*', 'light?': '*', 'lights?': '*', 'ports?': '*', 'met?': '*', 'guests?': '*', 'quests?': '*', 'asks?': '*', 'powers?': '*' },
  body: { eye: '*', voice: '*', arms: '*', heart: '*', legs: '*', switch: '*', works: ['s'], ready: { legs: '01' } },
  // today's game (game/gangs.js) sends no id and no kind: a side has one kind of watcher, so `who` says which
  watch: [{ 'id?': 's', at: ['n'], who: 's', 'kind?': 'eye|thief|seller', state: 'calm|notice|warn|act', share: '01' }],
  spill: { n: 'n', left: 'n', time: 'n' },                                            // lights knocked out of you
  stickers: 'n',
  sprint: { state: 'run|won|lost|again|gone', 't?': 'n', hat: 'n', 'best?': maybe('n'), 'pay?': maybe('n') }, // t: your time. A run given up has none
  rule: 's',                                                                          // of HAT's race, while it is on
  dark: { why: 'drill|blackout|night|sleep|sun|wake', to: '01', secs: 'n', white: 'b' },
  // cards
  card: { // talk: the words of body again, split into what is said and what is told: a set shows one of the two
    kind: 's', id: 's', who: 's', sub: 's', tint: 's', calls: maybe('s'), voice: maybe('s'), picture: maybe('s'), title: 's', meta: ['s'],
    first: maybe('s'), said: maybe('*'), you: maybe({ how: 'said|did', text: 's' }), body: ['s'], talk: [SAID], deltas: [DELTA],
    mint: maybe('s'), 'note?': maybe('s'), why: maybe('s'),
    duel: maybe({ rows: [{ id: 'win|unseen|seen|hold', name: 's', p: 'n', text: 's', tone: 'good|dull|bad' }], you: { label: 's', n: 'n' }, them: { label: 's', n: 'n' } }), // hold: a polite try
    self: maybe('*'), end: maybe('*'), options: [OPTION], habit: maybe('s'), habitSays: maybe('s'), leave: maybe('s'), legend: maybe('s'), poor: maybe('s'), lights: maybe('*'),
    // added when it is told
    'about?': maybe('s'),                                                             // a ref: who or what it is about
    'ready?': 'b', 'thinking?': 'b',                                                  // ready: presses count from now on
    'lead?': maybe({ who: maybe('s'), lines: ['s'], 'deltas?': [DELTA] }),            // what was still being said when it opened, and what it changed
    'lock?': maybe({ key: 'trust|hacking', has: 'n', needs: 'n' }),                   // what this door asks for, as numbers
  },
  // kind 'contest': a try at a wall, its bar is the card's duel. 'risk': a chance behind one answer, its bar goes under the answer that was pressed
  roll: { kind: 'contest|risk', phase: 'run|beat|verdict', luck: 'n', rows: [{ id: 'win|unseen|seen|slip|hold', p: 'n', name: 's', tone: 's' }], id: maybe('s'), name: maybe('s'), text: maybe('s'), secs: 'n' },
  over: { id: 's', title: 's' },
  // three places with a page of their own
  // p: how far down the belt the paper is, 0 to 1; below 0: no paper on it. most: the mistakes you may make, Infinity on a belt that cannot stop.
  // yes is at your left (the intent move with x < 0) and no at your right
  desk: { paper: 's', n: 'n', of: 'n', yes: 's', no: 's', closed: 'b', holds: 'n', left: 'n', wrong: 'n', most: 'n|Infinity', streak: 'n', p: 'n', holding: 'b', why: maybe('s') },
  // key: which line `say` is, by its name in the game's words (acts/shared.js SAY), for a set that says it shorter
  boat: { 'key?': 's', say: 's', 'bad?': 'b', input: { left: 'b', right: 'b', lean: 'b', letGo: 'b' }, knots: 'n', fast: '01', time: 'n' }, // bad left out: all is well
  out: {
    cue: maybe('s'), eye: [{ ref: 's', label: 's', gold: 'b', 'below?': 'b' }], talkers: [{ ref: 's', ready: 'b', echo: 'b' }], // below: the label under its box
    wrong: maybe({ title: 's', lines: [{ was: 's', is: 's' }], count: 's' }), window: maybe('*'), stayed: 'b',
  },
};
export const LIVE = ['desk', 'boat'];                                                 // told in every frame; all others only when they change

// ---- MOMENTS: it happened, once. A set that comes later never hears of it ----
export const MOMENTS = {
  place: { id: 's', name: 's', sub: maybe('s') },                                     // you came to a place
  touch: { id: 's', text: 's' },                                                      // the world stops you
  banner: { title: 's', lead: maybe('s'), lines: ['s'], tone: maybe('s'), key: maybe('s'), chips: [DELTA], secs: 'n', close: maybe('s') },
  radio: { who: 's', 'name?': 's', text: 's', 'station?': maybe('s') },               // today's game says who and text: a set names the station
  hit: { who: 's', at: maybe(['n']) },
  cleared: { port: 's' },
  trait: { ref: 's', text: 's', tint: 's' },                                          // a circle round you has been filled
  did: { who: 'you|other', what: 'jump|ping|dash|grab|call|light|move' },
  cannot: { what: 's', text: 's' },
  stamp: { said: 'yes|no', right: 'b', fell: 'b' },                                   // the desk: this paper is done
  refused: { text: 's' },                                                             // the desk: this drawer is closed
  sample: '*',                                                                        // a card, to be drawn once unseen
};

// ---- INTENTS: what the player wants. The game takes it or not ----
export const INTENTS = {
  hello: { set: 's', api: 'n', teach: 'b', hear: ['s'] },                             // the set is ready. hear: these kinds of card are told while you walk. Kept until taken
  start: { door: 's', resume: 'b' },                                                  // resume false: one of DOORS. true: the saved game's (title.again.door)
  typing: { text: 's' }, name: { text: 's' }, rename: null,
  move: { x: 'n', y: 'n', 'both?': 'b' },                                             // -1 to 1: right is +x, forward is +y. Walking, the helm, the desk
                                                                                      // both: forward and back are held together (y is 0 then): the sail counts each
  jump: { down: 'b' },
  press: { what: 'ping|dash|grab|call' },
  look: { dx: 'n', dy: 'n', held: 'b' }, zoom: { by: 'n' },
  // by 'key': a number or Enter. Only such a press waits until the card has been seen and the keys have rested. Left out: a click.
  // A set sends every number and Enter press, also in a card's first 250 ms: the teller is what refuses the early ones
  open: null, pick: { id: 's', 'by?': 'key|click' }, leave: null, goOn: null, mind: null, home: null,
  point: { id: maybe('s') },                                                          // the answer pointed at, not chosen: its circle lights up
  port: { id: 's' }, loan: null, giveBack: null,
  page: { to: PAGES },
  levels: { 'music?': '01', 'sounds?': '01' }, mute: null,
  pause: { on: 'b', why: 'menu|log|map' },
  frame: { x: '01', y: '01', far: 'n', 'metres?': 'n', secs: 'n', 'hush?': 'b' },     // where on the glass you stand; far: times the usual distance, or `metres`. hush: names off
  cover: { boxes: [['n']], names: 'all|one|none' },                                   // the names in the world step out from under these. each box: [x, y, w, h] in CSS px
  warning: { go: 'b' },
};

// ---- SERVICES: what a screen may ask at any time ----
//   where(ref) → { x, y, r, ahead, out, angle, metres, w?, h? } or null: not here. x, y, r in CSS px from the top left. ahead: false behind
//       the camera. out: not in the picture. angle: in radians from the middle of the glass towards it, 0 to the right, clockwise, true also
//       when it is behind you. metres: over the ground. ref: 'you' 'you:heart' 'you:mind:2' 'you:rule:0' 'you:tool' 'you:bag' 'other' 'goal'
//       'card' (what the open card is about) 'thing:fridge' 'person:moti' 'guest:dusty' 'eye:3', or a point [x, y, z]
//   you() → { x, y, z, yaw, heading, speed, air, water }
//   mark(id, spec) puts something on the ground of the world, null takes it away. 'goal': { path: [[x, z]], ring: [x, z, r], beam, faint,
//       left, free, high }: left 0..1 is what is left of a job's time, the ring empties with it; free and high: m of bare way before
//       the ring, and of the ring off the ground. 'slab:up' and so on: { at: [x, z], yaw, size: [w, d],
//       glyph, tone: 'now|plain|learnt', down }. While a set marks the goal, the game's own beam, ring and trail are off
//   chart(world) → { ready, draw(context, x, z, metres, px, ox, oy), sign(context, place, x, y, size, colour), atlas }: the island's map, painted
//       into your canvas: the part that is `metres` each way round x, z, in a square of px. atlas: what never moves, as plain data:
//       { span: [x, z, r], places: [{ id, name, at, tint, wide }], meadows: [at], ports: [{ id, name, at }], blocks: [{ id, … }], eyes, holes, lanes }
//   known(x, z) → 0 to 1: how well you know this ground
//   sound(name, { step, loud }): one of the game's own (SOUNDS in audio.js)        still(name) → the address of a picture
//   time() → s on the game's clock, which stands still while you think
export const SERVICES = ['where', 'you', 'mark', 'chart', 'known', 'sound', 'still', 'time'];
