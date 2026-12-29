// How one chapter leads to the next (architecture.md, sections 3, 5 and 10): which book and world a chapter has, what state
// a page starts from, the save at the end of a chapter and the picture that hides the next page. PLAY's file.
//   route.use({ here(), go(address), replace(address), tell(name, model) })
//     what belongs to the page, handed in by main.js (boot.js does not load this module: the story's data comes with it).
//     tell: the link's. With it curtain() tells the state `curtain` and a set draws it
//   route.go(address): for everybody who leaves the page
import { story } from './data.js';
import { save } from './save.js';

let page = { here: () => 'http://localhost/', go() {}, replace() {}, tell: null }; // nothing handed in: nobody goes anywhere
// the picture that a set shows for the next chapter (still(name), api/contract.js): boot.js's STILL says the same
const stillOf = id => ({ island: 'isle', outside: 'out' })[bookOf(id)] ?? (id === 'day' ? 'home' : id);

export const chapterEntry = id => story.chapters.chapters.find(c => c.id === id) ?? null;
export const bookOf = id => chapterEntry(id)?.book ?? id;
export const worldOf = id => ({ island: 'island', outside: 'out' })[bookOf(id)] ?? 'home';
export const TESTS = ['at', 'state', 'part', 'law', 'job', 'step', 'level', 'seed', 'name', 'without']; // as boot.js has them

// which state a page starts from. null: the rules make one for the chapter (an average yesterday). CONTINUE, a reload on
// the way and a chapter reached by playing go on; a door starts its chapter anew, from how you started it before
export function startState(begin, entry) {
  const { chapter } = begin;
  if (begin.state) return begin.state;
  const goOn = begin.resume === true || (begin.resume !== false && entry?.arriving === chapter);
  if (goOn && entry?.state && entry.chapter === chapter) return entry.state;
  return entry?.starts?.[chapter] ? structuredClone(entry.starts[chapter]) : null;
}

// the address of a chapter; resume: true goes on from the save, false starts it anew; no id: the title
export function addressOf(id, { resume = true, here = page.here() } = {}) {
  const url = new URL(here);
  for (const key of ['v', 'at', 'go', 'resume']) url.searchParams.delete(key);
  if (id) {
    url.searchParams.set('go', id);
    url.searchParams.set('resume', resume ? '1' : '0');
  }
  return url.href;
}

export const route = {
  use(handed) { page = { ...page, ...handed }; },
  go(address) { page.go(address); },
};

// the save entry of this moment (game/save.js). `arriving` is only for the page of the next chapter
export const entryOf = (game, more = {}) => ({ ...save.entry(game, more), arriving: null });
// the address says where you are, so that a reload goes on from here. A test's address stays as it was asked for
export function showAddress(begin, id) {
  if (!TESTS.some(key => begin.query?.has(key))) page.replace(addressOf(id));
}

// a chapter is over and the next one is another book: the save entry of this moment (save.entry: its chapter is the one
// that waits, state.pending) is written, and the page of that chapter is loaded. The rules close the memory there
export function turnOver(entry, id) {
  save.write({ ...entry, chapter: id, arriving: id });
  route.go(addressOf(id));
}

// the picture between two chapters: the title of the next one, on night or on daylight. A set draws it (state `curtain`)
export function curtain(id, { light = false } = {}) {
  const c = chapterEntry(id);
  page.tell?.('curtain', { id, title: c?.title ?? '', when: c?.when ?? '', still: stillOf(id), lines: [], light });
}
