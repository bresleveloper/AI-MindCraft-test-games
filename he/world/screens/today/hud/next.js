// Over the picture: 'next' (architecture.md, section 5): NEXT, with its gold edge. model: null, a line of text, or
// { id?, text, far? (metres; null: not measured), also?, follow? }. near(metres) says how far without new words.
// From game/hud/next.js. SCREEN's file, with next.css.
import { el, sheet, top } from './frame.js';

export function create(root, data) { // → { set(model), near(metres), update(dt) }
  sheet('next');
  const said = data?.ui?.hud ?? {};
  const what = el('span', 'what'), far = el('span', 'far'), also = el('span', 'also');
  const box = el('p', 'next', el('b', '', said.next ?? 'הצעד הבא'), what, far, also);
  box.hidden = true;
  top(root).append(box);
  let drawn = '', metres = null, follow = false;
  // in steps of 5 m, so that it does not flicker
  function paint() {
    const m = metres === null || metres === undefined ? '' : (said.away ?? '{m} מ׳').replace('{m}', Math.max(5, Math.round(metres / 5) * 5));
    const way = [m, m && follow ? said.follow : ''].filter(Boolean).join(', ');
    const text = way ? ` · ${way}` : '';
    if (far.textContent !== text) far.textContent = text;
  }
  return {
    set(model) {
      const n = typeof model === 'string' ? { text: model } : model;
      box.hidden = !n?.text;
      if (!n?.text) { drawn = ''; return; }
      if (n.far !== undefined) metres = n.far;
      follow = Boolean(n.follow);
      also.textContent = n.also ?? '';
      paint();
      if (n.text === drawn) return;
      drawn = n.text;
      what.textContent = n.text;
      // new: it comes in and its edge lights up, once
      box.classList.remove('new');
      void box.offsetWidth;
      box.classList.add('new');
    },
    near(value) {
      metres = value;
      paint();
    },
    update() {},
  };
}
