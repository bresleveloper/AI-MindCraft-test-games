// The way in (architecture.md, section 3; docs/visual-comm/plan-b.md, packet A4). The link, the services and the set of
// screens are made once, before the engine loads: the title is the first thing the set shows. The address and the save give
// "the start"; without a chapter the title stands at once, without the engine; how the browser draws is looked at before
// anything is built; then the ground of the world is laid down and main.js begins. CORE's file. It imports nothing that
// needs the ground. Only this file knows the sets (screens/index.js).
import { DOORS } from './api/contract.js';
import { createLink } from './api/link.js';
import chapters from './game/data/chapters.json' with { type: 'json' };
import endings from './game/data/endings.json' with { type: 'json' };
import five from './game/data/evening.json' with { type: 'json' };
import guestsMore from './game/data/island/guests-more.json' with { type: 'json' };
import guests from './game/data/island/guests.json' with { type: 'json' };
import rings from './game/data/island/rings.json' with { type: 'json' };
import people from './game/data/people.json' with { type: 'json' };
import ui from './game/data/ui.json' with { type: 'json' };
import { save } from './game/save.js';
import { pick } from './screens/index.js';
import { createServices } from './services.js';

// what the code needs of a chapter beside game/data/chapters.json. v: 1 on the first day and 3 in the climb, so that
// today's conditions hold. book: which story file; memory: which day's memory is open; at: where you stand at the start
export const CHAPTERS = {
  day: { world: 'home', book: 'day', memory: 'monday', at: 'start', v: 1 },
  climb: { world: 'home', book: 'climb', memory: 'tuesday', at: 'start', v: 3 },
  sea: { world: 'home', book: 'sea', memory: 'tuesday', at: 'jettyEnd', v: 3 },
  sill: { world: 'island', book: 'island', memory: 'wednesday', at: 'sill', v: 3 },
  phones: { world: 'island', book: 'island', memory: 'wednesday', at: 'sill', v: 3 },
  voice: { world: 'island', book: 'island', memory: 'wednesday', at: 'sill', v: 3 },
  door: { world: 'island', book: 'island', memory: 'wednesday', at: 'sill', v: 3 },
  outside: { world: 'out', book: 'outside', memory: 'thursday', at: 'start', v: 3 },
};
const GROUND = { home: './world/at-home.js', island: './world/at-isle.js', out: './world/at-out.js' };
// an address with one of these is a test's: the player's save is neither read nor written
const TESTS = ['at', 'state', 'part', 'law', 'job', 'step', 'level', 'seed', 'name', 'without'];
const ANYWAY = 'aimindcraft-he-world-anyway'; // [Play anyway], remembered for this visit
// the fixed words of the game that a set names things with (api/contract.js, CREATE)
const WORDS = { ui: { ...ui, people }, parts: rings.parts, factions: rings.factions, guests: [...guests.guests, ...guestsMore.guests], endings };
// the picture of the title while the world loads: the place where you will stand
const STILL = { day: 'home', climb: 'climb', sea: 'sea', sill: 'isle', phones: 'isle', voice: 'isle', door: 'isle', outside: 'out' };

// 'card', 'software' or 'none' (research/expansion/02-tech.md, section 4)
export function howDrawn() {
  const probe = options => document.createElement('canvas').getContext('webgl2', options);
  const free = gl => gl?.getExtension('WEBGL_lose_context')?.loseContext();
  const any = probe();
  if (!any) return 'none';
  const fast = probe({ failIfMajorPerformanceCaveat: true });
  const info = any.getExtension('WEBGL_debug_renderer_info');
  const name = String(any.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : any.RENDERER));
  free(any);
  free(fast);
  return !fast || /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name) ? 'software' : 'card';
}

// the state `warning`: the browser cannot draw the world ('none'), draws it without the graphics card, or draws it slowly
function warningOf(kind) {
  const browser = /Edg\//.test(navigator.userAgent) ? 'edge' : /Firefox\//.test(navigator.userAgent) ? 'firefox' : /Chrome\//.test(navigator.userAgent) ? 'chrome' : null;
  return {
    kind, text: ui.warning[kind], fix: browser ? [ui.warning.fix[browser]] : Object.values(ui.warning.fix), still: ui.warning.still,
    anyway: kind !== 'none',
  };
}

// the state `title` but how far the world has loaded: the three doors, the saved game, the ways through the last door
function titleOf(saved) {
  const more = save.more(), done = new Set(more.done ?? []), seen = more.endings ?? [];
  // the doors you have been through
  const played = { day: done.has('day'), climb: done.has('climb') || done.has('sea'), sill: done.has('sill') || done.has('outside') || seen.length > 0 };
  let again = null;
  if (saved) {
    // THREE PHONES lasts until you have a voice, but every part moves the day on: say the day that the HUD says (J4, fault 10)
    const days = [ui.day.wednesday, ui.day.night, ui.day.thursday, ui.day.noon], chapter = chapters.chapters.find(c => c.id === saved.chapter);
    const when = saved.chapter === 'phones' ? days[Math.min(saved.state?.num?.day ?? 0, 3)] : chapter?.when;
    again = {
      door: saved.chapter, title: chapter?.title ?? '', when: when ?? '', name: saved.name ?? '',
      tell: (saved.tell ?? []).filter(Boolean).slice(0, 3).map(String),
    };
  }
  const notes = [];
  if (save.broken) notes.push({ id: 'broken', text: ui.start.broken });
  if (save.works === false) notes.push({ id: 'noSave', text: ui.noSave });
  return {
    doors: ui.start.cards.map(c => ({ id: c.chapter, key: String(c.key), name: c.name, tag: c.tag, what: c.what, time: c.time, played: Boolean(played[c.chapter]) })),
    again,
    // five ways through one door, once you have been through one of them: those bright, the others with their riddle
    endings: five.pictures.some(p => seen.includes(p.id))
      ? five.pictures.map(p => ({ id: p.id, title: endings[p.id]?.title ?? '', riddle: p.riddle, seen: seen.includes(p.id) })) : null,
    heading: five.picturesTitle,
    notes,
  };
}

const told = () => { try { return sessionStorage.getItem(ANYWAY) === '1'; } catch { return false; } };
const tell = () => { try { sessionStorage.setItem(ANYWAY, '1'); } catch { /* storage can be switched off */ } };
// what a set keeps for itself in this browser
const store = {
  get: key => { try { return localStorage.getItem(key); } catch { return null; } },
  set: (key, text) => { try { localStorage.setItem(key, text); } catch { /* storage can be switched off */ } },
};
// what the game's save may know of this page (game/save.js, use). get, set and drop may throw: the save says so itself
const keeping = {
  get: key => localStorage.getItem(key),
  set: (key, text) => localStorage.setItem(key, text),
  drop: key => localStorage.removeItem(key),
  idle: fn => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 1000 }) : setTimeout(fn, 0)),
  leaving(fn) { // the page is hidden or goes
    const hidden = () => { if (document.visibilityState === 'hidden') fn(); };
    addEventListener('pagehide', fn);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      removeEventListener('pagehide', fn);
      document.removeEventListener('visibilitychange', hidden);
    };
  },
  other(key, fn) { // another tab has written it
    const saved = e => { if (e.key === key && e.newValue) fn(); };
    addEventListener('storage', saved);
    return () => removeEventListener('storage', saved);
  },
};

// the world's modules are asked for together: one after another each would wait its turn on a slow line
async function early(world) {
  try {
    const files = await (await fetch('game/data/files.json')).json();
    for (const href of files.worlds[world] ?? []) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', as: href.endsWith('.json') ? 'json' : 'script', href }));
  } catch { /* they come one by one */ }
}

const failedLine = () => document.getElementById('failed'); // index.html
let link = null, set = null; // the one link of the page, and its set of screens

// the loading picture (index.html) lies over what a set draws in #game. Today's #warning lays itself over it (its own
// sheet); another set's is under it, so the picture stands aside while the warning is up. Nothing is waited for then:
// the page's watch, which would say that the world did not load, rests
function warned(up) {
  if (window.__loading) window.__loading.held = up;
  const picture = document.getElementById('loading');
  if (picture) picture.style.visibility = up && !document.getElementById('warning') ? 'hidden' : '';
}

async function boot() {
  save.use(keeping); // before anything reads it
  const query = new URLSearchParams(location.search);
  if (TESTS.some(key => query.has(key))) save.memory();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ?go=<chapter>; the earlier games' ?v=1 and ?v=3; ?v=0, ?bench and ?tune walk the first island without a game
  const walk = !query.has('go') && (query.get('v') === '0' || (!query.has('v') && (query.has('bench') || query.has('tune'))));
  const go = query.get('go'), chapter = walk ? null : Object.hasOwn(CHAPTERS, go ?? '') ? go : go === null ? { 1: 'day', 3: 'climb' }[query.get('v')] ?? null : null;
  const saved = walk ? null : save.read();
  const kept = Object.hasOwn(CHAPTERS, saved?.chapter ?? '') ? saved.chapter : null; // the chapter CONTINUE goes on in
  const likely = chapter ?? kept ?? 'day'; // whose world loads
  const row = walk ? { world: 'home', v: 0, at: null } : CHAPTERS[likely];
  // true: go on from the save. false: the chapter starts anew. ?resume=1 and 0 say it (the title writes them when it loads
  // the page anew); behind the title the world is built to go on, if there is something to go on with. null: the address
  // does not say, and PLAY decides (game/route.js)
  const resume = query.has('resume') ? query.get('resume') !== '0' : chapter || walk ? null : kept !== null;

  // ---- the screens: the link, the services and one set ----
  link = createLink({ check: query.get('check') === '1' });
  const { services, hand } = createServices();
  link.game.give(services);
  const module = await pick(row.world === 'island' ? 'isle' : row.world === 'out' ? 'out' : !walk && likely === 'sea' ? 'sea' : 'home', location.search);
  try {
    set = module?.create(document.getElementById('game'), link.screens,
      { dir: document.documentElement.dir || 'ltr', calm, store, words: WORDS, canvas: document.getElementById('view') }) ?? null;
  } catch (e) { console.error(`screens: the set could not be made: ${e?.stack ?? e}`); }
  window.__screens = { set, link }; // for the checks
  addEventListener('resize', () => set?.size(innerWidth, innerHeight));

  // ---- the set's frames until main.js's loop takes them over, from now on: a set may place even its warning in frame().
  // The title says how far the world has loaded ----
  let own = true, last = null, loaded = -1, standing = false, ready = false, begins = null, chosen = false;
  const share = () => Math.min(1, window.__loading?.share ?? 0);
  let tellTitle = () => {};
  const frame = now => {
    if (!own) return;
    requestAnimationFrame(frame);
    if (standing && share() !== loaded) tellTitle();
    set?.frame(now / 1000, last === null ? 0 : Math.min(0.1, (now - last) / 1000));
    last = now;
  };
  requestAnimationFrame(frame);

  // ---- the warning, over everything. 'none' has no button ----
  let answer = null; // of the one that is up
  link.game.on('warning', ({ go: on }) => {
    if (!on || !answer) return false;
    const done = answer;
    answer = null;
    link.game.tell('warning', null);
    warned(false);
    done();
    return true;
  });
  const warn = kind => new Promise(done => { answer = done; link.game.tell('warning', warningOf(kind)); warned(true); });

  const drawn = howDrawn();
  if (drawn === 'none') {
    if (set) warn('none');
    else failedLine().hidden = false;
    return;
  }
  if (drawn === 'software' && !told() && set) { await warn('software'); tell(); }

  const begin = {
    ...row, chapter: walk ? null : likely, at: query.get('at') ?? row.at, resume,
    state: null, you: null, lights: null, seen: null, // from the save: RULES
    query, without: new Set((query.get('without') ?? '').split(',').filter(Boolean)),
    software: drawn === 'software', // main.js: a smaller, lighter picture
    slow: () => { // main.js: a card, and yet slow
      if (told()) return;
      tell();
      if (set) warn('slow');
    },
  };

  // ---- the title, before the engine ----
  const close = () => { standing = false; link.game.tell('title', null); };
  if (!chapter && !walk && set) {
    const model = titleOf(kept ? saved : null);
    tellTitle = () => link.game.tell('title', { share: (loaded = share()), ready, still: STILL[likely], ...model });
    // a door (resume false), or CONTINUE (resume true, in whatever chapter the save is). What is built behind the title
    // serves only the same chapter with the same answer; anything else loads the page anew
    link.game.on('start', ({ door, resume: goOn }) => {
      const id = goOn ? kept : DOORS.split('|').includes(door) ? door : null;
      if (!standing || !id) return false;
      if (id !== likely || goOn !== begin.resume) {
        const next = new URLSearchParams(location.search);
        next.delete('v');
        next.delete('at');
        next.set('go', id);
        next.set('resume', goOn ? '1' : '0');
        location.assign(`${location.pathname}?${next}`);
      } else if (begins) { close(); begins(); } else chosen = true;
      return true;
    });
    standing = true;
    tellTitle();
    window.__loading?.done(); // the title can be read and used; the world loads behind it
  }

  await window.__engine; // index.html
  early(begin.world);
  await import(GROUND[begin.world]);
  // the reader of .glb files is asked for now, beside the modules: the first body of the world would otherwise wait for it.
  // The first island has no bodies
  if (begin.world !== 'home') import('./view/digital.js').then(glb => glb.loader()).catch(() => {});
  const { start } = await import('./main.js');
  await start(begin, {
    title: { get open() { return standing; } },
    waits: go => { // the world is built, and the title still stands over it
      begins = go;
      if (chosen) { close(); go(); return; }
      ready = true;
      tellTitle();
    },
    shell: { // what main.js has of the screens
      link, hand, where: services.where,
      frame(t, dt) { own = false; set?.frame(t, dt); },
    },
  });
}

boot().catch(e => {
  console.error(e);
  const line = failedLine(), text = line.textContent;
  link?.game.tell('failed', { text });
  if (!set) line.hidden = false; // no set to say it: the page does
  if (!line.hidden) return; // today's set says it in this very line, over the loading picture
  // another set draws its own, under that picture, which goes for good. The line comes only if after a while nothing has
  // said the words (set B fetches its notice first, and may not get it)
  window.__loading?.done();
  setTimeout(() => {
    if (![...document.querySelectorAll('body *')].some(n => !n.firstElementChild && n.textContent === text && n.checkVisibility({ opacityProperty: true, visibilityProperty: true }))) line.hidden = false;
  }, 4000);
});
