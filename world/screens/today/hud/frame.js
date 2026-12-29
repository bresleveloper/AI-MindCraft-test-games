// Where the pieces over the picture stand, made once for a page: your numbers, traits, job and NEXT at the top where a
// line starts; you and the three sides at the bottom there (art direction, section 10: nothing in the top middle). Each
// piece's sheet is linked when the piece is first made. From game/hud/frame.js. SCREEN's file, with frame.css.
export function el(tag, className = '', ...inside) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...inside.flat().filter(x => x !== null && x !== undefined && x !== false && x !== ''));
  return node;
}

export function sheet(name) {
  const href = new URL(`./${name}.css`, import.meta.url).href;
  if (!document.querySelector(`link[href="${href}"]`)) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));
}

function held(root, className) {
  sheet('frame');
  let node = root.querySelector(`:scope > .${className}`);
  if (node) return node;
  node = el('div', className);
  node.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); }); // no button takes the focus
  root.append(node);
  return node;
}

export const top = root => held(root, 'isle-top');
export const you = root => held(root, 'you');
export function numbers(root) {
  const column = top(root);
  return column.querySelector(':scope > .numbers') ?? column.appendChild(el('ul', 'numbers'));
}
// the row under them: the day (day.js) and, beside it, your red lights (red.js). Empty, it is not there
export function today(root) {
  const column = top(root);
  return column.querySelector(':scope > .today') ?? column.appendChild(el('div', 'today'));
}
// what a card, a question, the menu, the mind, the end card or H covers: the announcements wait for it
export const COVERED = /\b(reading|asking|sheeted|mirrored|ended|hidden)\b/;
export const covered = root => COVERED.test(root.className) || Boolean(root.querySelector(':scope > .atlas:not([hidden]), :scope > .start'));
