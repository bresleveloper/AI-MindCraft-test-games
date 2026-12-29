// Your traits under your numbers (docs/visual-comm/plan-b.md 5.9): flat tags, one a row, the newest on top, at most six, and
// "+3" opens the whole list on the B sheet. The raised − folds them to one row, "your traits 4 [+]" (the keys − and + too),
// and it stays as you left it; while somebody talks (a card, or a line in somebody's bubble) the list folds by itself and
// comes back after. A new one flies from its circle into the list, and its circle is named in mint for 2 s. Packet B1.
import { STRENGTH } from '../place.js';

const MOST = 6, NAMED = 2; // tags, s
const MEMORY = 'aimindcraft-he-world-b', TODAY = 'aimindcraft-he-traits';
const FOLD_KEYS = { Minus: true, NumpadSubtract: true, Equal: false, NumpadAdd: false };

export function create(glass) {
  const { kit, link, store } = glass;
  const panel = glass.root.appendChild(kit.panel());
  panel.classList.add('b-at', 'b-off');
  panel.style.padding = 'calc(var(--b-u) * 2px) calc(var(--b-u) * 12px) calc(var(--b-u) * 4px)';
  const circle = glass.root.appendChild(kit.el('div', 'b-at b-off')); // the name of a new circle, on the world

  const memory = () => { try { return JSON.parse(store.get(MEMORY) ?? 'null') ?? {}; } catch { return {}; } };
  let userFold = (memory().traits ?? store.get(TODAY)) === 'folded';
  let hud = null, card = null, film = null, title = null, curtain = null, dark = null, lesson = null, line = null;
  let known = null, auto = false, peek = null, stale = true, drawn = '', clock = 0, size = [0, 0], sizes = null, circleSize = [0, 0], naming = null;
  const circles = new Map(); // text → the ref of its circle, as a trait moment said it

  const folded = () => (auto ? peek ?? true : userFold);
  const fit = node => { const [w, h] = kit.measure(node); return [w + 1, h]; }; // whole pixels: a part of one less would wrap it
  function fold(to) {
    if (auto) peek = to;
    else {
      userFold = to;
      store.set(MEMORY, JSON.stringify({ ...memory(), traits: to ? 'folded' : 'open' }));
    }
    stale = true;
  }

  function button(sign) {
    const node = kit.step(sign);
    node.setAttribute('aria-label', glass.words('walk').traits ?? '');
    node.addEventListener('mousedown', e => e.preventDefault()); // Enter would press it again
    node.addEventListener('click', () => fold(!folded()));
    if (lesson?.id === 'fold') kit.rim(node, 'var(--b-gold)');
    return node;
  }

  // where the circle of a trait is: round your mind for what you took in, round your rules for what you turned down
  const circleOf = (list, i) => circles.get(list[i].text) ?? `you:${list[i].rule ? 'rule' : 'mind'}:${list.slice(0, i).filter(t => t.rule === list[i].rule).length}`;

  function name(ref, text) {
    const pill = kit.pill(text);
    pill.classList.add('b-mint');
    circle.replaceChildren(pill);
    circleSize = fit(circle);
    naming = { ref, until: clock + NAMED };
  }

  function draw() {
    const S = glass.sizes(), list = hud?.traits ?? [], shut = folded();
    const sum = JSON.stringify([shut, lesson?.id === 'fold', list.map(t => t.text)]);
    stale = false;
    // the hud changes with every light: a tag that is flying in is left alone
    if (S === sizes && sum === drawn && (known || !hud)) return;
    sizes = S;
    drawn = sum;
    const row = (high, ...kids) => {
      const node = kit.el('div', '', ...kids);
      Object.assign(node.style, { display: 'flex', height: `${high}px`, gap: 'calc(var(--b-u) * 14px)', alignItems: 'center', whiteSpace: 'nowrap' });
      return node;
    };
    const label = kit.el('b', 'b-S b-shade', shut ? `${glass.words('walk').traits ?? ''} ${list.length}` : glass.words('walk').traits ?? '');
    const rows = [shut ? row(S.traits.head, label, button('plus')) : row(S.traits.row, button('minus'), label)];
    const tags = []; // by the trait's place in the list
    if (!shut) {
      for (let i = list.length - 1; i >= 0 && i >= list.length - MOST; i--) {
        const tag = kit.tag(list[i].text);
        tags[i] = tag;
        const node = row(S.traits.row, tag);
        node.style.alignItems = 'flex-start';
        rows.push(node);
      }
      if (list.length > MOST) {
        const more = kit.button(`+${list.length - MOST}`);
        more.dir = 'ltr'; // in Hebrew too it reads +3, not 3+
        more.dataset.press = 'mind'; // the whole list is on the B sheet
        more.addEventListener('mousedown', e => e.preventDefault());
        rows.push(row(S.traits.row, more));
      }
    }
    panel.replaceChildren(...rows);
    panel.style.maxWidth = `${S.traits.w}px`;
    size = fit(panel);

    // what is new flies from its circle into the list, and the circle is named
    const texts = list.map(t => t.text);
    if (known) {
      for (let i = 0; i < list.length; i++) {
        if (known.has(texts[i])) continue;
        const from = circleOf(list, i);
        glass.born(tags[i] ?? label, from);
        link.sound('spark');
        name(from, texts[i]);
      }
    }
    if (hud) known = new Set(texts);
  }

  link.on('hud', m => { hud = m; stale = true; });
  link.on('lesson', m => { if ((m?.id === 'fold') !== (lesson?.id === 'fold')) stale = true; lesson = m; });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('line', m => { line = m; });
  link.on('title', m => { title = m; if (m) known = null; });
  let chapter = null;
  link.on('settings', m => { if (m && chapter !== null && m.chapter !== chapter) known = null; chapter = m?.chapter ?? chapter; }); // another chapter: nothing flies
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  link.on('trait', m => {
    circles.set(m.text, m.ref);
    if (naming && known?.has(m.text)) naming.ref = m.ref;
  });
  glass.keys.on(1, (cap, down, event) => {
    if (cap === null && down && !event?.repeat && event?.code in FOLD_KEYS && !panel.classList.contains('b-off')) fold(FOLD_KEYS[event.code]);
    return false; // not taken: nothing held is let go
  });

  const spoken = () => Boolean(line?.from && line.from !== 'you' && line.kind !== 'told'); // it stands in their bubble
  const shut = () => title || curtain || (glass.quiet && !card && !film) || (dark?.why === 'drill' && dark.to > 0);
  const shown = () => Boolean(hud?.traits.length) && !shut();

  return {
    wants() {
      const wants = [];
      if (shown()) wants.push({ id: 'traits', side: 'start', y: glass.sizes().traits.y, w: size[0], h: size[1], strength: STRENGTH.map });
      if (naming && clock < naming.until && !shut()) wants.push({ id: 'circle', side: 'world', how: 'over', ref: naming.ref, w: circleSize[0], h: circleSize[1], strength: STRENGTH.name });
      return wants;
    },
    put(boxes) {
      kit.at(panel, boxes.traits ?? null);
      kit.at(circle, boxes.circle ?? null);
    },
    frame(t) {
      clock = t;
      const by = Boolean(card) || spoken() || innerWidth < 1024 || innerHeight < 600; // it folds by itself
      if (by !== auto) { auto = by; peek = null; stale = true; }
      if (stale || sizes !== glass.sizes()) draw();
    },
    probe: () => (panel.classList.contains('b-off') ? {} : { traits: { open: !folded(), n: hud?.traits.length ?? 0, box: [panel.offsetLeft, panel.offsetTop, panel.offsetWidth, panel.offsetHeight] } }),
    end() { panel.remove(); circle.remove(); },
  };
}
