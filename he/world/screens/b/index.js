// DESIGN B: the frame (docs/visual-comm/plan-b.md, 7.4). Each part is one file in parts/ and knows no other. The frame gives
// every part the glass, asks what wants a place, lets place.js answer, and keeps what all share: keys, Esc and H, turns,
// chips, bubbles, words, and probe().
//
// A PART: create(glass) → { wants(), put(boxes), frame(t, dt), probe(), end() }
//   wants()      [{ id, w, h, side, strength, … }]: what wants a place now (place.js says what a want may hold). Every frame,
//                so keep what you measured until your words or glass.sizes() change
//   put(boxes)   { id: [x, y, w, h] | null }: the places it got, every frame (kit.at is cheap). null: no room now
//   frame(t, dt) only what hangs on the world: tails, signs, threads
//   probe()      its share of 3.7: numbers, traits, map, sign, locks. The frame reads gold, answers, caps, texts, bubbles,
//                leave, sheet and moving off the glass itself (kit's elements carry the marks)
//   a sheet (mind, log, menu, island) also: toggle(), close(), and glass.sheet(name, open) when it opens and shuts
//   size()       optional: the window or the fonts changed
// THE GLASS: { root, link, dir, calm, store, words(file), game (the words handed to the set), kit, u(), sizes(), bubble(spec),
//   turns, chip(from, to, delta), born(what, from), quiet (a talk, film or sheet is up), hidden (H), sheet(name, open),
//   keys: { on(rank, fn(cap, down, event) → true: used), typing(fn) }, esc(label, fn) → off (what Esc closes first),
//   offer(name, api), get(name), on(event, fn) → off, emit(event, data) (between parts, through here only),
//   pick(id, by), quit(), sameCard(was, now) }
// WHAT THE GAME IS OWED (3.7) is kept here, once. A part only says what was chosen:
//   pick(id, by)   an answer of a card. by: 'key' or 'click'; left out, it is told from the press. A part that picks later
//                  than the press says by: 'key' itself
//   quit()         "Leave this game": false, it asks first; chosen again 0.4 s or more later: true, gone
//   sheet(name, open)  a sheet opened or shut. For the menu, the log and the big map the game is told `pause`
//   sameCard(was, now) only `ready` or `thinking` turned: the same card, do not draw it anew
// The row under the mouse, or the one wearing b-on, is told as `point` by the frame; keys a part takes are not sent too.
import { MOMENTS } from '../../api/contract.js';
import { place, sizes, refKey, STRENGTH } from './place.js';
import { createKit, dress, stylesheet, hebrewFonts, el } from './kit.js';
import { createTurns } from './turns.js';
import { createChips } from './chips.js';
import { createBubbles } from './bubble.js';
import { createKeys } from './keys.js';
import { createWords } from './words.js';

export const WORLDS = ['home', 'sea', 'isle', 'out'];

// the parts of the first minutes come with the set; each by the words file it reads
const WITH = { title: 'start', name: 'start', lesson: 'start', numbers: 'walk', traits: 'walk', map: 'walk', sign: 'walk', panel: 'walk', strip: 'walk', near: 'walk', titles: 'walk', way: 'walk' };
// the others come when their state or moment first says so: [words file, { state or moment: when }]
const some = v => Boolean(Array.isArray(v) ? v.length : v);
const LATER = {
  talk: ['talk', { card: some }], answers: ['talk', { card: m => m?.options.length }], thing: ['talk', { card: m => m?.about?.startsWith?.('thing:') }],
  locks: ['talk', { locks: some, card: m => m?.lock }], contest: ['talk', { roll: some, card: m => m?.duel }], ring: ['walk', { ring: some }],
  job: ['isle', { job: some }], rows: ['isle', { locks: some, hud: m => m && (m.red || m.guests || m.standing || m.day !== undefined) }],
  body: ['isle', { body: some, hud: m => m?.body }], sides: ['isle', { hud: m => m?.standing }], watch: ['isle', { watch: some }],
  stickers: ['isle', { stickers: m => m > 0, hud: m => m?.stickers > 0 }], sprint: ['isle', { sprint: some, rule: some }], radio: ['isle', { radio: some }],
  desk: ['isle', { desk: some }], boat: ['isle', { boat: some }],
  ending: ['end', { over: some, card: m => m?.kind === 'end' }], out: ['end', { out: some }], curtain: ['end', { curtain: some }], dark: ['end', { dark: some }],
  notice: ['end', { warning: some, failed: some }],
  mind: ['sheets', { card: m => m?.self }], log: ['sheets', {}], menu: ['sheets', {}], island: ['sheets', {}],
  warm: ['walk', { sample: some }],
};
const ORDER = [...Object.keys(WITH), ...Object.keys(LATER)]; // ties in place() are won by the earlier one
const SHEETS = { mind: 'mind', log: 'log', menu: 'menu', map: 'island' }; // the cap of each sheet
const PAUSES = { menu: 'menu', log: 'log', island: 'map' };                // the sheets the game stands still under
const core = card => JSON.stringify({ ...card, ready: undefined, thinking: undefined });
const KEPT = new Set(['talk', 'answers', 'thing', 'contest', 'panel']);   // what H leaves on the glass

export function create(root, link, { dir = 'ltr', calm = false, store = { get: () => null, set() {} }, words: game = {}, canvas = null } = {}) {
  const layer = root.appendChild(el('div', `b-glass${calm ? ' b-calm' : ''}`));
  layer.dir = dir;
  layer.lang = dir === 'rtl' ? 'he' : 'en';
  const reported = new Set();
  const report = text => { if (!reported.has(text)) { reported.add(text); console.error(text); } };
  const safe = (who, fn) => { try { return fn(); } catch (e) { report(`b: "${who}" failed: ${e?.stack ?? e}`); return undefined; } };
  const css = stylesheet(), words = createWords(report), kit = createKit({ words: () => words.of('kit') });
  let S = sizes(innerWidth, innerHeight);
  dress(layer, S);
  const turns = createTurns({ calm, report });
  const bubbles = createBubbles({ layer, kit, sizes: () => S });
  const chips = createChips({ layer, kit, turns, link, sizes: () => S, calm });
  const keys = createKeys({ layer, link, kit, canvas });

  const now = {}; // the states the frame itself looks at
  const parts = new Map(), coming = new Map(), missed = new Map(), offers = new Map(), events = new Map(), offs = [];
  const sheets = new Set(), escs = [];
  let hidden = false, hiddenAt = 0, clock = 0, last = {}, covered = '', ready = false, dead = false, asked = null;

  // what a part sends goes through here. An answer picked from a key says so: only then does the teller wait until the
  // card has been seen and the keys have rested (guard.js)
  const send = (intent, data) => link.send(intent, intent === 'pick' ? { ...data, by: data?.by ?? (keys.pressing ? 'key' : 'click') } : data);

  // ---- the glass, and each part's own copy of it, so that what it takes is given back at its end ----
  const glass = {
    root: layer, link, dir, calm, store, game, kit, turns,
    sizes: () => S,
    u: () => S.u,
    words: name => words.of(name),
    bubble: spec => bubbles.bubble(spec),
    chip: (from, to, delta) => chips.chip(from, to, delta),
    born: (what, from) => chips.born(what, from),
    get quiet() { return Boolean(now.card || now.film || sheets.size); },
    get hidden() { return hidden; },
    pick: (id, by) => send('pick', { id, by }),
    quit() {
      const at = performance.now();
      if (asked === null || at - asked < 400) { asked ??= at; return false; }
      asked = null;
      link.send('page', { to: 'start' });
      return true;
    },
    sameCard: (was, card) => Boolean(was && card) && core(was) === core(card),
    sheet(name, open) {
      if (Boolean(open) === sheets.has(name)) return;
      if (open) sheets.add(name);
      else { sheets.delete(name); asked = null; }
      if (PAUSES[name]) link.send('pause', { on: Boolean(open), why: PAUSES[name] });
    },
    esc(label, fn) { // the newest is on top
      const entry = { label, fn };
      escs.push(entry);
      return () => { const i = escs.indexOf(entry); if (i >= 0) escs.splice(i, 1); };
    },
    offer(name, api) { offers.set(name, api); },
    get: name => offers.get(name) ?? null,
    on(event, fn) {
      if (!events.has(event)) events.set(event, new Set());
      events.get(event).add(fn);
      return () => events.get(event).delete(fn);
    },
    emit(event, data) { for (const fn of events.get(event) ?? []) safe(event, () => fn(data)); },
    keys,
  };
  function glassFor(name, taken) {
    const keep = off => { taken.push(off); return off; };
    const mine = { ...link, send, on(what, hear) {
      const off = keep(link.on(what, hear));
      // a moment that called for this part came before it was there: it hears it now (a state on() has just told it)
      for (const [kind, data] of missed.get(name) ?? []) if (kind === what) queueMicrotask(() => safe(name, () => hear(data)));
      return off;
    } };
    return Object.create(glass, {
      link: { value: mine },
      keys: { value: { on: (rank, fn) => keep(keys.on(rank, fn)), typing: fn => keys.typing(fn) } },
      esc: { value: (label, fn) => keep(glass.esc(label, fn)) },
      on: { value: (event, fn) => keep(glass.on(event, fn)) },
    });
  }
  function need(name) {
    if (!coming.has(name)) {
      const file = WITH[name] ?? LATER[name][0];
      coming.set(name, Promise.all([import(`./parts/${name}.js`), words.load(file)]).then(([module]) => {
        if (dead) return;
        const taken = [];
        parts.set(name, { name, part: module.create(glassFor(name, taken)), taken, ids: [] });
        queueMicrotask(() => missed.delete(name));
      }).catch(e => report(`b: the part "${name}" did not load: ${e?.stack ?? e}`)));
    }
    return coming.get(name);
  }

  // ---- what the frame hears itself (first, so that a part finds glass.quiet true when it is) ----
  let muted = null, soundNote = null;
  offs.push(link.on('card', m => { now.card = m; }), link.on('film', m => { now.film = m; }), link.on('near', m => { now.near = m; }), link.on('can', m => { now.can = m; }), link.on('roll', m => { now.roll = m; }), link.on('over', m => { now.over = m; }),
    link.on('title', m => { now.title = m; }), link.on('curtain', m => { now.curtain = m; }), link.on('warning', m => { now.warning = m; }), link.on('failed', m => { now.failed = m; }),
    link.on('settings', m => {
      now.settings = m;
      layer.classList.toggle('b-climb', m?.chapter === 'climb'); // behind the climb's door the panels have a red edge
      if (m && muted !== null && m.muted !== muted) soundNote = { muted: m.muted, at: clock };
      if (m) muted = m.muted;
    }));
  for (const [name, [, when]] of Object.entries(LATER)) {
    for (const [what, call] of Object.entries(when)) {
      offs.push(link.on(what, m => {
        if (!m || !call(m)) return;
        if (!parts.has(name) && what in MOMENTS) missed.set(name, [...(missed.get(name) ?? []), [what, m]]); // a state may have gone by then
        need(name);
      }));
    }
  }

  // ---- keys that are the frame's ----
  const closeSheets = but => { for (const name of sheets) if (name !== but) safe(name, () => parts.get(name)?.part.close?.()); };
  function openSheet(name) {
    need(name).then(() => { closeSheets(name); safe(name, () => parts.get(name)?.part.toggle?.()); });
  }
  function escape() { // closes the top thing only, and only then opens the menu (5.18)
    if (escs.length) { safe('esc', escs.at(-1).fn); return true; }
    if (sheets.size) { closeSheets(); return true; }
    if (now.card?.leave) return false; // the shared keys send "leave"
    if (now.film?.goOn) { link.send('goOn'); return true; }
    openSheet('menu');
    return true;
  }
  // while the needle runs, and while an end card is on its way, every key and click is "go on" (3.4, 3.6). Before the
  // parts, or a number would be an answer; M and the F keys stay what they are
  const hurrying = () => !sheets.size && Boolean(now.roll || (now.over && now.card?.kind !== 'end'));
  keys.on(100, (cap, down, event) => {
    if (!down || !hurrying() || cap === 'mute' || /^F\d/.test(event?.code ?? '')) return false;
    if (!event?.repeat && !event?.click) link.send('goOn'); // a click has said it already, as it went down
    return true;
  });
  keys.on(-1, (cap, down, event) => {
    if (!down || event?.repeat) return false;
    if (cap === 'leave') return escape();
    if (cap === 'hide') { hidden = !hidden; hiddenAt = clock; return true; }
    if (SHEETS[cap]) { openSheet(SHEETS[cap]); return true; }
    if (now.film?.goOn && cap !== 'mute') { link.send('goOn'); return true; } // any key hurries a film
    if (cap === 'grab' && now.near && !now.can?.includes('grab')) { link.send('open'); return true; } // nothing to grab: E opens
    return false;
  });
  const hurry = () => { if (hurrying() || (now.film?.goOn && !sheets.size)) link.send('goOn'); };
  addEventListener('pointerdown', hurry);

  // ---- the corner: Esc and what it does now, "sound off", and [H] while the glass is hidden ----
  const corner = el('div', 'b-esc b-shade b-at b-off');
  layer.append(corner);
  let cornerKey = '', cornerSize = [0, 0], cornerSound = 0;
  function cornerWant() {
    const mine = words.of('kit'), bare = now.title || now.curtain || now.warning || now.failed;
    const note = soundNote && clock - soundNote.at < 2 ? soundNote : null;
    const label = escs.at(-1)?.label ?? (sheets.size ? mine.close : hurrying() ? mine.skip : now.card?.leave || (now.film?.goOn ? mine.skip : mine.menu)) ?? '';
    const sound = note ? (note.muted ? 'off-note' : 'on-note') : now.settings?.muted ? 'off' : '';
    const mode = hidden ? (clock - hiddenAt < 3 ? 'h' : '') : bare ? '' : 'esc';
    const key = [mode, label, sound, S.W, S.H].join('|');
    if (key !== cornerKey) {
      cornerKey = key;
      corner.replaceChildren();
      delete corner.dataset.press;
      if (mode === 'h') corner.append(kit.cap('hide', { size: 40 }));
      if (mode === 'esc') {
        const soundNode = sound && el('span', 'b-sound b-S', kit.icon(sound === 'on-note' ? 'speaker' : 'speakerOff'), sound.endsWith('note') ? mine[note.muted ? 'soundOff' : 'soundOn'] ?? '' : false);
        corner.append(...[soundNode, kit.cap('leave', { size: 40, width: 62 }), el('span', 'b-S', label)].filter(Boolean));
        corner.dataset.press = 'leave';
        cornerSound = soundNode ? soundNode.offsetWidth + S.px(14) : 0;
      }
      cornerSize = mode ? kit.measure(corner) : [0, 0];
    }
    if (!mode) return null;
    const w = mode === 'h' ? cornerSize[0] : Math.max(S.esc.w, cornerSize[0] - cornerSound) + cornerSound;
    return { id: 'frame:esc', side: 'end', foot: true, w, h: S.esc.h, strength: STRENGTH.numbers };
  }

  // ---- the answer pointed at ----
  // The row under the mouse, else the one that wears b-on (arrows, or marked from the start), is told as `point`, so that
  // the circle it would fill lights up and the game knows what is marked. Told when it changes, whoever drew the row
  let pointed = '';
  function tellPoint() {
    const row = now.card && !sheets.size ? layer.querySelector('[data-id]:hover') ?? layer.querySelector('[data-id].b-on') : null; // a sheet's rows are not the card's
    const id = row && !row.closest('.b-off') ? row.dataset.id : null, key = now.card ? `${now.card.id} ${id}` : '';
    if (key === pointed) return;
    pointed = key;
    if (now.card) link.send('point', { id });
  }

  // ---- each frame ----
  function frame(t, dt) {
    clock = t;
    if (!ready) return;
    const wants = [];
    for (const name of ORDER) {
      const p = parts.get(name);
      if (!p) continue;
      const list = safe(name, () => p.part.wants()) ?? [];
      p.before = p.ids;
      p.ids = list.map(w => w.id);
      if (!hidden || KEPT.has(name)) wants.push(...list);
    }
    const esc = cornerWant();
    if (esc) wants.push(esc);

    const points = {};
    const at = ref => { const key = refKey(ref); if (!(key in points)) points[key] = link.where(ref); return points[key]; };
    for (const w of wants) if (w.ref !== undefined) at(w.ref);
    const speakers = [...bubbles.refs(), now.card?.about].filter(Boolean);
    speakers.forEach(at);
    const seen = p => p && !p.out && p.ahead !== false;
    const you = at('you'), goal = at('goal');
    const clear = [ // nothing covers you, the face of who speaks, or the ring at the goal (rule 8)
      seen(you) && { x: you.x, y: you.y, r: Math.max(you.r ?? 0, 30 * S.u) },
      seen(goal) && goal.r > 0 && { x: goal.x, y: goal.y, r: goal.r },
      ...speakers.map(ref => { const p = at(ref); return seen(p) && { x: p.x, y: p.y, r: (p.r ?? 0) * .75 }; }),
    ].filter(Boolean);
    const boxes = place({ size: [S.W, S.H], dir, wants, points, clear, last, giant: now.settings?.world === 'isle' });
    last = boxes;

    for (const p of parts.values()) {
      const mine = {};
      for (const id of [...(p.before ?? []), ...p.ids]) mine[id] = boxes[id] ?? null;
      safe(p.name, () => p.part.put(mine));
    }
    kit.at(corner, boxes['frame:esc'] ?? null);
    tellPoint();

    // the names in the world step out from under these: only the nearest while you walk, none in a talk
    const under = Object.values(boxes).filter(Boolean).map(box => [...box].map(v => Math.round(v / 8) * 8));
    const names = glass.quiet ? 'none' : 'one', cover = JSON.stringify([under, names]);
    if (cover !== covered) { covered = cover; link.send('cover', { boxes: under, names }); }

    turns.frame(t);
    bubbles.frame(points);
    for (const p of parts.values()) safe(p.name, () => p.part.frame?.(t, dt));
  }

  function size(w, h) {
    S = sizes(w, h);
    dress(layer, S);
    last = {};
    cornerKey = '';
    bubbles.refresh();
    for (const p of parts.values()) safe(p.name, () => p.part.size?.());
  }
  const fontsCame = () => size(S.W, S.H);
  document.fonts.addEventListener?.('loadingdone', fontsCame);

  // ---- what is on the glass, as data (3.7) ----
  function probe() {
    const shown = node => node.getClientRects().length > 0 && (node.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true);
    const rect = node => { const r = node.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; };
    const all = selector => [...layer.querySelectorAll(selector)].filter(shown);
    const said = node => node.innerText.replace(/\s+/g, ' ').trim();
    const texts = [], walk = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const text = node.textContent.replace(/\s+/g, ' ').trim(), parent = node.parentElement;
      if (!text || !shown(parent)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const r = range.getBoundingClientRect();
      texts.push({ text, px: parseFloat(getComputedStyle(parent).fontSize), box: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] });
    }
    const walksAway = now.card?.leave && !hurrying() && !sheets.size && !escs.length; // else Esc does something else now
    const leave = walksAway && corner.dataset.press && shown(corner) ? { label: now.card.leave, box: rect(corner) } : null;
    const top = [...sheets].at(-1) ?? null;
    const out = {
      set: 'b', size: [S.W, S.H], sheet: top === 'island' ? 'map' : top,
      gold: all('[data-gold]').map(node => ({ text: said(node), intents: [...node.querySelectorAll('[data-cap]')].map(c => c.dataset.cap), box: rect(node) })),
      answers: all('[data-id]').map(node => ({ id: node.dataset.id, key: node.dataset.key ?? '', label: said(node.querySelector('.b-answer__label') ?? node), open: node.dataset.open !== 'false', box: rect(node) })),
      leave, bubbles: bubbles.probe(), numbers: {}, traits: null, map: null, sign: null, locks: [],
      caps: all('[data-cap]').map(node => ({ intent: node.dataset.cap, state: node.dataset.state ?? 'plain', box: rect(node) })),
      texts, moving: turns.moving(),
    };
    for (const p of parts.values()) {
      for (const [key, value] of Object.entries(safe(p.name, () => p.part.probe()) ?? {})) {
        if (Array.isArray(out[key]) && Array.isArray(value)) {
          const have = new Set(out[key].map(x => JSON.stringify(x)));
          out[key].push(...value.filter(x => !have.has(JSON.stringify(x))));
        } else if (key === 'numbers') Object.assign(out.numbers, value);
        else if (value !== null && value !== undefined) out[key] = value;
      }
    }
    return out;
  }

  // the parts of the first minutes, and then: here we are
  const set = {
    ready: Promise.all([css.loaded, words.load('kit'), dir === 'rtl' ? hebrewFonts() : null])
      .then(() => Promise.all(Object.keys(WITH).map(need)))
      .then(() => document.fonts.ready)
      .then(() => {
        if (dead) return;
        size(S.W, S.H);
        ready = true;
        link.send('hello', { set: 'b', api: 1, teach: true, hear: ['yesterday', 'intro'] });
      }),
    frame,
    size,
    probe,
    end() {
      dead = true;
      keys.off();
      removeEventListener('pointerdown', hurry);
      document.fonts.removeEventListener?.('loadingdone', fontsCame);
      for (const p of parts.values()) { safe(p.name, () => p.part.end()); p.taken.forEach(off => off()); }
      for (const name of [...sheets]) glass.sheet(name, false); // the game goes on when a sheet goes with the set
      offs.forEach(off => off());
      bubbles.end();
      layer.remove();
      css.node.remove();
    },
  };
  return set;
}
