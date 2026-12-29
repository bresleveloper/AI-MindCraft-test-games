// Red lights and CLEARED (M3-3). Once you have one, three lamps stand beside the day and say how many more it takes;
// each new one flashes the edge of the picture, and the first says what they mean. A day that ends puts them out, and
// they say so. The third is CLEARED: a page on the left (the card stands right) says what is gone and what is still
// yours. From game/hud/red.js. SCREEN's file, with red.css.
//   create(root, data, hands) → { set({ n, of, day } | n | null), cleared(), update(dt) }
//   hands.reading(): a card, a question, an ending or one of your sheets is up (the states say it, not the page)
import { el, sheet, today } from './frame.js';
import { words } from './words.js';

export const redOf = model => (model == null ? null : typeof model === 'number' ? { n: model, of: 3 } : { n: model.n ?? 0, of: model.of ?? 3, day: model.day });

// was that step the third red light? The rules may keep it on for the card, or put them all out in the same step
export const wasCleared = (was, now) => Boolean(was && now && (
  now.n >= now.of ? was.n < was.of : now.n === 0 && was.n >= now.of - 1 && was.n < was.of && was.day === now.day));

const OUT = 4; // s the lamps stay, dark, after a day's end has put them out

export function create(root, data, hands = {}) {
  sheet('red');
  const all = words(data), say = all.red, end = all.cleared;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const reading = () => Boolean(hands.reading?.());

  const lamps = el('span', 'hr-lamps'), note = el('span', 'hr-note');
  const chip = el('div', 'hud-red', lamps, el('span', 'hr-words', el('b', '', say.name), note));
  chip.hidden = true;
  chip.setAttribute('role', 'status');
  today(root).append(chip);

  const flash = el('div', 'hud-flash'), page = el('div', 'hud-cleared');
  flash.hidden = page.hidden = true;
  page.addEventListener('mousedown', e => e.preventDefault()); // no button takes the focus
  root.append(flash, page);

  let was = null, age = 0, sawCard = false, after = 0, told = false, out = 0;

  function flare(white) {
    if (calm.matches) return;
    flash.className = `hud-flash${white ? ' white' : ''}`;
    flash.hidden = false;
    flash.getAnimations().forEach(a => a.cancel());
    flash.animate([{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 0 }], { duration: white ? 1100 : 900, easing: 'ease-out' }).onfinish = () => { flash.hidden = true; };
  }

  const list = (cls, title, items) => el('div', cls, el('b', '', title), el('ul', '', ...items.map(text => el('li', '', text))));

  function cleared() {
    if (!page.hidden) return;
    root.classList.add('hr-woke'); // you wake at a port behind a cover (game/beside.js): red.css makes it gentle in the calm setting
    setTimeout(() => root.classList.remove('hr-woke'), 3000);
    const close = el('button', 'hc-close', end.end);
    close.type = 'button';
    close.addEventListener('click', () => { page.hidden = true; });
    page.replaceChildren(el('b', 'hc-title', end.title), el('p', 'hc-why', end.why),
      el('div', 'hc-cols', list('hc-gone', end.lost, end.gone), list('hc-kept', end.kept, end.keep)), close);
    page.hidden = false;
    age = after = 0;
    sawCard = false;
    flare(true);
    if (!calm.matches) page.animate([{ opacity: 0, translate: '-2em -50%' }, { opacity: 1, translate: '0 -50%' }], { duration: 500, delay: 250, fill: 'backwards', easing: 'ease-out' });
  }

  let shown = '';
  const light = (n, of, words) => {
    if (shown === `${n} ${of} ${words}`) return; // the same lamps stay: theirs is a blink that must not start again
    shown = `${n} ${of} ${words}`;
    lamps.replaceChildren(...Array.from({ length: of }, (_, i) => el('i', i < n ? 'on' : '')));
    note.textContent = words;
    chip.classList.toggle('last', n >= of - 1);
    chip.classList.toggle('dark', !n);
  };

  function set(model) {
    const now = redOf(model);
    if (!now) { chip.hidden = true; was = null; return; }
    if (wasCleared(was, now)) cleared();
    if (now.n) {
      out = 0;
      light(now.n, now.of, now.n >= now.of ? end.title : now.n >= now.of - 1 ? say.two : say.one);
    } else if (was?.n && was.day !== now.day) {
      out = OUT;
      light(0, now.of, say.out);
    }
    chip.hidden = !now.n && !(out > 0);
    if (was && now.n > was.n && now.n < now.of) {
      flare(false);
      if (!calm.matches) chip.animate([{ scale: 1.45 }, { scale: 1 }], { duration: 800, easing: 'cubic-bezier(.2, 1.6, .4, 1)' });
      if (!told && now.n === 1) { told = true; hands?.banner?.show({ key: 'red', tone: 'red', ...say.first, close: all.day.close }); }
    }
    was = now;
  }

  // the page stays while its card is up, and goes a moment after it; with no card it goes by itself
  function update(dt) {
    if (out > 0 && !reading() && (out -= dt) <= 0) chip.hidden = true;
    if (page.hidden) return;
    age += dt;
    if (reading()) { sawCard = true; after = 0; }
    else if (sawCard && (after += dt) > 1.5) page.hidden = true;
    if (!sawCard && age > 13) page.hidden = true;
  }

  return { set, cleared, update };
}
