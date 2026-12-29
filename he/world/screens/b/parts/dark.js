// THE DARK (docs/visual-comm/plan-b.md 5.15 and 5.16): one part for every kind of it (drill, blackout, night, sleep, sun,
// wake). The veil lies under the glass, so that what is said and what is gold still shine; in the blackout it has a hole
// round you, who shine too. THE DRILL alone lies over the glass: nothing on it, no key, no pointer, and when it is over
// everything is born again at once. The others read the state `dark` themselves (the map and the rows leave, the numbers
// burn low); those that ask are told as well: glass.emit('dark:leave' | 'dark:born'). Packet B6.
const PAINT = { // the dark and the white, as each world has them (screens/today/extras.js)
  out: { dark: '#020309', white: '#FFF5E4' },
  sea: { dark: '#05070D', white: 'radial-gradient(circle at 50% 55%,rgba(226,240,255,.96),rgba(120,150,210,.92))' },
  land: { dark: '#05070D', white: '#E9F2FF' },
};
const CSS = `
.b-veil-dark { position: absolute; inset: 0; z-index: -2; pointer-events: none; opacity: 0; display: none; will-change: opacity; } /* a layer of its own: the letters over it keep grey edges */
.b-black { position: absolute; inset: 0; z-index: 100; background: #000; cursor: none; pointer-events: auto; }
.b-glass.b-drill > :not(.b-black) { visibility: hidden !important; }
`;

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  const sheet = el('style', '', CSS), veil = el('div', 'b-veil-dark');
  glass.root.append(sheet, veil);
  let state = null, black = null, painted = '', last = .18, fading = 0, reborn = 0;

  const world = () => (link.now('out') || link.now('settings')?.world === 'out' ? 'out' : link.now('settings')?.world === 'sea' ? 'sea' : 'land');

  function paint() {
    let next;
    if (state.why === 'blackout') { // the island goes dark; you do not
      const S = glass.sizes(), you = link.where('you');
      const x = Math.round(you?.x ?? S.W / 2), y = Math.round(you?.y ?? S.H * .6), r = Math.round(Math.max(130 * S.u, 2.5 * (you?.r ?? 0)));
      next = `radial-gradient(circle at ${x}px ${y}px, rgba(5,7,13,0) ${r}px, rgba(5,7,13,.92) ${3 * r}px)`;
    } else next = PAINT[world()][state.white ? 'white' : 'dark'];
    if (next !== painted) veil.style.background = painted = next;
  }

  function drill(on) {
    if (Boolean(black) === on) return;
    if (on) {
      black = el('div', 'b-black');
      glass.root.append(black);
      document.activeElement?.blur?.();
      glass.emit('dark:leave');
    } else {
      black.remove();
      black = null;
      reborn = 2; // the frame after next: the others have found their places again
    }
    glass.root.classList.toggle('b-drill', on);
  }

  function born() {
    link.sound('spark');
    for (const node of glass.root.children) {
      if (node === veil || node.tagName === 'STYLE' || node.classList.contains('b-off')) continue;
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      node.animate([glass.calm ? { opacity: 0, offset: 0 } : { opacity: 0, scale: '.94', offset: 0 }], { duration: 400, easing: 'ease-out' });
    }
    glass.emit('dark:born');
  }

  glass.keys.on(200, (cap, down, event) => Boolean(black && down && !/^F\d+$/.test(event?.code ?? ''))); // no key works

  link.on('dark', m => {
    const drilling = m?.why === 'drill' && m.to > 0;
    drill(drilling);
    clearTimeout(fading);
    if (drilling) {
      veil.style.display = '';
      veil.style.opacity = '0';
      return;
    }
    if (!m) { // it thins, and then it is gone
      veil.style.opacity = '0';
      state = null;
      fading = setTimeout(() => { veil.style.display = ''; painted = ''; }, 1000 * last);
      return;
    }
    state = m;
    last = Math.max(.18, m.secs);
    if (veil.style.display !== 'block') {
      veil.style.display = 'block';
      void veil.offsetWidth; // it has to have been nothing, or it does not fade in
    }
    veil.style.transition = m.secs ? `opacity ${m.secs}s ease` : 'none';
    paint();
    veil.style.opacity = String(m.to);
  });

  return {
    wants: () => [],
    put() {},
    frame() {
      if (state?.why === 'blackout') paint(); // you move
      if (reborn && !--reborn) born();
    },
    probe: () => ({}),
    end() {
      clearTimeout(fading);
      glass.root.classList.remove('b-drill');
      for (const node of [sheet, veil, black]) node?.remove();
    },
  };
}
