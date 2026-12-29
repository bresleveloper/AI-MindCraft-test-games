// Your numbers, at your side of the top (docs/visual-comm/plan-b.md 5.4, 5.8, 5.9): compute alone, trust and hacking in one
// panel beside it, then the B cap with its words. A number is born when it first means something, and flies out of what gave
// it; in the first minutes compute is born no sooner than the lesson of the lights. What grows
// flies in as a chip, counts up and keeps "+10" beside it for 3 s; what falls flashes red, counts down and the chip falls off
// it; a low number beats and says what is left, and a debt stands under compute ("you owe 12"). In a contest no chip flies,
// it would cross you or a number: "+10" or a red "−5" stands beside the figure. Packet B1: nobody else flies a chip for a
// number of yours.
import { STRENGTH } from '../place.js';

const ORDER = ['compute', 'trust', 'hacking'];
const COUNT = .4, GAIN = 3, TIP = 4, FRESH = 5; // s: the count, "+10", what a number is for, how long a source is remembered
const signed = by => `${by > 0 ? '+' : '−'}${Math.abs(by)}`;

export function create(glass) {
  const { kit, link } = glass;
  const root = glass.root.appendChild(kit.el('div', 'b-at b-off'));
  root.style.display = 'flex';
  const panels = [kit.panel(), kit.panel()];
  for (const panel of panels) Object.assign(panel.style, { display: 'flex', alignItems: 'center', padding: '0 calc(var(--b-u) * 18px)' });
  // the B cap and what it opens
  const key = kit.cap('mind', { size: 40 }), opens = kit.el('span', 'b-S b-shade', kit.word('mind')), mind = kit.el('div', '', key, opens);
  Object.assign(mind.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 8px)', alignSelf: 'center', whiteSpace: 'nowrap' });

  const cells = new Map(), last = new Map(), born = new Set(), moved = new Set(), sources = [];
  let hud = null, can = [], lesson = null, first = null, title = null, curtain = null, card = null, film = null, dark = null;
  let chapter = null, settled = false, stale = true, clock = 0, size = [0, 0], sizes = null, lineId = null, cardId = null;
  let sea = false; // on the water only compute counts (plan 5.14)
  let met = false; // you have talked with your user: on the first day trust is born then
  let lit = false; // the lesson of the lights has come: a light you ran into sooner is counted then

  function reset() {
    cells.clear(); last.clear(); born.clear(); moved.clear(); sources.length = 0;
    settled = met = lit = false;
    stale = true;
  }

  // ---- where a change came from: the chips of a line, of a card and of a title. Nothing said: you took it ----
  const remember = (list, from) => { for (const d of list ?? []) sources.push({ key: d.key, by: d.by, from, at: clock }); };
  function source(key, by) {
    for (let i = sources.length - 1; i >= 0; i--) {
      const s = sources[i];
      if (clock - s.at < FRESH && s.key === key && Math.sign(s.by) === Math.sign(by)) {
        sources.splice(i, 1);
        return typeof s.from === 'function' ? s.from() : s.from; // a part's own node: there once it is drawn
      }
    }
    return 'you';
  }

  function cell(n) {
    const block = kit.num({ key: n.key, value: n.value, label: n.name });
    const gain = block.querySelector('.b-num').appendChild(kit.el('b', `b-num__gain b-num__gain--${n.key}`));
    const note = block.appendChild(kit.el('div', 'b-S'));
    gain.hidden = note.hidden = true;
    return { key: n.key, block, figure: block.querySelector('.b-num > b'), icon: block.querySelector('.b-icon'), label: block.querySelector('.b-num__label'), gain, note,
      panel: n.key === 'compute' ? 0 : 1, value: n.value, shown: n.value, count: null, countAt: null, more: 0, gainUntil: 0, tipUntil: 0, flying: false, beat: null };
  }

  function render(c) {
    c.figure.textContent = String(c.shown);
    c.figure.classList.toggle('b-low', Boolean(c.low));
    c.gain.hidden = !(c.more && clock < c.gainUntil);
    if (!c.gain.hidden) c.gain.textContent = signed(c.more);
    c.gain.style.color = c.more < 0 ? 'var(--b-red)' : '';
    const short = c.owe || (c.low && c.left) || '', line = short || (clock < c.tipUntil ? c.tip : '');
    if (c.note.textContent !== line) stale = true;
    c.note.textContent = line;
    c.note.hidden = !line;
    c.note.className = `b-S ${short ? 'b-red' : 'b-dim'}`;
    // red letters need a darker ground than a calm panel over a bright sky gives them (check/b.mjs, "contrast")
    const red = x => (x.more < 0 && !x.gain.hidden) || (x.panel === 0 && Boolean(x.owe || (x.low && x.left)));
    panels[c.panel].style.background = [...cells.values()].some(x => x.panel === c.panel && red(x)) ? 'var(--b-now)' : '';
    if (c.low && !c.beat && !glass.calm) c.beat = c.icon.animate([{ scale: 1 }, { scale: 1.4 }, { scale: 1 }], { duration: 900, iterations: Infinity, easing: 'ease-in-out' });
    else if (!c.low && c.beat) { c.beat.cancel(); c.beat = null; }
  }

  const count = c => {
    if (glass.calm) c.shown = c.value;
    else c.count = { from: c.shown, to: c.value, t0: clock };
    render(c);
  };

  const contest = () => Boolean(link.now('roll') || card?.duel);
  const flash = c => { if (!glass.calm) panels[c.panel].animate([{ backgroundColor: 'rgba(244, 81, 91, .55)', outlineColor: kit.COLOURS.red }, {}], { duration: 300 }); };

  function change(c, by, justBorn) {
    if (!justBorn && !c.flying && contest()) { // said beside the figure, at once
      source(c.key, by);
      c.more = (clock < c.gainUntil && Math.sign(c.more) === Math.sign(by) ? c.more : 0) + by;
      c.gainUntil = clock + GAIN;
      if (by < 0) { c.countAt = clock + .3; link.sound('lost'); flash(c); } else count(c);
      return;
    }
    if (by > 0) {
      c.more = (c.flying || (c.more > 0 && clock < c.gainUntil) ? c.more : 0) + by;
      if (justBorn) { c.countAt = clock + .6; c.gainUntil = clock + .6 + GAIN; return; } // it flies out of its source whole
      if (c.flying) return; // the chip that is on its way brings this too
      c.flying = true;
      glass.chip(source(c.key, by), c.figure, { key: c.key, by: c.more, name: c.name }).then(() => {
        c.flying = false;
        c.gainUntil = clock + GAIN;
        count(c);
        if (!glass.calm) c.figure.animate([{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], { duration: 300, easing: 'ease-out' });
      });
    } else {
      c.more = 0;
      c.countAt = clock + .3;
      link.sound('lost');
      flash(c);
      source(c.key, by);
      glass.chip(null, c.figure, { key: c.key, by, name: c.name }); // it falls off its number
    }
  }

  // may it be on the glass yet? Trust is born out of your user's screen, compute out of your first light
  const unmet = () => chapter === 'day' && Boolean(first) && !met; // the first minutes of the first day, before your user
  function shows(n) {
    if (n.hide || (sea && n.key !== 'compute')) return false;
    if (born.has(n.key)) return true;
    if (n.key === 'trust') return unmet() && !moved.has('trust') ? false : n.value !== 0 || chapter !== 'day';
    if (n.key === 'compute') return first?.phase !== 'lessons' || (lit && moved.has('compute'));
    return true;
  }

  function apply() {
    const list = ORDER.map(key => hud.numbers.find(n => n.key === key)).filter(Boolean), births = [];
    for (const key of cells.keys()) if (!list.some(n => n.key === key && !n.hide)) cells.delete(key);
    for (const n of list) {
      const was = last.get(n.key), by = settled && was !== undefined ? n.value - was : 0;
      last.set(n.key, n.value);
      if (by) moved.add(n.key);
      if (!shows(n)) continue;
      let c = cells.get(n.key);
      const fresh = !c;
      if (fresh) { c = cell(n); c.shown = n.value - by; cells.set(n.key, c); }
      Object.assign(c, { value: n.value, name: n.name, low: n.low, left: n.left ?? '', tip: n.tip, owe: n.key === 'compute' ? hud.light?.owe?.text ?? '' : '' });
      c.label.textContent = n.name;
      const bear = fresh && settled && !born.has(n.key);
      born.add(n.key);
      if (bear) { c.tipUntil = clock + TIP; births.push([c, n.key === 'trust' && !by && chapter === 'day' ? 'person:moti' : source(n.key, by || 1)]); }
      if (by) change(c, by, bear);
      else if (!c.flying && !c.count && c.countAt === null) c.shown = n.value;
      render(c);
    }
    lay();
    for (const [c, from] of births) {
      glass.born(panels[c.panel].childElementCount > 1 ? c.block : panels[c.panel], from);
      link.sound('spark');
    }
    settled = true;
  }

  const same = (node, kids) => node.childElementCount === kids.length && kids.every((k, i) => node.children[i] === k);

  function lay() {
    const S = sizes = glass.sizes();
    const groups = [[], []];
    for (const key of ORDER) { const c = cells.get(key); if (c) groups[c.panel].push(c.block); }
    const two = groups[1].length > 1;
    groups.forEach((blocks, i) => { if (!same(panels[i], blocks)) panels[i].replaceChildren(...blocks); });
    Object.assign(panels[0].style, { width: `${two ? S.px(224, 164) : S.numbers.w}px`, minHeight: `${S.numbers.h}px` });
    Object.assign(panels[1].style, { width: `${two ? S.numbers.two : S.numbers.w}px`, minHeight: `${S.numbers.h}px`, justifyContent: two ? 'space-around' : 'flex-start' });
    // the B cap: once there is something of yours to look at, and B does something here
    const cap = can.includes('mind') && hud && (Object.values(hud.parts).some(Boolean) || hud.traits.length > 0);
    const kids = [groups[0].length && panels[0], groups[1].length && panels[1], cap && mind].filter(Boolean);
    if (!same(root, kids)) root.replaceChildren(...kids);
    root.style.gap = `${S.numbers.gap}px`;
    mind.style.marginInlineStart = `${S.numbers.capGap - S.numbers.gap}px`;
    kit.state(key, lesson?.id === 'mind' ? 'now' : 'plain'); // the lesson of B: gold for its 6 s
    const [w, h] = kit.measure(root);
    size = [w + 1, h]; // whole pixels: a part of one less would wrap it
    stale = false;
  }

  link.on('hud', m => { hud = m; stale = true; });
  link.on('can', m => { can = m ?? []; stale = true; });
  link.on('lesson', m => { lesson = m; lit ||= m?.id === 'light'; stale = true; });
  link.on('first', m => { first = m; stale = true; });
  link.on('settings', m => { if (m && chapter !== null && m.chapter !== chapter) reset(); chapter = m?.chapter ?? chapter; sea = m ? m.world === 'sea' : sea; });
  link.on('title', m => { title = m; if (m) reset(); });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  link.on('film', m => { film = m; });
  link.on('card', m => {
    if (!m && card?.about === 'person:moti') met = stale = true;
    card = m;
    if (m && m.id !== cardId) remember([...(m.lead?.deltas ?? []), ...(m.deltas ?? [])], m.about ?? 'you');
    cardId = m?.id ?? null;
  });
  link.on('line', m => {
    if (!m || m.id === lineId) return;
    lineId = m.id;
    remember(m.chips, m.from ?? (() => glass.get('strip')?.el ?? 'you'));
  });
  link.on('banner', m => remember(m.chips, () => glass.get('titles')?.el ?? 'you'));

  const shut = () => title || curtain || (glass.quiet && !card && !film) || (dark?.why === 'drill' && dark.to > 0);

  return {
    wants() {
      if (!hud || !cells.size || shut()) return [];
      return [{ id: 'numbers', side: 'start', y: glass.sizes().numbers.y, w: size[0], h: size[1], strength: STRENGTH.numbers }];
    },
    put(boxes) { kit.at(root, boxes.numbers ?? null); },
    frame(t) {
      clock = t;
      root.style.opacity = dark?.why === 'blackout' && dark.to > 0 ? '.5' : '';
      opens.style.visibility = card?.self ? 'hidden' : ''; // it is open: its words would lie on its sheet
      if (hud && (stale || sizes !== glass.sizes())) apply();
      for (const c of cells.values()) {
        if (c.countAt !== null && t >= c.countAt) { c.countAt = null; count(c); }
        if (c.count) {
          const k = Math.min(1, (t - c.count.t0) / COUNT);
          c.shown = Math.round(c.count.from + (c.count.to - c.count.from) * k);
          if (k >= 1) c.count = null;
          render(c);
        }
        if (c.more && !c.flying && t >= c.gainUntil) { c.more = 0; render(c); }
        if (c.tipUntil && t >= c.tipUntil) { c.tipUntil = 0; render(c); }
      }
    },
    probe: () => (root.classList.contains('b-off') ? {} : { numbers: Object.fromEntries([...cells.values()].map(c => [c.key, c.shown])) }),
    end() { for (const c of cells.values()) c.beat?.cancel(); root.remove(); },
  };
}
