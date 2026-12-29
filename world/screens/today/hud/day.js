// The day (M3-3): a chip under your lights says which day it is and when the party is; when a new day comes, an
// announcement (banner.js) says what it brings. From Thursday morning that is red lights and being CLEARED, so the
// player hears of them the moment they begin. From game/hud/day.js. SCREEN's file, with day.css.
//   create(root, data, hands) → { set(day 0..3, the parts on the bench), update() }
import { el, sheet, today } from './frame.js';
import { words } from './words.js';

// the day's name: ui.json `day` (story-4) says the first three, and `noon` if it likes
export const dayNames = (say, own = {}) => [own.wednesday ?? say[0], own.night ?? say[1], own.thursday ?? say[2], own.noon ?? say[3]];

// what a new day announces
export function newsOf(say, names, day) {
  const red = day === 2;
  return { key: `day${day}`, tone: red ? 'red' : 'day', title: names[day], ...(red ? { lead: say.reds.lead, lines: say.reds.lines } : { lines: say.news[day] }), close: say.close };
}

export function create(root, data, hands = {}) {
  sheet('day');
  const say = words(data).day, names = dayNames(say.names, data?.ui?.day);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const name = el('b'), party = el('span'), chip = el('div', 'hud-day', name, party);
  chip.hidden = true;
  today(root).prepend(chip);
  let day = null;

  function set(model) {
    if (!Number.isInteger(model)) return;
    const d = Math.max(0, Math.min(3, model));
    name.textContent = names[d];
    party.textContent = say.party[d];
    chip.dataset.day = d;
    chip.hidden = false;
    if (day !== null && d > day) {
      hands.banner?.show(newsOf(say, names, d));
      if (!calm.matches) chip.animate([{ scale: 1.25, filter: 'brightness(1.8)' }, { scale: 1, filter: 'none' }], { duration: 900, easing: 'ease-out' });
    }
    day = d;
  }

  return { set, update() {} };
}
