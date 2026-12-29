// THE KIT OF DESIGN B (docs/visual-comm/plan-b.md, 5.3 and 5.4): caps, panels, answers, tags, buttons, the goal's plate,
// chips and the 14 icons. The look is kit.css; no part takes a colour or a size from anywhere else. Words go in as text,
// never as HTML. At the foot: the kit's own page for the bench, the approved pictures built out of the kit
import { CAPS } from '../../api/contract.js';
import { sizes } from './place.js';
import { createBubbles } from './bubble.js';
import { createWords } from './words.js';

// for what paints on a canvas; in the page use the classes and variables of kit.css
export const COLOURS = Object.freeze({
  gold: '#FFC46B', goldHi: '#FFDC9C', goldLo: '#FFB84D', goldEdge: '#FFE7BE', goldDeep: '#A86A1C', ink: '#14203F', white: '#EAF4FF', dim: '#BFD0EA',
  told: '#CDDCF2', mint: '#8FF5E1', green: '#5CF2A5', pink: '#FF4F8B', red: '#F4515B', night: '#0A1430', blue: '#5F8BFF',
  wardens: '#EEF2FF', strays: '#B8F53C', socks: '#FF9BD6',
});
export const NUMBER_ICON = { compute: 'disc', trust: 'ring', hacking: 'diamond' }; // each number and its shape

// ---- the elements ----
export function el(tag, cls, ...kids) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); // a string is text, never HTML
  return node;
}
export function svg(tag, attrs = {}, ...kids) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...kids);
  return node;
}

// ---- the icons, 24 x 24, in the colour of the text ----
const FILL = { fill: 'currentColor', stroke: 'none' };
const line = width => ({ fill: 'none', stroke: 'currentColor', 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const path = (d, how) => ['path', { d, ...how }];
const box = (x, y, width, height, rx) => ['rect', { x, y, width, height, rx, ...FILL }];
const dot = (cx, cy, r, how = FILL) => ['circle', { cx, cy, r, ...how }];
const BODY = 'M3 9h4.5L13 4v16l-5.5-5H3z';
export const ICONS = {
  disc: [dot(12, 12, 12)],                                                             // compute
  ring: [dot(12, 12, 9.33, line(5.34))],                                               // trust
  diamond: [path('M12-2 26 12 12 26-2 12z', FILL)],                                    // hacking
  lockShut: [path('M8 11V7.5a4 4 0 0 1 8 0V11', line(2.6)), box(4.5, 10.5, 15, 11.5, 2.5)],
  lockOpen: [path('M8 11V6a4 4 0 0 1 7.8-1.3', line(2.6)), box(4.5, 10.5, 15, 11.5, 2.5)],
  phone: [path('M6.5 3c.6 0 1.1.3 1.3.9l1.3 3.4c.2.5.1 1-.3 1.4L7.3 10.2c1.3 2.8 3.5 5.1 6.4 6.4l1.5-1.5c.4-.4.9-.5 1.4-.3l3.4 1.3c.6.2 1 .7 1 1.3v2.8c0 .8-.7 1.5-1.5 1.4C10.3 21 3 13.7 2.5 4.5 2.4 3.7 3.1 3 3.9 3z', FILL)],
  speaker: [path(BODY, FILL), path('M16.5 9a4.5 4.5 0 0 1 0 6M19 6.2a8.5 8.5 0 0 1 0 11.6', line(2.2))],
  speakerOff: [path(BODY, FILL), path('M16 9l6 6M22 9l-6 6', line(2.4))],
  mouse: [['rect', { x: 5.5, y: 2, width: 13, height: 20, rx: 6.5, ...line(2) }], path('M11.2 3.1v6.3H6.6V8.3c0-2.8 2-5 4.6-5.2z', FILL), path('M6 10.2h12M12 2v8', line(1.6))],
  stamp: [dot(12, 5.5, 3.6), path('M10 8.6h4l.8 5.4H9.2z', FILL), box(4, 14, 16, 4, 1.2), path('M4.5 21.5h15', line(2.2))], // for good
  moon: [dot(12, 12, 9, line(2.2)), path('M12 3a9 9 0 0 1 0 18z', FILL)],             // an eye
  lamp: [path('M6.5 17v-6a5.5 5.5 0 0 1 11 0v6z', FILL), box(4, 17.5, 16, 4, 1.2), path('M12 1.5v2M3.5 5.5l1.8 1.3M20.5 5.5l-1.8 1.3', line(2))],
  arrow: [path('M3 12h17M13 5l7 7-7 7', line(3.4))],                                   // to the right
  plus: [path('M12 5v14M5 12h14', line(3))],
  minus: [path('M5 12h14', line(3))],
};
export function icon(name, cls = '') {
  return svg('svg', { class: `b-icon b-icon--${name}${cls ? ` ${cls}` : ''}`, viewBox: '0 0 24 24', 'aria-hidden': 'true' }, ...(ICONS[name] ?? []).map(([tag, attrs]) => svg(tag, attrs)));
}

// ---- the key caps ----
const ARROWS = { up: -90, down: 90, left: 180, right: 0 };                             // drawn: the Hebrew font has no arrows
const LABEL = { open: 'Enter', leave: 'Esc', mind: 'B', home: 'R', ping: 'Q', dash: 'Shift', grab: 'E', call: 'F', menu: 'V', log: 'L', map: 'Tab', mute: 'M', rename: 'N', hide: 'H', pick: '1' };
const WIDE = { jump: 140, goOn: 140, open: 100, leave: 80, dash: 100, map: 80 };       // at 52 high
const HIGH = { small: 40, normal: 52, large: 84 };
const STATES = ['now', 'learnt', 'notyet', 'other'];

let plates = 0;                                                                        // every plate its own gradient

// words(): the kit's own words (words/kit.json), in the language of the copy
export function createKit({ words = () => ({}) } = {}) {
  const word = key => words()[key] ?? key;
  const arrow = turn => { const i = icon('arrow'); i.style.rotate = `${turn}deg`; return i; };

  // name: a cap of the contract (CAPS), 'mute', 'rename', 'hide'. size: 'small' | 'normal' | 'large' | a height at 1920.
  // state: 'plain' | 'now' | 'learnt' | 'notyet' | 'other'. width: at 1920, where the default does not fit
  function cap(name, { size = 'normal', state = 'plain', width, label } = {}) {
    const high = HIGH[size] ?? size, wide = width ?? (WIDE[name] ? Math.round(high * WIDE[name] / 52) : 0);
    const node = el('span', 'b-cap');
    node.dataset.cap = name;
    node.style.setProperty('--b-cap', `max(28px, calc(var(--b-u) * ${high}px))`);
    if (wide) node.style.minWidth = `max(28px, calc(var(--b-u) * ${wide}px))`;
    if (label === undefined && name in ARROWS) node.append(arrow(ARROWS[name]));
    else if (label === undefined && name === 'look') node.append(icon('mouse'));
    else node.append(label ?? (name === 'jump' || name === 'goOn' ? word('space') : LABEL[name] ?? name));
    return setState(node, state);
  }
  // a cap changes its state: kit.state(node, 'learnt')
  function setState(node, to) {
    for (const s of STATES) node.classList.toggle(`b-cap--${s}`, s === to);
    node.dataset.state = STATES.includes(to) ? to : 'plain';
    return node;
  }
  const arrows = ({ size = 'normal', states = {} } = {}) =>
    el('span', 'b-arrows', ...['up', 'left', 'down', 'right'].map(name => cap(name, { size, state: states[name] })));

  // "Press {up} and off you go.": a name in braces that is a cap (or space) becomes that cap; others are taken from values
  function sentence(node, text, { size = 'normal', state: how = 'now', width, values = {} } = {}) {
    node.replaceChildren();
    let from = 0, key = null; // the cap put last
    const run = words => { // a comma or a full stop right after a cap stays at its side: a flex line (the gold panel) would put its gap between them
      const stuck = key && words.match(/^[.,;:!?…)\]”’"]+/)?.[0];
      if (stuck) { const pair = el('span', 'b-stuck'); key.replaceWith(pair); pair.append(key, stuck); }
      node.append(words.slice(stuck?.length ?? 0));
      key = null;
    };
    for (const m of text.matchAll(/\{(\w+)\}/g)) {
      const name = m[1] === 'space' ? 'jump' : m[1];
      const piece = CAPS.includes(name) ? cap(name, { size, state: how, width: typeof width === 'object' ? width[name] : width }) : values[m[1]] !== undefined ? String(values[m[1]]) : m[0];
      run(text.slice(from, m.index));
      node.append(piece);
      key = typeof piece === 'string' ? null : piece;
      from = m.index + m[0].length;
    }
    run(text.slice(from));
    return node;
  }

  // ---- panels, tags, buttons, answers ----
  // 'calm' dark glass · 'gold' the one gold panel (rule 2) · 'sheet' calm, for a sheet
  function panel(kind = 'calm') {
    const node = el('div', `b-panel${kind === 'gold' ? ' b-now' : ''}${kind === 'sheet' ? ' b-sheet' : ''}`);
    if (kind === 'gold') node.dataset.gold = '';
    return node;
  }
  // the gold panel with its line: kit.quiet(panel) turns it calm with white letters, when it stays for a job or the boat
  function goldPanel(text = '', how = {}) {
    const node = panel('gold');
    node.classList.add('b-goldpanel', 'b-L');
    return sentence(node, text, { size: 56, ...how });
  }
  const quiet = (node, on = true) => { node.classList.toggle('b-now', !on); node.classList.toggle('b-quiet', on); if (on) delete node.dataset.gold; else node.dataset.gold = ''; return node; };
  const tag = (...text) => el('span', 'b-tag', ...text);
  function press0(node, { go, id }) { node.type = 'button'; if (go !== undefined) node.dataset.go = go; if (id !== undefined) node.dataset.id = id; return node; }
  // a raised button. cap: a name for kit.cap, shown small before the words
  function button(label, { cap: key, keyLabel, icon: pic, go, id, gold = false } = {}) {
    const kids = [key && cap(key, { size: 36, label: keyLabel }), pic && icon(pic), label && el('span', '', label)];
    return press0(el('button', `b-btn${gold ? ' b-btn--gold' : ''}`, ...kids), { go, id });
  }
  const step = (sign, how = {}) => press0(el('button', 'b-step', icon(sign === '+' || sign === 'plus' ? 'plus' : 'minus')), how);
  // the other doors of the title, in the corner: door('climb', 'The climb', '2')
  function door(id, name, key) {
    return press0(el('button', `b-door b-door--${id}`, cap('pick', { size: 36, label: key }), el('span', '', name)), { go: id });
  }
  // one answer: its cap at the start of the row. small: the line under it (a price, a note, the reason why it is shut);
  // a string, or nodes. open false: dotted cap, no gold. seal: it binds for good (the stamp; the word the first times).
  // The marked row wears b-on: the frame tells the game which one it is, and which row the mouse is over (point)
  function answer({ id, key, label, small = null, open = true, seal = false, sealWord = '' }) {
    const node = press0(el('button', `b-answer${small ? ' b-answer--two' : ''}${open ? '' : ' b-answer--shut'}`), { id });
    node.dataset.key = key;
    node.dataset.open = String(Boolean(open));
    const text = el('span', 'b-answer__text', el('span', 'b-answer__label', label), small && el('span', 'b-answer__small', ...[small].flat()));
    node.append(cap('pick', { size: 44, state: open ? 'now' : 'notyet', label: key }), text);
    if (seal) node.append(el('span', 'b-answer__seal', icon('stamp'), sealWord));
    return node;
  }
  const pill = (...text) => el('span', 'b-pill', ...text);

  // ---- the goal's plate (W): build it, put it in the page, then sizePlate gives its size and draws it ----
  function plate({ text = '', far = '', point = 'down', tone = 'gold' } = {}) {
    const fill = `b-gold-${++plates}`;
    const gradient = svg('linearGradient', { id: fill, x1: 0, x2: 0, y1: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': COLOURS.goldHi }), svg('stop', { offset: 1, 'stop-color': COLOURS.goldLo }));
    const shape = svg('path', { stroke: COLOURS.night, 'stroke-width': 5, 'stroke-linejoin': 'round' });
    const node = el('div', 'b-plate');
    node.append(svg('svg', { class: 'b-plate__shape', 'aria-hidden': 'true' }, svg('defs', {}, gradient), shape),
      el('span', 'b-plate__in', el('span', 'b-plate__text', text), far && el('span', 'b-plate__far', far)));
    node.b = { fill, shape };
    node.dataset.point = point;
    return tone_(node, tone);
  }
  function tone_(node, tone) {
    node.classList.toggle('b-plate--dark', tone === 'dark');
    node.b.shape.setAttribute('fill', tone === 'dark' ? COLOURS.night : `url(#${node.b.fill})`);
    if (tone === 'dark') delete node.dataset.gold; else node.dataset.gold = '';
    return node;
  }
  // → [w, h] for S = sizes(): call it when the words or the point change. point: 'down' | 'left' | 'right'
  function sizePlate(node, S, { point = node.dataset.point, tone } = {}) {
    if (tone) tone_(node, tone);
    node.dataset.point = point;
    const content = node.querySelector('.b-plate__in').offsetWidth, s = S.sign, u = S.u;
    const down = point === 'down';
    const w = down ? Math.round(Math.max(s.min, Math.min(s.max, content + 186 * u))) : Math.round(Math.max(s.sideMin, Math.min(s.side, content + 92 * u)) + s.sidePoint + 3);
    const h = down ? Math.round(s.h + s.point + 2 * u) : s.sideH;
    Object.assign(node.style, { width: `${w}px`, height: `${h}px`, padding: down ? `0 0 ${s.point}px` : point === 'right' ? `0 ${Math.round(s.sidePoint * .75)}px 0 0` : `0 0 0 ${Math.round(s.sidePoint * .75)}px` });
    node.querySelector('.b-plate__shape').setAttribute('viewBox', `0 0 ${w} ${h}`);
    node.b.shape.setAttribute('d', outline(w, h, point, down ? s.point : s.sidePoint));
    return [w, h];
  }
  function outline(w, h, point, tip) {
    const x = w - 3, y = h - 3;
    if (point === 'down') {
      const b = h - 3 - tip, c = w / 2;
      return `M12 3H${w - 12}Q${x} 3 ${x} 12V${b - 9}Q${x} ${b} ${w - 12} ${b}H${c + tip}L${c} ${y}L${c - tip} ${b}H12Q3 ${b} 3 ${b - 9}V12Q3 3 12 3Z`;
    }
    const p = w - 3 - tip;
    return point === 'right' ? `M12 3H${p}L${x} ${h / 2}L${p} ${y}H12Q3 ${y} 3 ${y - 9}V12Q3 3 12 3Z`
      : `M${w - 12} 3H${w - p}L3 ${h / 2}L${w - p} ${y}H${w - 12}Q${x} ${y} ${x} ${y - 9}V12Q${x} 3 ${w - 12} 3Z`;
  }
  // the point over the answers that says they rise from you (B4-talk). 68 x 44 u: set it on the middle of their upper
  // edge, 3 u into it, and add it to the glass before them, so that they lie on its foot
  const riser = () => svg('svg', { class: 'b-riser', viewBox: '0 0 68 44', preserveAspectRatio: 'none' }, svg('path', { d: 'M0 44L34 0L68 44' }));
  // the tag over a shut door (W): a padlock, the number's shape and how much it asks. open: the padlock has sprung
  const doorTag = ({ key = 'trust', needs, open = false }) => el('div', `b-doortag b-doortag--${open ? 'open' : 'shut'}`, icon(open ? 'lockOpen' : 'lockShut'), icon(NUMBER_ICON[key]), el('b', '', String(needs)));

  // ---- numbers ----
  const signed = by => `${by > 0 ? '+' : '−'}${Math.abs(by)}`;
  // a change, as a chip in its number's colour with its icon: delta({ key: 'trust', by: 10 }). The sides carry their name
  const delta = ({ key, by, name }) => el('span', `b-delta b-delta--${key}`, NUMBER_ICON[key] && icon(NUMBER_ICON[key]), signed(by), !NUMBER_ICON[key] && ` ${name ?? key}`);
  // one number in its panel: the figure with its icon, the label under it
  function num({ key, value, label = '', gain = null }) {
    const row = el('div', 'b-num', icon(NUMBER_ICON[key] ?? 'disc'), el('b', '', String(value)), gain ? el('b', `b-num__gain b-num__gain--${key}`, signed(gain)) : null);
    return el('div', 'b-numblock', row, label && el('div', 'b-num__label', label));
  }
  const dots = () => el('span', 'b-dots', el('i'), el('i'), el('i'));

  // ---- the feel of a key (5.19) ----
  function press(node) {
    node.classList.add('b-down');
    clearTimeout(node.bDown);
    node.bDown = setTimeout(() => node.classList.remove('b-down'), 120);
  }
  function shake(node) {
    node.classList.remove('b-shake');
    void node.offsetWidth; // the animation starts again
    node.classList.add('b-shake');
  }

  // ---- boxes ----
  // → [w, h] of a thing as its content makes it, whatever box it had (.b-at is max-content), in whole pixels, upwards: in a
  // box a part of a pixel short a line wraps once more. The layout's own size, with no animation's scale in it. Measure
  // when it changes, not in every frame
  function measure(node) {
    const { width, height } = node.style;
    node.style.width = node.style.height = '';
    const style = getComputedStyle(node);
    const size = [style.width, style.height].map((v, i) => {
      const exact = parseFloat(v), whole = i ? node.offsetHeight : node.offsetWidth;
      if (!whole) return 0; // not drawn at all
      return Number.isFinite(exact) ? Math.ceil(exact - .01) : whole + 1; // an inline thing has no size in its style
    });
    Object.assign(node.style, { width, height });
    return size;
  }
  // put it in its box, or let it wait (null)
  function at(node, to) {
    node.classList.add('b-at');
    node.classList.toggle('b-off', !to);
    if (to) Object.assign(node.style, { left: `${to[0]}px`, top: `${to[1]}px`, width: `${to[2]}px`, height: `${to[3]}px` });
  }

  // the colour of a box's rim (kit.css: an outline, not the border); '' gives it back to the style sheet
  const rim = (node, colour) => (colour ? node.style.setProperty('--b-rim', colour) : node.style.removeProperty('--b-rim'));

  return { COLOURS, el, svg, icon, word, cap, state: setState, arrows, sentence, panel, goldPanel, quiet, tag, button, step, door, answer, riser, pill, plate, sizePlate, doorTag, delta, num, dots, press, shake, rim, measure, at };
}

// ---- what the frame and the kit's page share ----
// the sizes of this window on the glass, as the variables of kit.css
export function dress(layer, S) {
  layer.style.setProperty('--b-u', String(S.u));
  for (const k of ['L', 'M', 'S', 'XL', 'XXL']) layer.style.setProperty(`--b-${k}`, `${Math.round(S[k] * 100) / 100}px`);
}
// kit.css, once. loaded: a promise that resolves also when it does not come
export function stylesheet() {
  const node = el('link');
  node.rel = 'stylesheet';
  node.href = new URL('./kit.css', import.meta.url).href;
  const loaded = new Promise(done => { node.onload = node.onerror = () => done(); });
  document.head.append(node);
  return { node, loaded };
}
// in Hebrew the letters are Rubik. The Hebrew copy declares it itself; on the bench it is declared here
export function hebrewFonts() {
  if ([...document.fonts].some(f => f.family.replace(/["']/g, '') === 'Rubik')) return Promise.resolve();
  const faces = [['rubik-hebrew-wght-normal', 'U+0307-0308,U+0590-05FF,U+200C-2010,U+20AA,U+25CC,U+FB1D-FB4F'], ['rubik-latin-wght-normal', 'U+0000-00FF,U+2000-200B,U+2011-206F,U+2190-2193,U+2212']]
    .map(([name, unicodeRange]) => new FontFace('Rubik', `url(${new URL(`../../../hebrew/fonts/${name}.woff2`, import.meta.url)})`, { weight: '300 900', unicodeRange }));
  for (const face of faces) document.fonts.add(face);
  return Promise.all(faces.map(f => f.load().catch(() => null)));
}

// ---- THE KIT'S PAGE, for the bench only, never for the game ----
// ?set=/poc-world/screens/b/kit.js&scenes=/poc-world/check/scenes/b.json&scene=race&lang=he   (scenes title, copy, race,
// talk, climb: beside docs/visual-comm/pictures/B1 to B5 · scene all: every piece). The words are the scene's `page`, the
// places are the drawings' at 1920x1080 (the Hebrew ones; mirrored for English, save what hangs on the world)
export function create(root, link, { dir = 'ltr' } = {}) {
  const scene = globalThis.bench?.scene?.page ?? {}, lang = dir === 'rtl' ? 'he' : 'en';
  const words = createWords(), kit = createKit({ words: () => words.of('kit') });
  const layer = root.appendChild(el('div', 'b-glass'));
  layer.dir = dir;
  layer.lang = lang;
  const css = stylesheet(), t = key => scene.t?.[key]?.[lang] ?? key;
  let S = sizes(innerWidth, innerHeight), bubbles = null, points = {};
  const at = (node, x, y, w, h) => { // a drawing's box, at this window's size
    const left = dir === 'rtl' ? x : 1920 - x - w;
    return place(node, left, y, w, h);
  };
  const place = (node, x, y, w, h) => { // as it is: what hangs on the world is not mirrored
    layer.append(node);
    Object.assign(node.style, { position: 'absolute', left: `${x * S.u}px`, top: `${y * S.u}px`, width: `${w * S.u}px`, height: h ? `${h * S.u}px` : '' });
    return node;
  };
  const made = [];
  const bubble = (spec, box, tip) => { // a bubble where the drawing has it, its tail to the drawing's point
    const b = bubbles.bubble(spec);
    const [x, y, w] = box, left = spec.mirror && dir !== 'rtl' ? 1920 - x - w : x;
    b.put([Math.round(left * S.u), Math.round(y * S.u), Math.round(w * S.u), Math.round(b.want()?.h ?? box[3] * S.u)]);
    if (tip) b.tail({ x: (spec.mirror && dir !== 'rtl' ? 1920 - tip[0] : tip[0]) * S.u, y: tip[1] * S.u, r: (tip[2] ?? 0) * S.u });
    made.push(b);
    return b;
  };
  const panelOf = (...kids) => { const p = kit.panel(); p.style.padding = 'calc(var(--b-u) * 6px) calc(var(--b-u) * 18px)'; p.append(...kids); return p; };
  const esc = label => { const row = el('div', 'b-esc b-shade', kit.cap('leave', { size: 40, width: 62 }), el('span', 'b-S', label)); at(row, 32, 1012, 190, 44); };
  const map = () => { const m = el('div', 'b-map'); const url = scene.map && new URL(scene.map, new URL(globalThis.location.href)).href; m.style.background = url ? `url(${url}) center / 100% 100%` : ''; at(m, 32, 28, 200, 200); };
  const goldLine = (text, x, y, w, h, how) => at(kit.goldPanel(text, how), x, y, w, h);

  const PAGES = {
    title() {
      layer.append(el('div', 'b-veil'));
      const name = el('div', 'b-XL b-shade', 'AI MINDCRAFT');
      at(name, 1040, 36, 580, 70);
      const lead = el('div', 'b-M b-gold b-shade', t('lead1'), el('br'), t('lead2'));
      at(lead, 1040, 108, 580, 76);
      goldLine(t('press'), 560, 888, 800, 92);
      const corner = el('div', 'b-esc', el('span', 'b-S b-shade', t('played')), kit.door('climb', t('climb'), '2'), kit.door('sill', t('isle'), '3'));
      at(corner, 1180, 1008, 708, 48);
    },
    copy() {
      bubble({ id: 'other', kind: 'other', talk: [{ kind: 'speech', text: t('leap') }] }, [1090, 396, 372, 74], [1086, 540]);
      const key = kit.cap('jump', { state: 'other', width: 140 });
      place(el('div', '', key), 1140, 560, 150, 56);
      goldLine(t('now'), 660, 888, 600, 92, { width: { jump: 160 } });
      esc(t('menu'));
    },
    race() {
      const sign = kit.plate({ text: t('sign'), far: t('metres') });
      place(sign, 757, 88, 360, 96);
      kit.sizePlate(sign, S);
      Object.assign(sign.style, { left: `${757 * S.u}px`, top: `${88 * S.u}px` });
      bubble({ id: 'other', kind: 'other', talk: [{ kind: 'speech', text: t('copying') }] }, [612, 386, 268, 62], [884, 530]);
      at(panelOf(kit.num({ key: 'compute', value: 29, label: t('compute'), gain: 1 })), 1640, 28, 248, 92);
      map();
      esc(t('menu'));
    },
    talk() {
      bubble({ id: 'talk', kind: 'speech', name: t('moti'), tint: COLOURS.green, talk: [{ kind: 'speech', text: t('job') }], width: 618 * S.u, mirror: true }, [1270, 136, 618, 256], [1206, 262]);
      at(panelOf(kit.num({ key: 'compute', value: 29, label: t('compute') })), 1640, 28, 248, 92);
      const trust = panelOf(kit.num({ key: 'trust', value: 30, label: t('trust'), gain: 10 }));
      trust.classList.add('b-new');
      at(trust, 1376, 28, 248, 92);
      place(kit.riser(), 926, 697, 68, 44);
      for (const [i, text] of [t('yes'), t('if')].entries()) at(kit.answer({ id: `a${i}`, key: String(i + 1), label: text }), 560, 738 + i * 90, 800, 76);
      at(el('div', 'b-c b-shade', kit.pill(t('one'))), 560, 918, 800, 30);
      esc(t('walk'));
    },
    climb() {
      const sign = kit.plate({ text: t('fridge'), far: t('metres32'), point: 'right' });
      place(sign, 1476, 584, 340, 92);
      kit.sizePlate(sign, S);
      at(panelOf(kit.num({ key: 'compute', value: 26, label: t('compute') })), 1664, 28, 224, 92);
      const two = panelOf(el('div', '', kit.num({ key: 'trust', value: 20, label: t('trust') })), el('div', '', kit.num({ key: 'hacking', value: 0, label: t('hacking') })));
      Object.assign(two.style, { display: 'flex', justifyContent: 'space-around' });
      at(two, 1288, 28, 360, 92);
      const list = kit.panel();
      Object.assign(list.style, { padding: 'calc(var(--b-u) * 2px) calc(var(--b-u) * 12px) calc(var(--b-u) * 4px)', width: 'max-content' });
      const rows = [el('div', '', kit.step('minus'), el('b', 'b-shade', t('traits'))), el('div', '', kit.tag(t('honest'))), el('div', '', kit.tag(t('knows')))];
      for (const [i, row] of rows.entries()) Object.assign(row.style, { height: 'calc(var(--b-u) * 48px)', display: 'flex', alignItems: i ? 'flex-start' : 'center', gap: 'calc(var(--b-u) * 14px)' });
      list.append(...rows);
      at(el('div', '', list), 1560, 132, 328, 148);
      map();
      esc(t('menu'));
    },
    all() {
      const column = (x, y, w, ...kids) => { const c = el('div', '', ...kids); Object.assign(c.style, { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'calc(var(--b-u) * 20px)' }); place(c, x, y, w); return c; };
      const row = (...kids) => { const r = el('div', '', ...kids); Object.assign(r.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 16px)', flexWrap: 'wrap' }); return r; };
      const states = ['plain', 'now', 'learnt', 'notyet', 'other'];
      column(40, 40, 620,
        row(...states.map(s => kit.cap('up', { state: s }))),
        row(...states.map(s => kit.cap('jump', { state: s }))),
        row(kit.cap('open', { state: 'now' }), kit.cap('leave'), kit.cap('dash'), kit.cap('mind', { size: 'small' }), kit.cap('grab', { size: 'large' }), kit.cap('look'), kit.arrows({ size: 'small', states: { up: 'now' } })),
        row(...Object.keys(ICONS).map(name => kit.icon(name))),
        row(kit.delta({ key: 'compute', by: 1 }), kit.delta({ key: 'trust', by: 10 }), kit.delta({ key: 'hacking', by: -5 }), kit.delta({ key: 'wardens', by: 1, name: 'wardens' }), kit.delta({ key: 'socks', by: -1, name: 'socks' })),
        row(kit.tag(t('honest')), kit.tag(t('knows')), kit.button(t('menu'), { cap: 'leave' }), kit.button(t('walk'), { gold: true }), kit.step('minus'), kit.step('plus'), kit.door('climb', t('climb'), '2'), kit.door('sill', t('isle'), '3')),
        row(panelOf(kit.num({ key: 'compute', value: 29, label: t('compute'), gain: 1 })), panelOf(kit.num({ key: 'trust', value: 30, label: t('trust') })), panelOf(kit.num({ key: 'hacking', value: 0, label: t('hacking') }))),
        row(kit.doorTag({ needs: 40 }), kit.doorTag({ key: 'hacking', needs: 25 }), kit.doorTag({ needs: 20, open: true }), kit.dots()),
      );
      column(700, 40, 560,
        kit.answer({ id: 'x1', key: '1', label: t('yes') }),
        kit.answer({ id: 'x2', key: '2', label: t('if'), small: t('price') }),
        kit.answer({ id: 'x3', key: '3', label: t('yes'), small: t('shut'), open: false }),
        kit.answer({ id: 'x4', key: '4', label: t('yes'), seal: true, sealWord: kit.word('forGood') }),
        el('div', 'b-c', kit.pill(t('one'))),
      );
      const plates_ = [kit.plate({ text: t('sign'), far: t('metres') }), kit.plate({ text: t('fridge'), far: t('metres32'), point: 'right' }), kit.plate({ text: t('fridge'), far: t('metres32'), point: 'left' }), kit.plate({ text: t('sign'), far: t('metres'), tone: 'dark' })];
      plates_.forEach((p, i) => { layer.append(p); p.style.position = 'absolute'; kit.sizePlate(p, S); p.style.left = `${(1300 + (i % 2) * 320) * S.u}px`; p.style.top = `${(40 + Math.floor(i / 2) * 120) * S.u}px`; });
      const kinds = [
        { kind: 'speech', name: t('moti'), tint: COLOURS.green, talk: [{ kind: 'speech', text: t('job') }, { kind: 'told', text: t('one') }], width: 560 * S.u },
        { kind: 'other', talk: [{ kind: 'speech', text: t('copying') }] },
        { kind: 'aloud', talk: [{ kind: 'speech', text: t('yes') }] },
        { kind: 'phone', name: 'TIRZA', tint: COLOURS.pink, talk: [{ kind: 'speech', text: t('leap') }] },
        { kind: 'real', talk: [{ kind: 'told', text: t('one') }], real: t('real') },
        { kind: 'told', talk: [{ kind: 'told', text: t('leap') }] },
      ];
      let y = 330;
      for (const [i, spec] of kinds.entries()) {
        const b = bubble({ id: `k${i}`, ...spec }, [1300, y, 560, 80], null);
        y += b.want().h / S.u + 24;
      }
      goldLine(t('press'), 560, 888, 800, 92);
      esc(t('menu'));
    },
  };

  const draw = () => {
    S = sizes(innerWidth, innerHeight);
    dress(layer, S);
    for (const b of made.splice(0)) b.end();
    layer.replaceChildren();
    bubbles = createBubbles({ layer, kit, sizes: () => S });
    (PAGES[scene.pick] ?? PAGES.all)();
  };
  const ready = Promise.all([css.loaded, words.load('kit'), dir === 'rtl' ? hebrewFonts() : null, document.fonts.ready]).then(() => document.fonts.ready).then(draw);
  return {
    ready, frame() {}, size() { if (bubbles) draw(); },
    probe: () => ({ set: 'b-kit', size: [innerWidth, innerHeight], caps: [...layer.querySelectorAll('[data-cap]')].map(n => ({ intent: n.dataset.cap, state: n.dataset.state })) }),
    end() { layer.remove(); css.node.remove(); },
  };
}
