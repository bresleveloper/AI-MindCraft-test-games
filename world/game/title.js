// The title: three roller doors in the night sea, light under each, and CONTINUE over them as one gold line when something
// is written down (art direction, section 10; the climb is red). A door that you have been through is solid, the others are
// dashed, and all three are open. It stands without the engine (boot.js). SCREEN's file, with title.css.
//   createTitle(root, { saved, choose }) → { open, busy(), close() }
//   choose(chapter, { resume }): a door (resume false), or CONTINUE (resume true). It comes when the door is up
// The words are ui.json's (start, noSave) and the chapters' names are chapters.json's. SAY holds the few lines that
// ui.json does not have yet.
import chapters from './data/chapters.json' with { type: 'json' };
import endings from './data/endings.json' with { type: 'json' };
import five from './data/evening.json' with { type: 'json' };
import ui from './data/ui.json' with { type: 'json' };
import { save } from './save.js';

const SAY = {
  legend: 'All three doors are open. A solid door: you have been through it. Start further on, and somebody has lived the days before for you.',
  anew: 'A door starts its part from the beginning. CONTINUE goes on where you stopped.',
  broken: 'What I had written down could not be read. I have put it aside, and we start new.',
  waking: 'Waking the island…',
};
const WORDS = { ...SAY, ...ui.start };
const V = { day: 1, climb: 3 }; // data-v of the first island's two doors
const CHAPTER = Object.fromEntries(chapters.chapters.map(c => [c.id, c]));

// which doors you have been through. RULES keeps that apart from the save, so that a new game does not lose it
function through() {
  let kept = {};
  try { kept = save.more?.() ?? {}; } catch { /* nothing kept */ }
  const done = new Set(kept.done ?? []);
  return { day: done.has('day'), climb: done.has('climb') || done.has('sea'), sill: done.has('sill') || done.has('outside') || Boolean(kept.endings?.length) };
}

const el = (tag, className = '', ...inside) => {
  const node = Object.assign(document.createElement(tag), { className });
  node.append(...inside.filter(x => x !== null && x !== undefined && x !== ''));
  return node;
};

// the night: square stars, the glints of the sea and a lit window far out. Seeded, so that all stands where it stood
function lucky(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
function night() {
  const luck = lucky(11);
  const stars = el('div', 'stars');
  for (let i = 0; i < 110; i++) {
    const star = el('i', luck() < 0.12 ? 'twinkle' : '');
    const size = luck() < 0.85 ? 2 : 3;
    star.style.cssText = `left:${(luck() * 100).toFixed(2)}%;top:${(luck() * luck() * 62).toFixed(2)}%;width:${size}px;height:${size}px;opacity:${(0.25 + luck() * 0.6).toFixed(2)};animation-delay:-${(luck() * 6).toFixed(1)}s`;
    stars.append(star);
  }
  stars.setAttribute('aria-hidden', 'true');
  return stars;
}
function sea() {
  const luck = lucky(5), water = el('div', 'sea', el('span', 'window'));
  // glints on the water. Their lines lie closer to each other at the horizon than near you: that is what makes it a sea
  [0.45, 1.05, 1.9, 3, 4.5, 6.4, 8.9, 12, 16, 21].forEach((at, i) => {
    const line = el('i');
    line.style.cssText = `top:${at}em;opacity:${(0.62 - i * 0.045).toFixed(2)};animation-duration:${(9 + luck() * 9).toFixed(1)}s;animation-delay:-${(luck() * 9).toFixed(1)}s`;
    for (let x = luck() * 4; x < 100; x += 4 + luck() * 9 + i * 0.6) {
      const glint = el('b');
      glint.style.cssText = `left:${x.toFixed(2)}%;width:${(1 + luck() * 2 + i * 0.55).toFixed(2)}em`;
      line.append(glint);
    }
    water.append(line);
  });
  water.setAttribute('aria-hidden', 'true');
  return water;
}

// behind the third door: the giant in the daylight, dashed as all that is not there yet. Point at the door and it goes
// up one slat: its feet (critique, C10)
const GIANT = '<svg class="giant" viewBox="0 0 100 130" preserveAspectRatio="xMidYMax meet">'
  + '<path d="M22.5 35L11 78a5.5 5.5 0 0 0 10.6 2.9L33 38ZM77.5 35L89 78a5.5 5.5 0 0 1-10.6 2.9L67 38Z"/>'
  + '<path d="M36 80L33 117a6 6 0 0 0 12 1L48 80ZM64 80L67 117a6 6 0 0 1-12 1L52 80Z"/>'
  + '<ellipse cx="37" cy="124.5" rx="10.5" ry="5"/><ellipse cx="63" cy="124.5" rx="10.5" ry="5"/>'
  + '<path d="M34 32H66Q72 32 70 39L64 72Q63 78 57 78H43Q37 78 36 72L30 39Q28 32 34 32Z"/>'
  + '<circle cx="50" cy="17" r="13.5"/><circle class="heart" cx="50" cy="50" r="6.5"/><circle class="eye" cx="50" cy="17" r="6.5"/></svg>';
// a roller door: a drum over it, seven slats, a gap under them with daylight, and the light that lies on the water
function gate(number, behind = '') {
  const day = el('span', 'day');
  const hole = el('span', 'hole', day, el('span', 'roll', ...Array.from({ length: 7 }, () => el('i'))));
  if (behind) day.insertAdjacentHTML('afterend', behind);
  const node = el('span', 'gate', el('span', 'spill'), hole, el('span', 'drum', el('kbd', '', String(number))));
  return node;
}

// FIVE WAYS THROUGH ONE DOOR, once you have been through one of them: those bright, the others dark with their riddle
// (the pictures are drawn as on the end card: .way of ui.css)
function ways() {
  let seen = [];
  try { seen = save.more?.().endings ?? []; } catch { /* nothing kept */ }
  if (!five.pictures.some(p => seen.includes(p.id))) return null;
  return el('div', 'five', el('h3', '', five.picturesTitle), el('div', 'five-row', ...five.pictures.map(p => {
    const got = seen.includes(p.id), img = el('img');
    Object.assign(img, { src: new URL(`../assets/endings/${p.id}.jpg`, import.meta.url).href, alt: '', draggable: false });
    return el('figure', `way ${got ? 'seen' : 'dark'}`, img, el('figcaption', '', got ? endings[p.id]?.title : p.riddle));
  })));
}

export function createTitle(root, { saved = null, choose }) {
  const done = through();
  const button = (chapter, resume, className, ...inside) => {
    const node = el('button', className, ...inside);
    node.type = 'button';
    node.dataset.go = chapter;
    node.addEventListener('click', () => go(node, chapter, resume));
    return node;
  };

  const doors = WORDS.cards.map(c => {
    const node = button(c.chapter, false, `door${done[c.chapter] ? ' played' : ''}`,
      gate(c.key, c.chapter === 'sill' ? GIANT : ''), el('span', 'tag', c.tag), el('h2', '', c.name), el('p', 'what', c.what), el('p', 'time', c.time));
    if (V[c.chapter]) node.dataset.v = V[c.chapter];
    return node;
  });

  let again = null;
  if (saved) {
    const tell = (saved.tell ?? []).filter(Boolean).slice(0, 3);
    // THREE PHONES lasts until you have a voice, but every part moves the day on: say the day that the HUD says (J4, fault 10)
    const days = [ui.day.wednesday, ui.day.night, ui.day.thursday, ui.day.noon];
    const when = saved.chapter === 'phones' ? days[Math.min(saved.state?.num?.day ?? 0, 3)] : CHAPTER[saved.chapter]?.when;
    again = button(saved.chapter, true, 'again',
      el('kbd', '', WORDS.continue.key),
      el('span', 'name', WORDS.continue.name),
      el('span', 'where', el('b', '', CHAPTER[saved.chapter]?.title ?? ''), el('span', 'who', [when, saved.name].filter(Boolean).join(' · '))),
      el('span', 'tag', WORDS.continue.tag),
      tell.length ? el('span', 'tell', ...tell.map(line => el('span', '', line))) : null);
  }

  const notes = [];
  if (save.broken) notes.push(el('p', 'note warn', WORDS.broken));
  if (save.works === false) notes.push(el('p', 'note warn', ui.noSave));
  notes.push(el('p', 'note', saved ? WORDS.anew : WORDS.legend));

  const waking = el('p', 'waking', WORDS.waking);
  waking.hidden = true;
  const versions = el('div', 'versions', sea(), ...doors);
  const pictures = ways();
  const node = el('section', `start night${again ? ' has-save' : ''}${pictures ? ' has-five' : ''}`,
    night(),
    el('header', '', el('i', 'wisp'), el('h1', '', WORDS.title), el('p', 'lead', WORDS.lead), el('p', 'ask', WORDS.ask)),
    again, versions, pictures, ...notes, el('p', 'foot', WORDS.foot), waking);
  root.append(node);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  // one door at a time goes up, and then the chapter is chosen. A second choice, while it goes up or while the world
  // behind is still built, takes its place
  let pending = 0;
  function go(chosen, chapter, resume) {
    if (!title.open) return;
    for (const one of node.querySelectorAll('.going')) one.classList.remove('going');
    chosen.classList.add('going');
    node.classList.add('chosen');
    clearTimeout(pending);
    pending = setTimeout(() => choose(chapter, { resume }), calm.matches ? 0 : resume ? 120 : 380);
  }

  function key(e) {
    if (!title.open || e.ctrlKey || e.metaKey || e.altKey) return;
    const at = doors.indexOf(document.activeElement);
    const to = { ArrowLeft: at < 0 ? 0 : at - 1, ArrowRight: at < 0 ? 0 : at + 1, ArrowDown: at < 0 ? 0 : at }[e.code];
    if (to !== undefined) {
      e.preventDefault();
      doors[Math.max(0, Math.min(doors.length - 1, to))].focus({ focusVisible: true });
      return;
    }
    if (e.code === 'ArrowUp') {
      e.preventDefault();
      again?.focus({ focusVisible: true });
      return;
    }
    if (e.repeat) return;
    const card = WORDS.cards.find(c => e.code === `Digit${c.key}` || e.code === `Numpad${c.key}`);
    if (card) {
      e.preventDefault();
      go(doors[WORDS.cards.indexOf(card)], card.chapter, false);
    } else if (e.code === 'Enter' && again && !node.contains(document.activeElement)) { // with a button in focus, Enter presses it
      e.preventDefault();
      go(again, saved.chapter, true);
    }
  }
  addEventListener('keydown', key);

  const title = {
    open: true,
    busy() { waking.hidden = false; }, // chosen, and the world behind is not built yet
    close() {
      title.open = false;
      clearTimeout(pending);
      removeEventListener('keydown', key);
      node.classList.add('leaving'); // the door is up: the world comes through
      if (calm.matches) node.remove();
      else setTimeout(() => node.remove(), 500);
    },
  };
  return title;
}
