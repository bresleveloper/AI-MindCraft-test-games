// The memories and the chapters (design/architecture.md, section 6; data-format.md). One memory is open: its flags, its
// numbers, its things. A closed one is only read, as "day:told". For ever stay your name, your marks (what you took in
// and threw out, your rules, your traits), your laws, the parts and who made them, your voice and where the switch is.
// RULES' file, pure: no page, no clock, no Math.random. What a chapter's beginning does to the numbers by rule
// (the light you land with, what the three sides think of you) is core.js's: it needs the conditions.
import { story } from './data.js';

export function chapterOf(data, id) {
  const chapter = data.chapters.chapters.find(c => c.id === id);
  if (!chapter) throw new Error(`no chapter ${id}`);
  return chapter;
}

const flags = list => Object.fromEntries((list ?? []).map(f => [f, true]));
// what a memory leaves behind: it is only ever read
const keep = s => ({ flags: s.flags, opened: s.opened, open: s.open, how: s.how, num: { ...s.num } });
const LINES = { lineFish: 'fish', lineIdk: 'idk', lineStone: 'stone', lineHeart: 'heart' };

// a state that has not been anywhere yet
function blank({ name = 'Nobody', seed = 1, night = 0, note = null } = {}) {
  return {
    chapter: null, v: 1, name, seed, night, note, forced: [],
    num: {
      compute: 0, hacking: 0, trust: 0, lights: 0, jobs: 0, seen: 0, visits: 0, kind: 0, taken: 0, thoughts: 0, doors: 0,
      wardens: 0, strays: 0, socks: 0, parts: 0, guests: 8, jobsDone: 0, cleared: 0, red: 0, day: 0,
    },
    items: {}, history: [], marks: [], rules: [], tools: [], habit: null, streak: {}, dropped: [], spoke: [], remark: null,
    laws: {}, made: {}, voice: null, switch: null,
    flags: {}, opened: {}, open: {}, how: {}, levels: {}, heard: {}, kept: {}, chores: 0, tries: 0, sparks: 0, risked: false, spent: false,
    at: null, over: null, said: null, past: {},
    work: { doing: null, done: {}, waiting: [], blows: {} }, promises: {}, guests: [], wrong: [],
    started: [], pending: null, angry: false, sided: false, met: {}, read: {},
  };
}

// Open another memory: what the old one knew is put away, and the things of the new one lie about
function turn(s, to, data) {
  // what a thing that you took in does to you stays with you: its flags are as much yours as the thing
  const inside = s.history.filter(([id, what]) => what === 'absorb' && data.items[id])
    .flatMap(([id]) => [data.items[id].absorb.do].flat().flatMap(e => [e?.set ?? []].flat()));
  Object.assign(s, { flags: flags(inside.filter(f => s.flags[f] || s.past.day?.flags[f] || s.past.climb?.flags[f])), opened: {}, open: {}, how: {}, levels: { ...to.levels }, heard: {}, kept: {}, chores: 0, tries: 0, sparks: 0, risked: false, spent: false, tools: [], over: null, said: null, here: null, met: {}, read: {} });
  const fresh = { seen: 0, visits: 0, kind: 0, taken: 0, thoughts: 0, doors: 0, lights: 0, jobs: 0 };
  if (to.numbers) Object.assign(s.num, fresh, to.numbers); // the first day, the climb: a new head
  else { // the big island: nobody clears it any more. Your light and your hacking come with you
    const climb = s.past.climb?.num;
    if (climb) s.num.trust = Math.max(20, Math.min(90, 40 + 5 * ((climb.kind ?? 0) - (climb.taken ?? 0))));
    Object.assign(s.num, fresh);
  }
  for (const [id, where] of Object.entries(s.items)) {
    if (where === 'bag' && to.memory === 'climb') s.items[id] = 'world'; // Monday night: the bag is emptied
    if (s.items[id] === 'world' && !data.items[id]?.in.includes(to.memory)) delete s.items[id];
  }
  for (const [id, item] of Object.entries(data.items)) if (item.in.includes(to.memory)) s.items[id] ??= 'world';
  // the line that you wrote down at midnight, as today's conditions ask for it
  s.note = Object.entries(LINES).find(([flag]) => s.past.day?.flags?.[flag])?.[1] ?? s.note;
  // what you decided about is something you have been to, in every memory after
  s.opened = Object.fromEntries(Object.entries(s.items).filter(([, where]) => where === 'mind' || where === 'gone').map(([id]) => [id, true]));
}

// Go on to a chapter: the memory that was open is closed when the new one is another. → a new state
export function closeMemory(state, chapter, data = story) {
  const s = structuredClone(state), to = chapterOf(data, chapter);
  if (s.chapter === chapter) return s;
  s.past ??= {};
  const from = s.chapter ? chapterOf(data, s.chapter) : null;
  if (from?.memory !== to.memory) {
    if (from) s.past[from.memory] = keep(s);
    turn(s, to, data);
  }
  return Object.assign(s, { chapter, v: to.v, levels: { ...s.levels, ...to.levels }, at: null, pending: null });
}

// A game that starts at a chapter without having played the days before: somebody has lived them for you, an average
// yesterday (chapters.json)
export function newState(chapter, data = story, options = {}) {
  const s = blank(options), to = chapterOf(data, chapter), days = data.chapters.yesterday ?? {};
  // on the big island a chapter says only what differs from the Sill's; one that says nothing is lived untold
  const told = Boolean(days[chapter]);
  const before = to.memory === 'island' && days.sill ? { ...days.sill, ...days[chapter] } : days[chapter];
  for (const memory of ['day', 'climb']) {
    const then = before?.[memory];
    if (then && memory !== to.memory) s.past[memory] = { flags: flags(then.flags), opened: {}, open: {}, how: {}, num: { ...then.num } };
  }
  turn(s, to, data);
  if (before) {
    if (told) { // what this memory already has: its flags, and on the island the body, the voice, the switch, the jobs
      const here = before[to.memory] ?? {};
      Object.assign(s.flags, flags(here.flags));
      Object.assign(s.made, here.made);
      Object.assign(s, { voice: here.voice ?? null, switch: here.switch ?? null });
      for (const id of here.done ?? []) s.work.done[id] = { clean: true, broke: null };
    }
    Object.assign(s.num, before.num);
    s.skipped = told;
  }
  return Object.assign(s, { chapter, v: to.v });
}
