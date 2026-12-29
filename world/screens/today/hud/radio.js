// Over the picture: a side's station, on its own ground (story-6, 1; plan, M2-10): under the round map its mark, its name
// and its line, with a little loudspeaker that beats. One at a time. It waits while a card is up, the big map is open or
// somebody speaks low in the middle (for as long as that takes to read: the line stays up after that, until you walk
// on); a line that has waited too long is let go. Its sting is the game's (audio.radio). From game/hud/radio.js.
// SCREEN's file, with radio.css.
//   create(root, data) → { set({ who: 'wardens'|'strays'|'socks'|'tirza', text, station? }), update(dt) }
import { el, sheet } from './frame.js';
import { words } from './words.js';
import { markSvg } from './chart.js';

const SHOWN = 6.5;  // s a line stands
const WAITS = 30;   // s it may wait for its turn
const BUSY = /\b(reading|asking|sheeted|mirrored|ended|hidden)\b/;

export function create(root, data) {
  sheet('radio');
  const say = words(data), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const mark = el('span', 'mark'), name = el('b', 'station'), line = el('p', 'line');
  const speaker = el('i', 'speaker', el('i'), el('i'), el('i'));
  const box = el('div', 'radio', el('header', '', mark, name, speaker), line);
  box.hidden = true;
  box.setAttribute('role', 'status');
  // under the round map, in its column; without one, on its own
  (root.querySelector(':scope > .imap') ?? root).append(box);

  let waiting = null, left = 0, clock = 0, heard = null, until = 0;
  // a line low in the middle is being read: 4 s and a third of a second a word, as ui.js counts it
  function speaking() {
    const caption = root.querySelector(':scope > .caption');
    if (caption !== heard) {
      heard = caption;
      if (caption) until = clock + 4 + .33 * caption.textContent.trim().split(/\s+/).length;
    }
    return Boolean(caption) && clock < until;
  }
  const busy = () => speaking() || BUSY.test(root.className) || Boolean(root.querySelector(':scope > .atlas:not([hidden]), :scope > .start, :scope > .sortdesk'));

  function show({ who, text, station, name: speaker_ }) {
    box.dataset.side = who;
    mark.innerHTML = markSvg(who);
    name.textContent = station ?? say.radio.stations[who] ?? say.factions[who]?.name ?? (speaker_ || String(who ?? '').toUpperCase());
    line.textContent = `“${String(text).replace(/^[“"]|[”"]$/g, '')}”`;
    box.hidden = false;
    left = SHOWN;
    if (!calm.matches) box.animate([{ opacity: 0, translate: '1.5em 0' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'ease-out' });
  }

  function set(model) {
    if (model?.text) waiting = { ...model, age: 0 };
  }

  function update(dt) {
    clock += dt;
    speaking(); // every line is timed from when it comes up
    if (waiting && (waiting.age += dt) > WAITS) waiting = null;
    if (!box.hidden) {
      left -= dt;
      if (left <= 0 || busy()) box.hidden = true;
    } else if (waiting && !busy()) {
      show(waiting);
      waiting = null;
    }
  }

  return { set, update };
}
