// The interface that moves (docs/plan-step3.md, section 6): the first screen, the cards with their marker and their
// presses, a contest's needle and its big word, what you are with its lines, the menu, what was said, the caption, the
// numbers with NEXT and YOUR JOB, and the keys. draw.js makes the elements and cards.js says what is in them; nothing
// here knows a rule or a word. What a press does is the caller's job.
//   const ui = createUi(root, data, hands);   hands: pick(id) leave() again() key(code) page(what) version(v)
//                                             gesture() sound(name, step) closed(option) levels(next?) rename() home()
//                                             muted() mute() (optional: M has silenced all, and the menu says so)
//                                             name() (optional: your name, written on the wisp of the end card)
//   ui.start(); ui.card(model | null); ui.line(text, { aside }); ui.hud(model); ui.prompt(on); ui.menu(); ui.log()
//   ui.moved(metres); ui.leapt(); ui.near(metres)   for the captions, NEXT, YOUR JOB and the walking keys
//   ui.marked (the option under the marker), ui.armed (its id), ui.link({ from, to, part, tint } | null)
//   ui.found({ at, text, tint } | null)   each frame: rings and names the circle round your wisp that is new
//   ui.anchors({ heart, mind, rule, tool, bag })    each frame, in px ({ x, y, r }): where the wisp and its marks are
//   ui.covers() is what stands over the world, in px; ui.toggle() hides the words, ui.hidden; await ui.roll(event, onStop)
//   ui.redrawMenu() when M was pressed: an open menu says what it did. ui.warm(card) draws one that nobody sees
//   ui.key(e) is true when the key was used; ui.open: something is on the screen.
//   ui.map is the minimap (map.js): set() after each command, turn() each frame. It is part of what covers() gives
import { createDraw } from './draw.js';
import { createMap } from './map.js';
import { save } from './save.js';

const READY = 250;                 // ms: a card that has just come takes no press
const END_READY = 1750;            // ms: nor the end card until its buttons stand there (ui.css: they rise from 1.2 s on)
const SETTLE = 600;                // ms: nor Enter on the marker, unless it is a lone "Go on"; nor an answer that is for ever
const SEEN = 600;                  // ms: nor any number or Enter: up that long, it has at least been seen
const REST = 700;                  // ms: and not while they still come: a row of fast presses must not run on into a new card
const AGAIN = 400;                 // ms: the second press on "Leave this game" comes at least this much later
const STAMP = 350;                 // ms: the stamp, then the pick
const FLY = 600;                   // ms: trust flies from the plate to the number
const THOUGHT = 1200;              // ms: the island stands still, then what thinking showed comes
const END_WAIT = 1200;             // ms: the world answers an ending first, then the card comes
const SAIL = 4800;                 // ms: and this long when you see yourself drift off by boat
const WINDOW = 9000;               // ms: and this long when you sail to the Window: it has to open first (3.2 to 7.2 s)
const SOONER = 1500;               // ms: from then on a key or a click brings the card of a boat's ending at once
const RUN = 1500, HOLD = 900;      // ms: the needle runs, then you look at what came out
const BEAT = 130, VERDICT = 1600;  // ms: in a contest it stops, waits a beat, and the big word stands
const WALKED = 12;                 // m: with time to read, a caption, NEXT and YOUR JOB give way
const KNOWN = 15;                  // m: walked so far, and leapt once: the walking keys go
const FOLLOWS = 3;                 // NEXT says "follow the beam" for so many targets
const SAID = 10;                   // lines that L remembers
const DIGIT = /^(?:Digit|Numpad)([1-9])$/;
const NOT_OURS = /^(?:KeyM|F\d\d?)$/;
const OPENS = /^(?:KeyL|KeyV|Escape)$/; // the log, and the menu (Esc only while nothing is open)
const UP_DOWN = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 };
const LEFT_RIGHT = /^(?:Arrow(?:Left|Right)|Key[AD])$/;

export function createUi(root, data, hands) {
  const draw = createDraw(data), still = matchMedia('(prefers-reduced-motion: reduce)');
  const map = createMap(root, { data, calm: still.matches }); // it shows once the numbers stand there (ui.css)
  const gesture = () => hands.gesture?.(), sound = (name, step) => hands.sound?.(name, step);
  let first = null;    // the first screen: { node, born }
  let current = null;  // the open card: { node, model, born, marked, armed: { id, at } | null, sealing, stale, pressed }
  let sheet = null;    // the menu or the log, over everything: like current, with its kind
  let ending = null;   // an end card that has not come yet: { model, sails, since, timer }
  let rolling = null;  // the needle: { skip }
  let caption = null;  // { node, walked, read, timer }
  let head = null;     // the numbers and what stands under them: { node, keys, text, model, values, shown }
  let seasoned = false; // an end card has been seen: whoever goes on from there knows what the numbers are for
  let shade = null, wire = null, anchored = null, newly = null; // newly: the ring and name on a new circle
  let duel = null, mirror = null; // what a card brings with it: a contest's panel, and the words round the wisp
  let prompting = false, again = null;
  let chose = -Infinity; // when a number or Enter last came, whether or not there was anything for it to do
  let walked = 0, leapt = false, far = null;
  let heard = { music: 1, sounds: 1 }; // the levels, when nobody else keeps them
  const said = [];     // the last lines, oldest first
  const targets = [];  // what NEXT has named, in order
  const job = { key: null }, next = { key: null }; // told in full until read and walked on: { key, full, read, walked, timer }
  const FOLD = 'aimindcraft-he-traits'; // your traits under compute are open until you fold them away, and that is kept
  let unfolded = true;
  try { unfolded = localStorage.getItem(FOLD) !== 'folded'; } catch { /* storage can be switched off */ }
  const busy = () => Boolean(first || current || ending || rolling || sheet);
  const top = () => sheet ?? current; // what takes the presses

  function make(tag, className, ...inside) {
    const node = document.createElement(tag);
    node.className = className;
    node.append(...inside);
    return node;
  }
  const move = (node, frames, ms, more) => (still.matches || !node ? null : node.animate(frames, { duration: ms, easing: 'ease-out', ...more }));
  const pop = (node, by, ms) => move(node, [{ scale: 1 }, { scale: by, offset: 0.35 }, { scale: 1 }], ms);
  const shake = node => move(node, [0, -0.4, 0.4, -0.22, 0.22, 0].map(x => ({ translate: `${x}em 0` })), 320, { easing: 'linear' });
  // what is new goes before what is leaving, so that a search of the page finds the new one
  const add = node => root.insertBefore(node, root.querySelector(':scope > .leaving'));
  // nothing can press it, and no search of the page finds it or its buttons
  function dead(node) {
    node.classList.add('leaving');
    for (const b of node.querySelectorAll('button')) {
      b.disabled = true;
      for (const k of ['id', 'v', 'key']) delete b.dataset[k];
    }
    return node;
  }
  // off the screen. It stays for the length of its fade
  function drop(node, ms, to) {
    dead(node);
    if (move(node, [{ opacity: 1 }, { opacity: 0, ...to }], ms, { fill: 'forwards' })) setTimeout(() => node.remove(), ms);
    else node.remove();
  }
  // ms to read it: 4 s, and a third of a second a word
  function reading(node) {
    let n = 0;
    for (const at = document.createTreeWalker(node, NodeFilter.SHOW_TEXT); at.nextNode();) n += at.currentNode.data.split(/\s+/).filter(Boolean).length;
    return (4 + n / 3) * 1000;
  }

  // the GPU is late with what it draws for the first time, above all the line to your mark and its two soft shadows: the
  // line and a card are drawn at the start, too faint to see
  function warm(model) {
    const line = draw.wire();
    draw.aim(line, { from: { x: 300, y: 320 }, to: { x: 480, y: 420 }, part: 'mind', tint: '#FFC46B' });
    const node = dead(make('div', 'warm', dead(make('div', 'shade')), dead(line), dead(draw.card(model, me()))));
    add(node);
    setTimeout(() => node.remove(), 600);
  }

  // ---- the first screen ----
  function start() {
    first = { node: draw.start(), born: performance.now() };
    add(first.node);
  }

  // ---- cards ----
  // the same card with something new in it (a thought, the odds after thinking harder), or another one?
  const identity = m => JSON.stringify([m.kind, m.id, m.title, m.body, m.end]);
  const ids = m => m.options.map(o => o.id).join();
  const rowOf = (id, at = top()) => at.node.querySelector(`button.row[data-id="${id}"]`);
  const me = () => ({ name: hands.name?.() ?? null, site: Boolean(globalThis.__site) });

  // cards stand on a shade at the right, the end card on one over the whole screen, B on one with a hole for the wisp
  function shadeFor(kind) {
    const want = kind ? draw.shade(kind) : null;
    if (shade && want?.className === shade.className) return;
    if (shade) drop(shade, 200);
    shade = want;
    if (!shade) return;
    if (sheet) root.insertBefore(shade, sheet.node);
    else add(shade);
    move(shade, [{ opacity: 0 }, { opacity: 1 }], 220);
    place();
  }
  // what belongs to the card that goes
  function clearAway() {
    wire?.remove();
    wire = null;
    for (const chip of root.querySelectorAll(':scope > .flying')) chip.remove();
  }
  // what a card brings besides itself: a contest's panel over the island, and for B the words round the wisp
  function partsFor(model) {
    for (const node of [duel, mirror]) if (node) drop(node, 120);
    duel = mirror = null;
    root.classList.toggle('mirrored', Boolean(model?.self));
    if (model?.duel) {
      duel = draw.duel(model.duel, model.title);
      add(duel);
      move(duel, [{ opacity: 0, translate: '0 -1.2em' }, { opacity: 1, translate: '0 0' }], 280);
    }
    if (model?.self) {
      mirror = draw.mirror(model.self);
      add(mirror);
      move(mirror, [{ opacity: 0 }, { opacity: 1 }], 260);
      place();
    }
  }
  // B: the hole in the shade where the wisp is, and the lines from the words to its marks
  function place() {
    if (!mirror) return;
    if (shade) draw.hole(shade, anchored?.heart);
    draw.leads(mirror, anchored);
  }

  function show(model) {
    if (first) { drop(first.node, 150); first = null; }
    if (current && !current.stale) {
      if (JSON.stringify(model) === JSON.stringify(current.model) && me().name === current.name) return;
      // an end card is only ever drawn again, say with your new name: nothing on it comes in a second time
      if (identity(model) === identity(current.model) || (model.kind === 'end' && current.model.kind === 'end')) { redraw(model); return; }
    }
    clearCaption();
    clearAway();
    const old = current, node = draw.card(model, me());
    root.classList.toggle('ended', model.kind === 'end'); // the end card takes the screen
    seasoned ||= model.kind === 'end';
    if (old) drop(old.node, 120);
    shadeFor(model.kind);
    add(node);
    // in the same talk it cross-fades; a new one slides in from the right. The end card brings itself in (ui.css)
    if (old) move(node, [{ opacity: 0 }, { opacity: 1 }], 140);
    else if (model.kind !== 'end') move(node, [{ opacity: 0, translate: '28px 0' }, { opacity: 1, translate: '0 0' }], 240);
    current = { node, model, name: me().name, born: performance.now(), marked: draw.firstMark(model), armed: null, sealing: false, stale: false, pressed: null };
    partsFor(model);
    remember(model);
    sound('line', 2);
    flyTrust(model);
  }

  // the bar slides to its new shape, figures that changed pop, and what thinking showed comes after a moment
  function redraw(model) {
    const old = current.node, was = current.model, node = draw.card(model, me()), at = old.scrollTop;
    if (model.kind === 'end') node.classList.add('seen'); // ui.css: it has risen once
    old.replaceWith(node);
    node.scrollTop = at;
    current.node = node;
    current.model = model;
    current.name = me().name;
    // new rows: a key that comes at once is not for them. And after "Think first" the thought comes first
    const thought = Boolean(model.mint) && !was.mint;
    if (ids(model) !== ids(was) || thought) {
      current.born = performance.now() + (thought && !still.matches ? THOUGHT : 0);
      current.heard = false;
    }
    if (current.armed && !model.options.find(o => o.id === current.armed.id)?.open) current.armed = null;
    // the marker stays on its row, unless that row has gone or has closed under it (thinking used up)
    const kept = model.options.find(o => o.id === current.marked);
    setMark(kept && (kept.open || !was.options.find(o => o.id === kept.id)?.open) ? kept.id : draw.firstMark(model), false, current);
    if (duel && model.duel) newDuel(model);
    else if (mirror && model.self) {
      const fresh = draw.mirror(model.self);
      mirror.replaceWith(fresh);
      mirror = fresh;
      place();
    } else if (duel || mirror || model.duel || model.self) partsFor(model);
    remember(model, was);
    if (model.mint && !was.mint) move(node.querySelector('.mint'), [{ opacity: 0, translate: '0 .5em' }, { opacity: 1, translate: '0 0' }], 500, { delay: THOUGHT, fill: 'backwards' });
  }
  function newDuel(model) {
    const old = duel;
    duel = draw.duel(model.duel, model.title);
    old.replaceWith(duel);
    const grew = new Map([...old.querySelectorAll('.bar span')].map(s => [s.dataset.row, s.style.flexGrow]));
    for (const part of duel.querySelectorAll('.bar span')) {
      const from = grew.get(part.dataset.row), to = part.style.flexGrow, gone = part.hidden;
      if (from === undefined || from === to || still.matches) continue;
      part.hidden = false;
      move(part, [{ flexGrow: from }, { flexGrow: to }], 350).onfinish = () => { part.hidden = gone; };
    }
    const figures = n => [...n.querySelectorAll('.side b')], before = figures(old).map(f => f.textContent);
    figures(duel).forEach((f, i) => { if (f.textContent !== before[i]) pop(f, 1.35, 450); });
  }

  function close() {
    if (!current) return;
    root.classList.remove('ended');
    clearAway();
    drop(current.node, 160, { translate: '28px 0' });
    current = null;
    partsFor(null);
    shadeFor(sheet?.kind ?? null);
  }

  function card(model) {
    if (model?.kind === 'end' && current?.model.kind !== 'end') { // the world answers first
      if (ending) { ending.model = model; return; }
      close();
      clearCaption();
      const sails = /^(adrift|window)/.exec(model.end.id)?.[1]; // you see yourself leave
      ending = { model, sails, since: performance.now(), timer: setTimeout(arrive, sails === 'window' ? WINDOW : sails ? SAIL : END_WAIT) };
      if (sails) addEventListener('pointerdown', hurry, true);
    } else {
      forget();
      if (model) show(model);
      else close();
    }
    settled();
  }
  // the end card that was waiting comes: when its time is up, or, for who has seen enough of the boat, by a key or a click
  function arrive() {
    const { model } = ending;
    forget();
    show(model);
    settled();
  }
  function forget() {
    if (!ending) return;
    clearTimeout(ending.timer);
    removeEventListener('pointerdown', hurry, true);
    ending = null;
  }
  function hurry() {
    if (ending?.sails && performance.now() - ending.since >= SOONER) arrive();
  }
  // the screen has changed: the prompt, and what stands under the numbers
  function settled() {
    prompts();
    paint();
  }

  // ---- the menu (Esc or V) and what was said (L): a card of their own over whatever is there ----
  const levels = () => hands.levels?.() ?? heard;
  const menuNow = () => draw.menuModel(levels(), { muted: Boolean(hands.muted?.()), over: current?.model.kind === 'end' });
  // where nothing can be written down, leaving the game is losing it: the second press must say that
  function honest(node) {
    if (save.works === false && data.ui.arm.leaveLost) node.querySelector('.armline.leave')?.replaceChildren(data.ui.arm.leaveLost);
    return node;
  }
  function openSheet(kind) {
    if (first || ending || rolling || top()?.sealing) return; // a stamp that is falling is not interrupted
    if (sheet?.kind === kind) { closeSheet(); return; }
    if (sheet) drop(sheet.node, 120);
    const model = kind === 'menu' ? menuNow() : draw.logModel(said), node = honest(draw.card(model));
    sheet = { kind, node, model, born: performance.now(), marked: draw.firstMark(model), armed: null, sealing: false, pressed: null };
    clearCaption();
    root.classList.add('sheeted'); // what was there waits under it
    if (current) root.insertBefore(node, current.node);
    else {
      add(node);
      shadeFor(kind);
    }
    draw.trim(node);
    move(node, [{ opacity: 0, translate: '28px 0' }, { opacity: 1, translate: '0 0' }], 220);
    sound('line', 2);
    settled();
  }
  function closeSheet() {
    if (!sheet) return;
    drop(sheet.node, 160, { translate: '28px 0' });
    sheet = null;
    root.classList.remove('sheeted');
    if (!current) shadeFor(null);
    place();
    settled();
  }
  // what a row of the menu does
  function menuAct(id) {
    if (id === 'go') closeSheet();
    else if (id === 'name') {
      closeSheet();
      hands.rename?.();
    } else if (id === 'hill') { // back to the hill: whatever is open is gone through first (play.js)
      closeSheet();
      hands.home?.();
    } else if (id === 'quit') hands.page('start');
    else { // music, sounds: full, half, off. When M has silenced all, the press brings the sound back instead
      if (hands.muted?.()) hands.mute();
      else {
        const now = levels()[id], to = now > 0.75 ? 0.5 : now > 0.2 ? 0 : 1;
        heard = { ...levels(), [id]: to };
        hands.levels?.({ [id]: to });
        redrawMenu();
      }
      sound('line', 2); // you hear the new loudness at once
    }
  }
  function redrawMenu() {
    if (sheet?.kind !== 'menu') return;
    const model = menuNow(), node = honest(draw.card(model));
    sheet.node.replaceWith(node);
    Object.assign(sheet, { node, model });
    draw.mark(node, sheet.marked, Boolean(sheet.armed));
  }

  // ---- what was said, the last lines of it ----
  function keep(entry) {
    const i = said.findIndex(l => l.text === entry.text);
    if (i >= 0) said.splice(i, 1); // said again: it moves down
    said.push(entry);
    if (said.length > SAID) said.shift();
  }
  // what a card says that the one before (was) did not
  function remember(model, was) {
    const you = was ? null : draw.youSaid(model);
    if (you) keep({ kind: 'mine', text: you });
    for (const t of model.talk) {
      if (was?.talk.some(w => w.text === t.text)) continue;
      if (t.kind === 'speech') keep({ kind: 'speech', who: model.who, tint: model.tint, text: t.text });
      else if (t.kind === 'slip') keep({ kind: 'mine', text: `${t.how[0].toUpperCase()}${t.how.slice(1)}: ${t.text}` }); // it came out by itself
      else keep({ kind: 'told', text: t.text });
    }
    if (model.mint && model.mint !== was?.mint) keep({ kind: 'mint', text: model.mint });
    if (model.end && !was) keep({ kind: 'aside', text: model.end.last });
  }

  // ---- the marker: on one row, or nowhere. What is marked is what Enter presses ----
  // Another row lets go of what waits for its second press
  function setMark(id, scroll = false, at = top()) {
    at.marked = id;
    if (at.armed && at.armed.id !== id) at.armed = null;
    draw.mark(at.node, id, Boolean(at.armed));
    if (scroll) at.node.querySelector('button.row.on')?.scrollIntoView({ block: 'nearest' });
  }
  function letGo() {
    const at = top();
    at.armed = null;
    draw.mark(at.node, at.marked, false);
  }

  function press(id) {
    const at = top();
    if (!at || at.sealing || rolling) return;
    const now = performance.now();
    if (now - at.born < (at.model.kind === 'end' ? END_READY : READY)) return;
    if (id === '@leave') { // the card's own close button (draw.js, foot)
      if (sheet) closeSheet();
      else hands.leave();
      return;
    }
    const o = at.model.options.find(x => x.id === id);
    if (!o) return;
    setMark(id);
    if (!o.open) { refuse(o); return; }
    at.pressed = id;
    if (o.seal === 'leave') { // the menu's row is no answer: the first press arms it and says what becomes of the game
      if (!at.armed) {
        at.armed = { id, at: now };
        draw.mark(at.node, id, true);
        sound('key', Number(o.key));
      } else if (now - at.armed.at >= AGAIN) stamp(o);
    } else if (!o.seal) act(o, Number(o.key)); // one press chooses an answer
    else if (now - at.born >= SETTLE) stamp(o); // what is for ever not in the first moment: that press was meant for what was there before
  }
  // the pick, or for the two buttons of the end card the page, or for the menu what its row does
  function act(o, step) {
    if (step) sound('key', step);
    if (sheet) menuAct(o.id);
    else if (o.page) hands.page(o.page);
    else hands.pick(o.id);
  }
  // what is for ever is stamped, gold, or lilac for what is rejected, and only then it happens
  function stamp(o) {
    const at = top();
    at.sealing = true;
    rowOf(o.id).classList.add('done', ...(o.seal === 'reject' ? ['ruled'] : []));
    sound('key', Number(o.key));
    setTimeout(() => {
      if (top() !== at) return;
      at.sealing = false;
      act(o);
    }, STAMP);
  }
  // a closed row: it shakes and its reason shows. If it is the money, COMPUTE shakes too
  function refuse(o) {
    shake(rowOf(o.id));
    if (o.shut?.how === 'poor') shake(head?.node.querySelector('[data-key="compute"]'));
    hands.closed?.(o);
  }

  // ---- the line from a thing to the mark it would change. play.js places it each frame ----
  function link(spec) {
    if (!spec || !current || sheet) {
      wire?.remove();
      wire = null;
      return;
    }
    if (!wire) {
      wire = draw.wire();
      root.insertBefore(wire, current.node);
    }
    draw.aim(wire, spec, anchored?.heart);
    wire.classList.toggle('armed', Boolean(current.armed) && !current.sealing); // the mark pulses
    wire.classList.toggle('done', current.sealing);
  }

  // ---- the circle that is new round your wisp. play.js places it each frame; B names them all itself ----
  function found(spec) {
    if (!spec || !anchored?.heart || sheet || current?.model.self || current?.model.kind === 'end') {
      newly?.remove();
      newly = null;
      return;
    }
    if (!newly) {
      newly = draw.found();
      if (current) root.insertBefore(newly, current.node); // under the card, as the line from a thing is
      else add(newly);
    }
    draw.point(newly, spec, anchored.heart);
  }

  // ---- one line, low in the middle: it stays until you have walked on and had time to read it ----
  // One in parts (a "\n" between them) is told a part at a time, each when the one before has had time to be read
  function line(text, { aside = false } = {}) {
    clearCaption();
    const [now, ...rest] = text.split('\n');
    const node = draw.line(now, aside);
    add(node);
    move(node, [{ opacity: 0, translate: '-50% .5em' }, { opacity: 1, translate: '-50% 0' }], 260);
    if (!aside) sound('line', 2); // your agent talks without a sound: nothing new makes one
    keep({ kind: aside ? 'aside' : 'caption', text: now });
    const onward = () => {
      if (rest.length) { line(rest.join('\n'), { aside }); return; }
      caption.read = true;
      moved(0);
    };
    caption = { node, walked: 0, read: false, timer: setTimeout(onward, reading(node)) };
    stack();
  }
  function clearCaption() {
    if (!caption) return;
    clearTimeout(caption.timer);
    drop(caption.node, 180);
    caption = null;
    stack();
  }
  function moved(metres) {
    walked += metres;
    if (caption && (caption.walked += metres) >= WALKED && caption.read) clearCaption();
    if (!head) return;
    for (const told of [job, next]) {
      told.walked += metres;
      settle(told);
    }
    if (walked >= KNOWN && leapt) head.keys.classList.add('learnt');
  }

  // ---- "Enter: open this again", while you stand by something whose card you closed ----
  function prompts() {
    const on = prompting && !busy();
    if (on && !again) {
      again = draw.again();
      add(again);
      stack();
    } else if (!on && again) {
      again.remove();
      again = null;
    }
  }
  // it stands where ui.css puts it, or higher: a line under it may be two or three lines tall, and it goes over that
  function stack() {
    if (!again) return;
    again.style.top = '';
    if (!caption) return;
    const free = caption.node.offsetTop - again.offsetHeight - 8; // offsetTop: where it lands, not where it slides from
    if (free < again.offsetTop) again.style.top = `${free}px`;
  }
  addEventListener('resize', stack);
  function prompt(on) {
    prompting = Boolean(on);
    prompts();
  }

  // ---- the numbers, the job, what is next ----
  function hud(model) {
    const text = JSON.stringify(model);
    if (head?.text === text) return;
    if (!head) {
      const node = draw.hud({ ...model, job: null, next: null }), keys = draw.keys();
      root.prepend(node, keys, draw.unhide());
      head = { node, keys, text, model, shown: '', values: new Map(model.numbers.map(n => [n.key, { value: n.value, at: n.value, changes: 0 }])) };
    } else {
      head.text = text;
      head.model = model;
      for (const n of model.numbers) change(n);
    }
    for (const n of model.numbers) lineUnder(n); // also when nothing but the lights has changed
    noNought(model.numbers);
    listTraits();
    tell(job, model.job || null);
    tell(next, model.next ? `${model.next.id}\n${model.next.text}` : null);
    if (model.next && !targets.includes(model.next.id)) targets.push(model.next.id);
    paint();
  }

  // on Monday nobody can teach you to hack: "0 to break in" would promise what is not to be had, so it is left out
  function noNought(numbers) {
    const monday = globalThis.__game?.begin?.chapter === 'day';
    const none = monday && numbers.some(n => n.key === 'hacking' && !n.value);
    head.node.querySelector('.numbers [data-key="hacking"]')?.toggleAttribute('hidden', none);
  }

  // your traits are drawn again only when one has come or gone, or the button was pressed
  function listTraits() {
    const want = JSON.stringify([unfolded, head.model.traits]);
    if (want === head.listed) return;
    head.listed = want;
    head.node.querySelector('.traits').replaceWith(draw.traits(head.model.traits, unfolded));
  }

  // NEXT and YOUR JOB are told in full when they change, until there was time to read them and you have walked on
  function tell(told, key) {
    if (told.key === key) return;
    clearTimeout(told.timer);
    Object.assign(told, { key, full: Boolean(key), read: false, walked: 0, timer: 0 });
  }
  function settle(told) {
    if (told.full && told.read && told.walked >= WALKED) {
      told.full = false;
      paint();
    }
  }
  // while a card is open only the numbers show, and a part that the card's words point at. B says them itself
  function paint() {
    const open = Boolean(current || ending || sheet);
    root.classList.toggle('reading', open);
    if (!head) return;
    const h = head.model, words = sheet || current?.model.self ? '' : current?.node.textContent ?? '';
    const jobOn = Boolean(h.job) && (open ? words.includes(data.ui.hud.job) : job.full);
    const nextAs = !h.next ? null : open ? (words.includes(data.ui.hud.next) ? 'full' : null) : next.full ? 'full' : 'short';
    const view = nextAs === 'short' ? { short: true, far, follow: targets.indexOf(h.next.id) < FOLLOWS } : {};
    const want = JSON.stringify([jobOn && h.job, nextAs && [h.next, view]]);
    if (want !== head.shown) {
      head.shown = want;
      for (const part of head.node.querySelectorAll('.job, .next')) part.remove();
      if (jobOn) head.node.append(draw.job(h.job));
      if (nextAs) head.node.append(draw.next(h.next, view));
    }
    // the reading time runs only while it can be seen
    for (const [told, part] of [[job, '.job'], [next, '.next']]) {
      if (open) {
        clearTimeout(told.timer);
        told.timer = 0;
      } else if (told.full && !told.read && !told.timer) {
        const node = head.node.querySelector(part);
        if (node) told.timer = setTimeout(() => { told.read = true; settle(told); }, reading(node));
      }
    }
  }
  // how far what is next is, in steps of 5 m
  function near(metres) {
    const m = metres === null || metres === undefined ? null : Math.max(5, Math.round(metres / 5) * 5);
    if (m === far) return;
    far = m;
    paint();
  }

  // under a number: what it is for, until it has changed twice; from then on what is left (draw.js). What is new in that
  // line comes in softly, and a warning gives a small jump
  function lineUnder(n) {
    const item = head.node.querySelector(`[data-key="${n.key}"]`), had = name => item.classList.contains(name);
    const told = had('told'), low = had('low'), left = item.querySelector('.left');
    draw.under(item, n, seasoned || head.values.get(n.key).changes >= 2);
    if (had('low') && !low) pop(left, 1.2, 600);
    else if (had('told') && !told) move(left, [{ opacity: 0, translate: '0 -.35em' }, { opacity: 1, translate: '0 0' }], 450);
  }

  // a number that changed counts to its new value, pops, and says by how much
  function change({ key, value }) {
    const v = head.values.get(key), by = value - v.value;
    if (!by) return;
    v.value = value;
    v.changes++;
    const item = head.node.querySelector(`[data-key="${key}"]`), figure = item.querySelector('b');
    cancelAnimationFrame(v.frame);
    const from = v.at;
    let t0 = null;
    const step = now => {
      if (now < (v.hold ?? 0)) { v.frame = requestAnimationFrame(step); return; } // the trust is still on its way
      if (t0 === null) {
        t0 = now;
        pop(figure, 1.3, 500);
        gain(v, item, by, now);
      }
      const t = still.matches ? 1 : Math.min(1, (now - t0) / 500);
      figure.textContent = String((v.at = Math.round(from + (value - from) * t)));
      if (t < 1) v.frame = requestAnimationFrame(step);
    };
    v.frame = requestAnimationFrame(step);
  }
  // +25, on the line under the number, which steps aside for as long: below that line stand the job and what is next, and
  // a chip must not lie on them. Lights come one by one: a chip that is still new takes the next one with it
  function gain(v, item, by, now) {
    const more = v.chip && now - v.chip.born < 600 && v.chip.by > 0 === by > 0, sum = by + (more ? v.chip.by : 0);
    if (more) v.chip.node.remove();
    const chip = make('span', `gain ${sum > 0 ? 'up' : 'down'}`, `${sum > 0 ? '+' : '−'}${Math.abs(sum)}`);
    item.append(chip);
    item.classList.add('gaining');
    move(chip, [{ opacity: 0, translate: '0 -.4em' }, { opacity: 1, translate: '0 0', offset: 0.15 }, { opacity: 1, offset: 0.75 }, { opacity: 0, translate: '0 .3em' }], 1600, { fill: 'forwards' });
    setTimeout(() => {
      chip.remove();
      if (!item.querySelector('.gain')) item.classList.remove('gaining');
    }, 1600);
    v.chip = { node: chip, by: sum, born: now };
  }
  // trust on a person's card: the +15 flies from the plate to TRUST, and then the number counts (6.10)
  function flyTrust(model) {
    const d = model.deltas.find(x => x.key === 'trust'), v = head?.values.get('trust');
    if (!d || !v || still.matches || !draw.isPerson(model.who)) return;
    const from = current.node.querySelector('.plate .name')?.getBoundingClientRect();
    const item = head.node.querySelector('[data-key="trust"]'), to = item?.querySelector('b').getBoundingClientRect();
    if (!from?.width || !to?.width) return;
    item.classList.add('gaining'); // it lands where the chip then stands: on the line under the number
    const under = to.bottom - 4;
    v.hold = performance.now() + FLY;
    const chip = make('span', `flying ${d.by > 0 ? 'up' : 'down'}`, `${d.by > 0 ? '+' : '−'}${Math.abs(d.by)}`);
    add(chip);
    const at = (x, y, scale) => ({ translate: `${x}px ${y}px`, scale });
    chip.animate([at(from.left, from.top, 1), at((from.left + to.left) / 2, Math.max(from.top, under) + 30, 1.5), at(to.left, under, 0.6)],
      { duration: FLY, easing: 'cubic-bezier(.5, 0, .4, 1)', fill: 'forwards' });
    setTimeout(() => chip.remove(), FLY);
    setTimeout(() => { if (!item.querySelector('.gain')) item.classList.remove('gaining'); }, FLY + 700); // nothing came: the line is back
  }

  // ---- luck: the needle runs along the bar and back, slows down, and stops where the number fell ----
  // Its place comes from the boxes of the parts, so the bar can't lie. A key or a click: to the stop; once more: on.
  // In a contest the big word then stands over the island; onStop is when it comes, so that the numbers change with it
  function roll({ kind, id, luck, rows }, onStop) {
    if (!current) return Promise.resolve();
    closeSheet();
    const { node } = current;
    let bar = duel?.querySelector('.bar');
    if (kind === 'risk') { // a chance that hides behind one answer: its bar goes under the row that was pressed
      const row = rowOf(current.pressed, current) ?? [...node.querySelectorAll('button.row')].at(-1);
      const under = make('div', 'risk', ...draw.risky(rows));
      row.after(under);
      under.scrollIntoView({ block: 'nearest' });
      bar = under.querySelector('.bar');
    }
    if (!bar) return Promise.resolve();
    const word = kind === 'risk' ? null : current.model.duel?.rows.find(r => r.id === id);
    current.stale = true; // whatever comes next is another card
    const needle = bar.querySelector('.needle'), part = bar.querySelector(`span[data-row="${id}"]`);
    const before = rows.slice(0, rows.findIndex(r => r.id === id)).reduce((sum, r) => sum + r.p, 0);
    const share = (luck * 100 - before) / rows.find(r => r.id === id).p; // how far into its part the number fell
    let width = 0, borders = []; // of the bar, as the window is now
    const spot = () => {
      const box = part.getBoundingClientRect(), inside = Math.min(2, box.width / 2); // never on a border
      return box.left - bar.getBoundingClientRect().left + Math.min(box.width - inside, Math.max(inside, share * box.width));
    };
    bar.scrollIntoView({ block: 'nearest' });
    needle.style.opacity = '1';
    const measure = () => {
      width = bar.clientWidth;
      borders = [...bar.querySelectorAll('span:not([hidden])')].slice(0, -1).map(s => s.offsetLeft - 1);
    };
    measure();
    return new Promise(done => {
      let frame = 0, late = 0, hold = 0, at = 0, ticked = 0, stopped = false, told = false, shout = null;
      let gone = 0, last = performance.now();
      const tell = () => {
        told = true;
        onStop?.(id);
        if (!word) return;
        shout = draw.verdict(word);
        add(shout);
        if (word.tone === 'bad') root.classList.add('flash'); // they saw you
      };
      const finish = () => {
        clearTimeout(hold);
        removeEventListener('pointerdown', skip, true);
        removeEventListener('resize', refit);
        if (shout) drop(shout, 220);
        root.classList.remove('flash');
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
        bar.classList.add('fell');
        if (word) hold = setTimeout(() => { tell(); hold = setTimeout(finish, VERDICT); }, BEAT);
        else {
          tell();
          hold = setTimeout(finish, HOLD);
        }
      };
      const skip = () => {
        if (!stopped) stop();
        else if (told) finish();
      };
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
      // the window has changed: the parts have moved, and a needle that has stopped goes with its own
      const refit = () => {
        measure();
        if (stopped) needle.style.left = `${spot()}px`;
      };
      rolling = { skip };
      addEventListener('pointerdown', skip, true);
      addEventListener('resize', refit);
      if (still.matches) { stop(); return; }
      late = setTimeout(stop, RUN * 3); // a page in the background draws no frames
      frame = requestAnimationFrame(run);
    });
  }

  // ---- keys ----
  function onTop(code, enter) {
    const at = top(), { model } = at, digit = DIGIT.exec(code)?.[1];
    if (digit) {
      const o = model.options.find(x => x.key === digit);
      if (o) press(o.id);
    } else if (enter) {
      const lone = model.options.length === 1 && !model.options[0].seal && !model.options[0].tag; // "Go on"
      if (at.marked && performance.now() - at.born >= (sheet || lone ? READY : SETTLE)) press(at.marked);
    } else if (code === 'Escape') { // Esc lets go first, and leaves only then
      if (at.armed) letGo();
      else if (sheet) closeSheet();
      else hands.leave();
    } else if (code === 'KeyB' && model.kind === 'mind') hands.leave();
    else if (UP_DOWN[code]) {
      const rows = [...at.node.querySelectorAll('button.row')].filter(r => r.getClientRects().length); // not one a low window leaves out
      const all = rows.map(r => r.dataset.id), on = all.indexOf(at.marked), by = UP_DOWN[code];
      if (!all.length) return;
      letGo();
      setMark(all[on < 0 ? (by > 0 ? 0 : all.length - 1) : Math.max(0, Math.min(all.length - 1, on + by))], true); // no wrapping round
    } else if (LEFT_RIGHT.test(code)) letGo();
  }

  // With something open it uses every key but M and shortcuts. Space never picks anything.
  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || NOT_OURS.test(e.code)) return false;
    const enter = e.code === 'Enter' || e.code === 'NumpadEnter', chooses = enter || DIGIT.test(e.code);
    const now = performance.now(), rested = now - chose >= REST;
    if (chooses && !e.repeat) chose = now;
    const opens = !first && OPENS.test(e.code); // Esc and V open the menu, L the log, also over a card
    if (!busy() && !(enter && prompting) && !opens) return false;
    e.preventDefault?.();
    if (e.repeat) return true; // a key held down from walking presses nothing
    gesture();
    if (rolling) rolling.skip();
    else if (ending) { hurry(); return true; } // it does nothing else until the end card has come
    else if (first) {
      const digit = DIGIT.exec(e.code)?.[1], door = data.versions.start.cards.find(c => String(c.key) === digit);
      if (door && rested && now - first.born >= READY) hands.version(door.v);
    } else if (e.code === 'KeyL') openSheet('log');
    else if (e.code === 'KeyV') openSheet('menu');
    else if (top()) {
      const at = top();
      // a new card takes its first number or Enter only once it has been seen and the keys have rested; from then on it
      // takes them as they come. The menu and what was said were asked for: they do not wait
      if (chooses && at !== sheet) at.heard ||= rested && now - at.born >= (at.model.kind === 'end' ? END_READY : SEEN);
      if (!at.sealing && now - at.born >= READY && (!chooses || at === sheet || at.heard)) onTop(e.code, enter);
    } else if (e.code === 'Escape') openSheet('menu');
    else hands.again();
    return true;
  }

  // ---- the mouse ----
  root.addEventListener('pointerdown', gesture);
  // no button ever takes the focus, so the browser can't press one for you with Space or Enter
  root.addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
  root.addEventListener('mousemove', e => {
    const row = e.target.closest('button.row'), at = top();
    if (row && at && !at.sealing && !rolling && at.node.contains(row) && row.dataset.id !== at.marked) setMark(row.dataset.id);
  });
  root.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button || rolling) return;
    const { v, id, key: code } = button.dataset;
    if (button === again) hands.again();
    else if (v) { if (first && performance.now() - first.born >= READY) hands.version(Number(v)); }
    else if (id) { if (top()?.node.contains(button)) press(id); }
    else if ('fold' in button.dataset) {
      unfolded = !unfolded;
      try { localStorage.setItem(FOLD, unfolded ? 'open' : 'folded'); } catch { /* storage can be switched off */ }
      listTraits();
    } else if (code && OPENS.test(code)) key({ code }); // "L what was said", "Esc: keys, sound, leave"
    else if (code) hands.key?.(code);
  });

  return {
    start, card, line, hud, prompt, moved, near, roll, key, link, found, warm, map,
    menu: () => openSheet('menu'),
    redrawMenu,
    log: () => openSheet('log'),
    leapt() { leapt = true; moved(0); },
    // { heart, mind, rule, tool, bag } in px: where the wisp and its marks are
    anchors(points) {
      anchored = points;
      place();
    },
    get marked() { return current?.model.options.find(o => o.id === current.marked) ?? null; },
    get armed() { return current?.armed?.id ?? null; },
    // what stands over the world now, as boxes in px: a name over a thing steps out from under it (screen.js)
    covers() {
      // (.imap: the big island's round map, a piece of game/hud)
      const boxes = [...root.querySelectorAll('.card:not(.leaving), .duel:not(.leaving), .mirror:not(.leaving) > .part, .hud > *, .isle-top > *, .you > *, .imap > *, .found text')]
        .map(n => {
          const b = n.getBoundingClientRect();
          if (!n.matches('.card')) return b;
          const room = parseFloat(getComputedStyle(n).fontSize); // clear of a card's words, or a name reads as one of them
          return { left: b.left - 4 * room, right: b.right, top: b.top - 1.5 * room, bottom: b.bottom + 1.5 * room, width: b.width };
        }).filter(box => box.width);
      if (shade) { // the shade is thin at its left edge
        const b = shade.getBoundingClientRect(), thin = shade.classList.contains('full') ? 0 : 0.2 * b.width;
        boxes.push({ left: b.left + thin, right: b.right, top: b.top, bottom: b.bottom });
      }
      boxes.push(...map.boxes());
      return boxes;
    },
    toggle: () => root.classList.toggle('hidden'), // H: the numbers and the keys
    get hidden() { return root.classList.contains('hidden'); },
    get open() { return busy(); },
  };
}
