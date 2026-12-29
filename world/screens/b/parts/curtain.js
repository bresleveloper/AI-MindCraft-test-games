// THE CURTAIN between two chapters (docs/visual-comm/plan-b.md 5.13): the picture of where you go, darkened, its day and
// its title, what is said of it line by line, and ↑ filling with gold while the next page comes. On daylight the picture is
// washed white and the words are ink. The state says nothing of how far it has come, so the gold creeps and never arrives.
// Packet B6.
const CSS = `
.b-curtain { position: absolute; inset: 0; z-index: 30; overflow: hidden; pointer-events: none; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: max(8px, calc(var(--b-u) * 18px)); padding: 4% 8%; text-align: center; background: radial-gradient(120% 90% at 50% 30%, #1C2752, #0A1030 55%, #05070D); transition: opacity .8s ease-in; }
.b-calm .b-curtain { transition: opacity .2s linear; }
.b-curtain > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.b-curtain > i { position: absolute; inset: 0; background: rgba(4, 8, 22, .66); }
.b-curtain > :not(img, i) { position: relative; max-width: 100%; will-change: transform; } /* a layer of its own: no coloured fringes on the letters */
.b-curtain__when { font-size: var(--b-M); line-height: 1.3; font-weight: 700; letter-spacing: .14em; color: var(--b-dim); }
.b-curtain__title { font-size: var(--b-XXL); line-height: 1.15; font-weight: 700; letter-spacing: .04em; text-wrap: balance; }
.b-curtain__line { font-size: var(--b-M); line-height: 1.35; max-width: 34em; text-wrap: balance; transition: opacity .5s ease-out; }
.b-curtain .b-cap { margin-top: max(10px, calc(var(--b-u) * 30px)); position: relative; isolation: isolate; overflow: visible; }
.b-curtain--light { background: #FFF7E6; color: var(--b-ink); }
.b-curtain--light > i { background: rgba(255, 249, 236, .8); }
.b-curtain--light .b-curtain__when { color: #4A3310; }
.b-curtain--light .b-shade { text-shadow: none; }
.b-glass[dir="rtl"] .b-curtain__when, .b-glass[dir="rtl"] .b-curtain__title { letter-spacing: 0; }
`;
const STEP = .6; // s between two lines

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  const sheet = el('style', '', CSS);
  glass.root.append(sheet);
  let node = null, model = null, shown = '', born = null, gauge = null, cap = null, old = null, gone = 0;
  const drop = () => { // the one that is fading out
    clearTimeout(gone);
    old?.remove();
    old = null;
  };

  // a name for the game's pictures, or an address
  const address = still => (!still ? '' : /[./]/.test(still) ? still : link.still(still) || '');

  function build(m) {
    const veil = el('i'), src = address(m.still), picture = src ? el('img') : null;
    if (picture) {
      picture.alt = '';
      picture.onerror = () => picture.remove(); // no still: the dark is enough, not a broken picture
      picture.src = src;
      picture.dataset.bCheckPicture = ''; // a photograph of the world, not the gold of the glass (check/b.mjs)
    }
    const lines = (m.lines ?? []).map(text => el('p', 'b-curtain__line b-shade', text));
    cap = kit.cap('up', { size: 'large' });
    gauge = el('i');
    Object.assign(gauge.style, { position: 'absolute', left: '-2px', right: '-2px', bottom: '-2px', height: '0', borderRadius: 'inherit', background: 'linear-gradient(180deg, var(--b-gold-hi), var(--b-gold-lo))' });
    for (const child of cap.children) Object.assign(child.style, { position: 'relative', zIndex: '1' });
    cap.prepend(gauge);
    node.className = `b-curtain${m.light ? ' b-curtain--light' : ''}`;
    node.replaceChildren(...[picture, veil, el('p', 'b-curtain__when b-shade', m.when), el('h1', 'b-curtain__title b-shade', m.title), ...lines, cap].filter(Boolean));
  }

  link.on('curtain', m => {
    model = m;
    if (!m) {
      if (!node) return;
      drop();
      old = node;
      node = null;
      shown = '';
      old.style.opacity = '0';
      gone = setTimeout(drop, 900);
      return;
    }
    const key = JSON.stringify(m);
    if (node && key === shown) return;
    if (!node) {
      drop();
      node = el('div', 'b-curtain');
      node.style.opacity = '0';
      glass.root.append(node);
      born = null;
    }
    shown = key;
    build(m);
    void node.offsetWidth; // it has to have been nothing, or it does not fade in
  });

  return {
    wants: () => [],
    put() {},
    frame(t) {
      if (!node || !model) return;
      born ??= t;
      node.style.opacity = '1';
      const age = t - born;
      [...node.querySelectorAll('.b-curtain__line')].forEach((line, i) => { line.style.opacity = glass.calm || age >= .4 + i * STEP ? '1' : '0'; });
      const share = Math.min(.96, 1 - Math.exp(-age / 2.5));
      gauge.style.height = `${share * 100}%`;
      cap.style.color = share > .55 ? 'var(--b-ink)' : '';
    },
    probe: () => ({}),
    end() {
      drop();
      node?.remove();
      sheet.remove();
    },
  };
}
