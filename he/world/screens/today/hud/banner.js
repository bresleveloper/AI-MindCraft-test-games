// Over the picture: a short announcement, right side under the round map: a new day and what it brings (day.js), your
// first red light (red.js), a friend's gift that came or went (map.js). One at a time, in the order they came; it waits
// while a card, the menu, the mind or the map is up, and stays long enough to be read (or until you click it away). A card
// that comes up over it ends it, if it has had half its time; else it comes back once, and no more (J3, fault 12).
// Nothing is stopped by it. From game/hud/banner.js: the set's own announcements (day.js, red.js, map.js).
// SCREEN's file, with banner.css.
//   create(root) → { show({ key?, tone, title, lead?, lines?, time? }, close?), update(dt), up }
import { covered, el, sheet } from './frame.js';

// s it stays: 5, and a third of a second for each word, 20 at most
export const stays = note => Math.min(20, 5 + .33 * [note.title, note.lead, ...(note.lines ?? [])].filter(Boolean).join(' ').split(/\s+/).length);

export function create(root) {
  sheet('banner');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const box = el('div', 'hud-banner');
  box.hidden = true;
  box.setAttribute('role', 'status');
  box.addEventListener('mousedown', e => e.preventDefault()); // no button takes the focus
  root.append(box);

  const waiting = [];
  let now = null, left = 0, total = 1, under = 0, over = false, back = false; // over: something covers it · back: it has been back

  function fill(note) {
    const close = el('button', 'hb-close', note.close ?? 'בסדר');
    close.type = 'button';
    close.addEventListener('click', () => { left = 0; });
    const bar = el('i', 'hb-time', el('i'));
    box.dataset.tone = note.tone ?? 'day';
    box.replaceChildren(...[
      el('b', 'hb-title', note.title),
      note.lead ? el('p', 'hb-lead', note.lead) : null,
      ...(note.lines ?? []).map(line => el('p', '', line)),
      close, bar,
    ].filter(Boolean));
  }

  function show(note) {
    if (!note?.title || (note.key && [now, ...waiting].some(n => n?.key === note.key))) return;
    waiting.push(note);
  }

  // under the round map's column, which is as tall as what stands in it (the place, your gifts, the radio)
  function hang(dt) {
    if ((under -= dt) > 0) return;
    under = .25;
    const map = root.querySelector(':scope > .imap'), lowest = root.clientHeight - box.offsetHeight - 60; // over the key hints
    box.style.top = map?.offsetHeight ? `${Math.min(map.offsetTop + map.offsetHeight + 8, Math.max(0, lowest))}px` : '';
  }

  function update(dt) {
    const hidden = covered(root) || Boolean(root.querySelector(':scope > .sortdesk')); // the sorting desk has its side
    if (now && hidden && !over) { // a card has just come up over it
      if (back || left < total / 2) now = null;
      else back = true;
    }
    over = hidden;
    if (now && !hidden && (left -= dt) <= 0) now = null;
    if (!now && !hidden && waiting.length) {
      now = waiting.shift();
      back = false;
      total = left = now.time ?? stays(now);
      fill(now);
      box.hidden = false;
      if (!calm.matches) box.animate([{ opacity: 0, translate: '2em 0' }, { opacity: 1, translate: '0 0' }], { duration: 300, easing: 'ease-out' });
    }
    box.hidden = !now || hidden;
    if (box.hidden) { under = 0; return; }
    hang(dt);
    box.querySelector('.hb-time > i').style.width = `${(100 * Math.max(0, left) / total).toFixed(1)}%`;
  }

  return { show, set() {}, update, get up() { return !box.hidden; } };
}
