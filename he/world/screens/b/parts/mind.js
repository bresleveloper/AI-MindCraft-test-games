// WHAT YOU ARE (docs/visual-comm/plan-b.md, 5.12). B: the view comes to 4 m and you stand in the middle, large. At your
// side what you took in and your rules, at the other side your tools and your bag, each group joined by threads to its
// marks on you; what you may still decide about has its number. Under you what they call you and your habit; on the big
// island your body with each part's key, and what you had wrong. It is a card, so it holds the game by itself: no pause,
// which would refuse your picks. Packet B4.
import { STRENGTH } from '../place.js';
import { COLOURS } from '../kit.js';

const FRAMES = ['leave', 'menu', 'log', 'mind', 'map', 'mute']; // the frame's own, and M: they go on to it
const TINT = { // as the threads of a thing (parts/thing.js): blue to the bag, gold to the mind, lilac to the rule
  mind: 'var(--b-gold)', rule: 'color-mix(in srgb, color-mix(in srgb, var(--b-pink) 45%, var(--b-blue)) 70%, var(--b-white))',
  tool: 'var(--b-mint)', bag: 'var(--b-blue)',
};
// the parts of your body: the verb that each gives (body.works) and the key of that verb
const PARTS = [['eye', 'ping', 'ping'], ['voice', 'call', 'call'], ['arms', 'grab', 'grab'], ['heart', 'hover', 'jump'], ['legs', 'dash', 'dash'], ['switch', null, null]];
const SIDES = ['wardens', 'strays', 'socks'];

export function create(glass) {
  const { kit, link } = glass, { el } = kit;
  const shade = el('div', 'b-at b-off');
  Object.assign(shade.style, { width: '100%', height: '100%', pointerEvents: 'auto', background: 'radial-gradient(ellipse 62% 75% at 50% 56%, rgba(10,20,48,0) 30%, rgba(10,20,48,.66) 100%)' });
  glass.root.prepend(shade); // under the corner's Esc line
  const threads = glass.root.appendChild(kit.svg('svg', { class: 'b-at b-off', 'data-full': '', 'aria-hidden': 'true' }));
  Object.assign(threads.style, { width: '100%', height: '100%', pointerEvents: 'none' });
  const panel = () => {
    const p = kit.panel('sheet');
    Object.assign(p.style, { pointerEvents: 'auto', display: 'flex', flexDirection: 'column', gap: 'calc(var(--b-u) * 5px)', padding: 'calc(var(--b-u) * 10px) calc(var(--b-u) * 18px)' });
    return p;
  };
  const column = () => {
    const c = el('div', 'b-at b-off');
    Object.assign(c.style, { display: 'flex', flexDirection: 'column', gap: 'calc(var(--b-u) * 10px)' });
    return c;
  };
  const top = panel(), start = column(), end = column(), foot = panel();
  top.classList.add('b-at', 'b-off');
  foot.classList.add('b-at', 'b-off');
  foot.style.alignItems = 'center';
  glass.root.append(top, start, end, foot);

  let card = null, born = true, stale = false, sized = null, marked = null, page = 0, pages = 1, strings = [], geo = null, builtLow = 0;

  const words = () => glass.words('sheets');
  const ui = () => glass.game.ui ?? {};
  const rtl = glass.dir === 'rtl';
  const rowOf = id => end.querySelector(`button[data-id="${CSS.escape(id)}"]`);
  const lowest = () => { // where your marks end: what lies under you must leave them be
    const S = glass.sizes();
    return Math.max(S.H * S.you.y + 170 * S.u, ...['you:heart', 'you:bag'].map(ref => { const p = link.where(ref); return p && !p.out ? p.y + (p.r ?? 0) : 0; }));
  };

  // ---- the four groups ----
  function line(text, tint) {
    const dot = el('i');
    Object.assign(dot.style, { flex: 'none', width: 'max(7px, calc(var(--b-u) * 9px))', height: 'max(7px, calc(var(--b-u) * 9px))', borderRadius: '50%', background: tint, translate: '0 -1px' });
    const node = el('div', 'b-S', dot, el('span', '', text));
    Object.assign(node.style, { display: 'flex', alignItems: 'baseline', gap: 'calc(var(--b-u) * 10px)' });
    return node;
  }
  function bagRow(option) {
    const button = kit.button(option.label, { cap: 'pick', keyLabel: option.key, id: option.id });
    button.dataset.key = option.key;
    button.dataset.open = 'true';
    button.lastChild.classList.add('b-answer__label'); // the frame's probe reads an answer's words there
    Object.assign(button.style, { width: '100%', justifyContent: 'flex-start', whiteSpace: 'normal', textAlign: 'start', lineHeight: '1.2', padding: 'calc(var(--b-u) * 4px) calc(var(--b-u) * 10px)', flex: 'none' });
    if (marked === option.id) {
      button.classList.add('b-on');
      kit.rim(button, 'var(--b-gold)');
      button.style.boxShadow = '0 0 0 2px var(--b-gold), 0 calc(var(--b-u) * 5px) 0 var(--b-night)';
    }
    return button;
  }
  function group(g, tight) {
    const node = panel();
    node.dataset.group = g.part;
    const head = el('div', 'b-M', g.title);
    head.style.color = g.part === 'mind' ? '' : TINT[g.part]; // words are never gold: the mind's dots and threads are
    const body = g.part === 'bag' && card.options.length ? card.options.map(bagRow)
      : g.lines.length ? g.lines.map(text => line(text, TINT[g.part]))
        : [el('div', 'b-S b-dim', g.empty)];
    node.append(head, ...(g.note && !tight ? [el('div', 'b-S b-dim', g.note)] : []), ...body);
    return node;
  }

  // ---- under you ----
  function called(self) {
    const m = ui().mind ?? {};
    const item = (label, ...kids) => {
      const node = el('span', '', el('span', 'b-dim', label), ...kids);
      Object.assign(node.style, { display: 'flex', flexWrap: 'wrap', gap: '0 calc(var(--b-u) * 18px)' });
      return node;
    };
    const names = self.names.map(n => {
      const who = el('b', '', n.who);
      who.style.color = n.tint;
      return el('span', '', who, ' ', n.text ? `“${n.text}”` : el('span', 'b-dim', m.notMet ?? ''));
    });
    const node = el('div', 'b-S', item(m.call, ...names), self.habit ? item(m.habit, el('span', '', self.habit)) : null);
    Object.assign(node.style, { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 'calc(var(--b-u) * 6px) calc(var(--b-u) * 48px)' });
    return node;
  }
  function bodyRow() { // on the big island: your body, each part with its key
    const body = link.now('body') ?? link.now('hud')?.body;
    if (!body) return null;
    const works = body.works ?? [], own = words().parts ?? {};
    let missing = false;
    const chips = PARTS.map(([id, verb, key]) => {
      const raw = body[id] === undefined && id === 'eye' ? ['own', 1] : body[id]; // you have had your eye all along
      const by = Array.isArray(raw) ? raw[0] : raw?.by;
      const side = SIDES.find(s => s === by || s === `${by}s`);
      const part = glass.game.parts?.[id] ?? own[id] ?? {}, does = Boolean(raw) && Boolean(verb) && works.includes(verb);
      const name = el('b', '', part.by?.[side]?.name ?? part.name ?? own[id]?.name ?? id);
      const what = id === 'heart' && does ? own.heart?.hover : does ? part.verb : '';
      const chip = el('div', `b-S${raw ? '' : ' b-ghost b-dim'}`, key ? kit.cap(key, { size: 32, state: does ? 'plain' : 'notyet' }) : null, el('span', '', name, what ? ` ${what}` : ''));
      Object.assign(chip.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 8px)', padding: 'calc(var(--b-u) * 3px) calc(var(--b-u) * 10px)', borderRadius: 'calc(var(--b-u) * 8px)', whiteSpace: 'nowrap' });
      if (raw) {
        chip.style.background = 'rgba(150,185,255,.12)';
        name.style.color = side ? COLOURS[side] : 'var(--b-white)';
      } else missing = true;
      return chip;
    });
    const node = el('div', '', el('span', 'b-S b-dim', ui().island?.body ?? ''), ...chips, missing ? el('span', 'b-S b-dim', ui().island?.bodyKey ?? '') : null);
    Object.assign(node.style, { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 'calc(var(--b-u) * 6px) calc(var(--b-u) * 10px)' });
    return node;
  }
  // the things you had wrong, the newest first, as many as have room; ← → turns to the rest
  function wrongList(all, room) {
    const arrow = () => {
      const a = kit.icon('arrow');
      Object.assign(a.style, { display: 'inline-block', verticalAlign: '-.15em', rotate: rtl ? '180deg' : '0deg', color: 'var(--b-mint)' });
      return a;
    };
    const title = el('b', 'b-S b-mint', ui().island?.wrong ?? ''), count = el('span', 'b-S b-dim');
    const pager = el('span', '', kit.cap(rtl ? 'right' : 'left', { size: 32 }), count, kit.cap(rtl ? 'left' : 'right', { size: 32 }));
    Object.assign(pager.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 10px)' });
    const head = el('div', '', title, pager);
    Object.assign(head.style, { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 'calc(var(--b-u) * 24px)' });
    const entries = all.map(w => {
      const node = el('div', 'b-S b-c', el('s', 'b-dim', w.was), ' ', arrow(), ' ', el('span', '', w.is));
      node.style.textWrap = 'balance';
      return node;
    });
    const list = el('div', '', head, ...entries);
    Object.assign(list.style, { display: 'flex', flexDirection: 'column', alignSelf: 'stretch', gap: 'calc(var(--b-u) * 4px)' });
    foot.append(list);
    const books = [[]];
    let used = head.offsetHeight;
    for (const entry of entries) {
      const h = entry.offsetHeight + 4;
      if (books.at(-1).length && used + h > room) { books.push([]); used = head.offsetHeight; }
      books.at(-1).push(entry);
      used += h;
    }
    pages = books.length;
    page = Math.max(0, Math.min(page, pages - 1));
    for (const entry of entries) if (!books[page].includes(entry)) entry.remove();
    count.textContent = String(words().wrong?.page ?? '').replace('{n}', page + 1).replace('{of}', pages);
    if (pages < 2) pager.remove();
  }

  // ---- the threads from each group to its marks on you ----
  function string() {
    threads.replaceChildren();
    strings = [];
    for (const g of card.self.groups) {
      const node = (g.part === 'mind' || g.part === 'rule' ? start : end).querySelector(`[data-group="${g.part}"]`);
      const n = g.part === 'mind' ? Math.max(1, Math.min(4, g.lines.length)) : g.part === 'tool' ? Math.max(1, Math.min(2, g.lines.length)) : 1;
      for (let i = 0; node && i < n; i++) {
        const ref = g.part === 'bag' ? 'you:bag' : g.part === 'tool' ? (i ? 'you:tool:1' : 'you:tool') : `you:${g.part}:${i}`;
        const path = kit.svg('path', { fill: 'none', 'stroke-linecap': 'round', opacity: g.lines.length ? '.75' : '.35' });
        if (!g.lines.length) path.setAttribute('stroke-dasharray', '2 9');
        const dot = kit.svg('circle', { opacity: g.lines.length ? '1' : '.5' });
        path.style.stroke = dot.style.fill = TINT[g.part];
        threads.append(path, dot);
        strings.push({ node, ref, path, dot, part: g.part, side: g.part === 'mind' || g.part === 'rule' ? 'start' : 'end', nth: g.part === 'mind' ? i : 0, was: '' });
      }
    }
  }
  function draw() {
    const S = glass.sizes(), heart = link.where('you:heart') ?? link.where('you');
    const R = heart?.r || 150 * S.u, cx = heart?.x ?? S.W / 2, cy = heart?.y ?? S.H * S.you.y;
    const text = ([x, y]) => `${Math.round(x)} ${Math.round(y)}`;
    for (const s of strings) {
      const p = link.where(s.ref), col = geo[s.side];
      if (!p || p.out) {
        if (s.was) { s.was = ''; s.path.setAttribute('d', ''); s.dot.setAttribute('r', '0'); }
        continue;
      }
      const inner = col[0] + col[2] / 2 < S.W / 2 ? col[0] + col[2] : col[0];
      const a = [inner, col[1] + s.node.offsetTop + Math.min(s.node.offsetHeight / 2, 34 * S.u)];
      const side = Math.sign(a[0] - cx) || 1, under = (p.x - cx) * side < -R * 0.6 && p.y > cy - R; // a mark on the far side of you, low: under the heart
      const above = !under && p.y < cy - R, lift = Math.abs(p.x - a[0]) * 0.2 + 24 * S.u; // over the top of you: the farther, the higher, so none cross
      if (above) a[1] += 9 * S.u * (side < 0 ? 3 - s.nth : s.nth); // the farthest leaves highest
      // tools and bag leave from one column and their marks lie on both sides of you. So that no thread crosses another:
      // a tool mark at the column's side is reached from above, and what goes under you goes round the marks in its way
      const rim = (p.r ?? 10) + 5 * S.u, beside = q => q && !q.out && (q.x - cx) * side > 0;
      const tools = strings.filter(x => x.part === 'tool'), mine = s.part === 'tool' || s.part === 'bag';
      const nearTool = mine ? tools.map(x => link.where(x.ref)).find(q => beside(q) && (a[0] - q.x) * side > rim) : null; // (one hidden under the column is in nobody's way)
      const nearBag = mine && beside(link.where('you:bag'));
      const onto = s.part === 'tool' && !under && (nearBag || tools.length > 1) && p.y > a[1] + 3 * rim && (a[0] - p.x) * side > 2 * rim;
      const via = !under || !mine ? null
        : s.part === 'tool' && nearBag ? cx + side * R * 1.12   // between your bag and you
          : nearTool ? nearTool.x + side * Math.min(rim + (s.part === 'bag' ? 32 : 10) * S.u, Math.abs(a[0] - nearTool.x) - 4) // outside your other tool
            : null;
      const low = cy + R * (s.part === 'bag' && nearTool ? 2.25 : 1.9);
      const [c1, c2] = under ? [[cx + side * R * 1.5, low], [cx - side * R * 1.5, low]]
        : above ? [[a[0] + (p.x - a[0]) * 0.35, a[1] - lift * 0.8], [p.x - (p.x - a[0]) * 0.12, p.y - lift]]
          : onto ? [[p.x, a[1]], [p.x, a[1] + (p.y - a[1]) * 0.55]]
            : [[a[0] - side * 120 * S.u, a[1]], [p.x + side * 90 * S.u, p.y]];
      const far = Math.hypot(c2[0] - p.x, c2[1] - p.y) || 1;
      const e = [p.x + (c2[0] - p.x) / far * rim, p.y + (c2[1] - p.y) / far * rim];
      const d = via === null ? `M${text(a)}C${text(c1)} ${text(c2)} ${text(e)}`
        : `M${text(a)}C${text([via, a[1]])} ${text([via, cy - R * 0.6])} ${text([via, cy + R * 0.45])}C${text([via, low + R * 0.2])} ${text(c2)} ${text(e)}`;
      if (d === s.was) continue;
      s.was = d;
      s.path.setAttribute('d', d);
      s.path.setAttribute('stroke-width', String(Math.max(2, 3 * S.u)));
      for (const [k, v] of [['cx', e[0]], ['cy', e[1]], ['r', Math.max(3, 5 * S.u)]]) s.dot.setAttribute(k, String(Math.round(v)));
    }
  }

  // ---- the whole. less: in a small window the columns would reach what lies under you, so something goes, the least
  // needed first: 1 the notes of the groups, 2 IN REAL AI from below, 3 what you had wrong, 4 your habit ----
  function build(less = 0) {
    stale = false;
    const S = sized = glass.sizes(), self = card.self;
    const groups = Object.fromEntries(self.groups.map(g => [g.part, g]));
    const colW = S.px(520, 360), colY = S.px(196, 128), n = S.numbers;
    // the numbers stay in their corner while this is up: the top panel keeps between them and the other corner
    const two = (link.now('hud')?.numbers ?? []).filter(x => !x.hide && x.key !== 'compute').length > 1;
    const corner = (two ? S.px(224, 164) + n.two : 2 * n.w) + n.gap + n.capGap + n.cap;
    const room = S.W - 2 * (S.left + corner + S.gap), wide = room >= S.px(520, 400);
    const topW = wide ? Math.min(S.px(900, 600), room) : Math.max(S.px(340, 240), Math.min(S.px(480, 320), room));
    const low = !wide && room < S.px(340, 240); // no room beside the numbers at all (a very small window): the title goes under them
    const footW = S.W - 2 * (S.left + S.esc.w + 2 * S.gap);
    const real = card.why ? el('div', 'b-S b-c', el('b', 'b-mint', ui().parts?.real ?? ''), ' ', card.why) : null;
    if (real) real.style.textWrap = 'balance';
    top.replaceChildren(el('div', 'b-M b-c', card.title ?? ''), ...(real && wide ? [real] : [])); // no room up there: IN REAL AI goes below
    kit.rim(top, real && wide ? 'var(--b-mint)' : '');
    kit.rim(foot, real && !wide ? 'var(--b-mint)' : '');
    start.replaceChildren(...['mind', 'rule'].filter(p => groups[p]).map(p => group(groups[p], less > 0)));
    end.replaceChildren(...['tool', 'bag'].filter(p => groups[p]).map(p => group(groups[p], less > 0)));
    const set = (node, w) => { Object.assign(node.style, { width: `${w}px`, height: '' }); return node.offsetHeight; };
    const topH = set(top, topW), startH = set(start, colW), endH = set(end, colW);
    set(foot, footW);
    builtLow = lowest();
    foot.replaceChildren(...[wide || less > 1 ? null : real, called(less > 3 ? { ...self, habit: null } : self), bodyRow()].filter(Boolean));
    const wrong = less > 2 ? [] : [...(link.now('hud')?.wrong ?? [])].reverse();
    pages = 1;
    if (wrong.length) wrongList(wrong, S.foot - builtLow - S.gap - foot.offsetHeight);
    const footH = set(foot, footW);
    geo = {
      top: [Math.round((S.W - topW) / 2), low ? n.y + n.h + S.gap : S.top, topW, topH],
      start: [rtl ? S.right - colW : S.left, colY, colW, startH],
      end: [rtl ? S.left : S.right - colW, colY, colW, endH],
      foot: [Math.round((S.W - footW) / 2), S.foot - footH, footW, footH],
    };
    place();
    if (less < 4 && colY + Math.max(startH, endH) > S.foot - footH - S.gap) return build(less + 1);
    string();
  }
  function place() {
    for (const [node, name] of [[top, 'top'], [start, 'start'], [end, 'end'], [foot, 'foot']]) kit.at(node, card ? geo[name] : null);
  }

  // ---- the card ----
  function enter() {
    marked = null;
    page = 0;
    shade.classList.remove('b-off');
    threads.classList.remove('b-off');
    glass.sheet('mind', true);
    // after the others have heard the card: a talk that stood you higher takes that back first, and mine is the last word
    queueMicrotask(() => { if (card) link.send('frame', { ...glass.sizes().you, far: 1, metres: 4, secs: 0.35, hush: true }); });
    build();
  }
  function gone() {
    card = null;
    for (const node of [shade, threads, top, start, end, foot]) kit.at(node, null);
    glass.sheet('mind', false);
    link.send('frame', { ...glass.sizes().you, far: 1, secs: 0.45, hush: false });
  }
  link.on('card', () => {
    const m = link.now('card'), next = m?.self && m.kind !== 'end' ? m : null;
    if (!next) { if (card) gone(); return; }
    const first = !card, same = !first && glass.sameCard(card, next);
    card = next;
    if (first) enter();
    else if (!same) stale = true;
  });
  for (const name of ['hud', 'body']) link.on(name, () => { stale = Boolean(card); });

  function choose(option, by) {
    if (glass.pick(option.id, by) !== false) return true;
    kit.shake(rowOf(option.id) ?? end);
    return false;
  }
  function move(by) {
    const list = card.options, i = list.findIndex(o => o.id === marked);
    marked = list[i < 0 ? (by > 0 ? 0 : list.length - 1) : (i + by + list.length) % list.length].id;
    stale = true;
  }
  function turn(by) {
    if (pages < 2) return;
    page = (page + by + pages) % pages;
    stale = true;
  }
  for (const node of [start, end]) node.addEventListener('mousedown', e => e.preventDefault()); // no row takes the focus
  end.addEventListener('click', e => {
    const id = e.target.closest('button[data-id]')?.dataset.id, option = card?.options.find(o => o.id === id);
    if (option && choose(option, 'click')) link.sound('key');
  });
  end.addEventListener('mousemove', e => { // once a row is marked by arrows, the mouse takes the mark along
    const id = e.target.closest('button[data-id]')?.dataset.id;
    if (marked && id && id !== marked) { marked = id; stale = true; }
  });

  glass.keys.on(30, (cap, down, event) => {
    if (!card || !down || !cap || FRAMES.includes(cap)) return false;
    if (cap === 'pick') {
      if (event?.click) return false;
      if (event?.repeat) return true;
      const option = card.options.find(o => o.key === event?.code?.slice(-1));
      if (option) return choose(option, 'key');
      glass.pick('', 'key'); // the teller counts every number for its rule of rested keys
      return false;
    }
    if (event?.repeat) return true;
    if ((cap === 'up' || cap === 'down') && card.options.length) move(cap === 'down' ? 1 : -1);
    else if (cap === 'left' || cap === 'right') turn((cap === 'right') !== rtl ? 1 : -1);
    else if (cap === 'open' || (cap === 'jump' && card.options.length === 1)) {
      const option = card.options.find(o => o.id === marked) ?? (card.options.length === 1 ? card.options[0] : null);
      if (option) return choose(option, 'key');
    }
    return true; // the rest waits: you are looking at yourself
  });

  return {
    wants() {
      if (!card) return [];
      if (stale || sized !== glass.sizes()) build();
      const S = glass.sizes(), want = (id, side, [, y, w, h], more = {}) => ({ id, side, w, h, y, strength: STRENGTH.sheet, ...more });
      return [want('mind:top', 'middle', geo.top), want('mind:start', 'start', geo.start), want('mind:end', 'end', geo.end), want('mind:foot', 'bottom', geo.foot, { y: undefined, foot: S.foot })];
    },
    put() { if (card) place(); },
    frame() {
      born = false;
      if (!card) return;
      if (Math.abs(lowest() - builtLow) > 16) stale = true; // the view is still coming
      draw();
    },
    probe: () => ({}),
    toggle() { // B: opens it, and closes it
      if (card) { if (!born) link.send('leave'); return; } // born: the card was up before this part came
      const can = link.now('can');
      if (!can || can.includes('mind')) link.send('mind');
    },
    close() { if (card) link.send('leave'); },
    size() { stale = Boolean(card); },
    end() {
      if (card) link.send('frame', { ...glass.sizes().you, far: 1, secs: 0.45, hush: false });
      for (const node of [shade, threads, top, start, end, foot]) node.remove();
    },
  };
}
