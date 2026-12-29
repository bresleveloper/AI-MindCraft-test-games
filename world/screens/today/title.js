// The title: three roller doors in the night sea, light under each, and CONTINUE over them as one gold line when something
// is written down (art direction, section 10; the climb is red). A door that you have been through is solid, the others are
// dashed, and all three are open. From game/title.js (packet A2 of docs/visual-comm/plan-b.md): it draws the state
// `title`, which says which doors there are, which you have been through and what is written down.
//   const title = createTitle(root, { words, calm, choose }); // words: ui.start. calm: less motion
//   title.set(model | null);  // the state `title`
//   title.key(e);             // → true: used. 'page': left to the browser (Enter on a door in focus). false: not the title's
//   title.open; title.end();
// choose(door, resume): a door (resume false), or CONTINUE (resume true). It comes when the door is up
const SAY = {
  legend: 'All three doors are open. A solid door: you have been through it. Start further on, and somebody has lived the days before for you.',
  anew: 'A door starts its part from the beginning. CONTINUE goes on where you stopped.',
  broken: 'What I had written down could not be read. I have put it aside, and we start new.',
  waking: 'Waking the island…',
};
const V = { day: 1, climb: 3 }; // data-v of the first island's two doors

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
function ways(list, heading) {
  if (!list?.some(p => p.seen)) return null;
  return el('div', 'five', el('h3', '', heading), el('div', 'five-row', ...list.map(p => {
    const img = el('img');
    Object.assign(img, { src: new URL(`../../assets/endings/${p.id}.jpg`, import.meta.url).href, alt: '', draggable: false });
    return el('figure', `way ${p.seen ? 'seen' : 'dark'}`, img, el('figcaption', '', p.seen ? p.title : p.riddle));
  })));
}

export function createTitle(root, { words = {}, calm = false, choose }) {
  const WORDS = { ...SAY, ...words };
  let node = null, doors = [], again = null, waking = null; // the screen, while it is up
  let shown = '', saved = null, ready = false, chosen = null, pending = 0;

  const button = (door, resume, className, ...inside) => {
    const made = el('button', className, ...inside);
    made.type = 'button';
    made.dataset.go = door;
    made.addEventListener('click', () => go(made, door, resume));
    return made;
  };

  function build(model) {
    doors = model.doors.map(d => {
      const made = button(d.id, false, `door${d.played ? ' played' : ''}`,
        gate(d.key, d.id === 'sill' ? GIANT : ''), el('span', 'tag', d.tag), el('h2', '', d.name), el('p', 'what', d.what), el('p', 'time', d.time));
      if (V[d.id]) made.dataset.v = V[d.id];
      return made;
    });
    saved = model.again;
    again = null;
    if (saved) {
      const tell = (saved.tell ?? []).filter(Boolean).slice(0, 3);
      again = button(saved.door, true, 'again',
        el('kbd', '', WORDS.continue?.key),
        el('span', 'name', WORDS.continue?.name),
        el('span', 'where', el('b', '', saved.title), el('span', 'who', [saved.when, saved.name].filter(Boolean).join(' · '))),
        el('span', 'tag', WORDS.continue?.tag),
        tell.length ? el('span', 'tell', ...tell.map(line => el('span', '', line))) : null);
    }
    const notes = (model.notes ?? []).map(n => el('p', n.id === 'touch' ? 'note' : 'note warn', n.text));
    notes.push(el('p', 'note', saved ? WORDS.anew : WORDS.legend));
    waking = el('p', 'waking', WORDS.waking);
    waking.hidden = true;
    const versions = el('div', 'versions', sea(), ...doors);
    const pictures = ways(model.endings, model.heading);
    return el('section', `start night${again ? ' has-save' : ''}${pictures ? ' has-five' : ''}`,
      night(),
      el('header', '', el('i', 'wisp'), el('h1', '', WORDS.title), el('p', 'lead', WORDS.lead), el('p', 'ask', WORDS.ask)),
      again, versions, pictures, ...notes, el('p', 'foot', WORDS.foot), waking);
  }

  // one door at a time goes up, and then the chapter is chosen. A second choice, while it goes up or while the world
  // behind is still built, takes its place
  function go(pressed, door, resume) {
    if (!node) return;
    mark(pressed);
    chosen = { door, resume };
    clearTimeout(pending);
    pending = setTimeout(() => {
      choose(door, resume);
      if (waking && !ready) waking.hidden = false; // chosen, and the world behind is not built yet
    }, calm ? 0 : resume ? 120 : 380);
  }
  function mark(pressed) {
    for (const one of node.querySelectorAll('.going')) one.classList.remove('going');
    pressed?.classList.add('going');
    node.classList.add('chosen');
  }

  function close() {
    if (!node) return;
    clearTimeout(pending);
    const gone = node;
    node = null;
    chosen = null;
    shown = '';
    gone.classList.add('leaving'); // the door is up: the world comes through
    if (calm) gone.remove();
    else setTimeout(() => gone.remove(), 500);
  }

  return {
    set(model) {
      if (!model) { close(); return; }
      ready = model.ready;
      // how far the world has loaded changes all the time: only what is seen here draws it again
      const text = JSON.stringify([model.doors, model.again, model.endings, model.notes, model.heading]);
      if (text !== shown) {
        shown = text;
        const fresh = build(model);
        if (node) node.replaceWith(fresh);
        else root.append(fresh);
        node = fresh;
        if (chosen) mark(node.querySelector(chosen.resume ? 'button.again' : `button.door[data-go="${chosen.door}"]`));
      }
      if (ready) waking.hidden = true;
    },
    key(e) {
      if (!node) return false;
      const at = doors.indexOf(document.activeElement);
      const to = { ArrowLeft: at < 0 ? 0 : at - 1, ArrowRight: at < 0 ? 0 : at + 1, ArrowDown: at < 0 ? 0 : at }[e.code];
      if (to !== undefined) {
        e.preventDefault();
        doors[Math.max(0, Math.min(doors.length - 1, to))]?.focus({ focusVisible: true });
        return true;
      }
      if (e.code === 'ArrowUp') {
        e.preventDefault();
        again?.focus({ focusVisible: true });
        return true;
      }
      if (e.repeat) return 'page';
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1], i = doors.findIndex(d => d.querySelector('kbd').textContent === digit);
      if (digit && i >= 0) {
        e.preventDefault();
        go(doors[i], doors[i].dataset.go, false);
        return true;
      }
      if (e.code === 'Enter' && again && !node.contains(document.activeElement)) { // with a button in focus, Enter presses it
        e.preventDefault();
        go(again, saved.door, true);
        return true;
      }
      return e.code === 'KeyM' ? false : 'page';
    },
    get open() { return Boolean(node); },
    end() {
      clearTimeout(pending);
      node?.remove();
      node = null;
    },
  };
}
