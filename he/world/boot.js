// The way in (architecture.md, section 3). The address and the save give "the start"; without a chapter the title stands
// at once, without the engine; how the browser draws is looked at before anything is built; then the ground of the world
// is laid down and main.js begins. CORE's file. It imports nothing that needs the ground.
import { save } from './game/save.js';
import { createTitle } from './game/title.js';
import ui from './game/data/ui.json' with { type: 'json' }; // the title has asked for it already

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

// the words of the warning
const SAY = ui.warning;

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

// the help over everything. → a promise that is kept when its button is pressed; 'none' has no button
function warning(kind) {
  const browser = /Edg\//.test(navigator.userAgent) ? 'edge' : /Firefox\//.test(navigator.userAgent) ? 'firefox' : /Chrome\//.test(navigator.userAgent) ? 'chrome' : null;
  const line = (text, className = '') => Object.assign(document.createElement('p'), { textContent: text, className });
  const box = Object.assign(document.createElement('section'), { id: 'warning' });
  box.setAttribute('role', 'alertdialog');
  box.append(line(SAY[kind], 'what'), ...(browser ? [SAY.fix[browser]] : Object.values(SAY.fix)).map(text => line(text)), line(SAY.still));
  return new Promise(done => {
    let button = null;
    // while it lies over the game, the keys are its own: they must not answer a card that you cannot see (J3, fault 14).
    // Enter and Escape press its button. The browser's keys (F5, Ctrl with something) stay the browser's
    const keys = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat && ['Enter', 'NumpadEnter', 'Escape'].includes(e.code)) button?.click();
    };
    if (kind !== 'none') {
      button = Object.assign(document.createElement('button'), { type: 'button', textContent: kind === 'slow' ? SAY.close : SAY.anyway });
      button.addEventListener('click', () => { removeEventListener('keydown', keys, true); box.remove(); done(); });
      box.append(button);
      addEventListener('keydown', keys, true); // before input.js hears them
    }
    document.body.append(box);
  });
}

const told = () => { try { return sessionStorage.getItem(ANYWAY) === '1'; } catch { return false; } };
const tell = () => { try { sessionStorage.setItem(ANYWAY, '1'); } catch { /* storage can be switched off */ } };

// the world's modules are asked for together: one after another each would wait its turn on a slow line
async function early(world) {
  try {
    const files = await (await fetch('game/data/files.json')).json();
    for (const href of files.worlds[world] ?? []) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', as: href.endsWith('.json') ? 'json' : 'script', href }));
  } catch { /* they come one by one */ }
}

async function boot() {
  const query = new URLSearchParams(location.search);
  if (TESTS.some(key => query.has(key))) save.memory();

  const drawn = howDrawn();
  if (drawn === 'none') return warning('none');
  if (drawn === 'software' && !told()) { await warning('software'); tell(); }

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

  const begin = {
    ...row, chapter: walk ? null : likely, at: query.get('at') ?? row.at, resume,
    state: null, you: null, lights: null, seen: null, // from the save: RULES
    query, without: new Set((query.get('without') ?? '').split(',').filter(Boolean)),
    software: drawn === 'software', // main.js: a smaller, lighter picture
    slow: () => { if (!told()) { tell(); warning('slow'); } }, // main.js: a card, and yet slow
  };

  // the title, before the engine
  let title = null, begins = null, chosen = false;
  if (!chapter && !walk) {
    title = createTitle(document.getElementById('game'), {
      saved: kept ? saved : null,
      // CONTINUE says resume: true, a door false. What is built behind the title serves only the same chapter with the
      // same answer; anything else loads the page anew
      choose(id, { resume: goOn = false } = {}) {
        if (id !== likely || goOn !== begin.resume) {
          const next = new URLSearchParams(location.search);
          next.delete('v');
          next.delete('at');
          next.set('go', id);
          next.set('resume', goOn ? '1' : '0');
          location.assign(`${location.pathname}?${next}`);
        } else if (begins) { title.close(); begins(); } else { chosen = true; title.busy(); }
      },
    });
    window.__loading?.done(); // the title can be read and used; the world loads behind it
  }

  await window.__engine; // index.html
  early(begin.world);
  await import(GROUND[begin.world]);
  // the reader of .glb files is asked for now, beside the modules: the first body of the world would otherwise wait for it.
  // The first island has no bodies
  if (begin.world !== 'home') import('./view/digital.js').then(glb => glb.loader()).catch(() => {});
  const { start } = await import('./main.js');
  await start(begin, { title, waits: go => { begins = go; if (chosen) { title.close(); go(); } } });
}

boot().catch(e => {
  console.error(e);
  document.getElementById('failed').hidden = false;
});
