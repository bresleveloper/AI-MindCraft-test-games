// Where the pieces over the picture stand, made once for a page: your numbers, traits, job and NEXT at the top where a
// line starts; you and the three sides at the bottom there (art direction, section 10: nothing in the top middle). Each
// piece's sheet is linked when the piece is first made. SCREEN's file, with frame.css.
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
