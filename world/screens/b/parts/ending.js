// THE ENDINGS (docs/visual-comm/plan-b.md 5.17). The world acts the end out first (the frame: any key hurries it). Then
// the picture stays: "ending 2 of 5", small, and its title on top, one calm panel in pages turned with [Space], and the
// answers side by side under it, on every page, as soon as the card takes presses (1.75 s).
//   page 1  the picture, free: only three lines of what happened, at its foot (J2, F2-6)
//   page 2  the rest of what happened, and IN REAL AI
//   page 3  you: what you became, what you did, what they call you, your last line, with you drawn beside them
//   page 4  your evening, its lines one after another; what you never saw; the five pictures, the unseen ones dark
// Nothing scrolls: each page has a few layouts, from the widest to the tightest, and takes the first that fits. Any card
// of kind 'end' is drawn so; a page with nothing to say is left out. Packet B6.
//   glass.keys (rank 7): Space turns the page · 1-9 picks · ← → mark, Enter takes the marked one
// On the bench a scene may say which page to open on (`turn`: 1 to 4), so that the check can see them all.
import { STRENGTH } from '../place.js';

const WAIT = 1.75; // s, for a card that does not say when it takes presses (game/guard.js, END_READY)
const BEAT = .25;  // s between two lines of the evening
const FOOT = 3;    // lines of what happened under the picture, on page 1

const CSS = `
.b-end-veil { position: absolute; pointer-events: none; background: linear-gradient(rgba(5,12,34,.66), rgba(5,12,34,.08) 16%, rgba(5,12,34,.08)); }
.b-end { display: flex; flex-direction: column; align-items: center; gap: max(6px, calc(var(--b-u) * 14px)); padding-top: calc(var(--b-u) * 18px); }
.b-end__head { flex: none; text-align: center; }
.b-end__count { font-size: var(--b-S); line-height: 1.3; font-weight: 600; letter-spacing: .08em; color: var(--b-dim); }
.b-end__title { font-size: var(--b-XXL); line-height: 1.15; font-weight: 700; }
.b-end__panel { flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; gap: calc(var(--b-u) * 8px); padding: max(10px, calc(var(--b-u) * 24px)) max(14px, calc(var(--b-u) * 36px)) max(8px, calc(var(--b-u) * 14px)); background: rgba(13,30,86,.94); --b-rim: rgba(150,185,255,.55); }
.b-end__body { flex: 1 1 0; min-height: 0; overflow: hidden; display: flex; flex-direction: column; justify-content: safe center; }
.b-end--photo .b-end__panel { flex: 0 0 auto; margin-top: auto; }
.b-end--photo .b-end__body { flex: 0 0 auto; }
.b-end__foot { flex: none; display: flex; align-items: center; justify-content: flex-end; gap: calc(var(--b-u) * 14px); min-height: 30px; }
.b-end__dots { display: flex; gap: max(6px, calc(var(--b-u) * 10px)); margin-inline-end: auto; }
.b-end__dots i { width: max(8px, calc(var(--b-u) * 12px)); height: max(8px, calc(var(--b-u) * 12px)); border-radius: 50%; border: 1px solid var(--b-white); }
.b-end__dots i.on { background: var(--b-white); }
.b-end__rows { flex: none; display: flex; align-items: stretch; justify-content: center; gap: max(6px, calc(var(--b-u) * 14px)); margin-top: calc(var(--b-u) * 8px); padding-bottom: calc(var(--b-u) * 5px); }
.b-end__rows > .b-answer { flex: 1 1 auto; width: auto; min-width: 0; gap: max(8px, calc(var(--b-u) * 16px)); padding-inline: max(8px, calc(var(--b-u) * 16px)); }
.b-end__rows .b-answer__label { text-wrap: balance; }

.b-end--M { --end-f: var(--b-M); }
.b-end--S { --end-f: var(--b-S); }
.b-end__page { width: 100%; font-size: var(--end-f); line-height: 1.33; }
.b-end__h { display: block; font-size: var(--b-S); line-height: 1.3; font-weight: 700; letter-spacing: .08em; color: var(--b-dim); margin-bottom: .2em; }
.b-end__sec ul { list-style: none; display: flex; flex-direction: column; gap: .2em; }

.b-end__story { display: flex; flex-direction: column; gap: .5em; max-width: 46em; margin-inline: auto; }
.b-end__story.b-end--wide { max-width: none; }
.b-end__speech { font-weight: 700; }
.b-end__lead { font-size: var(--b-S); line-height: 1.3; color: var(--b-dim); }
.b-end__real { margin-top: .3em; padding: .45em .8em .55em; border: max(1px, calc(var(--b-u) * 2px)) solid var(--b-mint); border-radius: calc(var(--b-u) * 12px); }
.b-end__real b { display: block; font-size: var(--b-S); line-height: 1.3; font-weight: 700; color: var(--b-mint); }

.b-end__you { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr); gap: .9em 1.8em; align-items: start; }
.b-end__lists { display: flex; flex-direction: column; gap: .7em; }
.b-end--three { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.05fr); }
.b-end--three .b-end__lists { display: contents; }
.b-end__from { display: block; font-size: var(--b-S); line-height: 1.3; color: var(--b-dim); }
.b-end--tight { line-height: 1.22; }
.b-end--tight .b-end__lists { gap: .4em; }
.b-end--tight .b-end__sec ul { gap: .05em; }
.b-end--tight .b-end__became .b-end__from { display: none; }
.b-end__self { display: flex; flex-direction: column; align-items: center; gap: .6em; text-align: center; align-self: center; }
.b-end__wisp { display: flex; align-items: center; justify-content: center; gap: .5em; max-width: 100%; }
.b-end__marks { display: flex; flex-direction: column; align-items: center; gap: .4em; min-width: 0; }
.b-end__mark { padding: .05em .45em; border: 1px solid; border-radius: .5em; font-size: var(--b-S); line-height: 1.35; font-weight: 700; white-space: nowrap; }
.b-end__mark--took { color: var(--b-mint); border-color: var(--b-mint); background: rgba(143,245,225,.12); }
.b-end__mark--rule { color: #D4C6FF; border-color: #B9A3FF; background: rgba(178,140,255,.16); text-decoration: line-through; }
.b-end__mark--none { width: 3.4em; height: 1.5em; border-style: dotted; border-color: rgba(200,222,255,.55); }
.b-end__orbit { flex: none; padding: max(5px, calc(var(--b-u) * 10px)); border: 2px dashed rgba(200,222,255,.45); border-radius: 50%; }
.b-end__orb { display: flex; align-items: center; justify-content: center; width: max(64px, calc(var(--b-u) * 120px)); height: max(64px, calc(var(--b-u) * 120px)); padding: .3em; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #FFFFFF, #DCE8FF 48%, #A9BCF2); box-shadow: 0 0 calc(var(--b-u) * 40px) rgba(200,222,255,.6); color: var(--b-ink); font-size: var(--b-S); line-height: 1.2; font-weight: 700; text-align: center; overflow-wrap: anywhere; }
.b-end--tight .b-end__orb { width: max(56px, calc(var(--b-u) * 100px)); height: max(56px, calc(var(--b-u) * 100px)); }
.b-end__last { font-weight: 700; text-wrap: balance; }

.b-end__eve { display: flex; flex-direction: column; gap: .8em; }
.b-end__words { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .7em 1.8em; align-content: start; }
.b-end__missed { grid-column: 1 / -1; }
.b-end__eve [data-i] { transition: opacity .25s ease-out; }
.b-end__ways { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: max(8px, calc(var(--b-u) * 18px)); }
.b-end__way { display: flex; flex-direction: column; gap: .25em; text-align: center; font-size: var(--b-S); line-height: 1.25; }
.b-end__way img { display: block; width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border: max(2px, calc(var(--b-u) * 3px)) solid transparent; border-radius: calc(var(--b-u) * 8px); }
.b-end__way--now img { border-color: var(--b-white); }
.b-end__way--now figcaption { font-weight: 700; }
.b-end__way--dark img { filter: brightness(.2) saturate(.3); }
.b-end__way--dark figcaption { color: var(--b-dim); }
.b-end__eve.b-end--side { flex-direction: row; align-items: flex-start; gap: 1.6em; }
.b-end--side .b-end__words { display: flex; flex-direction: column; gap: .6em; flex: 1; min-width: 0; }
.b-end--side .b-end__ways { flex: none; grid-template-columns: minmax(0, 1fr); gap: max(4px, calc(var(--b-u) * 10px)); width: max(330px, calc(var(--b-u) * 520px)); }
.b-end--side .b-end__way { flex-direction: row; align-items: center; gap: .6em; text-align: start; }
.b-end--side .b-end__way img { flex: none; width: max(80px, calc(var(--b-u) * 150px)); }
.b-end--side .b-end__way figcaption { flex: 1; min-width: 0; }
.b-end--side.b-end--tight .b-end__words { gap: .25em; }
.b-end--side.b-end--tight .b-end__ways { width: max(280px, calc(var(--b-u) * 440px)); }
.b-end--side.b-end--tight .b-end__way img { width: max(64px, calc(var(--b-u) * 120px)); }
`;

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  const bench = globalThis.bench?.scene?.turn; // the page a scene of the bench opens on

  const veil = el('div', 'b-end-veil b-at b-off'); // the picture stays, a little darker behind the words
  glass.root.prepend(veil);
  const head = el('div', 'b-end__head b-shade'), body = el('div', 'b-end__body'), foot = el('div', 'b-end__foot'), rows = el('div', 'b-end__rows');
  const panel = kit.panel();
  panel.classList.add('b-end__panel');
  panel.append(body, foot);
  const screen = el('div', 'b-end b-at b-off');
  screen.append(el('style', '', CSS), head, panel, rows);
  glass.root.append(screen);

  let card = null, content = '', pages = [], page = 1, marked = null, drawn = '', stale = true, turned = false;
  let clock = 0, born = null, ready = null, eve = { from: null, shown: 0 };

  const identity = c => JSON.stringify([c.id, c.end?.id, c.title]);
  const bodyOf = c => JSON.stringify([c.title, c.talk, c.body, c.why, c.end, c.options, c.lead, c.you, c.said]);
  const fill = (text, values) => String(text ?? '').replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
  const quote = text => `“${text}”`;
  const ui = () => glass.game.ui ?? {};
  const five = e => (e?.ways?.some(w => w.id === e.id) ? e.ways : []); // the pictures are for the five ends through one door

  // ---- the pages. Each: → { node, fits: [class lists, the widest first] } ----
  const happened = c => c.talk?.length ? c.talk : (c.body ?? []).map(text => ({ kind: 'told', text }));
  const said = t => el('p', t.kind === 'speech' ? 'b-end__speech' : '', t.text);
  function photo(c) {
    const node = el('div', 'b-end__page b-end__story', ...happened(c).slice(0, FOOT).map(said));
    return { node, fits: ['b-end--M b-end--wide', 'b-end--S b-end--wide'] };
  }
  const before = c => {
    const parts = ui().parts ?? {}, you = c.said ? `${parts.youSaid ?? ''} ${quote(c.said)}` : c.you && (c.you.how === 'said' ? `${parts.youSaid ?? ''} ${quote(c.you.text)}` : fill(parts.you ?? '{text}', { text: c.you.text }));
    return [...(c.lead?.lines ?? []).filter(Boolean).slice(-2), you].filter(Boolean);
  };
  function story(c) {
    const node = el('div', 'b-end__page b-end__story',
      ...before(c).map(text => el('p', 'b-end__lead', text)),
      ...happened(c).slice(FOOT).map(said),
      c.why ? el('div', 'b-end__real', el('b', '', ui().parts?.real ?? ''), el('p', '', c.why)) : null);
    return { node, fits: ['b-end--M', 'b-end--M b-end--wide', 'b-end--S', 'b-end--S b-end--wide'] };
  }

  // you, as you came out: your name in the light, round it what stuck (taken in: mint; thrown out: a rule, struck through)
  function wisp(traits) {
    const name = link.now('settings')?.name;
    const marks = traits.length ? traits.map(t => el('span', `b-end__mark b-end__mark--${t.rule ? 'rule' : 'took'}`, t.text))
      : [0, 1].map(() => el('span', 'b-end__mark b-end__mark--none'));
    const side = i => el('div', 'b-end__marks', ...marks.filter((_, k) => k % 2 === i));
    return el('div', 'b-end__wisp', side(0), el('div', 'b-end__orbit', el('div', 'b-end__orb', name ? el('span', '', name) : null)), side(1));
  }
  function calls(names) {
    if (!names?.length) return null;
    return el('div', 'b-end__calls', el('b', 'b-end__h', ui().end?.call ?? ''), ...names.map(n => {
      const who = el('b', '', n.who);
      who.style.color = `color-mix(in srgb, ${n.tint} 65%, white)`;
      return el('p', '', who, ' ', n.text ? quote(n.text) : ui().mind?.notMet ?? '');
    }));
  }
  function you(c) {
    const e = c.end ?? {};
    const section = (title, cls, lines) => el('div', `b-end__sec ${cls}`, el('b', 'b-end__h', title), el('ul', '', ...lines));
    const became = e.became && section(e.became.title, 'b-end__became', e.became.lines.length
      ? e.became.lines.map(l => el('li', '', l.text, l.from ? el('span', 'b-end__from', l.from) : null))
      : [el('li', 'b-end__from', e.became.empty)]);
    const did = e.did?.lines.length ? section(e.did.title, 'b-end__did', e.did.lines.map(t => el('li', '', t))) : null;
    const self = el('div', 'b-end__self', wisp(e.traits ?? []), calls(e.names), e.last ? el('p', 'b-end__last', quote(e.last)) : null);
    const node = el('div', 'b-end__page b-end__you', el('div', 'b-end__lists', became, did), self);
    return { node, fits: ['b-end--M', 'b-end--M b-end--three', 'b-end--S', 'b-end--S b-end--three', 'b-end--S b-end--three b-end--tight'] };
  }

  // the picture of an ending: the game gives it (still), else the file of the five
  const picture = id => link.still(id) || new URL(`../../../assets/endings/${id}.jpg`, import.meta.url).href;
  function figure(w, now) {
    const got = w.id === now || w.seen, img = el('img');
    img.alt = '';
    img.src = picture(w.id);
    img.dataset.bCheckPicture = ''; // a photograph of the world, not the gold of the glass (check/b.mjs)
    return el('figure', `b-end__way${w.id === now ? ' b-end__way--now' : got ? '' : ' b-end__way--dark'}`, img, el('figcaption', '', got ? w.title : w.riddle));
  }
  function evening(c) {
    const e = c.end ?? {}, ev = e.evening;
    let i = 0; // each line in its turn, a heading with its first
    const part = (title, list) => {
      if (!list?.length) return null;
      const h = el('b', 'b-end__h', title);
      h.dataset.i = String(i);
      const items = list.map(text => {
        const li = el('li', '', text);
        li.dataset.i = String(i++);
        return li;
      });
      return el('div', 'b-end__sec', h, el('ul', '', ...items));
    };
    const parts = [part(ev?.title, ev?.tally), part(ev?.leftTitle, ev?.left), part(ev?.waitsTitle, ev?.waits)];
    let missed = null;
    if (e.missed?.text) {
      missed = el('div', 'b-end__sec b-end__missed', el('b', 'b-end__h', e.missed.title), el('p', '', e.missed.text));
      missed.dataset.i = String(i++);
    }
    const ways = five(e);
    const node = el('div', 'b-end__page b-end__eve', el('div', 'b-end__words', ...parts, missed), ways.length ? el('div', 'b-end__ways', ...ways.map(w => figure(w, e.id))) : null);
    return { node, fits: ['b-end--M b-end--row', 'b-end--S b-end--row', 'b-end--M b-end--side', 'b-end--S b-end--side', 'b-end--S b-end--side b-end--tight'] };
  }
  const has = c => [photo, story, you, evening].filter(p => p !== evening || c.end?.evening || c.end?.missed?.text || five(c.end).length).filter(p => p !== you || c.end)
    .filter(p => p !== story || c.why || before(c).length || happened(c).length > FOOT);

  // ---- drawing ----
  function layout(build) {
    screen.classList.toggle('b-end--photo', build === photo);
    const { node, fits } = build(card), base = node.className;
    body.replaceChildren(node);
    for (const fit of fits) {
      node.className = `${base} ${fit}`;
      if (node.offsetHeight <= body.clientHeight + .5 && node.scrollWidth <= body.clientWidth + 1) return;
    }
    // a card longer than any the game has written yet: smaller letters before a cut line
    for (let k = .95; k > .7 && node.getBoundingClientRect().height > body.getBoundingClientRect().height + .5; k -= .05) node.style.zoom = String(k);
  }
  function drawFoot() {
    if (pages.length < 2) { foot.replaceChildren(); return; }
    const last = page === pages.length;
    foot.replaceChildren(el('div', 'b-end__dots', ...pages.map((_, i) => el('i', i === page - 1 ? 'on' : ''))),
      kit.cap('jump', { size: 'small', state: last ? 'plain' : 'now', width: 130 }),
      el('span', 'b-S', fill(glass.words('end').page, { n: last ? 1 : page + 1 })));
  }
  function drawRows() {
    rows.replaceChildren(...card.options.map(o => {
      const small = [o.open ? o.tag : o.shut?.text, o.note].filter(Boolean).join(' · ') || null; // none of today's end cards has one
      // on the published site the first page is the page with all the games, and the button says so (site-src/common.mjs)
      const label = o.page === 'start' && globalThis.__site ? ui().end?.site ?? o.label : o.label;
      return kit.answer({ id: o.id, key: o.key, label, small, open: o.open });
    }));
    paint();
  }
  // calm while a page is still to come (Space is the gold one), gold on the last
  function paint() {
    const last = page === pages.length;
    for (const node of rows.children) {
      node.classList.toggle('b-on', node.dataset.id === marked);
      if (node.dataset.open === 'false') continue;
      kit.rim(node, last ? '' : 'var(--b-calm-edge)');
      kit.state(node.querySelector('.b-cap'), last ? 'now' : 'plain');
    }
  }
  function draw(S, box) {
    const wide = Math.round(Math.min(box[2] - 2 * S.left, Math.max(1500 * S.u, 1180)));
    panel.style.width = rows.style.width = `${wide}px`;
    head.replaceChildren(el('div', 'b-end__count', String(card.end?.count ?? '').toLowerCase()), el('div', 'b-end__title', card.title));
    drawRows();
    drawFoot(); // the foot takes its height before the page is fitted
    layout(pages[page - 1]);
    reveal(true);
  }
  function turn(n) {
    page = (n - 1 + pages.length) % pages.length + 1;
    turned = true;
  }

  // the lines of the evening, one after another the first time; all of them after that
  function reveal(again = false) {
    const lines = body.querySelectorAll('[data-i]');
    if (!lines.length) return;
    eve.from ??= clock;
    const all = glass.calm ? Infinity : Math.floor((clock - eve.from) / BEAT) + 1, count = 1 + Math.max(...[...lines].map(n => Number(n.dataset.i)));
    const shown = Math.min(all, count);
    if (shown > eve.shown) {
      for (let i = eve.shown; i < shown; i++) link.sound('spark', { step: i % 8, loud: .3 });
      eve.shown = shown;
    } else if (!again) return;
    for (const node of lines) node.style.opacity = Number(node.dataset.i) < eve.shown ? '' : '0';
  }

  // ---- choosing ----
  const rowOf = id => [...rows.children].find(n => n.dataset.id === id);
  function choose(o, by) {
    const node = rowOf(o.id);
    if (node) kit.press(node);
    if (glass.pick(o.id, by) === false) {
      if (node) kit.shake(node);
      return false;
    }
    return true;
  }
  function mark(id) {
    marked = id;
    for (const node of rows.children) node.classList.toggle('b-on', node.dataset.id === id);
  }
  rows.addEventListener('mousedown', e => e.preventDefault()); // no answer takes the focus, so Space never presses one
  rows.addEventListener('click', e => {
    const id = e.target.closest('button[data-id]')?.dataset.id, o = card?.options.find(x => x.id === id);
    if (o && choose(o, 'click')) link.sound('key');
  });
  rows.addEventListener('mousemove', e => {
    const id = e.target.closest('button[data-id]')?.dataset.id;
    if (marked && id && id !== marked) mark(id);
  });

  const sheet = () => [...glass.root.querySelectorAll('.b-sheet')].some(n => n.getClientRects().length && !n.closest('.b-off'));
  glass.keys.on(7, (cap, down, event) => { // above the talk (6) and the answers (5)
    if (!card || !down || glass.hidden || sheet()) return false;
    if (cap === 'jump') {
      if (!event?.repeat && pages.length > 1) turn(page + 1);
      return true;
    }
    if (cap === 'pick') {
      if (event?.repeat) return true;
      const o = card.options.find(x => x.key === event?.code?.slice(-1));
      if (o) return choose(o, 'key');
      glass.pick('', 'key'); // the teller counts every number for its rule of rested keys
      return false;
    }
    if (cap === 'open') {
      const o = card.options.find(x => x.id === marked);
      if (event?.repeat) return true;
      if (!o) glass.pick('', 'key');
      else if (choose(o, 'key')) link.sound('key');
      return true;
    }
    if ((cap === 'left' || cap === 'right') && card.options.length) {
      if (!event?.repeat) {
        const by = (cap === 'right') === (glass.dir !== 'rtl') ? 1 : -1, ids = card.options.map(o => o.id), at = ids.indexOf(marked);
        mark(ids[at < 0 ? (by > 0 ? 0 : ids.length - 1) : (at + by + ids.length) % ids.length]);
        link.sound('key');
      }
      return true;
    }
    return false;
  });

  // ---- the card ----
  link.on('card', m => {
    if (m?.kind !== 'end') {
      card = null;
      content = '';
      return;
    }
    if (!card || identity(m) !== identity(card)) {
      page = bench ?? 1;
      marked = null;
      born = ready = null;
      eve = { from: null, shown: 0 };
    }
    card = m;
    const next = bodyOf(m);
    if (next !== content) {
      content = next;
      pages = has(m);
      page = Math.min(Math.max(page, 1), pages.length);
      stale = true;
      for (const w of five(m.end)) new Image().src = picture(w.id); // ready before page 3 is turned to
    }
  });

  return {
    wants() {
      if (!card) return [];
      const S = glass.sizes();
      // the whole glass over the Esc line, and the corner under your numbers: nothing else stands during an end, on the
      // big island too (who stayed), where the card lies over the giant's place
      return [
        { id: 'ending', w: S.W, h: S.esc.y - S.gap, side: 'middle', y: 0, strength: STRENGTH.panel, covers: true },
        { id: 'ending:floor', w: S.traits.w, h: S.esc.h, side: 'start', foot: true, strength: STRENGTH.panel },
      ];
    },
    put(boxes) {
      const S = glass.sizes(), box = card && boxes.ending ? [0, 0, S.W, S.esc.y - S.gap] : null;
      kit.at(screen, box);
      kit.at(veil, box ? [0, 0, S.W, S.H] : null);
      if (!box) return;
      const key = `${box.join()} ${S.u}`;
      if (stale || key !== drawn) {
        draw(S, box);
        stale = turned = false;
        drawn = key;
        rows.style.visibility = ready ? '' : 'hidden';
      } else if (turned) {
        turned = false;
        drawFoot();
        layout(pages[page - 1]);
        paint();
        reveal(true);
        body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      }
    },
    frame(t) {
      clock = t;
      if (!card) return;
      born ??= t;
      const now = card.ready ?? t - born >= WAIT;
      if (now !== ready) {
        ready = now;
        rows.style.visibility = ready ? '' : 'hidden';
        if (ready && !glass.calm) rows.animate([{ translate: '0 30px', opacity: 0 }, { translate: '0 0', opacity: 1 }], { duration: 200, easing: 'ease-out' });
      }
      reveal();
    },
    probe: () => ({}),
    size() { stale = true; },
    end() {
      screen.remove();
      veil.remove();
    },
  };
}
