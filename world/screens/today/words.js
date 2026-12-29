// All the words there are over the world, and the one place you type. Each hint and warning is said once. From
// view/words.js (packet A2 of docs/visual-comm/plan-b.md): what called it is a state or a moment now (`ask`, `place`,
// `touch`), and what you type goes out as intents. Its nodes are index.html's (#words with #place, #touch, #wake and
// #help, and the field #name; styles.css), and are made where a page has none.
//   const words = createWords(root, link, { words, held }); // root: #game. words: create()'s. held(): something is open
//   words.frame();   // each frame                            over the world, so the name of a place waits
//   words.hide(on);  // H
//   words.end();
const QUESTION = 'What is your name?';
// the line of the walks that have no cards: the keys. Here it is shown outside, at the door (state `out`); for other such
// walks no state tells a set of them. The Hebrew build looks for its words
export const HELP = 'Arrows: move. Space: leap. Drag the mouse: look around.';
const TOUCH = { deep: 'The sea can\u2019t carry you.', locked: 'Locked.', steep: 'Too steep.', boat: 'A boat. No sail.' };
// 1 to 12 characters, in any script
export const clean = text => Array.from(String(text)).slice(0, 12).join('');
const TINT = { moti: '#5CF2A5', roni: '#FF4F8B', darkweb: '#B6FF2E', library: '#DCEBFF', cloud: '#E6F4FF', jetty: '#5FD4FF' };

export function createWords(root, link, { words = {}, held = () => false } = {}) {
  const made = [];
  const make = (tag, more) => Object.assign(document.createElement(tag), more);
  const put = node => {
    document.body.append(node);
    made.push(node);
    return node;
  };
  let box = document.getElementById('words');
  if (!box) {
    box = put(make('div', { id: 'words' }));
    box.setAttribute('aria-live', 'polite');
    box.append(...['place', 'touch', 'wake', 'help'].map(id => make('p', { id })));
  }
  const field = document.getElementById('name') // a real text field nobody sees, so that any script, accents and input methods just work
    ?? put(make('input', { id: 'name', type: 'text', autocomplete: 'off', dir: 'auto', hidden: true }));
  const node = id => box.querySelector(`#${id}`);
  const said = new Set(), timers = new Map();
  function show(el, text, seconds) {
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(timers.get(el));
    if (seconds) timers.set(el, setTimeout(() => el.classList.remove('on'), seconds * 1000));
  }

  // ---- the name ----
  let asking = null; // { keeps, hint, typed }
  function done() {
    asking = null;
    field.hidden = true;
    field.blur();
    node('wake').classList.remove('on');
    root.classList.remove('asking');
  }
  function finish() {
    if (!asking) return;
    const text = clean(field.value).trim() || asking.keeps || 'Nobody'; // keeps: the name you had, when you are asked again
    done();
    link.send('name', { text });
  }
  function ask(model) {
    if (!model) { if (asking) done(); return; } // the game has its answer
    if (asking) return;
    const keeps = model.kept, hint = (keeps ? words.ui?.hud?.rename : words.ui?.hud?.name) ?? null;
    asking = { keeps, hint, typed: 0 };
    root.classList.add('asking'); // from the menu over a card: the card waits, or it would lie on the question
    field.value = '';
    field.hidden = false;
    field.focus({ preventScroll: true });
    node('help').classList.remove('on');
    show(node('wake'), QUESTION);
    if (hint) node('wake').append(make('small', { textContent: hint }));
  }
  const onInput = () => {
    const text = clean(field.value);
    if (text !== field.value) field.value = text;
    if (!asking) return;
    const typed = text.trimStart(), n = Array.from(typed).length;
    if (n > asking.typed) link.sound('line', { step: n - 1 }); // every letter lands with a note
    asking.typed = n;
    link.send('typing', { text: typed });
  };
  const onKey = e => {
    if (!asking || e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape' && asking.keeps) { e.preventDefault(); field.value = ''; finish(); return; } // called off
    // an arrow also goes on to the game, so it moves at once. Not where the question says to press Enter (the game):
    // there an arrow would make you Nobody before you have read it
    if (e.key === 'Enter' || (e.key.startsWith('Arrow') && !asking.hint)) { e.preventDefault(); finish(); }
  };
  let refocus = 0;
  const onBlur = () => { refocus = setTimeout(() => asking && field.focus({ preventScroll: true }), 0); };
  field.addEventListener('input', onInput);
  field.addEventListener('keydown', onKey);
  field.addEventListener('blur', onBlur);

  // ---- the name of a place. While something is open over the world it waits, and comes when that has gone ----
  let holding = false, waiting = null;
  function place(at) {
    if (holding) { waiting = at; return; }
    node('place').style.setProperty('--tint', TINT[at.id] ?? '#FFB84D');
    show(node('place'), at.name, 3);
  }
  function hold(on) {
    if (on === holding) return;
    holding = on;
    const el = node('place');
    if (on && el.classList.contains('on')) { // cut short: it comes again afterwards
      clearTimeout(timers.get(el));
      el.classList.remove('on');
    } else if (!on && waiting) {
      place(waiting);
      waiting = null;
    }
  }
  function touch({ id, text }) {
    if (said.has(id)) return;
    said.add(id);
    show(node('touch'), TOUCH[id] ?? text, 3);
  }

  // ---- the keys, once, as you first walk outside: at the door (out/beats/2-door.js) ----
  function door(out) {
    if (out?.cue !== 'door' || said.has('woke')) return;
    said.add('woke');
    node('wake').classList.remove('on');
    show(node('help'), HELP, 8);
  }

  const offs = [link.on('ask', ask), link.on('place', place), link.on('touch', touch), link.on('out', door)];

  return {
    frame: () => hold(Boolean(link.now('ask')) || held()),
    hide: on => box.classList.toggle('hidden', on),
    end() {
      for (const off of offs) off();
      if (asking) done();
      clearTimeout(refocus);
      for (const t of timers.values()) clearTimeout(t);
      field.removeEventListener('input', onInput);
      field.removeEventListener('keydown', onKey);
      field.removeEventListener('blur', onBlur);
      for (const el of made) el.remove();
      box.classList.remove('hidden');
    },
  };
}
