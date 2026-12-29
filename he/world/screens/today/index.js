// TODAY'S SET of screens (docs/visual-comm/plan-b.md, packet A2): what the game looks like, out of the link. Here its
// parts are put together: the title, ui.js (cards, lines, numbers, menu), words.js (the names of places, the name), extras.js
// (notices, hints, the dark) and the keys (screens/shared/keys.js). What the big island, the desk, the boat and the world
// outside add is loaded when its state first comes. Its sheets, ui.css and title.css, are linked here.
//   const set = create(root, link, { dir, calm, store, words, canvas }); // root: #game (api/contract.js)
//   set.frame(t, dt)  set.size(w, h)  set.probe()  set.end()
import { createKeys } from '../shared/keys.js';
import { createExtras } from './extras.js';
import { createTitle } from './title.js';
import { createUi } from './ui.js';
import { createWords } from './words.js';

export const WORLDS = ['home', 'sea', 'isle', 'out'];
const MORE = ['job', 'body', 'watch', 'spill', 'stickers', 'sprint']; // states of which only hud/all.js knows

export function create(root, link, options = {}) {
  const { calm = false, store = null, words = {}, canvas = null } = options;
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let title = null, names = null, ended = false;

  const ui = createUi(root, link, { words, calm, store, titled: () => Boolean(title?.open), hide: on => names?.hide(on) });
  title = createTitle(root, { words: words.ui?.start, calm: calm || still, choose: (door, resume) => link.send('start', { door, resume }) });
  names = createWords(root, link, { words, held: () => ui.busy() });
  const extras = createExtras(root, link, { words, restack: () => ui.restack() });

  // right after the page's own sheet, so that what follows it still wins (the Hebrew one); else before the page's rules
  const sheets = ['./ui.css', './title.css'].map(file => Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL(file, import.meta.url).href }));
  const after = document.querySelector('link[href$="styles.css"]'), before = document.head.querySelector('style');
  if (after) after.after(...sheets);
  else if (before) before.before(...sheets);
  else document.head.append(...sheets);
  for (const sheet of sheets) sheet.addEventListener('load', () => ui.refit()); // a card is measured: it needs them

  const keys = createKeys(canvas, link, {
    take(cap, down, e) { // while the title is up, its doors come first
      const used = down && title.open ? title.key(e) : false;
      return used || ui.take(cap, down, e);
    },
    typing: () => Boolean(link.now('ask')),
  });

  // ---- what only some worlds have ----
  const asked = new Set(), parts = [];
  function load(file) {
    if (asked.has(file)) return;
    asked.add(file);
    import(file).then(module => {
      if (ended) return;
      const part = module.create(root, link, options);
      parts.push(part);
      part.size?.(innerWidth, innerHeight);
      keys.front(); // its own keys hear first
    }).catch(e => console.error(`screens: today's ${file} did not load: ${e?.stack ?? e}`));
  }
  const world = () => link.now('settings')?.world;
  function wanted() {
    if (world() === 'isle' || link.now('hud')?.light !== undefined || MORE.some(name => link.now(name) !== null)) load('./hud/all.js');
    if (link.now('desk')) load('./desk.js');
    if (link.now('boat') || world() === 'sea') load('./boat.js'); // at once on the sea: a bar loaded late lands after the caption
    if (link.now('out') || world() === 'out') load('./out.js');
    // ui.css: while a game runs the name of a place stands higher and the question of your name stands still (on the first
    // island from the start, elsewhere from the first card or number); no walking keys in the boat
    const now = link.now('settings');
    if (link.now('hud') || link.now('card') || (now?.chapter && ['home', 'sea'].includes(now.world))) document.body.classList.add('game');
    document.body.classList.toggle('sailing', link.now('settings')?.chapter === 'sea');
  }
  const offs = [
    link.on('title', model => title.set(model)),
    ...['settings', 'hud', 'card', ...MORE, 'desk', 'boat', 'out'].map(name => link.on(name, wanted)),
  ];

  link.send('hello', { set: 'today', api: 1, teach: false, hear: [] });

  return {
    frame(t, dt) {
      ui.frame();
      names.frame();
      extras.frame();
      for (const part of parts) part.frame?.(t, dt);
    },
    size(w, h) {
      ui.refit();
      for (const part of parts) part.size?.(w, h);
    },
    // what is on the glass, as plain data (3.7). Today's set has no goal sign, gold, locks or key caps
    probe() {
      const box = node => { const b = node.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); };
      const on = ui.probe();
      const doors = title.open ? [...root.querySelectorAll('.start:not(.leaving) button[data-go]')].map(b => ({
        id: b.dataset.go, key: b.querySelector('kbd')?.textContent ?? '', label: b.querySelector('h2, .name')?.textContent ?? '', open: true, box: box(b),
      })) : null;
      return { set: 'today', size: [innerWidth, innerHeight], ...on, answers: doors ?? on.answers, gold: [], sign: null, locks: [], caps: [], texts: [], moving: [] };
    },
    end() {
      ended = true;
      for (const off of offs) off();
      keys.off();
      for (const part of parts) part.end?.();
      extras.end();
      names.end();
      title.end();
      ui.end();
      for (const sheet of sheets) sheet.remove();
      document.body.classList.remove('game', 'sailing');
    },
  };
}
