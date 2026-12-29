// What today's set lays over the world outside: the boxes of your eye, who has something to say, the things you had
// wrong, and the last look through the Window (also on the island, for who stayed). It hears the state `out`; the dark
// is the state `dark`'s. The boxes and bubbles go with their things: link.where, in every frame. A copy of the page half
// of out/dom.js, out/stayed.js and out/beats/10-window.js. Out there it writes NEXT too, from the state `goal`: there are
// no numbers there, so no state `hud`. SCREEN's file, with out.css.
//   create(root, link, { words }) → { frame(t, dt), size(w, h), end() }
//   out: { cue, eye: [{ ref, label, gold, below? }], talkers: [{ ref, ready, echo }], wrong: null | { title,
//     lines: [{ was, is }], count }, window: null | { photo? | still?, little?, near?, caption?, second?: { photo? | still?,
//     clocks?: [first, second] } }, stayed }
// photo: the address of a picture that was taken. still: the name of a picture of the game (link.still). little: the
// colour of your little one. near: it comes to the glass. `stayed` with no window: the party as the phone against the
// cake sees it, and after a while Shula's garage, where the body with no head wears her jacket.
import { el } from './hud/frame.js';
import { create as createNext } from './hud/next.js';

const SAY = { talk: 'talk' };
Object.assign(SAY, {"talk":"לדבר"});
const GARAGE = 6000; // ms after which the second picture takes its turn, for who stayed
const GLOWS = ['#8FF5E1', '#FFB84D', '#B28CFF', '#8FB8FF', '#FF8FC4', '#C8FF5A', '#8FF5E1', '#FFD27A'];
const LEDGE = [7, 13.5, 19, 27, 37, 44, 52, 58]; // vw: where the others stand
const LITTLE = '#FFE3A8';

export function create(root, link, options = {}) {
  if (!document.querySelector('link[data-out]')) {
    const sheet = Object.assign(el('link'), { rel: 'stylesheet', href: new URL('./out.css', import.meta.url).href });
    sheet.dataset.out = '';
    document.head.append(sheet);
  }
  const layer = el('div', 'out-layer');
  root.prepend(layer); // everything lies under the cards

  // ---- the boxes of your eye ----
  const boxes = new Map(), bubbles = new Map();
  let state = null;

  function mark(list) {
    const keep = new Set();
    for (const b of list) {
      keep.add(b.ref);
      let one = boxes.get(b.ref);
      if (!one) {
        one = el('div', 'out-box', el('span'));
        one.hidden = true;
        boxes.set(b.ref, one);
        layer.append(one);
      }
      one.classList.toggle('gold', Boolean(b.gold));
      one.classList.toggle('below', Boolean(b.below));
      one.firstChild.textContent = b.label;
    }
    for (const [ref, one] of boxes) if (!keep.has(ref)) {
      boxes.delete(ref);
      one.classList.add('leaving');
      setTimeout(() => one.remove(), 750);
    }
  }

  // ---- who has something to say: a bubble over each head. ready: the one that Enter (or a click) talks to now ----
  function talk(list) {
    const keep = new Set();
    for (const b of list) {
      keep.add(b.ref);
      let one = bubbles.get(b.ref);
      if (!one) {
        one = el('div', 'out-talk', el('kbd', '', 'Enter'), el('span', '', SAY.talk));
        one.hidden = true;
        bubbles.set(b.ref, one);
        layer.append(one);
      }
      one.onclick = b.ready ? () => link.send('open') : null;
      one.classList.toggle('ready', b.ready);
      one.classList.toggle('echo', Boolean(b.echo)); // a spot, not a person
    }
    for (const [ref, one] of bubbles) if (!keep.has(ref)) {
      bubbles.delete(ref);
      one.remove();
    }
  }

  // the boxes round their things and the bubbles over their heads, where they are on the screen now
  function place() {
    for (const [ref, one] of boxes) {
      const at = link.where(ref);
      one.hidden = !at || at.ahead === false;
      if (one.hidden) continue;
      const w = at.w ?? 2 * at.r, h = Math.max(14, at.h ?? 2 * at.r);
      Object.assign(one.style, { left: `${at.x - w / 2}px`, top: `${at.y - h / 2}px`, width: `${w}px`, height: `${h}px` });
    }
    for (const [ref, one] of bubbles) {
      const at = link.where(ref);
      one.hidden = !at || at.ahead === false;
      if (one.hidden) continue;
      Object.assign(one.style, { left: `${at.x}px`, top: `${at.y - (at.h ? at.h / 2 : at.r)}px` });
    }
  }

  // ---- the things you had wrong, as lines (critique, C2): out here there is no HUD, so they stand at the side for a
  // moment when they come ----
  let had = null, hadKey = '';
  function wrong(w) {
    const key = w?.lines.length ? JSON.stringify(w) : '';
    if (key === hadKey) return;
    hadKey = key;
    had?.remove();
    had = key ? el('div', 'out-wrong', el('h4', '', `${w.title} (${w.count})`), w.lines.map(x => el('p', '', el('s', '', x.was), el('b', '', x.is)))) : null;
    if (had) layer.append(had);
  }

  // ---- the last look ----
  let view = null, later = null;
  const address = picture => picture?.photo || (picture?.still ? link.still(picture.still) : '') || '';

  function open() {
    const img = el('img');
    img.alt = '';
    const ledge = el('div', 'out-ledge');
    LEDGE.forEach((left, i) => {
      const w = el('i', 'out-wisp');
      w.style.left = `${left}vw`;
      w.style.setProperty('--glow', GLOWS[i]);
      w.style.animationDelay = `${-i * .7}s`;
      if (i % 3 === 1) w.style.bottom = '6vh';
      ledge.append(w);
    });
    const little = el('i', 'out-wisp little');
    little.style.left = '32vw';
    little.style.setProperty('--glow', LITTLE);
    ledge.append(little);
    const node = el('div', 'out-window', el('div', 'stars'), el('div', 'out-pane', img), ledge);
    layer.append(node);
    requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('on')));
    return { node, img, little, under: null, other: null };
  }

  // a second picture that takes turns with the first in the same frame (TWO OF YOU; the truce; the garage of who
  // stayed). clocks: the two times of day, so that they are not taken for one picture
  function second(picture) {
    const src = address(picture);
    if (view.other || !src) return;
    const img = el('img');
    img.alt = '';
    img.src = src;
    view.other = el('div', 'second', img, picture.clocks ? el('span', 'clock', picture.clocks[1]) : null);
    if (picture.clocks) view.img.after(el('span', 'clock', picture.clocks[0]), view.other);
    else view.img.after(view.other);
  }

  function window_(w, stayed) {
    const want = w ?? (stayed ? { still: 'stayed-party' } : null);
    if (!want) {
      clearTimeout(later);
      later = null;
      view?.node.remove();
      view = null;
      return;
    }
    view ??= open();
    const src = address(want);
    if (src && view.img.getAttribute('src') !== src) view.img.src = src;
    view.little.style.setProperty('--glow', want.little ?? LITTLE);
    view.little.classList.toggle('near', Boolean(want.near));
    // a line under the picture, on it, as somebody writes on a photo
    if (want.caption && !view.under) {
      view.under = el('p', 'under', want.caption); // not 'caption': that is the game's own word
      view.img.parentElement.prepend(view.under); // the second picture, when it takes its turn, covers it
    }
    if (w) { // the game shows what it wants to
      clearTimeout(later);
      later = null;
      if (w.second) second(w.second);
    } else later ??= setTimeout(() => view && second({ still: 'stayed-garage' }), GARAGE);
  }

  // the end card stands round your photo and never covers it (out.css). Back at the Window from the end, it stays so
  function ended(s) {
    if (s?.stayed || s?.cue === 'end') document.body.classList.add('out-ended');
    else if (s?.cue !== 'window') document.body.classList.remove('out-ended');
  }

  const off = link.on('out', s => {
    state = s;
    mark(s?.eye ?? []);
    talk(s?.talkers ?? []);
    wrong(s?.wrong ?? null);
    window_(s?.window ?? null, Boolean(s?.stayed));
    ended(s);
    place();
  });

  // ---- NEXT, alone: what you are to do, and how far that is (on the island hud/all.js writes it) ----
  let next = null, goal = null, far = null;
  const offGoal = link.on('goal', g => {
    goal = g;
    if (link.now('settings')?.world !== 'out') return;
    next ??= createNext(root, { ui: options.words?.ui });
    next.set(goal ? { text: goal.text, far } : null);
  });
  function metres() {
    const m = next && goal ? link.where('goal')?.metres ?? null : null;
    if (m === null || far === null ? m !== far : Math.abs(m - far) >= 1) { far = m; next?.near(m); }
  }

  return {
    frame() {
      if (state) place();
      metres();
    },
    size() {},
    end() {
      off();
      offGoal();
      clearTimeout(later);
      layer.remove();
      if (next) root.querySelector(':scope > .isle-top')?.remove();
      document.body.classList.remove('out-ended');
    },
  };
}
