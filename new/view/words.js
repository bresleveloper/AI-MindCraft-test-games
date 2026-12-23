// All the words there are, and the one place you type. Each hint and warning is said once.
const QUESTION = 'What is your name?';
const HELP = 'Arrows: move. Space: leap. Drag the mouse: look around.';
const TOUCH = { deep: 'The sea can\u2019t carry you.', locked: 'Locked.', steep: 'Too steep.', boat: 'A boat. No sail.' };
// 1 to 12 characters, in any script
export const clean = text => Array.from(String(text)).slice(0, 12).join('');
const TINT = { moti: '#5CF2A5', roni: '#FF4F8B', darkweb: '#B6FF2E', library: '#DCEBFF', cloud: '#E6F4FF', jetty: '#5FD4FF' };

export function createWords(root, field) {
  const node = id => root.querySelector(`#${id}`);
  const said = new Set(), timers = new Map();
  function show(el, text, seconds) {
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(timers.get(el));
    if (seconds) timers.set(el, setTimeout(() => el.classList.remove('on'), seconds * 1000));
  }
  // a real text field nobody sees, so that any script, accents and input methods just work
  let asking = null;
  function finish() {
    if (!asking) return;
    const { onDone, keeps } = asking;
    asking = null;
    field.hidden = true;
    field.blur();
    node('wake').classList.remove('on');
    onDone(clean(field.value).trim() || keeps || 'Nobody'); // keeps: the name you had, when you are asked again
  }
  field.addEventListener('input', () => {
    const text = clean(field.value);
    if (text !== field.value) field.value = text;
    asking?.onType(text.trimStart());
  });
  field.addEventListener('keydown', e => {
    if (!asking) return;
    asking.onKey();
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape' && asking.keeps) { e.preventDefault(); field.value = ''; finish(); return; } // called off
    // an arrow also goes on to the game, so it moves at once. Not where the question says to press Enter (the game):
    // there an arrow would make you Nobody before you have read it
    if (e.key === 'Enter' || (e.key.startsWith('Arrow') && !asking.hint)) { e.preventDefault(); finish(); }
  });
  field.addEventListener('blur', () => setTimeout(() => asking && field.focus({ preventScroll: true }), 0));

  // the name of a place. While something is open over the world it waits, and comes when that has gone
  let held = false, waiting = null, last = null;
  function place(id, name) {
    if (held) { waiting = [id, name]; return; }
    last = [id, name];
    node('place').style.setProperty('--tint', TINT[id] ?? '#FFB84D');
    show(node('place'), name, 3);
  }

  return {
    ask(handlers) {
      asking = handlers;
      field.value = '';
      field.hidden = false;
      field.focus({ preventScroll: true });
      node('help').classList.remove('on');
      show(node('wake'), QUESTION);
      if (handlers.hint) node('wake').append(Object.assign(document.createElement('small'), { textContent: handlers.hint }));
    },
    finish,
    get asking() { return asking !== null; },
    woke() {
      if (said.has('woke')) return;
      said.add('woke');
      node('wake').classList.remove('on');
      show(node('help'), HELP, 8);
    },
    place,
    // every frame: whether something is open over the world
    hold(on) {
      if (on === held) return;
      held = on;
      const el = node('place');
      if (on && el.classList.contains('on')) { // cut short: it comes again afterwards
        clearTimeout(timers.get(el));
        el.classList.remove('on');
      } else if (!on && waiting) {
        place(...waiting);
        waiting = null;
      }
    },
    touch(key) {
      if (said.has(key)) return;
      said.add(key);
      show(node('touch'), TOUCH[key], 3);
    },
    hide: () => root.classList.toggle('hidden'),
  };
}
