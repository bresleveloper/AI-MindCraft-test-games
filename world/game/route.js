// How one chapter leads to the next (architecture.md, sections 3, 5 and 10): which book and world a chapter has, what state
// a page starts from, the save at the end of a chapter and the picture that hides the next page. PLAY's file.
import { story } from './data.js';
import { save } from './save.js';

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
export function addressOf(id, { resume = true, here = globalThis.location.href } = {}) {
  const url = new URL(here);
  for (const key of ['v', 'at', 'go', 'resume']) url.searchParams.delete(key);
  if (id) {
    url.searchParams.set('go', id);
    url.searchParams.set('resume', resume ? '1' : '0');
  }
  return url.href;
}

// the save entry of this moment (game/save.js). `arriving` is only for the page of the next chapter
export const entryOf = (game, more = {}) => ({ ...save.entry(game, more), arriving: null });
// the address says where you are, so that a reload goes on from here. A test's address stays as it was asked for
export function showAddress(begin, id) {
  if (!TESTS.some(key => begin.query?.has(key))) history.replaceState(null, '', addressOf(id));
}

// a chapter is over and the next one is another book: the save entry of this moment (save.entry: its chapter is the one
// that waits, state.pending) is written, and the page of that chapter is loaded. The rules close the memory there
export function turnOver(entry, id) {
  save.write({ ...entry, chapter: id, arriving: id });
  location.assign(addressOf(id));
}

// the picture between two chapters: the title of the next one, on night or on daylight
export function curtain(id, { light = false } = {}) {
  const c = chapterEntry(id), el = document.createElement('div');
  el.dir = 'auto';
  el.style.cssText = 'position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;align-items:center;justify-content:center;'
    + 'gap:.5em;pointer-events:none;opacity:0;transition:opacity 1.2s ease-in;font:600 1.5rem/1.3 Bahnschrift,"Segoe UI",sans-serif;'
    + `letter-spacing:.08em;text-align:center;background:${light ? '#FFF7E6' : '#05070D'};color:${light ? '#4A3310' : '#FFE3AE'}`;
  for (const [tag, text, size] of [['small', c?.when, '.7em'], ['b', c?.title, '1.3em']]) {
    const line = document.createElement(tag);
    line.textContent = text ?? '';
    line.style.fontSize = size;
    el.append(line);
  }
  document.body.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => { el.style.opacity = '1'; }));
  return el;
}
