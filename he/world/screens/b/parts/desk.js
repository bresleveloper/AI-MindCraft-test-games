// THE SORTING DESK (docs/visual-comm/plan-b.md 5.15): the paper in the middle, over it the card's number, the lamps of your
// mistakes and "5 in a row"; low in the middle the two keys, ← yes and → no, and [Space] that holds the belt. It is played
// with the two arrows alone: the shared keys send them, and a click on a cap is a press of its key. It is told in every
// frame (the state `desk`, the moments `stamp` and `refused`), so only what differs is touched. Packet B5.
import { STRENGTH } from '../place.js';

const TOP = .25;   // of the window: under the giant's place, over you
const STAMP = 500; // ms
const size = (node, w, h) => Object.assign(node.style, { width: `calc(var(--b-u) * ${w}px)`, height: `calc(var(--b-u) * ${h}px)` });

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  const words = () => glass.words('isle').desk ?? {};
  const fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
  const flex = (node, more) => Object.assign(node.style, { display: 'flex', alignItems: 'center', ...more });

  // ---- the paper, on its belt ----
  const board = glass.root.appendChild(kit.panel());
  board.classList.add('b-at', 'b-off', 'b-c');
  board.style.padding = 'calc(var(--b-u) * 8px) calc(var(--b-u) * 18px)';
  const count = el('span', 'b-S b-dim'), lamps = el('span', ''), row = el('b', 'b-S b-mint');
  const head = el('div', '', count, lamps, row);
  flex(head, { justifyContent: 'space-between', minHeight: 'calc(var(--b-u) * 34px)' });
  flex(lamps, { gap: 'calc(var(--b-u) * 8px)' });
  for (const side of [count, row]) Object.assign(side.style, { flex: '1', textAlign: side === count ? 'start' : 'end', whiteSpace: 'nowrap' });
  const paper = el('div', 'b-M'), belt = el('div', '', paper), why = el('div', 'b-S b-dim');
  Object.assign(belt.style, {
    position: 'relative', overflow: 'hidden', height: 'calc(var(--b-u) * 164px)', borderRadius: 'calc(var(--b-u) * 10px)',
    background: 'repeating-linear-gradient(180deg, #111f45 0 14px, #182a58 14px 17px)',
  });
  Object.assign(paper.style, {
    position: 'absolute', left: '5%', right: '5%', top: '0', padding: 'calc(var(--b-u) * 10px) calc(var(--b-u) * 16px)',
    borderRadius: 'calc(var(--b-u) * 6px)', textAlign: 'center',
  });
  why.style.minHeight = '1.3em';
  board.append(head, belt, why);

  // ---- the keys: left is yes and right is no in every language ----
  const keys = glass.root.appendChild(kit.panel());
  keys.classList.add('b-at', 'b-off');
  keys.style.direction = 'ltr';
  keys.style.padding = 'calc(var(--b-u) * 8px) calc(var(--b-u) * 24px) calc(var(--b-u) * 14px)';
  flex(keys, { gap: 'calc(var(--b-u) * 44px)' });
  const yesCap = kit.cap('left', { size: 'large', state: 'now' }), noCap = kit.cap('right', { size: 'large', state: 'now' });
  const yesWord = el('b', 'b-M'), noWord = el('b', 'b-M'), holdWord = el('span', 'b-S'), pips = el('span', '');
  const spaceCap = kit.cap('jump', { size: 'small' });
  const hold = el('div', '', spaceCap, holdWord, pips);
  const yes = el('div', '', yesCap, yesWord), no = el('div', '', noWord, noCap);
  for (const group of [yes, no, hold]) flex(group, { gap: 'calc(var(--b-u) * 16px)' });
  flex(pips, { gap: 'calc(var(--b-u) * 6px)' });
  holdWord.dir = yesWord.dir = noWord.dir = 'auto'; // the row is left to right, its words are not: “מקסים!”, “המ.”
  keys.append(yes, hold, no);

  let desk = null, title = null, curtain = null, dark = null;
  let shown = '', score = '', labels = '', refused = '', said = '', down = -1, travel = 0, sizes = null, dirty = true;
  const boxes = { board: [0, 0], keys: [0, 0] };

  const hidden = () => title || curtain || glass.quiet || (dark?.why === 'drill' && dark.to > 0);

  function deal(d) { // another paper on the belt
    count.textContent = d.n > 0 ? fill(words().card, { n: d.n, of: d.of }) : '';
    paper.textContent = d.paper;
    paper.style.visibility = '';
    // the note before the first paper is no paper
    // not quite opaque: the letters are then smoothed in grey, with no coloured (gold) fringe
    Object.assign(paper.style, d.n > 0 ? { background: 'rgba(234,244,255,.98)', color: 'var(--b-ink)' } : { background: 'var(--b-calm)', color: 'var(--b-white)' });
    refused = '';
    down = -1;
    dirty = true;
    if (!glass.calm && d.n > 0) paper.animate([{ opacity: 0, translate: '0 -24px' }, { opacity: 1, translate: '0 0' }], { duration: 160, easing: 'ease-out' });
  }

  function lamp(lit) {
    const bulb = kit.icon('lamp');
    size(bulb, 30, 30);
    Object.assign(bulb.style, lit ? { color: 'var(--b-red)' } : { color: 'var(--b-dim)', opacity: '.3' });
    return bulb;
  }
  function pip(full) {
    const node = el('i', '');
    size(node, 14, 14);
    Object.assign(node.style, { display: 'block', borderRadius: '50%', border: '2px solid var(--b-mint)', background: full ? 'var(--b-mint)' : 'none' });
    return node;
  }

  // what differs from the last time, and nothing else
  function tell(d) {
    if (`${d.n}\n${d.paper}` !== shown) {
      shown = `${d.n}\n${d.paper}`;
      deal(d);
    }
    const now = `${d.wrong} ${d.most} ${d.streak} ${d.holds} ${d.left}`;
    if (now !== score) {
      const [, , streak] = score.split(' ');
      score = now;
      // the lamps only where a mistake too many can happen
      lamps.replaceChildren(...(d.most > 0 && d.most < d.of ? Array.from({ length: d.most }, (_, i) => lamp(i < d.wrong)) : []));
      row.textContent = d.streak >= 3 ? fill(words().row, { n: d.streak }) : '';
      if (d.streak >= 3 && String(d.streak) !== streak && !glass.calm) row.animate([{ scale: 1.5 }, { scale: 1 }], 220);
      pips.replaceChildren(...Array.from({ length: d.holds }, (_, i) => pip(i < d.left)));
      hold.style.display = d.holds ? 'flex' : 'none';
      dirty = true;
    }
    const names = `${d.yes}|${d.no}|${d.closed}`;
    if (names !== labels) {
      labels = names;
      yesWord.textContent = d.yes;
      noWord.textContent = d.no;
      holdWord.textContent = words().hold ?? '';
      kit.state(yesCap, d.closed ? 'notyet' : 'now');
      Object.assign(yesWord.style, { textDecoration: d.closed ? 'line-through' : '', color: d.closed ? 'var(--b-dim)' : '' });
      dirty = true;
    }
    const text = d.why ?? refused;
    if (text !== said) {
      said = text;
      why.textContent = text ?? '';
      dirty = true;
    }
    belt.style.boxShadow = d.holding ? 'inset 0 0 0 3px var(--b-mint)' : d.n > 0 && d.p > .75 ? 'inset 0 -8px 0 var(--b-red)' : '';
  }

  function measure() {
    const S = glass.sizes();
    if (!dirty && sizes === S) return;
    dirty = false;
    sizes = S;
    board.style.width = `${Math.max(320, Math.round(640 * S.u))}px`;
    board.style.height = '';
    boxes.board = [board.offsetWidth, board.offsetHeight];
    travel = Math.max(0, belt.clientHeight - paper.offsetHeight - 4);
    const [w, h] = kit.measure(keys);
    boxes.keys = [w + 1, h];
    down = -1;
  }

  function move(d) {
    const at = d.n > 0 ? Math.round(d.p * travel) : Math.round(travel / 3);
    if (at === down) return;
    down = at;
    paper.style.transform = `translateY(${at}px)`;
  }

  // the stamp falls on it and it leaves the belt: yes to the left, no to the right, too late down
  link.on('stamp', m => {
    if (!desk || desk.n < 1) return;
    const flying = paper.cloneNode(true);
    belt.append(flying);
    paper.style.visibility = 'hidden';
    flying.style.visibility = '';
    if (!m.fell) {
      const mark = el('b', 'b-S', m.said === 'yes' ? desk.yes : desk.no);
      Object.assign(mark.style, { display: 'inline-block', marginInlineStart: '.6em', padding: '0 .4em', border: '2px solid var(--b-night)', borderRadius: '6px', rotate: '-8deg' });
      flying.append(mark);
    }
    if (!m.right) flying.style.background = '#FFC3C6';
    if (glass.calm) { setTimeout(() => flying.remove(), STAMP); return; }
    const from = flying.style.transform;
    flying.animate([
      { transform: from, opacity: 1 },
      { transform: `${from} scale(1.05)`, opacity: 1, offset: .25 },
      { transform: m.fell ? `translateY(${belt.clientHeight + 40}px) rotate(8deg)` : `${from} translateX(${m.said === 'yes' ? -110 : 110}%) rotate(${m.said === 'yes' ? -12 : 12}deg)`, opacity: 0 },
    ], { duration: STAMP, easing: 'ease-in', fill: 'forwards' }).onfinish = () => flying.remove();
  });
  link.on('refused', m => {
    if (!desk) return;
    refused = m.text;
    kit.shake(desk.closed ? yesCap : why);
  });
  link.on('desk', () => {
    const m = link.now('desk'); // what is true now: this part comes late
    desk = m;
    if (!m) { shown = score = labels = said = refused = ''; return; }
    tell(m);
  });
  link.on('title', m => { title = m; });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });

  return {
    wants() {
      if (!desk || hidden()) return [];
      measure();
      move(desk);
      const S = glass.sizes();
      return [
        { id: 'desk', side: 'middle', y: Math.round(S.H * TOP), w: boxes.board[0], h: boxes.board[1], strength: STRENGTH.answers },
        { id: 'desk:keys', side: 'bottom', foot: S.foot, w: boxes.keys[0], h: boxes.keys[1], strength: STRENGTH.answers },
      ];
    },
    put(places) {
      kit.at(board, places.desk ?? null);
      kit.at(keys, places['desk:keys'] ?? null);
    },
    frame() {},
    probe: () => ({}),
    size() { dirty = true; },
    end() {
      board.remove();
      keys.remove();
    },
  };
}
