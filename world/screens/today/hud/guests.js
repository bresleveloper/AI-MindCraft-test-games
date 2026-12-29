// Over the picture: 'guests' (architecture.md, section 5): how many will come to the party, beside your numbers. Not
// before there is one (critique, C8). model: null, a number, or { n, of }. From
// game/hud/guests.js. SCREEN's file, with guests.css.
import { figure } from './number.js';
import { words } from './words.js';

export function create(root, data) { // → { set(model), update(dt) }
  const say = words(data);
  let number = null; // made when the first guest is there: until then there is nothing on the screen
  return {
    set(model) {
      const m = typeof model === 'number' ? { n: model } : model;
      if (!(m?.n > 0)) { number?.set(null); return; }
      number ??= figure(root, data, 'guests', 'guests');
      number.set({ value: m.n, name: say.guests, tip: m.of ? say.of.replace('{cap}', m.of) : '' });
    },
    update() {},
  };
}
