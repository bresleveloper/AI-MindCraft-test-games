// Over the picture: 'body' (architecture.md, section 5): the outline of you, its parts and their keys. A part that is
// yours is drawn in its maker's colour, one that is not yet is dashed. A key shows only for a verb that works (critique,
// C8). model: as cast.wear() takes it, { eye, voice, arms, heart, legs, switch: [maker, drawn 0..1] | null }, with
// ready: { legs: 0..1 } for the recharge and works: ['ping', 'dash'] for the verbs that work. From
// game/hud/body.js. SCREEN's file, with body.css.
import { el, sheet, you } from './frame.js';
import { words } from './words.js';

const ORDER = ['eye', 'voice', 'arms', 'heart', 'legs', 'switch'];
const WORKS = ['ping', 'dash']; // the verbs of the first part of the big island
// each part's verb as `works` names it (core.js): the story's own word for it may be another (REACH for 'grab')
const DOES = { eye: 'ping', voice: 'call', arms: 'grab', legs: 'dash' };
const FACTIONS = ['wardens', 'strays', 'socks']; // whose parts have a colour (body.css); anybody else's is your own
// a limb: the outline of a line with round ends, from a to b, r thick
function limb([x1, y1], [x2, y2], r) {
  const a = Math.atan2(y2 - y1, x2 - x1), s = Math.sin(a) * r, c = Math.cos(a) * r;
  const at = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
  return `M${at(x1 + s, y1 - c)}L${at(x2 + s, y2 - c)}A${r},${r} 0 0 1 ${at(x2 - s, y2 + c)}L${at(x1 - s, y1 + c)}A${r},${r} 0 0 1 ${at(x1 + s, y1 - c)}Z`;
}
const DRAWING = {
  switch: '<rect x="56.5" y="45" width="9" height="9" rx="2"/>', // on your back: drawn under the chest, and only once it is yours
  arms: `<path d="${limb([28, 47], [17, 90], 5.5)}"/><path d="${limb([72, 47], [83, 90], 5.5)}"/>`,
  legs: `<path d="${limb([43, 92], [39, 134], 6.2)}"/><path d="${limb([57, 92], [61, 134], 6.2)}"/><ellipse cx="36.5" cy="144" rx="9" ry="4"/><ellipse cx="63.5" cy="144" rx="9" ry="4"/>`,
  heart: '<path d="M35 41H65Q70 41 69 46L64 81Q63 86 58 86H42Q37 86 36 81L31 46Q30 41 35 41Z"/><circle class="core" cx="50" cy="57" r="7"/>',
  eye: '<circle cx="50" cy="20" r="16"/><circle class="core" cx="50" cy="18.5" r="6.5"/>',
  voice: '<path class="mouth" d="M43 28.5Q50 34.5 57 28.5"/>',
};

export function create(root, data) { // → { set(model), update(dt) }
  sheet('body');
  const say = words(data), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const drawing = el('div', 'drawing');
  drawing.innerHTML = `<svg viewBox="0 0 100 150" aria-hidden="true">${['switch', 'arms', 'legs', 'heart', 'eye', 'voice'].map(id => `<g data-part="${id}">${DRAWING[id]}</g>`).join('')}</svg>`;
  const svg = drawing.firstElementChild;
  const rows = Object.fromEntries(ORDER.map(id => {
    const row = el('li', '', el('kbd', '', say.keys[id] ?? ''), el('span', 'what'), el('span', 'note'), el('i', 'charge', el('i')));
    row.dataset.part = id;
    return [id, row];
  }));
  const box = el('div', 'you-body', el('b', 'title', say.body), el('div', 'you-row', drawing, el('ul', 'verbs', ORDER.map(id => rows[id]))), el('small', '', say.bodyKey));
  box.hidden = true;
  const corner = you(root);
  corner.prepend(box); // you come first, the sides beside you

  let had = null; // the parts you had at the last set
  function set(model) {
    if (!model) { box.hidden = true; return; }
    const parts = model.parts ?? model, works = model.works ?? WORKS;
    box.hidden = false;
    const now = new Set();
    for (const id of ORDER) {
      const part = parts[id] === undefined && id === 'eye' ? ['own', 1] : parts[id]; // you have had your eye all along
      const [by, drawn] = Array.isArray(part) ? part : part ? [part.by ?? 'own', part.drawn ?? 1] : [null, 0];
      const maker = by ? [by, `${by}s`].find(one => FACTIONS.includes(one)) ?? 'own' : null; // as cast/model.js does
      if (maker) now.add(id);
      const group = svg.querySelector(`[data-part="${id}"]`), row = rows[id];
      const state = maker ? `by-${maker}` : 'missing';
      group.setAttribute('class', state);
      for (const shape of group.children) { // a part that is being drawn grows along its line
        const growing = Boolean(maker) && drawn < 1;
        if (growing) shape.setAttribute('pathLength', '100');
        else shape.removeAttribute('pathLength');
        shape.style.strokeDasharray = growing ? `${Math.round(drawn * 100)} 100` : '';
      }
      // a heart holds more light by itself (its verb in the story); the key is for the other thing it gives, the glide
      const hovers = id === 'heart' && Boolean(maker) && works.includes('hover');
      const { name, note } = say.parts[id], verb = hovers ? say.hover : say.parts[id].verb, does = Boolean(verb) && (hovers || works.includes(DOES[id]));
      row.className = `${state}${does ? ' does' : ''}`;
      row.querySelector('kbd').hidden = !does;
      row.querySelector('.what').textContent = does ? verb : name;
      row.querySelector('.note').textContent = maker && !does ? model.notes?.[id] ?? note ?? '' : '';
      const ready = model.ready?.[id] ?? 1;
      const charge = row.querySelector('.charge');
      charge.hidden = !(does && maker);
      charge.classList.toggle('full', ready >= 1);
      charge.firstElementChild.style.width = `${Math.round(Math.max(0, Math.min(1, ready)) * 100)}%`;
    }
    // a new part draws itself in, once, and the key lights up
    if (had && !calm.matches) for (const id of now) if (!had.has(id)) {
      const group = svg.querySelector(`[data-part="${id}"]`);
      for (const shape of group.children) {
        shape.setAttribute('pathLength', '100');
        shape.animate([{ strokeDasharray: '0 100' }, { strokeDasharray: '100 0' }], { duration: 1300, easing: 'ease-in-out' }).onfinish = () => shape.removeAttribute('pathLength');
      }
      for (const node of [group, rows[id]]) node.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(2) drop-shadow(0 0 6px #FFE3AE)', offset: .5 }, { filter: 'brightness(1)' }], { duration: 1600 });
    }
    had = now;
  }
  return { set, update() {} };
}
