// The interface that moves (docs/plan-step2-game.md, section 4): the first screen, the cards, the caption, the numbers,
// the needle and the keys. draw.js makes the elements and cards.js says what is in them; nothing
// here knows a rule or a word. What a press does is the caller's job.
//   const ui = createUi(root, data, { pick(id), leave(), page(what), version(v), again(), key(code), gesture(), sound(name, step) });
//   ui.start(); ui.card(model | null); ui.line(text); ui.hud(model); ui.prompt(on); ui.moved(metres);
//   ui.covers() is what stands over the world, in px; ui.toggle() hides the words, ui.hidden; await ui.roll(event);
//   ui.key(e) is true when the key was used; ui.open: something is on the screen.
import { createDraw } from './draw.js';

const READY = 250;                 // ms: a card that has just come takes no press
const END_WAIT = 1200;             // ms: the world answers an ending first, then the card comes
const RUN = 1500, HOLD = 900;      // ms: the needle runs, then you look at what came out
const WALKED = 12;                 // m: with time to read, a caption goes away
const DIGIT = /^(?:Digit|Numpad)([1-9])$/;
const NOT_OURS = /^(?:KeyM|KeyV|F\d\d?)$/;
const UP_DOWN = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 };
const LEFT_RIGHT = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
const OPEN = '.options button:not(:disabled)';

export function createUi(root, data, hands) {
  const draw = createDraw(data), still = matchMedia('(prefers-reduced-motion: reduce)');
  const gesture = () => hands.gesture?.(), sound = (name, step) => hands.sound?.(name, step);
  let first = null;    // the first screen: { node, born }
  let current = null;  // the open card: { node, model, born, chosen, pressed, stale }
  let ending = null;   // an end card that has not come yet: { model, timer }
  let rolling = null;  // the needle: { skip }
  let caption = null;  // { node, walked, read, timer }
  let head = null;     // the numbers and what stands under them: { node, text, values }
  let prompting = false, again = null;
  const busy = () => Boolean(first || current || ending || rolling);

  function make(tag, className, ...inside) {
    const node = document.createElement(tag);
    node.className = className;
    node.append(...inside);
    return node;
  }
  const move = (node, frames, ms, more) => (still.matches ? null : node.animate(frames, { duration: ms, easing: 'ease-out', ...more }));
  const pop = (node, by, ms) => move(node, [{ scale: 1 }, { scale: by, offset: 0.4 }, { scale: 1 }], ms);
  // what is new goes before what is leaving, so that a search of the page finds the new one
  const add = node => root.insertBefore(node, root.querySelector(':scope > .leaving'));
  // off the screen. It stays for the length of its fade, where nothing can press it or find its buttons
  function drop(node, ms, to) {
    node.classList.add('leaving');
    for (const b of node.querySelectorAll('button')) {
      b.disabled = true;
      for (const k of ['id', 'v', 'page']) delete b.dataset[k];
    }
    if (move(node, [{ opacity: 1 }, { opacity: 0, ...to }], ms, { fill: 'forwards' })) setTimeout(() => node.remove(), ms);
    else node.remove();
  }
  function count(node) { // words
    let n = 0;
    for (const at = document.createTreeWalker(node, NodeFilter.SHOW_TEXT); at.nextNode();) n += at.currentNode.data.split(/\s+/).filter(Boolean).length;
    return n;
  }

  // ---- the first screen ----
  function start() {
    first = { node: draw.start(), born: performance.now() };
    add(first.node);
  }

  // ---- cards ----
  // the same card with something pushed (the temperature, a thought), or another one?
  const identity = m => JSON.stringify([m.kind, m.id, m.title, m.body, m.options.map(o => o.id), m.end]);

  function show(model) {
    if (first) { drop(first.node, 150); first = null; }
    if (current && !current.stale) {
      if (JSON.stringify(model) === JSON.stringify(current.model)) return;
      if (identity(model) === identity(current.model)) { redraw(model); return; }
    }
    clearCaption();
    const old = current, node = draw.card(model);
    root.classList.toggle('ended', model.kind === 'end'); // the end card lies over the chips, and lists them itself
    if (old) drop(old.node, 120);
    add(node);
    clear(node);
    // in the same talk it cross-fades; a new one slides in from the right
    if (old) move(node, [{ opacity: 0 }, { opacity: 1 }], 120);
    else move(node, [{ opacity: 0, translate: '24px 0' }, { opacity: 1, translate: '0 0' }], 220);
    current = { node, model, born: performance.now(), chosen: null, pressed: null, stale: false };
    sound('line', 2);
  }

  // the choices stay at the foot of a long card: what is scrolled into view must not end up behind them
  const clear = node => {
    node.classList.toggle('long', node.scrollHeight > node.clientHeight + 1);
    node.style.scrollPaddingBottom = `${node.querySelector('.choices')?.offsetHeight ?? 0}px`;
  };
  addEventListener('resize', () => current && clear(current.node));

  // the bar slides to its new shape and the figures that changed pop
  function redraw(model) {
    const old = current.node, node = draw.card(model), top = old.scrollTop;
    old.replaceWith(node);
    clear(node);
    node.scrollTop = top;
    current.node = node;
    current.model = model;
    mark(current.chosen);
    const was = new Map([...old.querySelectorAll('.luck i')].map(i => [i.dataset.row, i.style.flexGrow]));
    for (const part of node.querySelectorAll('.luck i')) {
      const from = was.get(part.dataset.row), to = part.style.flexGrow, gone = part.hidden;
      if (from === undefined || from === to || still.matches) continue;
      part.hidden = false;
      move(part, [{ flexGrow: from }, { flexGrow: to }], 300).onfinish = () => { part.hidden = gone; };
    }
    const figures = n => [...n.querySelectorAll('.rows .p, .versus b')], before = figures(old).map(f => f.textContent);
    figures(node).forEach((f, i) => { if (f.textContent !== before[i]) pop(f, 1.35, 300); });
  }

  function close() {
    if (!current) return;
    root.classList.remove('ended');
    drop(current.node, 150, { translate: '24px 0' });
    current = null;
  }

  function card(model) {
    if (model?.kind === 'end' && current?.model.kind !== 'end') { // the world answers first
      if (ending) { ending.model = model; return; }
      close();
      clearCaption();
      ending = { model, timer: setTimeout(() => { const { model: m } = ending; ending = null; show(m); reading(); }, END_WAIT) };
    } else {
      if (ending) { clearTimeout(ending.timer); ending = null; }
      if (model) show(model);
      else close();
    }
    prompts();
    reading();
  }

  // while a card is open the panel is only its numbers. A part that the card's words point at stays with it
  const POINTED = { job: data.ui.hud.job, next: data.ui.hud.next, traits: data.ui.hud.corner };
  function reading() {
    root.classList.toggle('reading', Boolean(current || ending));
    for (const [part, word] of Object.entries(POINTED)) root.classList.toggle(`keeps-${part}`, Boolean(current?.node.textContent.includes(word)));
  }

  // the option the arrows are on
  function mark(id) {
    current.chosen = current.node.querySelector(`${OPEN}[data-id="${id}"], .leave[data-id="${id}"]`) ? id : null;
    for (const b of current.node.querySelectorAll('.options button, .leave')) b.classList.toggle('chosen', b.dataset.id === current.chosen);
    current.node.querySelector('.chosen')?.scrollIntoView({ block: 'nearest' });
  }
  // what is for good (cards.js: final). One press of an arrow, as if to walk on, never lands on it
  const final = id => Boolean(current.model.options.find(o => o.id === id)?.final);

  function press(button) {
    if (!button || button.disabled || rolling || !current?.node.contains(button) || performance.now() - current.born < READY) return;
    const { id } = button.dataset, { options } = current.model;
    if (id === 'leave') { hands.leave(); return; }
    const o = options.find(x => x.id === id);
    if (!o) return;
    current.pressed = id;
    sound('key', Number(o.key) || options.filter(x => x.dial).indexOf(o) + 1);
    if (o.page) hands.page(o.page);
    else hands.pick(id);
  }

  // ---- one line, low in the middle: it stays until you have walked on and had time to read it ----
  function line(text) {
    clearCaption();
    const node = make('p', 'caption', text);
    add(node);
    move(node, [{ opacity: 0 }, { opacity: 1 }], 220);
    sound('line', 2);
    caption = { node, walked: 0, read: false, timer: setTimeout(() => { caption.read = true; moved(0); }, (4 + count(node) / 3) * 1000) };
  }
  function moved(metres) {
    if (caption && (caption.walked += metres) >= WALKED && caption.read) clearCaption();
  }
  function clearCaption() {
    if (!caption) return;
    clearTimeout(caption.timer);
    drop(caption.node, 150);
    caption = null;
  }

  // ---- "Enter: open this again", while you stand by something whose card you closed ----
  function prompts() {
    const on = prompting && !busy();
    if (on && !again) {
      again = make('button', 'again', data.ui.hud.again);
      again.type = 'button';
      add(again);
    } else if (!on && again) {
      again.remove();
      again = null;
    }
  }
  function prompt(on) {
    prompting = Boolean(on);
    prompts();
  }

  // ---- the numbers, the job, what is next ----
  // the line of keys. B and V can be clicked too: a mouse has no other way to them
  function keys() {
    const parts = data.ui.hud.keys.split(/(\s{2,})/).map(text => {
      const letter = /^([BV]):/.exec(text)?.[1];
      if (!letter) return text;
      const button = make('button', '', text);
      button.type = 'button';
      button.dataset.key = `Key${letter}`;
      return button;
    });
    return make('p', 'keys', ...parts);
  }

  function hud(model) {
    const text = JSON.stringify(model);
    if (head?.text === text) return;
    const fresh = draw.hud(model);
    if (!head) {
      root.prepend(fresh, keys(), make('p', 'unhide', data.ui.hud.unhide));
      head = { node: fresh, text, values: new Map(model.numbers.map(n => [n.key, { value: n.value, at: n.value }])) };
      return;
    }
    head.text = text;
    const numbers = head.node.querySelector('.numbers'); // these stay, they may be counting
    head.node.replaceChildren(numbers, ...[...fresh.children].filter(x => x.className !== 'numbers'));
    for (const n of model.numbers) change(n, numbers.querySelector(`[data-key="${n.key}"]`));
  }

  // a number that changed counts to its new value, pops, and says by how much
  function change({ key, value }, item) {
    const v = head.values.get(key), by = value - v.value, figure = item.firstChild, digits = figure.firstChild;
    if (!by) return;
    v.value = value;
    cancelAnimationFrame(v.frame);
    const from = v.at, t0 = performance.now();
    const step = now => {
      const t = still.matches ? 1 : Math.min(1, Math.max(0, now - t0) / 500);
      digits.data = String((v.at = Math.round(from + (value - from) * t)));
      if (t < 1) v.frame = requestAnimationFrame(step);
    };
    step(t0);
    pop(figure, 1.2, 500);
    // lights come in one by one: a chip that is still new takes the next one with it
    const more = v.chip && t0 - v.chip.born < 600 && v.chip.by > 0 === by > 0, sum = by + (more ? v.chip.by : 0);
    if (more) v.chip.node.remove();
    const chip = make('span', `gain ${sum > 0 ? 'up' : 'down'}`, `${sum > 0 ? '+' : '−'}${Math.abs(sum)}`);
    figure.append(chip);
    move(chip, [{ opacity: 0, translate: '0 .4em' }, { opacity: 1, translate: '0 0', offset: 0.15 }, { opacity: 1, offset: 0.7 }, { opacity: 0, translate: '0 -.2em' }], 1600, { fill: 'forwards' }); // it never leaves the panel
    setTimeout(() => chip.remove(), 1600);
    v.chip = { node: chip, by: sum, born: t0 };
  }

  // ---- luck: the needle runs along the bar and back, slows down, and stops where the number fell ----
  // Its place comes from the boxes of the parts, so the bar can't lie. A key or a click: to the stop; once more: on.
  function roll({ kind, id, luck, rows }) {
    if (kind === 'again' || !current) return Promise.resolve();
    const { node } = current;
    let bar = node.querySelector('.luck');
    if (kind === 'risk') { // a chance that hides behind one answer: its bar goes under the button that was pressed
      const pressed = node.querySelector(`.options [data-id="${current.pressed}"]`) ?? node.querySelector('.options').lastElementChild;
      const under = make('div', 'risk', ...draw.risky(rows));
      pressed.classList.add('pressed');
      pressed.after(under);
      clear(node);
      under.scrollIntoView({ block: 'nearest' });
      bar = under.querySelector('.luck');
    }
    if (!bar) return Promise.resolve();
    current.stale = true; // whatever comes next is another card
    const needle = bar.querySelector('.needle'), part = bar.querySelector(`i[data-row="${id}"]`);
    const before = rows.slice(0, rows.findIndex(r => r.id === id)).reduce((sum, r) => sum + r.p, 0);
    const share = (luck * 100 - before) / rows.find(r => r.id === id).p; // how far into its part the number fell
    const spot = () => {
      const box = part.getBoundingClientRect(), inside = Math.min(2, box.width / 2); // never on a border
      return box.left - bar.getBoundingClientRect().left + Math.min(box.width - inside, Math.max(inside, share * box.width));
    };
    bar.scrollIntoView({ block: 'nearest' });
    needle.style.opacity = '1';
    const borders = [...bar.querySelectorAll('i:not([hidden])')].slice(0, -1).map(i => i.offsetLeft - 1);
    return new Promise(done => {
      const width = bar.clientWidth;
      let frame = 0, late = 0, hold = 0, at = 0, ticked = 0, stopped = false;
      let gone = 0, last = performance.now();
      const finish = () => {
        clearTimeout(hold);
        removeEventListener('pointerdown', skip, true);
        rolling = null;
        prompts();
        done();
      };
      const stop = () => {
        stopped = true;
        cancelAnimationFrame(frame);
        clearTimeout(late);
        needle.style.left = `${spot()}px`;
        part.classList.add('hit');
        const won = bar.parentNode.querySelector(`.rows li[data-row="${id}"]`);
        won?.classList.add('hit');
        won?.scrollIntoView({ block: 'nearest' }); // on a low screen the row that came out may be behind the choices
        node.classList.add('fell');
        hold = setTimeout(finish, HOLD);
      };
      const skip = () => (stopped ? finish() : stop());
      const run = now => {
        gone += Math.min(50, Math.max(0, now - last)); // a long frame holds the needle back, it does not make it jump
        last = now;
        const t = Math.min(1, gone / RUN);
        if (t === 1) { stop(); return; }
        const way = (2 * width + spot()) * (1 - (1 - t) ** 3), there = way % (2 * width), x = there <= width ? there : 2 * width - there;
        if (now - ticked > 45 && borders.some(b => (at - b) * (x - b) < 0)) { sound('key', -5); ticked = now; }
        needle.style.left = `${(at = x)}px`;
        frame = requestAnimationFrame(run);
      };
      rolling = { skip };
      addEventListener('pointerdown', skip, true);
      if (still.matches) { stop(); return; }
      late = setTimeout(stop, RUN * 3); // a page in the background draws no frames
      frame = requestAnimationFrame(run);
    });
  }

  // ---- keys ----
  function onCard(code, enter) {
    const { node, model } = current, open = [...node.querySelectorAll(OPEN)], digit = DIGIT.exec(code)?.[1];
    const button = id => node.querySelector(`[data-id="${id}"]`);
    if (digit) {
      const o = model.options.find(x => x.key === digit);
      if (o) press(button(o.id));
    } else if (enter) press(current.chosen ? button(current.chosen) : open.length === 1 && !final(open[0].dataset.id) ? open[0] : null);
    else if (code === 'Escape' || (code === 'KeyB' && model.kind === 'mind')) hands.leave();
    else if (UP_DOWN[code] && open.length) {
      const ids = open.map(b => b.dataset.id), at = ids.indexOf(current.chosen), by = UP_DOWN[code];
      if (at >= 0) mark(ids[Math.max(0, Math.min(ids.length - 1, at + by))]); // no wrapping round, from one end to what is for good at the other
      else { // the first press takes something that can be undone, else the line that leaves. The next one goes on from there
        const safe = ids.filter(id => !final(id));
        mark(current.looked ? (by > 0 ? ids[0] : ids.at(-1)) : (by > 0 ? safe[0] : safe.at(-1)) ?? 'leave');
        current.looked = true;
      }
    } else if (LEFT_RIGHT[code] && model.dial) {
      const ids = model.options.filter(o => o.dial).map(o => o.id), to = ids[ids.indexOf(model.dial.at) + LEFT_RIGHT[code]];
      if (to) press(button(to));
    }
  }

  // With something open it uses every key but M, V and shortcuts. Space never picks anything.
  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || NOT_OURS.test(e.code)) return false;
    const enter = e.code === 'Enter' || e.code === 'NumpadEnter';
    if (!busy() && !(enter && prompting)) return false;
    e.preventDefault?.();
    if (e.repeat) return true; // a key held down from walking presses nothing
    gesture();
    if (rolling) rolling.skip();
    else if (first) {
      const digit = Number(DIGIT.exec(e.code)?.[1]), v = digit === 2 ? 3 : digit === 3 ? 0 : digit;
      if (performance.now() - first.born >= READY && data.versions.start.cards.some(c => c.v === v)) hands.version(v);
    } else if (current) {
      if (performance.now() - current.born >= READY) onCard(e.code, enter);
    } else if (!ending) hands.again();
    return true;
  }

  // ---- the mouse ----
  root.addEventListener('pointerdown', gesture);
  // no button ever takes the focus, so the browser can't press one for you with Space or Enter
  root.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  root.addEventListener('mousemove', e => { if (current?.chosen && e.target.closest('.options button, .leave')) { current.looked = false; mark(null); } });
  root.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button || rolling) return;
    if (button === again) hands.again();
    else if (button.dataset.v) { if (first && performance.now() - first.born >= READY) hands.version(Number(button.dataset.v)); }
    else if (button.dataset.id) press(button);
    else if (button.dataset.key) hands.key?.(button.dataset.key);
  });

  return {
    start, card, line, hud, prompt, moved, roll, key,
    // what stands over the world now, as boxes in px: a name over a thing steps out from under it (screen.js)
    covers: () => [...root.querySelectorAll('.card, .hud')].map(n => n.getBoundingClientRect()).filter(box => box.width),
    toggle: () => root.classList.toggle('hidden'), // H: the numbers and the keys line
    get hidden() { return root.classList.contains('hidden'); },
    get open() { return busy(); },
  };
}
