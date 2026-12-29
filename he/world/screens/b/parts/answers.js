// THE ANSWERS (docs/visual-comm/plan-b.md 5.3, 5.4, 5.10). Raised rows that rise from you, one column, two from four on: the
// cap, the words, under them the price or gain with its number's shape and the hint, or why it is shut; the stamp "for good";
// a thin heading over the rows it is about; under them what holds for some of them, and L with its words. One click or 1 to
// 9, or ↑ ↓ and Enter; nothing is marked before an arrow. With one answer Space and Enter take it too. Calm while the talk has
// a page to come, gold on the last. They can be pressed on every page. A thing's card shows one consequence a row and is gold
// at once: the rest waits for the row you point at, and for its second page. So does the sentence of a priced row on the
// climb and in a contest (J2, F1-3: at most 60 words a card). Packet B2.
//   glass.get('answers') → { height(), pressed(), under(id, node) }: a risk's bar lies under its row (contest.js)
import { STRENGTH } from '../place.js';
import { NUMBER_ICON } from '../kit.js';

const MANY = 3, TIMES = 3; // two columns from more answers than this; the word "for good" the first three times

export function create(glass) {
  const { kit, link, store } = glass;
  const riser = glass.root.appendChild(kit.riser()); // before the rows: they lie on its foot
  riser.classList.add('b-at', 'b-off');
  const wrap = glass.root.appendChild(kit.el('div', 'b-at b-off'));
  const grid = wrap.appendChild(kit.el('div'));
  grid.style.display = 'grid';

  let card = null, key = '', stale = false, sizes = null, size = [0, 0], tight = 0, headed = false, crowded = false;
  let marked = null, pressed = null, below = null, calm = null, arrive = false, word = false, shownUnder = '', builds = 0, close = false;

  const mine = m => Boolean(m && m.kind !== 'end' && !m.self && m.options?.length); // an end card has its own answers
  const identity = m => JSON.stringify([m.kind, m.id, m.title, m.who, m.body]);
  const thing = m => Boolean(m.about?.startsWith?.('thing:') && m.options?.some(o => o.mark)); // a thing that you choose for
  const fill = (text, values) => String(text).replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
  const lessonGo = () => { const l = link.now('lesson'); return l?.id === 'answer' ? l.go : ''; }; // "One click chooses."
  const underKey = () => JSON.stringify([lessonGo(), Boolean(link.now('log')?.length)]);
  const rowOf = id => grid.querySelector(`button[data-id="${CSS.escape(id)}"]`);
  const rows = () => [...grid.querySelectorAll('button[data-id]')];

  // ---- the small line of a row ----
  function priced(tag) { // "compute −10, trust +35": each part with the shape of its number
    const known = Object.entries(NUMBER_ICON).map(([k, shape]) => [glass.game.ui?.numbers?.[k]?.name?.toLowerCase(), shape]);
    return tag.split(/,\s*/).flatMap((part, i) => {
      const shape = known.find(([name]) => name && part.toLowerCase().includes(name))?.[1], out = i ? [', '] : [];
      if (shape) {
        const icon = kit.icon(shape);
        Object.assign(icon.style, { display: 'inline-block', marginInlineEnd: '.3em', verticalAlign: '-.05em' });
        out.push(icon);
      }
      out.push(part);
      return out;
    });
  }
  function habit(text) { // a small picture of you: you always do this
    const you = kit.svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
      kit.svg('circle', { cx: 12, cy: 12, r: 11, fill: 'var(--b-gold)', opacity: '.35' }), kit.svg('circle', { cx: 12, cy: 12, r: 7, fill: 'var(--b-white)' }),
      kit.svg('circle', { cx: 9.5, cy: 11, r: 1.4, fill: 'var(--b-ink)' }), kit.svg('circle', { cx: 14.5, cy: 11, r: 1.4, fill: 'var(--b-ink)' }));
    Object.assign(you.style, { display: 'inline-block', width: '1.2em', height: '1.2em', marginInlineEnd: '.3em', verticalAlign: '-.25em' });
    return kit.el('span', 'b-gold', you, text);
  }
  function smallOf(o) {
    // later: what waits for the row you point at. So on a thing's card, and on the climb's and a contest's (J2, F1-3)
    const bits = [], later = [], quiet = thing(card) || Boolean(card.duel) || link.now('settings')?.chapter === 'climb';
    if (card.habit === o.id && card.habitSays) bits.push(habit(card.habitSays));
    // what you get stands before what it costs, on every row: a thing chosen with a key shows nothing else (J2, F1-2)
    if (o.gain && (o.open || o.shut?.how === 'poor')) bits.push(priced(o.gain));
    if (o.open) {
      if (o.tag) bits.push(priced(o.tag));
      if (o.note) (quiet && (o.tag || o.gain) ? later : bits).push(o.note);
    } else { // why it is shut; too little compute is said once, under the rows
      const how = o.shut?.how;
      bits.push(how === 'poor' || how === 'done' ? o.shut.text : o.why ?? o.shut?.text);
      if ((how === 'poor' || how === 'cant') && o.note) (quiet && (o.gain || !thing(card)) ? later : bits).push(o.note);
    }
    if (o.first) (quiet ? later : bits).push(o.first);
    const join = list => list.filter(Boolean).flatMap((bit, i) => (i ? [' · ', bit].flat() : [bit].flat()));
    const out = join(bits);
    if (later.length) out.push(kit.el('span', 'b-answer__later', out.length ? ' · ' : '', ...join(later))); // it keeps its room (kit.css)
    return out;
  }

  // ---- the rows ----
  function row(o) {
    const label = o.say && !/^\s*[“"«]/.test(o.label) ? fill(glass.words('talk').quote ?? '{text}', { text: o.label }) : o.label;
    const small = smallOf(o);
    const node = kit.answer({ id: o.id, key: o.key, label, small: small.length ? small : null, open: o.open, seal: Boolean(o.seal && o.open), sealWord: word ? kit.word('forGood') : '' });
    const line = node.querySelector('.b-answer__small');
    if (line) line.style.display = 'block'; // words that wrap, not columns
    return node;
  }
  function heading(text) {
    const pill = kit.pill(text);
    pill.classList.add('b-dim');
    const node = kit.el('div', 'b-c', pill);
    node.style.gridColumn = '1 / -1';
    node.dataset.head = '';
    return node;
  }
  function underLine() { // what holds for some of them, the lesson of the first talks, and L: what was said
    const text = [card.poor, card.legend, typeof card.lights === 'string' ? card.lights : null, lessonGo()].filter(Boolean).join(' · ');
    const log = Boolean(link.now('log')?.length);
    shownUnder = underKey();
    if (!text && !log) return null;
    const said = log ? kit.el('span', '', kit.cap('log', { size: 'small' }), kit.el('span', 'b-S b-shade', kit.word('log'))) : null;
    if (said) Object.assign(said.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 8px)', whiteSpace: 'nowrap' });
    const node = kit.el('div', '', text ? kit.pill(text) : null, said);
    Object.assign(node.style, { gridColumn: '1 / -1', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 'calc(var(--b-u) * 12px)', textAlign: 'center' });
    return node;
  }
  // under the row it belongs to, after its line when there are two in a line
  function place(cells, cols) {
    const at = cells.findIndex(c => c.dataset.id === below.id);
    if (at < 0) return;
    let col = 0;
    for (let i = 0; i <= at; i++) col = cells[i].dataset.id === undefined ? 0 : (col + 1) % cols;
    const end = col && cells[at + 1]?.dataset.id !== undefined ? at + 1 : at;
    below.node.style.gridColumn = '1 / -1';
    cells.splice(end + 1, 0, below.node);
  }

  // as place() will set the rows (at their line, or up from the foot), and you when you stand higher
  const topOf = S => Math.min(S.answers.y, S.foot - size[1]), yourFoot = S => S.raised.y * S.H + 34 * S.u;
  const yourRound = S => S.raised.y * S.H + 72 * S.u; // the circle round you that no words may reach (check/b.mjs, face)

  function build(cols = card.options.length > MANY ? 2 : 1) {
    stale = false;
    builds++;
    const S = sizes = glass.sizes(), col = cols === 2 ? S.answers.col : S.answers.w;
    const spread = gap => Object.assign(grid.style, { columnGap: `${gap}px`, width: `${cols * col + (cols - 1) * gap}px` });
    grid.style.gridTemplateColumns = `repeat(${cols}, ${col}px)`;
    spread(S.answers.colGap);
    const cells = [];
    let group;
    for (const o of card.options) {
      if (o.shut?.how !== 'done' && o.group !== group) { // a row that is used up stands where it was, without a heading
        group = o.group;
        const head = group && !card.duel && (o.head ?? glass.game.ui?.parts?.[group]); // a contest says it under its bar (J2, F1-3)
        if (head) cells.push(heading(head));
      }
      cells.push(row(o));
    }
    headed = cells[0].dataset.id === undefined;
    const tail = underLine();
    if (tail) cells.push(tail);
    if (below) place(cells, cols);
    grid.replaceChildren(...cells);
    calm = null;
    mark(marked);
    grid.style.rowGap = `${S.answers.tight}px`;
    tight = kit.measure(wrap)[1];
    grid.style.rowGap = `${S.answers.gap}px`;
    size = kit.measure(wrap);
    close = topOf(S) < yourRound(S); // a long card on a small glass: the rows stand close, so the first heading is under you
    if (close) { grid.style.rowGap = `${S.answers.tight}px`; size = [size[0], tight]; }
    crowded = topOf(S) - 41 * S.u < yourFoot(S); // no room for the point over them
    if (topOf(S) >= yourFoot(S) + S.gap) return;
    // they reach you, also where you stand higher: two lines of them, which part for you; nothing stays between the two
    if (cols === 1 && card.options.length > 1) { build(2); return; }
    if (cols === 2) {
      spread(Math.round(2 * (34 * S.u + S.gap)));
      for (const cell of cells) if (cell.dataset.head !== undefined) cell.style.textAlign = 'start';
      size = kit.measure(wrap);
    }
  }

  // gold on the last page of the talk; calm while there is more to hear
  function paint(dim) {
    if (dim === calm) return;
    calm = dim;
    for (const node of rows()) {
      if (node.dataset.open === 'false') continue;
      kit.rim(node, dim ? 'var(--b-calm-edge)' : '');
      kit.state(node.querySelector('.b-cap'), dim ? 'plain' : 'now');
    }
    riser.querySelector('path').style.stroke = dim ? 'var(--b-calm-edge)' : '';
  }
  function mark(id) {
    marked = id;
    for (const node of rows()) node.classList.toggle('b-on', node.dataset.id === id);
  }
  function move(by) {
    const ids = card.options.map(o => o.id), at = ids.indexOf(marked);
    mark(ids[at < 0 ? (by > 0 ? 0 : ids.length - 1) : Math.max(0, Math.min(ids.length - 1, at + by))]);
  }
  function rise() { // they come 0.2 s after the bubble
    if (glass.calm) return;
    for (const node of [wrap, riser]) node.animate([{ translate: '0 30px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 200, delay: 200, easing: 'ease-out', fill: 'backwards' });
  }

  // ---- choosing ----
  // → the game took it. A shut row, or a press the game refuses, shakes it and is silent
  function choose(o, by) {
    if (link.now('roll')) return false; // the needle runs: a press hurries it (the frame), it picks nothing
    const node = rowOf(o.id);
    if (node) kit.press(node);
    if (glass.pick(o.id, by) === false) {
      if (node) kit.shake(node);
      return false;
    }
    pressed = o.id;
    if (o.seal) link.sound('stamp');
    glass.emit('picked', { id: o.id, option: o });
    return true;
  }
  wrap.addEventListener('mousedown', e => e.preventDefault()); // no row takes the focus, so Space never presses one twice
  wrap.addEventListener('click', e => {
    const id = e.target.closest('button[data-id]')?.dataset.id, o = card?.options.find(x => x.id === id);
    if (o && choose(o, 'click') && !o.seal) link.sound('key');
  });
  wrap.addEventListener('mousemove', e => { // once a row is marked by arrows, the mouse takes the mark along
    const id = e.target.closest('button[data-id]')?.dataset.id;
    if (marked && id && id !== marked) mark(id);
  });

  const sheet = () => [...glass.root.querySelectorAll('.b-sheet')].some(n => n.getClientRects().length && !n.closest('.b-off'));
  glass.keys.on(5, (cap, down, event) => {
    if (!down || event?.click || sheet()) return false;
    if (!link.now('card')) { // the teller counts every number for its rule of rested keys, also one that answers nothing
      if (cap === 'pick' && !event?.repeat) glass.pick('', 'key');
      return false;
    }
    if (!card) return false;
    if (cap === 'pick') { // every number goes to the game, also in a card's first moment: the teller refuses the early ones
      if (event?.repeat) return true;
      const o = card.options.find(x => x.key === event?.code?.slice(-1));
      if (o) return choose(o, 'key') && !o.seal; // true: the caps sound
      glass.pick('', 'key');
      return false;
    }
    if (cap === 'open') {
      if (event?.repeat) return true;
      const o = card.options.find(x => x.id === marked) ?? (card.options.length === 1 ? card.options[0] : null);
      if (!o) glass.pick('', 'key');
      else if (choose(o, 'key') && !o.seal) link.sound('key');
      return true;
    }
    if ((cap === 'up' || cap === 'down') && card.options.length > 1) {
      if (!event?.repeat) { move(cap === 'down' ? 1 : -1); link.sound('key'); }
      return true;
    }
    if (cap === 'jump' && card.options.length === 1) { // the talk takes Space first, while it has a page to come
      const only = card.options[0];
      if (!event?.repeat && choose(only, 'key') && !only.seal) link.sound('key');
      return true;
    }
    return false;
  });

  // ---- the card ----
  function hear() {
    const m = link.now('card');
    if (!mine(m)) {
      card = null;
      key = '';
      marked = pressed = below = null;
      grid.replaceChildren();
      kit.at(wrap, null);
      kit.at(riser, null);
      return;
    }
    const next = identity(m), fresh = next !== key;
    if (!fresh && glass.sameCard(card, m)) { card = m; return; }
    card = m;
    key = next;
    stale = true;
    if (fresh) {
      marked = pressed = below = null;
      arrive = true;
      word = false;
      if (m.options.some(o => o.seal && o.open)) {
        const times = Number(store.get('b.forGood')) || 0;
        word = times < TIMES;
        if (word) store.set('b.forGood', String(times + 1));
      }
    }
    if (marked && !m.options.some(o => o.id === marked)) marked = null;
  }
  link.on('card', hear);
  const under = () => { if (card && underKey() !== shownUnder) stale = true; };
  link.on('lesson', under);
  link.on('log', under);

  // the words that stand on the rows and round them, without keys, stamps and what waits for the pointed row
  function words() {
    const walk = document.createTreeWalker(grid, NodeFilter.SHOW_TEXT), said = [];
    for (let t = walk.nextNode(); t; t = walk.nextNode()) if (!t.parentElement.closest('.b-answer__later, .b-cap, .b-answer__seal')) said.push(t.textContent);
    return said.join(' ').split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
  }

  glass.offer('answers', {
    height: () => (card ? size[1] : 0),
    words: () => (card ? words() : 0),
    built: () => builds,
    pressed: () => pressed,
    under(id, node) { below = node ? { id, node } : null; stale = Boolean(card); },
  });

  return {
    wants() {
      if (!card) return [];
      if (stale || sizes !== glass.sizes()) build();
      return [{ id: 'answers', w: size[0], h: size[1], shapes: [[size[0], tight]], side: 'bottom', y: sizes.answers.y, strength: STRENGTH.answers }];
    },
    put(boxes) {
      const box = card ? boxes.answers ?? null : null;
      if (box) grid.style.rowGap = `${close || box[3] < size[1] ? sizes.answers.tight : sizes.answers.gap}px`;
      kit.at(wrap, box);
      const u = sizes?.u ?? 1; // the point over them: you say these
      kit.at(riser, box && !headed && !crowded ? [Math.round(box[0] + box[2] / 2 - 34 * u), Math.round(box[1] - 41 * u), Math.round(68 * u), Math.round(44 * u)] : null);
      if (box && arrive) { arrive = false; rise(); }
    },
    frame() { if (card) paint(Boolean(glass.get('talk')?.more()) && !thing(card)); },
    probe: () => ({}),
    size() { stale = Boolean(card); },
    end() {
      wrap.remove();
      riser.remove();
    },
  };
}
