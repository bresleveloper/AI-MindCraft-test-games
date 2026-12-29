// THE MENU (docs/visual-comm/plan-b.md, 5.12). Esc or V. On top, in full: what is next, who waits for you, your job; then
// [Enter] Go on. The rows in today's order, each with its key: music and sounds (three steps, ← →), your name, back to the
// start, give up the job, leave (it asks once more), and M and H. At the side the keys as a small keyboard: only those
// that do something here; a key of your body with nothing to do here is flat and dim. The game stands still. Packet B4.
import { STRENGTH } from '../place.js';

const FRAMES = ['leave', 'menu', 'log', 'mind', 'map', 'mute']; // the frame's own, and M: they go on to it
const BUSY = ['title', 'ask', 'curtain', 'warning', 'failed']; // what nothing is opened over
const VERB = { ping: 'ping', dash: 'dash', grab: 'grab', call: 'call', hover: 'jump' }; // the key of each verb of your body
const PLACE = { leave: [1, 1], pick: [1, 2], map: [2, 1], ping: [2, 2], grab: [2, 3], call: [3, 3], log: [3, 4], open: [3, 5], dash: [4, 1], mind: [4, 3], jump: [5, 1, 2], walk: [5, 3, 2], look: [5, 5] }; // on the board: row, column, columns
const LEVEL = [0, 0.5, 1]; // off, half, full
const fill = (text, values) => String(text ?? '').replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);

export function create(glass) {
  const { kit, link } = glass, { el } = kit;
  const shade = el('div', 'b-at b-off');
  Object.assign(shade.style, { width: '100%', height: '100%', background: 'rgba(10,20,48,.62)', pointerEvents: 'auto' });
  glass.root.prepend(shade); // under the corner's Esc line
  const node = glass.root.appendChild(kit.panel('sheet'));
  node.classList.add('b-at', 'b-off');
  Object.assign(node.style, { display: 'flex', flexDirection: 'column', justifyContent: 'safe center', pointerEvents: 'auto', padding: 'calc(var(--b-u) * 16px) calc(var(--b-u) * 32px)', overflow: 'hidden' });

  let on = false, stale = false, sized = null, marked = null, armed = false, heard = {};

  const words = () => glass.words('sheets');
  const ui = () => glass.game.ui ?? {};
  const over = () => Boolean(link.now('over')) || link.now('card')?.kind === 'end';
  const job = () => { const j = link.now('hud')?.job; return !link.now('card') && !over() && j && typeof j === 'object' ? j.title ?? null : null; };
  const order = () => ['go', 'music', 'sounds', 'name', ...(over() ? [] : ['hill']), ...(job() ? ['giveBack'] : []), 'quit'];

  // ---- loudness: three steps each. When M has silenced all, a step brings the sound back instead ----
  const levelOf = id => {
    const s = link.now('settings'), v = s?.muted ? 0 : heard[id] ?? s?.[id] ?? 1;
    return v > 0.75 ? 2 : v > 0.2 ? 1 : 0;
  };
  function setLevel(id, step) {
    if (link.now('settings')?.muted) link.send('mute');
    else {
      heard = { ...heard, [id]: LEVEL[Math.max(0, Math.min(2, step))] };
      link.send('levels', { [id]: heard[id] });
    }
    link.sound('line', { step: 2 }); // you hear the new loudness at once
    stale = true;
  }

  // ---- the keys that do something now, as a small keyboard: a board is never mirrored ----
  function live() {
    const can = link.now('can');
    if (can) return new Set(can);
    const card = link.now('card'); // before the game says which (3.7): what is always so
    return new Set(card ? ['pick', 'log', ...(card.leave ? ['leave'] : [])] : ['up', 'down', 'left', 'right', 'jump', 'look', 'mind', 'log', 'open', ...(link.now('settings')?.world === 'isle' ? ['map'] : [])]);
  }
  function keyboard() {
    const can = live(), k = words().keys ?? {}, works = (link.now('body') ?? link.now('hud')?.body)?.works ?? [];
    const board = el('div');
    Object.assign(board.style, { display: 'grid', direction: 'ltr', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 'calc(var(--b-u) * 8px) calc(var(--b-u) * 4px)', justifyItems: 'center', alignItems: 'start' });
    const tile = (name, label, dim = false) => {
      const [row, column, span = 1] = PLACE[name];
      const desk = name === 'walk' && !can.has('up');
      const glyph = name === 'walk' ? kit.arrows({ size: 32, states: desk ? { up: 'notyet', down: 'notyet' } : {} }) : kit.cap(name, { size: 36, state: dim ? 'notyet' : 'plain' });
      const text = el('span', `b-S${dim ? ' b-dim' : ''}`, label ?? '');
      Object.assign(text.style, { direction: glass.dir, textAlign: 'center', lineHeight: '1.15' });
      const t = el('div', '', glyph, text);
      Object.assign(t.style, { gridRow: String(row), gridColumn: `${column} / span ${span}`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'calc(var(--b-u) * 6px)', opacity: dim ? '.65' : '' });
      t.dataset.tile = name;
      if (dim) t.dataset.dim = '';
      else if (name !== 'walk') { t.dataset.press = name; } // clicked, it is that key
      board.append(t);
    };
    for (const name of ['leave', 'pick', 'map', 'ping', 'grab', 'call', 'log', 'open', 'dash', 'mind']) if (can.has(name)) tile(name, k[name]);
    if (can.has('jump') || can.has('goOn')) tile('jump', !can.has('jump') ? k.goOn : can.has('up') ? k.jump : k.hold);
    if (can.has('up') || can.has('left')) tile('walk', !can.has('up') ? k.pick : can.has('jump') ? k.walk : k.move);
    if (can.has('look')) tile('look', k.look);
    for (const verb of works) { // a key of your body with nothing to do here
      const name = VERB[verb];
      if (name && !can.has(name) && !(name === 'jump' && can.has('goOn'))) tile(name, verb === 'hover' ? k.hover : k[name], true);
    }
    // the menu goes first, then keys.js reads the key from the same click
    board.addEventListener('click', e => {
      const t = e.target.closest('[data-tile]');
      if (!t) return;
      if (t.dataset.dim !== undefined) { kit.shake(t); e.stopPropagation(); } else close();
    });
    return board;
  }

  // ---- the rows ----
  function row(id, label, { key = null, shut = false, end = null } = {}) {
    const slot = el('span', '', key ? kit.cap(key, { size: 36, state: shut ? 'notyet' : 'plain' }) : null);
    Object.assign(slot.style, { flex: 'none', display: 'flex', justifyContent: 'center', minWidth: 'max(28px, calc(var(--b-u) * 36px))' });
    const text = el('span', 'b-answer__label', ...[label].flat());
    Object.assign(text.style, { flex: '1', minWidth: '0' });
    const button = el('button', 'b-btn', slot, text, end);
    button.type = 'button';
    button.dataset.id = id;
    button.dataset.open = String(!shut);
    Object.assign(button.style, { width: '100%', justifyContent: 'flex-start', whiteSpace: 'normal', textAlign: 'start', lineHeight: '1.2', padding: 'calc(var(--b-u) * 4px) calc(var(--b-u) * 10px)', opacity: shut ? '.6' : '' });
    wear(button, id);
    return button;
  }
  function wear(button, id) { // the marked row
    const is = marked === id;
    button.classList.toggle('b-on', is);
    if (is) { kit.rim(button, 'var(--b-gold)'); button.style.boxShadow = '0 0 0 2px var(--b-gold), 0 calc(var(--b-u) * 5px) 0 var(--b-night)'; }
  }
  function levelRow(id) {
    const level = levelOf(id), menu = ui().menu ?? {}, rtl = glass.dir === 'rtl';
    const bars = el('span', '', ...[1, 2].map(n => {
      const bar = el('i');
      Object.assign(bar.style, { display: 'block', width: 'calc(var(--b-u) * 7px)', height: `calc(var(--b-u) * ${8 + 8 * n}px)`, borderRadius: '2px', background: level >= n ? 'var(--b-white)' : 'rgba(150,185,255,.25)' });
      return bar;
    }));
    Object.assign(bars.style, { display: 'flex', alignItems: 'flex-end', gap: 'calc(var(--b-u) * 4px)', flex: 'none' });
    const steps = el('span', '', ...['left', 'right'].map(name => {
      const by = (name === 'right') !== rtl ? 1 : -1; // in Hebrew more is to the left
      const cap = kit.cap(name, { size: 32, state: (by > 0 && level === 2) || (by < 0 && level === 0) ? 'notyet' : 'plain' });
      cap.dataset.step = String(by);
      if (marked !== id) delete cap.dataset.cap; // only the marked row answers to ← →
      return cap;
    }));
    Object.assign(steps.style, { display: 'flex', direction: 'ltr', gap: 'calc(var(--b-u) * 4px)', flex: 'none' });
    const end = el('span', '', bars, steps);
    Object.assign(end.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 10px)', flex: 'none' });
    return row(id, fill(menu[id], { how: menu.how?.[2 - level] ?? '' }), { end });
  }

  // ---- the glass ----
  function build(less = 0) { // less: in a small window, 1 closer together, 2 without the second thing that waits
    stale = false;
    const S = sized = glass.sizes(), U = ui(), menu = U.menu ?? {}, hud = link.now('hud'), settings = link.now('settings'), tight = less > 0;
    const gap = n => `${Math.round(n * (tight ? 0.4 : 1) * S.u)}px`;
    const line = (label, text, cls = 'b-S') => {
      const head = label ? el('b', 'b-dim', label) : null; // (gold is only for what can be done: "Go on")
      if (head) head.style.marginInlineEnd = '.6em';
      const d = el('div', `${cls} b-c`, head, text);
      d.style.textWrap = 'balance';
      return d;
    };
    // on top, in full: what is next, who waits for you, your job
    const top = [el('div', 'b-M b-c b-dim', menu.title ?? '')];
    if (hud?.next?.text) top.push(line(U.hud?.next, hud.next.text, tight ? 'b-S' : 'b-M'));
    if (hud?.next?.also && less < 2) { const also = line('', hud.next.also); also.classList.add('b-dim'); top.push(also); }
    const own = hud?.job, running = link.now('job');
    const task = own && typeof own === 'object' ? [own.title, own.text].filter(Boolean).join(': ') : own || (running ? [running.title, running.text].filter(Boolean).join(': ') : null);
    [hud?.goal, task].filter(Boolean).forEach((text, i) => top.push(line(i ? '' : U.hud?.job, text)));
    if ((S.W < 1024 || S.H < 600) && hud) { // the rows under the map have no room there: they are here (5.18)
      const bits = [
        hud.day !== undefined && [U.day?.wednesday, U.day?.night, U.day?.thursday, U.day?.noon][hud.day],
        hud.guests && `${U.island?.guests ?? ''} ${hud.guests.n}${hud.guests.of ? ` ${fill(U.island?.of, { cap: hud.guests.of })}` : ''}`,
        hud.red && fill(words().rows?.red, { n: hud.red.n, of: hud.red.of }),
        hud.standing && Object.entries(hud.standing).map(([side, n]) => `${glass.game.factions?.[side]?.name ?? words().factions?.[side] ?? side} ${n}`).join(' · '),
      ].filter(Boolean);
      if (bits.length) top.push(line('', bits.join(' · ')));
    }

    const go = kit.button(menu.go, { cap: 'open', id: 'go', gold: true });
    kit.state(go.querySelector('.b-cap'), 'now');
    go.dataset.gold = '';
    Object.assign(go.style, { alignSelf: 'center', minWidth: 'calc(var(--b-u) * 360px)', flex: 'none' });
    wear(go, 'go');

    const giveBack = job(), shut = over();
    const armedText = settings?.saves === false && U.arm?.leaveLost ? U.arm.leaveLost : U.arm?.leave;
    const half = (name, key) => {
      const item = el('div', '', kit.cap(name, { size: 32 }), el('span', 'b-S b-dim', menu.keys?.find(([k]) => k === key)?.[1] ?? ''));
      item.dataset.press = name; // a click is that key: the frame hides the glass on H
      Object.assign(item.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 8px)' });
      return item;
    };
    const both = el('div', '', half('mute', 'M'), half('hide', 'H'));
    Object.assign(both.style, { display: 'flex', flexWrap: 'wrap', gap: `${gap(6)} ${gap(18)}`, justifyContent: 'center', paddingTop: gap(4) });
    const rows = el('div', '',
      levelRow('music'), levelRow('sounds'),
      row('name', menu.name ?? '', { key: 'rename' }),
      row('hill', shut ? [menu.hill, el('span', 'b-dim', ` · ${menu.over}`)] : menu.hill ?? '', { key: 'home', shut }),
      ...(giveBack ? [row('giveBack', fill(menu.giveBack, { job: giveBack }))] : []),
      row('quit', armed ? el('span', 'b-gold', armedText ?? '') : menu.leave ?? ''),
      both);
    Object.assign(rows.style, { display: 'flex', flexDirection: 'column', gap: gap(9), width: `${Math.max(300, S.px(390))}px`, flex: 'none' });

    const hint = settings?.muted ? menu.muted : shut ? menu.overWhy : marked === 'quit' ? menu.leaveNote : '';
    const note = el('div', 'b-S b-dim b-c', hint ?? '');
    note.style.textWrap = 'balance';
    const side = el('div', '', keyboard(), note);
    Object.assign(side.style, { display: 'flex', flexDirection: 'column', gap: gap(14), flex: '1', minWidth: '0' });
    const columns = el('div', '', rows, side);
    Object.assign(columns.style, { display: 'flex', alignItems: 'flex-start', gap: gap(26), flex: 'none', paddingTop: gap(6) });

    node.style.gap = gap(10);
    node.replaceChildren(...top, go, columns);
    kit.at(node, box());
    if (less < 2 && node.scrollHeight > node.clientHeight + 1) build(less + 1); // nothing scrolls
  }
  function box() {
    const S = glass.sizes(), w = Math.min(S.sheet.w, S.W - 2 * S.left), h = S.H - 2 * S.sheet.y;
    return [Math.round((S.W - w) / 2), S.sheet.y, w, h];
  }

  // ---- what a row does ----
  function act(id) {
    if (id === 'go') close();
    else if (id === 'music' || id === 'sounds') setLevel(id, levelOf(id) === 0 ? 2 : levelOf(id) - 1); // full, half, off
    else if (id === 'name' || id === 'giveBack') {
      close();
      link.send(id === 'name' ? 'rename' : 'giveBack');
    } else if (id === 'hill') {
      if (over()) { kit.shake(node.querySelector('[data-id="hill"]')); return false; }
      close();
      link.send('home');
    } else if (id === 'quit' && !glass.quit()) {
      armed = true;
      stale = true;
    }
    return true;
  }
  function mark(by) {
    const list = order(), i = list.indexOf(marked);
    marked = list[i < 0 ? (by > 0 ? 0 : list.length - 1) : (i + by + list.length) % list.length];
    stale = true;
  }

  function open() {
    if (BUSY.some(k => link.now(k))) return;
    on = true;
    marked = null;
    armed = false;
    heard = {};
    shade.classList.remove('b-off');
    build();
    glass.sheet('menu', true);
  }
  function close() {
    if (!on) return;
    on = false;
    shade.classList.add('b-off');
    kit.at(node, null);
    glass.sheet('menu', false);
  }

  node.addEventListener('mousedown', e => e.preventDefault()); // no row takes the focus, so Space never presses one twice
  node.addEventListener('click', e => {
    const button = e.target.closest('button[data-id]'), id = button?.dataset.id;
    if (!id) return;
    const step = e.target.closest('[data-step]');
    marked = id === 'go' ? null : id;
    if (step) setLevel(id, levelOf(id) + Number(step.dataset.step));
    else if (act(id) === false) return;
    link.sound('key');
  });
  node.addEventListener('mousemove', e => { // once a row is marked by arrows, the mouse takes the mark along
    const id = e.target.closest('button[data-id]')?.dataset.id;
    if (marked && id && id !== marked) { marked = id; stale = true; }
  });

  for (const name of ['hud', 'can', 'card', 'over', 'job', 'body']) link.on(name, () => { stale = true; });
  link.on('settings', () => { heard = {}; stale = true; });
  for (const k of BUSY) link.on(k, m => { if (m) close(); });

  glass.keys.on(30, (cap, down, event) => {
    if (!on || !down || !cap) return false;
    if (cap === 'hide') { if (!event?.repeat) close(); return false; } // the menu goes, then the frame hides the glass
    if (FRAMES.includes(cap)) return false;
    if (event?.repeat) return true;
    if (cap === 'up' || cap === 'down') mark(cap === 'down' ? 1 : -1);
    else if (cap === 'left' || cap === 'right') {
      if (marked === 'music' || marked === 'sounds') setLevel(marked, levelOf(marked) + ((cap === 'right') !== (glass.dir === 'rtl') ? 1 : -1));
    } else if (cap === 'open' || cap === 'jump') act(marked ?? 'go');
    else if (cap === 'home') act('hill');
    else if (cap === 'rename') act('name');
    return true;
  });

  return {
    wants() {
      if (!on) return [];
      if (stale || sized !== glass.sizes()) build();
      const [, y, w, h] = box();
      return [{ id: 'menu', side: 'middle', w, h, y, strength: STRENGTH.sheet }];
    },
    put() { if (on) kit.at(node, box()); },
    probe: () => ({}),
    toggle() { if (on) close(); else open(); },
    close,
    size() { stale = on; },
    end() { node.remove(); shade.remove(); },
  };
}
