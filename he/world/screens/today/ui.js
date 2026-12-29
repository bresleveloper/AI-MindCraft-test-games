// The interface that moves (docs/plan-step3.md, section 6), out of the link: the cards with their marker and their
// presses, a contest's needle and its big word, what you are with its lines, the menu and what was said, the line low in
// the middle, the numbers with NEXT and YOUR JOB, and the keys of all that. From game/ui.js (packet A2 of
// docs/visual-comm/plan-b.md). What decided WHEN is the game's now (game/teller.js): here a state is drawn and a press
// goes out as an intent. draw.js makes the elements.
//   const ui = createUi(root, link, { words, calm, store, titled, hide });
//     words: create()'s. store: the set's own. titled(): the title is up. hide(on): H hid the numbers and the keys, or
//     showed them again: the names of places go with them
//   ui.take(cap, down, event) → true: used (screens/shared/keys.js)     ui.frame()  each frame, when the camera is placed
//   ui.refit()  ui.restack()  ui.probe()  ui.end()  ui.busy() → something is open over the world
import { createDraw } from './draw.js';
import { createMap } from './map.js';

const READY = 250;                 // ms: a card that has just come takes no press
const END_READY = 1750;            // ms: nor the end card until its buttons stand there (ui.css: they rise from 1.2 s on)
const SETTLE = 600;                // ms: nor Enter on the marker, unless it is a lone "Go on"; nor an answer that is for ever
const SEEN = 600;                  // ms: nor any number or Enter: up that long, it has at least been seen
const REST = 700;                  // ms: and not while they still come: a row of fast presses must not run on into a new card
const AGAIN = 400;                 // ms: the second press on "Leave this game" comes at least this much later
const STAMP = 350;                 // ms: the stamp, then the pick
const FLY = 600;                   // ms: trust flies from the plate to the number
const THOUGHT = 1200;              // ms: the island stands still, then what thinking showed comes
const WALKED = 12;                 // m: with time to read, NEXT and YOUR JOB give way
const KNOWN = 15;                  // m: walked so far, and leapt once: the walking keys go
const FOLLOWS = 3;                 // NEXT says "follow the beam" for so many targets
const SAID = 10;                   // lines that L shows
const DIGIT = /^(?:Digit|Numpad)([1-9])$/;
const BANNER = 2.2;                // s: the title of what came of an answer stands so long, if the game does not say
const EVENING = { from: 900, step: 250 }; // ms: the lines of THE EVENING come one after another (ui.css has the same)
const FOLD = 'aimindcraft-he-traits'; // your traits under compute are open until you fold them away, and that is kept
const LILAC = '#C9B8FF';           // the light of an aside that is a rule of your own (game/mouth.js)
const TINT = { bag: '#5FD4FF', absorb: '#FFC46B', reject: '#C9B8FF' }; // of the line from a thing to its mark

// whether two things on the screen share some of its width
const across = (a, b) => { const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); return p.width > 0 && p.left < q.right && q.left < p.right; };
// the same card with something new in it (a thought, the odds after thinking harder), or another one?
const identity = m => JSON.stringify([m.kind, m.id, m.title, m.body, m.end]);
const ids = m => m.options.map(o => o.id).join();
// what a card draws: `ready` and `thinking` turn with nothing else changed, `about` and `lock` are for other screens
const drawnOf = m => JSON.stringify({ ...m, ready: null, thinking: null, about: null, lock: null });
// the circle round your wisp that an answer would fill, as where() names it
const ringOf = ({ part, i }) => (part === 'bag' ? 'you:bag' : part === 'tool' && !i ? 'you:tool' : `you:${part}:${i}`);

export function createUi(root, link, { words = {}, calm = false, store = null, titled = () => false, hide = () => {} } = {}) {
  const data = { ui: words.ui, endings: words.endings ?? {} };
  let settings = null, over = null, near = null, film = null, mapState = null;
  let current = null; // the open card: { node, model, drawn, name, born, marked, armed: { id, at } | null, sealing, stale, pressed, heard }
  let sheet = null;   // the menu or the log, over everything: like current, with its kind
  let rolling = null; // the needle: { fall, verdict, end }
  let caption = null, fading = null; // the line that is up, and the one that is going
  let head = null;    // the numbers and what stands under them: { node, keys, unhide, text, model, values, shown, listed }
  let seasoned = false; // an end card has been seen: whoever goes on from there knows what the numbers are for
  let shade = null, wire = null, anchored = null, newest = null, newly = null; // newest: the circle that was filled
  let duel = null, mirror = null; // what a card brings with it: a contest's panel, and the words round the wisp
  let again = null, banner = null, evening = [], said = [];
  let chose = -Infinity; // when a number or Enter last came, whether or not there was anything for it to do
  let walked = 0, leapt = false, far = null, was = null; // was: where you stood in the last frame
  let heard = { music: 1, sounds: 1 }; // the levels, while nobody has told the settings
  let framed = '', covered = '';
  const talks = new Map(); // the telling and the speech of a line, by its words: for what stands dimmed on the card
  const targets = [];      // what NEXT has named, in order
  const job = { key: null }, next = { key: null }; // told in full until read and walked on: { key, full, read, walked, timer }
  let unfolded = store?.get(FOLD) !== 'folded';
  const timers = new Set();
  const later = (fn, ms) => {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  };
  const still = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const quiet = () => calm || Boolean(still?.matches) || Boolean(settings?.calm);
  const draw = createDraw(data, () => settings?.name || null, remembered);
  // it shows once the numbers stand there (ui.css)
  const map = createMap(root, { words: data.ui.map, calm: quiet(), chart: () => link.chart('home'), store });
  const sound = (name, step) => link.sound(name, { step });
  const me = () => ({ name: settings?.name || null, site: Boolean(globalThis.__site) });
  const pending = () => Boolean(over) && current?.model.kind !== 'end'; // the world answers first: an end card is on its way
  const busy = () => Boolean(titled() || current || pending() || rolling || sheet);
  const top = () => sheet ?? current; // what takes the presses
  const rowOf = (id, at = top()) => at?.node.querySelector(`button.row[data-id="${id}"]`);

  function make(tag, className, ...inside) {
    const node = document.createElement(tag);
    node.className = className;
    node.append(...inside);
    return node;
  }
  const move = (node, frames, ms, more) => (quiet() || !node ? null : node.animate(frames, { duration: ms, easing: 'ease-out', ...more }));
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
    if (move(node, [{ opacity: 1 }, { opacity: 0, ...to }], ms, { fill: 'forwards' })) later(() => node.remove(), ms);
    else node.remove();
  }
  // ms to read it: 4 s, and a third of a second a word
  function reading(node) {
    let n = 0;
    for (const at = document.createTreeWalker(node, NodeFilter.SHOW_TEXT); at.nextNode();) n += at.currentNode.data.split(/\s+/).filter(Boolean).length;
    return (4 + n / 3) * 1000;
  }

  // the GPU is late with what it draws for the first time, above all the line to your mark and its two soft shadows: the
  // line and a card are drawn once, too faint to see (the moment `sample`)
  function warm(model) {
    const line = draw.wire();
    draw.aim(line, { from: { x: 300, y: 320 }, to: { x: 480, y: 420 }, part: 'mind', tint: '#FFC46B' });
    const node = dead(make('div', 'warm', dead(make('div', 'shade')), dead(line), dead(draw.card(model, me()))));
    add(node);
    later(() => node.remove(), 600);
  }

  // ---- the voices (audio.js 'say'): whoever speaks is heard; a machine, nobody and telling keep the old sound ----
  function voice(who, text) {
    if (who && who !== 'nobody') link.sound('say', { who, words: text });
    else sound('line', 2);
  }

  // ---- where you and your marks are on the glass ----
  const spot = ref => {
    const p = link.where(ref);
    return p && p.ahead !== false ? { x: p.x, y: p.y, r: p.r } : null;
  };
  const anchorsNow = () => ({ heart: spot('you:heart'), mind: spot('you:mind:0'), rule: spot('you:rule:0'), tool: spot('you:tool'), bag: spot('you:bag') });
  // B: the hole in the shade where the wisp is, and the lines from the words to its marks
  function place() {
    if (!mirror) return;
    if (shade) draw.hole(shade, anchored?.heart);
    draw.leads(mirror, anchored);
  }

  // ---- cards ----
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
      anchored = anchorsNow();
      place();
    }
  }

  function show(model) {
    const { name } = me();
    // the same card told again: only its `ready` or `thinking` has turned. It must not come in anew
    if (current && (!current.stale || rolling) && drawnOf(model) === current.drawn && name === current.name) {
      current.model = model;
      return;
    }
    // an end card is only ever drawn again, say with your new name: nothing on it comes in a second time
    if (current && !current.stale && (identity(model) === identity(current.model) || (model.kind === 'end' && current.model.kind === 'end'))) {
      redraw(model);
      return;
    }
    if (fading && model.lead?.lines?.some(l => l.includes(fading.text))) fading.node.remove(); // the card has it now
    fading = null;
    clearBanner();
    clearAway();
    const old = current, node = draw.card(model, me());
    root.classList.toggle('ended', model.kind === 'end'); // the end card takes the screen
    seasoned ||= model.kind === 'end';
    if (old) drop(old.node, 120);
    current = { node, model, drawn: drawnOf(model), name, born: performance.now(), marked: draw.firstMark(model), armed: null, sealing: false, stale: false, pressed: null, heard: false };
    shadeFor(model.kind);
    add(node);
    draw.fit(node); // no card has to be scrolled
    // in the same talk it cross-fades; a new one slides in from the right. The end card brings itself in (ui.css)
    if (old) move(node, [{ opacity: 0 }, { opacity: 1 }], 140);
    else if (model.kind !== 'end') move(node, [{ opacity: 0, translate: '28px 0' }, { opacity: 1, translate: '0 0' }], 240);
    point(current.marked); // where the marker starts
    partsFor(model);
    voice(model.voice, model.talk?.map(t => t.text).join(' '));
    flyTrust(model);
    if (model.kind === 'end') playEvening(node);
  }

  // THE EVENING: a soft note as each line comes. Any key shows all of it at once
  function playEvening(node) {
    hush();
    const lines = node.querySelectorAll('.evening li').length;
    if (!lines || quiet()) return;
    for (let i = 0; i < lines; i++) evening.push(later(() => link.sound('spark', { step: i % 8, loud: .3 }), EVENING.from + i * EVENING.step));
  }
  function hush() {
    for (const t of evening) clearTimeout(t);
    evening = [];
  }
  function showAll() {
    if (current?.model.kind !== 'end' || current.node.classList.contains('all')) return;
    current.node.classList.add('all');
    hush();
  }

  // the bar slides to its new shape, figures that changed pop, and what thinking showed comes after a moment
  function redraw(model) {
    const old = current.node, before = current.model, node = draw.card(model, me()), at = old.scrollTop;
    if (model.kind === 'end') node.classList.add('seen'); // ui.css: it has risen once
    old.replaceWith(node);
    draw.fit(node, old);
    node.scrollTop = at;
    Object.assign(current, { node, model, drawn: drawnOf(model), name: me().name });
    // new rows: a key that comes at once is not for them. And after "Think first" the thought comes first
    const thought = Boolean(model.mint) && !before.mint;
    if (ids(model) !== ids(before) || thought) {
      current.born = performance.now() + (thought && !quiet() ? THOUGHT : 0);
      current.heard = false;
    }
    if (current.armed && !model.options.find(o => o.id === current.armed.id)?.open) current.armed = null;
    // the marker stays on its row, unless that row has gone or has closed under it (thinking used up)
    const kept = model.options.find(o => o.id === current.marked);
    setMark(kept && (kept.open || !before.options.find(o => o.id === kept.id)?.open) ? kept.id : draw.firstMark(model), false, current);
    if (duel && model.duel) newDuel(model);
    else if (mirror && model.self) {
      const fresh = draw.mirror(model.self);
      mirror.replaceWith(fresh);
      mirror = fresh;
      anchored = anchorsNow();
      place();
    } else if (duel || mirror || model.duel || model.self) partsFor(model);
    if (model.mint && !before.mint) move(node.querySelector('.mint'), [{ opacity: 0, translate: '0 .5em' }, { opacity: 1, translate: '0 0' }], 500, { delay: THOUGHT, fill: 'backwards' });
  }
  function newDuel(model) {
    const old = duel;
    duel = draw.duel(model.duel, model.title);
    old.replaceWith(duel);
    const grew = new Map([...old.querySelectorAll('.bar span')].map(s => [s.dataset.row, s.style.flexGrow]));
    for (const part of duel.querySelectorAll('.bar span')) {
      const from = grew.get(part.dataset.row), to = part.style.flexGrow, gone = part.hidden;
      if (from === undefined || from === to || quiet()) continue;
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
    hush();
    drop(current.node, 160, { translate: '28px 0' });
    current = null;
    partsFor(null);
    shadeFor(sheet?.kind ?? null);
  }

  function card(model) { // the state `card`
    if (model) show(model);
    else close();
    settled();
  }
  // the screen has changed: the prompt, and what stands under the numbers
  function settled() {
    prompts();
    paint();
  }

  // ---- the menu (Esc or V) and what was said (L): a card of their own over whatever is there ----
  const levels = () => ({ music: settings?.music ?? heard.music, sounds: settings?.sounds ?? heard.sounds });
  // the job you can give back, a row of the menu (the big island's `hud` has a job with a title)
  const work = () => { const j = link.now('hud')?.job; return !current && !over && j && typeof j === 'object' ? j.title ?? null : null; };
  const menuNow = () => draw.menuModel(levels(), { muted: Boolean(settings?.muted), over: current?.model.kind === 'end' || Boolean(over), job: work() });
  // the last lines, as the game keeps them. Only speech carries a name
  const logLines = () => said.slice(-SAID).map(l => ({ kind: l.kind, text: l.text, ...(l.kind === 'speech' ? { who: l.name, tint: l.tint } : {}) }));
  // where nothing can be written down, leaving the game is losing it: the second press must say that
  function honest(node) {
    if (settings?.saves === false && data.ui.arm.leaveLost) node.querySelector('.armline.leave')?.replaceChildren(data.ui.arm.leaveLost);
    return node;
  }
  function openSheet(kind) {
    if (titled() || pending() || rolling || top()?.sealing) return; // a stamp that is falling is not interrupted
    if (sheet?.kind === kind) { closeSheet(); return; }
    if (sheet) drop(sheet.node, 120);
    const model = kind === 'menu' ? menuNow() : draw.logModel(logLines()), node = honest(draw.card(model));
    sheet = { kind, node, model, born: performance.now(), marked: draw.firstMark(model), armed: null, sealing: false, pressed: null };
    link.send('pause', { on: true, why: kind }); // the game stands still, and what is said waits
    root.classList.add('sheeted'); // what was there waits under it
    if (current) root.insertBefore(node, current.node);
    else {
      add(node);
      shadeFor(kind);
    }
    draw.fit(node);
    draw.trim(node);
    move(node, [{ opacity: 0, translate: '28px 0' }, { opacity: 1, translate: '0 0' }], 220);
    sound('line', 2);
    settled();
  }
  function closeSheet() {
    if (!sheet) return;
    const { kind, node } = sheet;
    drop(node, 160, { translate: '28px 0' });
    sheet = null;
    root.classList.remove('sheeted');
    link.send('pause', { on: false, why: kind });
    if (current) {
      draw.fit(current.node, current.node); // it may have been drawn while it could not be measured
      point(current.marked);
    } else shadeFor(null);
    anchored = anchorsNow();
    place();
    settled();
  }
  // what a row of the menu does
  function menuAct(id) {
    if (id === 'go') closeSheet();
    else if (id === 'name') {
      closeSheet();
      link.send('rename');
    } else if (id === 'hill') { // back to the hill: whatever is open is gone through first
      closeSheet();
      link.send('home');
    } else if (id === 'giveBack') { // the job you are on goes back: another way may open
      closeSheet();
      link.send('giveBack');
    } else if (id === 'quit') link.send('page', { to: 'start' });
    else { // music, sounds: full, half, off. When M has silenced all, the press brings the sound back instead
      if (settings?.muted) link.send('mute');
      else {
        const now = levels()[id], to = now > 0.75 ? 0.5 : now > 0.2 ? 0 : 1;
        heard = { ...levels(), [id]: to };
        if (settings) settings = { ...settings, [id]: to }; // until the game says it
        link.send('levels', { [id]: to });
        redrawMenu();
      }
      sound('line', 2); // you hear the new loudness at once
    }
  }
  function redrawMenu() {
    if (sheet?.kind !== 'menu') return;
    const model = menuNow(), node = honest(draw.card(model));
    sheet.node.replaceWith(node);
    draw.fit(node, sheet.node);
    Object.assign(sheet, { node, model });
    draw.mark(node, sheet.marked, Boolean(sheet.armed));
  }

  // ---- the marker: on one row, or nowhere. What is marked is what Enter presses, and the game lights its circle ----
  const point = id => link.send('point', { id: id ?? null });
  // Another row lets go of what waits for its second press
  function setMark(id, scroll = false, at = top()) {
    at.marked = id;
    if (at.armed && at.armed.id !== id) at.armed = null;
    draw.mark(at.node, id, Boolean(at.armed));
    if (scroll) at.node.querySelector('button.row.on')?.scrollIntoView({ block: 'nearest' });
    if (at === current) point(id);
  }
  function letGo() {
    const at = top(), armed = at.armed;
    at.armed = null;
    draw.mark(at.node, at.marked, false);
    if (armed && at === current) { point(null); point(at.marked); } // the game lets go too
  }

  // by: 'key' (a number or Enter) or 'click'. The game's guards ask (game/guard.js)
  let picked = 0; // picks that have gone out
  const pick = (o, by) => (picked++, link.send('pick', { id: o.id, by }) !== false);
  // a number or Enter that answers nothing, too soon or not: the game's guard must know of every one (the keys have to
  // rest before a new card listens). No answer has the empty id, so this one can only be counted
  const count = () => link.send('pick', { id: '', by: 'key' });
  function press(id, by) {
    const at = top();
    if (!at || at.sealing || rolling) return;
    const now = performance.now();
    if (now - at.born < (at.model.kind === 'end' ? END_READY : READY)) return;
    if (id === '@leave') { // the card's own close button (draw.js, foot)
      if (sheet) closeSheet();
      else link.send('leave');
      return;
    }
    const o = at.model.options.find(x => x.id === id);
    if (!o) return;
    setMark(id);
    if (!o.open) { refuse(o, by); return; }
    at.pressed = id;
    if (o.seal === 'leave') { // the menu's row is no answer: the first press arms it and says what becomes of the game
      if (!at.armed) {
        if (at === current && !pick(o, by)) return; // a card's: the game arms it too
        at.armed = { id, at: now };
        draw.mark(at.node, id, true);
        sound('key', Number(o.key));
      } else if (now - at.armed.at >= AGAIN) stamp(o, by);
    } else if (!o.seal) act(o, by); // one press chooses an answer
    else if (now - at.born >= SETTLE) stamp(o, by); // what is for ever not in the first moment: that press was meant for what was there before
  }
  // the pick, or for the menu what its row does. → false: the game did not take it
  function act(o, by, sounded = false) {
    if (!sheet && !pick(o, by)) return false;
    if (!sounded) sound('key', Number(o.key));
    if (sheet) menuAct(o.id);
    return true;
  }
  // what is for ever is stamped, gold, or lilac for what is rejected, and only then it happens
  function stamp(o, by) {
    const at = top(), row = rowOf(o.id), marks = ['done', ...(o.seal === 'reject' ? ['ruled'] : [])];
    at.sealing = true;
    row.classList.add(...marks);
    sound('key', Number(o.key));
    later(() => {
      if (top() !== at) return;
      at.sealing = false;
      if (!act(o, by, true)) row.classList.remove(...marks);
    }, STAMP);
  }
  // a closed row: it shakes and its reason shows. If it is the money, COMPUTE shakes too. The game hears of it
  function refuse(o, by) {
    shake(rowOf(o.id));
    if (o.shut?.how === 'poor') shake(head?.node.querySelector('[data-key="compute"]'));
    if (top() === current) pick(o, by);
  }

  // ---- the line from a thing to the mark that the marked answer would change, placed each frame ----
  function joint() {
    const model = current?.model, o = model?.kind === 'item' && !sheet ? model.options.find(x => x.id === current.marked) : null, mark = o?.mark;
    const from = mark && spot(model.meta?.includes(data.ui.item.inBag) ? 'you:bag' : 'card');
    const to = from && spot(ringOf(mark));
    if (!to) {
      wire?.remove();
      wire = null;
      return;
    }
    if (!wire) {
      wire = draw.wire();
      root.insertBefore(wire, current.node);
    }
    draw.aim(wire, { from: { ...from, r: 0 }, to, part: mark.part, tint: TINT[o.seal === 'reject' ? 'reject' : mark.part === 'bag' ? 'bag' : 'absorb'] }, anchored?.heart);
    wire.classList.toggle('armed', Boolean(current.armed) && !current.sealing); // the mark pulses
    wire.classList.toggle('done', current.sealing);
  }

  // ---- the circle that is new round your wisp (the moment `trait`): as long as the card it came with, or a few seconds
  // of walking after that. B names them all itself ----
  const seconds = () => link.time() ?? performance.now() / 1000;
  function ring() {
    if (newest) {
      const key = current && current.model.kind + current.model.id;
      if (key) {
        newest.card ??= key;
        if (newest.card !== key) newest = null;
      } else {
        newest.until ??= seconds() + 6;
        if (seconds() > newest.until) newest = null;
      }
    }
    const at = newest && !sheet && !current?.model.self && current?.model.kind !== 'end' ? spot(newest.ref) : null;
    if (!at || !anchored?.heart) {
      newly?.remove();
      newly = null;
      return;
    }
    if (!newly) {
      newly = draw.found();
      if (current) root.insertBefore(newly, current.node); // under the card, as the line from a thing is
      else add(newly);
    }
    draw.point(newly, { at, text: newest.text, tint: newest.tint }, anchored.heart);
  }

  // ---- one line, low in the middle. When it comes and goes is the game's (game/mouth.js); here it is drawn ----
  // a line that was said, as { who, name, tint, talk }: for what stands dimmed on top of the card that comes
  function remembered(text) {
    const entry = said.findLast(l => l.text === text);
    if (!entry && !talks.has(text)) return null;
    return { who: entry?.who ?? null, name: entry?.name || null, tint: entry?.tint, talk: entry?.talk ?? talks.get(text) };
  }
  // as draw.line reads it. A line with no name is not the first of its answer: it shows one only over speech
  const entryOf = l => (l.kind === 'aside'
    ? { text: l.text, aside: { from: l.name || null, rule: l.tint === LILAC } }
    : { who: l.who, name: l.name || l.who, tint: l.tint, first: Boolean(l.name), talk: l.talk, chips: l.chips.length ? l.chips : null, real: l.kind === 'real', why: l.why, text: l.text });
  function line(model) { // the state `line`
    if (!model) { clearCaption(); return; }
    talks.set(model.text, model.talk);
    if (talks.size > 60) talks.delete(talks.keys().next().value);
    if (caption?.id === model.id) return;
    clearCaption(true); // at once: two captions never lie on each other
    for (const old of root.querySelectorAll(':scope > .caption.leaving')) old.remove();
    const node = draw.line(entryOf(model));
    add(node);
    move(node, [{ opacity: 0, translate: '-50% .5em' }, { opacity: 1, translate: '-50% 0' }], 260);
    // your agent talks without a sound: nothing new makes one. A speaker's words come in their voice
    if (model.who && model.text.includes('“')) voice(model.who, model.text);
    else if (model.kind !== 'aside') sound('line', 2);
    caption = { node, id: model.id, text: model.text, name: model.name, from: model.from };
    stack();
  }
  function clearCaption(atOnce = false) {
    if (!caption) return;
    if (atOnce) caption.node.remove();
    else {
      fading = caption;
      drop(caption.node, 180);
    }
    caption = null;
    stack();
  }
  // the title that came of an answer: it falls into place, the numbers under it
  function announce({ title, chips, secs }) {
    clearBanner();
    const node = draw.banner(title, chips);
    add(node);
    move(node.querySelector('h2'), [{ opacity: 0, translate: '0 -.8em', scale: 1.3 }, { opacity: 1, translate: '0 0', scale: 1 }], 480, { easing: 'cubic-bezier(.2, .9, .3, 1.25)' });
    move(node.querySelector('.deltas'), [{ opacity: 0, translate: '0 .5em' }, { opacity: 1, translate: '0 0' }], 360, { delay: 280, fill: 'backwards' });
    banner = { node, timer: later(() => { drop(node, 420, { translate: '0 -.6em' }); banner = null; }, (secs || BANNER) * 1000) };
  }
  function clearBanner() {
    if (!banner) return;
    clearTimeout(banner.timer);
    drop(banner.node, 150);
    banner = null;
  }

  // ---- "Enter: open this again", while you stand by something whose card you closed ----
  function prompts() {
    const on = Boolean(near) && !busy();
    if (on && !again) {
      again = draw.again();
      add(again);
      stack();
    } else if (!on && again) {
      again.remove();
      again = null;
    }
  }
  // it stands where ui.css puts it, or higher: a line under it may be two or three lines tall, and it goes over that.
  // In a small window the line is at the foot (hud/frame.css): the island's key hints (extras.js) go over it too, and so
  // does a film's "go on" (extras.js). That one then ends where the line ends: further right the shot may have your figure
  function stack() {
    const keys = root.querySelector(':scope > .isle-keys'), hints = keys?.firstElementChild;
    const goOn = root.querySelector(':scope > .show-hint');
    if (keys) keys.style.bottom = '.8em'; // where extras.js puts them
    if (goOn) goOn.style.translate = ''; // translate, so that the Hebrew page's fixed side holds too
    if (again) again.style.top = '';
    if (!caption) return;
    const under = caption.node;
    let high = under.offsetTop; // offsetTop: where it lands, not where it slides from
    if (goOn && across(goOn, under) && goOn.offsetTop < high + under.offsetHeight && high < goOn.offsetTop + goOn.offsetHeight) {
      const left = Math.min(0, under.getBoundingClientRect().right - goOn.getBoundingClientRect().right);
      goOn.style.translate = `${left}px ${high - 8 - goOn.offsetTop - goOn.offsetHeight}px`;
    }
    if (hints && across(hints, under) && keys.offsetTop < high + under.offsetHeight && high < keys.offsetTop + keys.offsetHeight) {
      keys.style.bottom = `${root.clientHeight - high + 8}px`;
      if (again && across(again, hints)) high = keys.offsetTop;
    }
    if (!again) return;
    const free = high - again.offsetHeight - 8;
    if (free < again.offsetTop) again.style.top = `${free}px`;
  }

  // ---- the numbers, the job, what is next (the big island's are hud/all.js's) ----
  function hud(model) { // the state `hud`
    if (!model || settings?.world === 'isle' || model.light !== undefined) { unhud(); return; }
    const text = JSON.stringify(model);
    if (head?.text === text) return;
    if (!head) {
      const node = draw.hud({ ...model, job: null, next: null }), keys = draw.keys(), unhide = draw.unhide();
      root.prepend(node, keys, unhide);
      head = { node, keys, unhide, text, model, shown: '', values: new Map(model.numbers.map(n => [n.key, { value: n.value, at: n.value, changes: 0 }])) };
    } else {
      head.text = text;
      head.model = model;
      for (const n of model.numbers) change(n);
    }
    for (const n of model.numbers) {
      lineUnder(n); // also when nothing but the lights has changed
      head.node.querySelector(`.numbers [data-key="${n.key}"]`)?.toggleAttribute('hidden', Boolean(n.hide)); // on Monday nobody teaches you to break in
    }
    listTraits();
    tell(job, typeof model.job === 'string' && model.job ? model.job : null);
    tell(next, model.next ? `${model.next.id}\n${model.next.text}` : null);
    if (model.next && !targets.includes(model.next.id)) targets.push(model.next.id);
    paint();
  }
  function unhud() {
    if (!head) return;
    for (const v of head.values.values()) cancelAnimationFrame(v.frame);
    for (const node of [head.node, head.keys, head.unhide]) node.remove();
    head = null;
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
    const open = Boolean(current || pending() || sheet);
    root.classList.toggle('reading', open);
    stack(); // a card that comes or goes moves the line
    if (!head) return;
    const h = head.model, text = sheet || current?.model.self ? '' : current?.node.textContent ?? '';
    const jobOn = Boolean(job.key) && (open ? text.includes(data.ui.hud.job) : job.full);
    const nextAs = !h.next ? null : open ? (text.includes(data.ui.hud.next) ? 'full' : null) : next.full ? 'full' : 'short';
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
        if (node) told.timer = later(() => { told.read = true; settle(told); }, reading(node));
      }
    }
  }
  // how far what is next is, in steps of 5 m: to the beam of the map, else to where the game points
  function distance(you) {
    if (!head?.model.next || !you) return null;
    const at = mapState && 'next' in mapState ? mapState.next : head.model.target;
    if (at) return Math.hypot(you.x - at[0], you.z - at[at.length > 2 ? 2 : 1]);
    return at === undefined ? link.where('goal')?.metres || null : null;
  }
  function nearly(metres) {
    const m = metres === null ? null : Math.max(5, Math.round(metres / 5) * 5);
    if (m === far) return;
    far = m;
    paint();
  }
  function walk(metres) {
    walked += metres;
    if (!head) return;
    for (const told of [job, next]) {
      told.walked += metres;
      settle(told);
    }
    if (walked >= KNOWN && leapt) head.keys.classList.add('learnt');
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
      const t = quiet() ? 1 : Math.min(1, (now - t0) / 500);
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
    later(() => {
      chip.remove();
      if (!item.querySelector('.gain')) item.classList.remove('gaining');
    }, 1600);
    v.chip = { node: chip, by: sum, born: now };
  }
  // trust on a person's card: the +15 flies from the plate to TRUST, and then the number counts (6.10)
  function flyTrust(model) {
    const d = model.deltas?.find(x => x.key === 'trust'), v = head?.values.get('trust');
    if (!d || !v || quiet() || !draw.isPerson(model.who, model.voice)) return;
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
    later(() => chip.remove(), FLY);
    later(() => { if (!item.querySelector('.gain')) item.classList.remove('gaining'); }, FLY + 700); // nothing came: the line is back
  }

  // ---- luck: the needle runs along the bar and back, slows down, and stops where the number fell ----
  // When it stops and how long each part lasts is the game's (game/needle.js), told as the state `roll`. Its place comes
  // from the boxes of the parts, so the bar can't lie. In a contest the big word then stands over the island
  function roll(m) {
    if (!m) { finishRoll(); return; }
    if (!rolling) startRoll(m);
    if (!rolling) return;
    if (m.phase !== 'run') rolling.fall();
    if (m.phase === 'verdict') rolling.verdict(m);
  }
  function startRoll({ kind, id, luck, rows, secs }) {
    const fell = rows.find(r => r.id === id);
    if (!current || !fell) return;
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
    if (!bar) return;
    current.stale = true; // whatever comes next is another card
    const needle = bar.querySelector('.needle'), part = bar.querySelector(`span[data-row="${id}"]`);
    const before = rows.slice(0, rows.indexOf(fell)).reduce((sum, r) => sum + r.p, 0);
    const share = (luck * 100 - before) / fell.p; // how far into its part the number fell
    const total = (secs || 1.5) * 1000;
    let width = 0, borders = []; // of the bar, as the window is now
    let frame = 0, at = 0, ticked = 0, gone = 0, then = performance.now(), stopped = false, shout = null;
    const where = () => {
      const box = part.getBoundingClientRect(), inside = Math.min(2, box.width / 2); // never on a border
      return box.left - bar.getBoundingClientRect().left + Math.min(box.width - inside, Math.max(inside, share * box.width));
    };
    const measure = () => {
      width = bar.clientWidth;
      borders = [...bar.querySelectorAll('span:not([hidden])')].slice(0, -1).map(s => s.offsetLeft - 1);
    };
    const fall = () => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(frame);
      needle.style.left = `${where()}px`;
      part.classList.add('hit');
      bar.classList.add('fell');
    };
    const run = now => {
      gone += Math.min(50, Math.max(0, now - then)); // a long frame holds the needle back, it does not make it jump
      then = now;
      const t = Math.min(1, gone / total);
      if (t === 1) { fall(); return; }
      const way = (2 * width + where()) * (1 - (1 - t) ** 3), there = way % (2 * width), x = there <= width ? there : 2 * width - there;
      if (now - ticked > 45 && borders.some(b => (at - b) * (x - b) < 0)) { sound('key', -5); ticked = now; }
      needle.style.left = `${(at = x)}px`;
      frame = requestAnimationFrame(run);
    };
    // the window has changed: the parts have moved, and a needle that has stopped goes with its own
    const refit = () => {
      measure();
      if (stopped) needle.style.left = `${where()}px`;
    };
    rolling = {
      fall,
      verdict({ name }) {
        if (shout || kind === 'risk' || !name) return;
        shout = draw.verdict({ name, tone: fell.tone });
        add(shout);
        if (fell.tone === 'bad') root.classList.add('flash'); // they saw you
      },
      end() {
        cancelAnimationFrame(frame);
        removeEventListener('resize', refit);
        if (shout) drop(shout, 220);
        root.classList.remove('flash');
      },
    };
    bar.scrollIntoView({ block: 'nearest' });
    needle.style.opacity = '1';
    measure();
    addEventListener('resize', refit);
    if (quiet()) fall();
    else frame = requestAnimationFrame(run);
    settled();
  }
  function finishRoll() {
    if (!rolling) return;
    rolling.end();
    rolling = null;
    settled();
  }

  // ---- keys ----
  function onTop(cap, code, enter) {
    const at = top(), { model } = at;
    if (cap === 'pick') {
      const o = model.options.find(x => x.key === DIGIT.exec(code)?.[1]);
      if (o) press(o.id, 'key');
    } else if (enter) {
      const lone = model.options.length === 1 && !model.options[0].seal && !model.options[0].tag; // "Go on"
      if (at.marked && performance.now() - at.born >= (sheet || lone ? READY : SETTLE)) press(at.marked, 'key');
    } else if (cap === 'leave') { // Esc lets go first, and leaves only then
      if (at.armed) letGo();
      else if (sheet) closeSheet();
      else link.send('leave');
    } else if (cap === 'mind') { // B closes what you are; over another card the game knows whether B opens
      if (model.kind === 'mind') link.send('leave');
      else if (at === current && !at.armed) link.send('mind');
    } else if (cap === 'up' || cap === 'down') {
      const all = [...at.node.querySelectorAll('button.row')].filter(r => r.getClientRects().length).map(r => r.dataset.id); // not one a low window leaves out
      const on = all.indexOf(at.marked), by = cap === 'up' ? -1 : 1;
      if (!all.length) return;
      letGo();
      setMark(all[on < 0 ? (by > 0 ? 0 : all.length - 1) : Math.max(0, Math.min(all.length - 1, on + by))], true); // no wrapping round
    } else if (cap === 'left' || cap === 'right') { // the end card's buttons stand side by side
      letGo();
      if (model.kind !== 'end') return;
      const all = [...at.node.querySelectorAll('.options button.row')].map(r => r.dataset.id), on = all.indexOf(at.marked);
      if (all.length) setMark(all[on < 0 ? 0 : Math.max(0, Math.min(all.length - 1, on + (cap === 'left' ? -1 : 1)))], true);
    }
  }
  function toggle() { // H
    hide(root.classList.toggle('hidden'));
  }
  // With something open it uses every key but M and the F keys. Space never picks anything. → false: the key is the
  // game's, and goes out as its intent
  function take(cap, down, e) {
    if (!down || cap === 'mute' || /^F\d\d?$/.test(e.code)) return false;
    const enter = cap === 'open', chooses = enter || cap === 'pick';
    const now = performance.now(), rested = now - chose >= REST;
    if (chooses && !e.repeat) chose = now;
    if (rolling || pending()) { // the needle, or an end card on its way: any key goes on
      if (!e.repeat) link.send('goOn');
      return true;
    }
    if (!current && !sheet) {
      if (film?.goOn && (enter || cap === 'jump')) { // a film that waits
        if (!e.repeat) link.send('goOn');
        return true;
      }
      if (cap === 'hide' && !titled()) {
        if (!e.repeat) toggle();
        return true;
      }
      // Esc and V open the menu, L what was said, once the game is on the screen
      if (!((cap === 'leave' || cap === 'menu' || cap === 'log') && !titled() && link.now('hud'))) {
        if (cap === 'pick' && !e.repeat) count(); // Enter goes out as `open`, a number as nothing
        return false;
      }
    }
    if (e.repeat) return true; // a key held down from walking presses nothing
    showAll();
    if (cap === 'log') openSheet('log');
    else if (cap === 'menu') openSheet('menu');
    else if (top()) {
      const at = top();
      // a new card takes its first number or Enter only once it has been seen and the keys have rested; from then on it
      // takes them as they come. The menu and what was said were asked for: they do not wait. The game asks the same of
      // a key, but a row that is stamped is stamped before the game hears of it
      if (chooses && at !== sheet) at.heard ||= rested && now - at.born >= (at.model.kind === 'end' ? END_READY : SEEN);
      const before = picked;
      if (!at.sealing && now - at.born >= READY && (!chooses || at === sheet || at.heard)) onTop(cap, e.code, enter);
      // not while a stamp falls: the game hears of the stamped answer only afterwards, and would then find the keys busy
      if (chooses && picked === before && !at.sealing) count();
    } else if (cap === 'leave') openSheet('menu');
    return true;
  }

  // ---- the mouse ----
  // a click goes on where the game waits for you: the needle, an end card on its way, a film that may be hurried
  function anyDown(e) {
    if (rolling || pending() || (film?.goOn && !busy() && !e.target?.closest?.('button'))) link.send('goOn');
  }
  // no button ever takes the focus, so the browser can't press one for you with Space or Enter
  const onDown = e => { if (e.target.closest('button')) e.preventDefault(); };
  const onMove = e => {
    const row = e.target.closest('button.row'), at = top();
    if (row && at && !at.sealing && !rolling && at.node.contains(row) && row.dataset.id !== at.marked) setMark(row.dataset.id);
  };
  const onClick = e => {
    const button = e.target.closest('button');
    if (!button || rolling) return;
    const { id, key: code } = button.dataset;
    if (button === again) link.send('open');
    else if (id) { if (top()?.node.contains(button)) press(id, 'click'); }
    else if ('fold' in button.dataset) {
      if (!head?.node.contains(button)) return; // the big island's own
      unfolded = !unfolded;
      store?.set(FOLD, unfolded ? 'open' : 'folded');
      listTraits();
    } else if (code) { // "L what was said", "Esc: keys, sound, leave", "B: what I am", also in the island's key hints (extras.js)
      const cap = { KeyL: 'log', KeyB: 'mind', Escape: 'leave' }[code];
      if (cap && !take(cap, true, { code }) && cap !== 'log') link.send(cap); // the log is the set's own: it is no intent
    }
  };

  // ---- each frame ----
  // where on the glass you stand, and what the names in the world step out from under: told when they change
  function places() {
    const mine = current?.model.self && !sheet && !link.now('ask');
    // only a card about something beside you moves the picture: not B under the menu or a question, not an end card
    const frame = mine ? { x: 0.36, y: 0.575, far: 1, metres: 4, secs: 0.35, hush: true }
      : current && !current.model.self && !current.model.end ? { x: 0.35, y: 0.565, far: 1, secs: 0.45, hush: false } : { x: 0.5, y: 0.565, far: 1, secs: 0.45 };
    const placed = JSON.stringify(frame);
    if (placed !== framed) {
      framed = placed;
      link.send('frame', frame);
    }
    // B, the end, the menu and the log have the screen; while a card is open the names stand back, all but its own
    const names = current?.model.self || current?.model.kind === 'end' || over || sheet ? 'none' : current ? 'one' : 'all';
    const boxes = covers(), told = JSON.stringify([boxes, names]);
    if (told !== covered) {
      covered = told;
      link.send('cover', { boxes, names });
    }
  }
  // what stands over the world now, as boxes [x, y, w, h] in px (.imap: the big island's round map, a part of hud/)
  function covers() {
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
    return boxes.map(b => [b.left, b.top, b.right - b.left, b.bottom - b.top].map(Math.round));
  }
  function frame() {
    const you = link.you();
    if (you) {
      map.turn(you.x, you.z, you.yaw);
      // the boat's going is not your walking: at sea NEXT stays in full (the link says where you are drawn, on the boat)
      if (was && settings?.world !== 'sea') walk(Math.hypot(you.x - was.x, you.z - was.z));
      was = { x: you.x, z: you.z };
    }
    nearly(distance(you));
    if (mirror || newest || current?.model.kind === 'item') anchored = anchorsNow();
    place();
    joint();
    ring();
    places();
  }

  // ---- what the game says ----
  function settingsCame(s) {
    const before = settings;
    settings = s;
    if (!s) return;
    seasoned ||= Boolean(s.seasoned);
    if (s.world === 'isle') unhud();
    if (before && ['muted', 'music', 'sounds', 'saves'].some(k => before[k] !== s[k])) redrawMenu();
    if (before && before.name !== s.name && current) show(current.model); // your name is written on what is up
    if (head) for (const n of head.model.numbers) lineUnder(n);
  }
  const offs = [
    link.on('settings', settingsCame),
    link.on('map', m => {
      mapState = m;
      if (settings?.world !== 'isle') map.set(m); // the big island's maps are hud/'s
    }),
    link.on('hud', hud),
    link.on('card', card),
    link.on('over', model => { over = model; if (pending()) closeSheet(); settled(); }),
    link.on('line', line),
    link.on('log', lines => { said = lines ?? []; }),
    link.on('near', model => { near = model; prompts(); }),
    link.on('roll', roll),
    link.on('film', model => { film = model; }),
    link.on('ask', m => { if (m && root.classList.contains('hidden')) toggle(); }), // H hid the words, and the question is one of them
    link.on('banner', announce),
    link.on('trait', t => { newest = { ref: t.ref, text: t.text, tint: t.tint }; anchored = anchorsNow(); }),
    link.on('did', d => { if (d.who === 'you' && d.what === 'jump') { leapt = true; walk(0); } }),
    link.on('sample', warm),
  ];

  const refit = () => { for (const at of [current, sheet]) if (at) draw.fit(at.node); stack(); };
  addEventListener('resize', refit);
  addEventListener('pointerdown', anyDown, true);
  root.addEventListener('mousedown', onDown);
  root.addEventListener('mousemove', onMove);
  root.addEventListener('click', onClick);

  // what is on the glass, as plain data (plan-b.md, 3.7)
  function probe() {
    const at = top(), box = n => { const b = n.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); };
    const leave = at?.node.querySelector('button.leave');
    return {
      sheet: sheet?.kind ?? (current?.model.kind === 'mind' ? 'mind' : null),
      answers: [...(at?.node.querySelectorAll('button.row') ?? [])].map(r => ({ id: r.dataset.id, key: r.querySelector('kbd')?.textContent ?? '', label: r.querySelector('.label')?.textContent ?? '', open: !r.classList.contains('shut'), box: box(r) })),
      leave: leave ? { label: leave.textContent, box: box(leave) } : null,
      bubbles: caption ? [{ who: caption.name, from: caption.from, text: caption.text, page: [1, 1], box: box(caption.node) }] : [],
      numbers: Object.fromEntries((head?.model.numbers ?? []).map(n => [n.key, n.value])),
      traits: head ? { open: unfolded, n: head.model.traits.length, box: box(head.node.querySelector('.traits')) } : null,
      map: map.boxes().length ? { box: box(root.querySelector('#map')), ring: null } : null,
    };
  }

  function end() {
    for (const off of offs) off();
    if (sheet) link.send('pause', { on: false, why: sheet.kind }); // the game goes on (3.7)
    removeEventListener('resize', refit);
    removeEventListener('pointerdown', anyDown, true);
    root.removeEventListener('mousedown', onDown);
    root.removeEventListener('mousemove', onMove);
    root.removeEventListener('click', onClick);
    rolling?.end();
    for (const id of timers) clearTimeout(id);
    unhud();
    map.end();
    for (const node of [current?.node, sheet?.node, shade, wire, newly, caption?.node, again, duel, mirror, banner?.node]) node?.remove();
    for (const node of root.querySelectorAll(':scope > .leaving, :scope > .warm, :scope > .flying, :scope > .verdict')) node.remove();
    root.classList.remove('reading', 'sheeted', 'mirrored', 'ended', 'flash', 'hidden');
  }

  return { take, frame, refit, restack: stack, probe, end, busy };
}
