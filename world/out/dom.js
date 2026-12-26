// What OUT lays over the picture (out/party.css): the dark, the boxes of your eye, the things you had wrong, the last
// look through the Window.
// OUT's file. Words come from outside; nothing here decides anything.
//   const dom = createDom(root)    root: #game. Everything lies under the cards, which the game adds after it
export function createDom(root) {
  const el = (tag, className, ...inside) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...inside.filter(x => x !== null && x !== undefined));
    return node;
  };
  if (!document.querySelector('link[data-out]')) {
    const link = Object.assign(el('link'), { rel: 'stylesheet', href: new URL('./party.css', import.meta.url).href });
    link.dataset.out = '';
    document.head.append(link);
  }
  const fade = el('div', 'out-fade'), layer = el('div', 'out-layer', fade);
  root.prepend(layer);

  // the dark, or the white of the sun: to 0..1 in so many seconds
  function dark(to, seconds = .8, white = false) {
    fade.classList.toggle('white', white);
    fade.style.setProperty('--fade', `${seconds}s`);
    fade.style.opacity = String(to);
  }

  // boxes: [{ key, label, x, y, w, h, gold }] in px of the screen. Those not listed go
  const boxes = new Map();
  function mark(list = []) {
    const keep = new Set();
    for (const b of list) {
      keep.add(b.key);
      let one = boxes.get(b.key);
      if (!one) {
        one = el('div', `out-box${b.gold ? ' gold' : ''}${b.below ? ' below' : ''}`, el('span'));
        boxes.set(b.key, one);
        layer.append(one);
      }
      one.firstChild.textContent = b.label;
      Object.assign(one.style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` });
    }
    for (const [key, one] of boxes) if (!keep.has(key)) {
      boxes.delete(key);
      one.classList.add('leaving');
      setTimeout(() => one.remove(), 750);
    }
  }

  // ---- who has something to say: a bubble over each head. ready: the one that Enter (or a click) talks to now ----
  const bubbles = new Map();
  function talk(list = [], words = '', act = null) {
    const keep = new Set();
    for (const b of list) {
      keep.add(b.key);
      let one = bubbles.get(b.key);
      if (!one) {
        one = el('div', 'out-talk', el('kbd', '', 'Enter'), el('span', '', words));
        bubbles.set(b.key, one);
        layer.append(one);
      }
      one.onclick = b.ready ? act : null;
      one.classList.toggle('ready', b.ready);
      one.classList.toggle('echo', Boolean(b.echo)); // a spot, not a person
      Object.assign(one.style, { left: `${b.x}px`, top: `${b.y}px` });
    }
    for (const [key, one] of bubbles) if (!keep.has(key)) {
      bubbles.delete(key);
      one.remove();
    }
  }

  // ---- the things you had wrong, as lines (critique, C2): out here there is no HUD, so they stand at the side for a
  // moment when they come. lines: [{ was, is }], count: how many there are by now; null puts them away
  let had = null, hadKey = '';
  function wrong(title, lines, count = 0) {
    const key = lines?.length ? JSON.stringify([count, lines]) : '';
    if (key === hadKey) return;
    hadKey = key;
    had?.remove();
    had = key ? el('div', 'out-wrong', el('h4', '', `${title} (${count})`), ...lines.map(x => el('p', '', el('s', '', x.was), el('b', '', x.is)))) : null;
    if (had) layer.append(had);
  }

  // ---- the last look ----
  let view = null;
  function window_(photo) {
    if (view) return view;
    const img = el('img');
    img.alt = '';
    if (photo) img.src = photo;
    const pane = el('div', 'out-pane', img);
    const ledge = el('div', 'out-ledge');
    const glows = ['#8FF5E1', '#FFB84D', '#B28CFF', '#8FB8FF', '#FF8FC4', '#C8FF5A', '#8FF5E1', '#FFD27A'];
    [7, 13.5, 19, 27, 37, 44, 52, 58].forEach((left, i) => {
      const w = el('i', 'out-wisp');
      w.style.left = `${left}vw`;
      w.style.setProperty('--glow', glows[i]);
      w.style.animationDelay = `${-i * .7}s`;
      if (i % 3 === 1) w.style.bottom = '6vh';
      ledge.append(w);
    });
    const little = el('i', 'out-wisp little');
    little.style.left = '32vw';
    little.style.setProperty('--glow', '#FFE3A8');
    ledge.append(little);
    view = { node: el('div', 'out-window', el('div', 'stars'), pane, ledge), img, little };
    layer.append(view.node);
    requestAnimationFrame(() => requestAnimationFrame(() => view?.node.classList.add('on')));
    return view;
  }

  // a line under the picture, on it, as somebody writes on a photo
  let under = null;
  function caption(text) {
    if (under || !view || !text) return;
    under = el('p', 'under', text); // not 'caption': that is the game's own word
    view.img.parentElement.prepend(under); // the second picture, when it takes its turn, covers it
  }

  // a second picture that takes turns with the first in the same frame (TWO OF YOU; the truce; the garage of who
  // stayed). clocks:
  // the two times of day, so that they are not taken for one picture. → true the one time it is put there
  let other = null;
  function second(photo, clocks = null) {
    if (other || !view || !photo) return false;
    const img = el('img');
    img.alt = '';
    img.src = photo;
    other = el('div', 'second', img, clocks ? el('span', 'clock', clocks[1]) : null);
    if (clocks) view.img.after(el('span', 'clock', clocks[0]), other);
    else view.img.after(other);
    return true;
  }

  return { dark, mark, talk, wrong, window: window_, second, caption, get windowShown() { return Boolean(view); }, layer };
}
