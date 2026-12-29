// WHAT CHANGED, FLYING (docs/visual-comm/plan-b.md, 5.19). A chip flies 0.6 s in a low arc from what gave it to its number;
// then the number counts (that is the part's, when the promise resolves). A loss falls off its number. A part is born by
// flying out of what gave it. All of it waits its turn (turns.js).

export function createChips({ layer, kit, turns, link, sizes, calm = false }) {
  // where something is: a ref of where(), a point { x, y }, or an element of the glass
  const spot = what => {
    if (!what) return null;
    if (what.getBoundingClientRect) { const r = what.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }
    return typeof what === 'object' && !Array.isArray(what) ? what : link.where(what);
  };
  const found = what => (typeof what === 'string' ? layer.querySelector(`[data-b="${CSS.escape(what)}"]`) : what);
  const glow = node => { node.classList.add('b-new'); setTimeout(() => node.classList.remove('b-new'), 4000); };

  function fly(from, to, delta) {
    let a = spot(from), b = spot(to);
    if (!b) return null;
    const u = sizes().u, loss = delta.by < 0;
    if (loss || !a) a = b; // a loss starts at its number and falls
    if (loss) b = { x: a.x, y: a.y + 90 * u };
    const node = kit.delta(delta);
    node.dataset.fly = '';
    Object.assign(node.style, { position: 'absolute', left: '0', top: '0' });
    layer.append(node);
    const w = node.offsetWidth, h = node.offsetHeight, mid = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - (loss ? 0 : 60 * u) };
    const along = (t, k) => (1 - t) ** 2 * a[k] + 2 * (1 - t) * t * mid[k] + t * t * b[k];
    node.animate([0, .2, .4, .6, .8, 1].map(t => ({ transform: `translate(${along(t, 'x') - w / 2}px, ${along(t, 'y') - h / 2}px)`, opacity: loss ? 1 - t : 1 })), { duration: 600, easing: 'ease-in-out', fill: 'forwards' });
    return node;
  }

  return {
    // → a promise: the chip has landed (at once when it gave up waiting, and in calm mode). delta: { key, by, name }
    chip(from, to, delta) {
      return new Promise(done => {
        let node = null;
        turns.ask({ name: 'chip', secs: .6, wait: 6, go: () => { node = fly(from, to, delta); }, skip: done, done: () => { node?.remove(); done(); } });
      });
    },
    // what: an element, or the data-b of one (put it in its box first). It flies out of `from` and glows mint a while
    born(what, from) {
      const node = found(what);
      if (node && !calm) node.style.opacity = '0'; // not there until its turn
      return new Promise(done => turns.ask({
        name: 'born', secs: .6,
        go: () => {
          const n = found(what);
          if (!n) return;
          n.style.opacity = '';
          const r = n.getBoundingClientRect(), a = spot(from);
          if (a) n.animate([{ translate: `${a.x - r.x - r.width / 2}px ${a.y - r.y - r.height / 2}px`, scale: '.3', opacity: .4 }, { translate: '0 0', scale: '1', opacity: 1 }], { duration: 600, easing: 'ease-out' });
          glow(n);
        },
        skip: () => { const n = found(what); if (n) { n.style.opacity = ''; glow(n); } },
        done,
      }));
    },
  };
}
