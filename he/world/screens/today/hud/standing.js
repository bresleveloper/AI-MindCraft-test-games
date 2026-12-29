// Over the picture: 'standing' (architecture.md, section 5): the triangle. Three marks, a red arrow from each to the one
// it hates, and under each a bar from the middle: left bad, right good. A change moves the bars one after the other.
// model: null (not before the first angry call), or { wardens, strays, socks } from -5 to 5. From
// game/hud/standing.js. SCREEN's file, with standing.css.
import { el, sheet, you } from './frame.js';
import { words } from './words.js';

const AT = { wardens: [110, 26], strays: [40, 112], socks: [180, 112] }; // where each mark stands, in the drawing
// the three arrows, bowed outwards: from, by way of, to. In the order of who hates whom
const BOWS = {
  'wardens strays': [[88, 30], [50, 52], [44, 92]],
  'strays socks': [[60, 110], [110, 94], [160, 110]],
  'socks wardens': [[176, 92], [170, 52], [132, 30]],
};
const MARKS = {
  wardens: '<rect x="-15" y="-15" width="30" height="30" rx="4"/><path class="eye" d="M-10 0Q0 -10 10 0Q0 10 -10 0Z"/><circle class="pupil" r="3.4"/>',
  strays: '<path d="M0 -18L18 13H-18Z"/><rect class="lock" x="-6" y="-1" width="12" height="10" rx="1.5"/><path class="hoop" d="M-3.8 -1V-5A3.8 3.8 0 0 1 3.8 -5V-3.6"/>',
  socks: '<circle r="16"/><circle class="dot" cx="-5.5" cy="-4" r="2.2"/><circle class="dot" cx="5.5" cy="-4" r="2.2"/><path class="smile" d="M-8 3Q0 12 8 3"/>',
};
function arrow([a, c, b]) {
  const dx = b[0] - c[0], dy = b[1] - c[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
  const wing = side => [b[0] - ux * 8 - uy * 5 * side, b[1] - uy * 8 + ux * 5 * side].map(v => v.toFixed(1));
  return `<g class="hate"><path d="M${a}Q${c} ${b}"/><path class="tip" d="M${b}L${wing(1)}L${wing(-1)}Z"/></g>`;
}
function side(id) {
  const [x, y] = AT[id];
  return `<g class="faction ${id}" data-faction="${id}">
    <g class="mark" transform="translate(${x} ${y})"><g class="pop">${MARKS[id]}</g></g>
    <text class="name" x="${x}" y="${y + 29}"></text>
    <rect class="track" x="${x - 26}" y="${y + 34}" width="52" height="7" rx="2"/>
    <rect class="fill" x="${x}" y="${y + 34}" width="26" height="7" style="transform-origin:${x}px ${y + 34}px;transform:scaleX(0)"/>
    <path class="middle" d="M${x} ${y + 32}v11"/>
    <text class="score" x="${x}" y="${y + 56}"></text>
  </g>`;
}

export function create(root, data) { // → { set(model), update(dt) }
  sheet('standing');
  const say = words(data), ids = Object.keys(AT);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const hates = ids.map(id => `${id} ${say.factions[id].hates}`).map(pair => (BOWS[pair] ? pair : null)).filter(Boolean);
  const bows = hates.length === 3 ? hates : Object.keys(BOWS);
  const drawing = el('div', 'drawing');
  drawing.innerHTML = `<svg viewBox="0 0 220 174" role="img">${bows.map(pair => arrow(BOWS[pair])).join('')}${ids.map(side).join('')}</svg>`;
  const svg = drawing.firstElementChild;
  svg.setAttribute('aria-label', say.sides);
  for (const id of ids) svg.querySelector(`[data-faction="${id}"] .name`).textContent = say.factions[id].name;
  const box = el('div', 'sides', el('b', 'title', say.sides), drawing, el('small', '', say.sidesKey));
  box.hidden = true;
  you(root).append(box);

  const shown = {};
  let timers = [];
  function paint(id, v) {
    const group = svg.querySelector(`[data-faction="${id}"]`);
    const word = v >= 2 ? ` ${say.friend}` : v <= -3 ? ` ${say.foe}` : '';
    group.querySelector('.score').textContent = `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}${word}`;
    group.classList.toggle('good', v > 0);
    group.classList.toggle('bad', v < 0);
  }
  function set(model) {
    if (!model) { box.hidden = true; return; }
    const fresh = box.hidden;
    box.hidden = false;
    const changed = ids.filter(id => shown[id] !== Math.round(model[id]?.n ?? model[id] ?? 0));
    if (!changed.length) return;
    for (const t of timers.splice(0)) clearTimeout(t);
    let step = 0;
    for (const id of ids) {
      const v = Math.max(-5, Math.min(5, Math.round(model[id]?.n ?? model[id] ?? 0)));
      const group = svg.querySelector(`[data-faction="${id}"]`), fill = group.querySelector('.fill');
      const moves = shown[id] !== undefined && shown[id] !== v && !calm.matches;
      const wait = moves ? step++ * 600 : 0;
      shown[id] = v;
      fill.style.transitionDelay = `${wait}ms`;
      fill.style.transform = `scaleX(${v / 5})`;
      if (!moves || fresh) paint(id, v);
      else timers.push(setTimeout(() => {
        paint(id, v);
        group.querySelector('.pop').animate([{ scale: 1 }, { scale: 1.35, offset: .3 }, { scale: 1 }], 600);
      }, wait));
    }
    if (step && !fresh) { // a job is paid: the arrows pulse in turn
      svg.classList.remove('paid');
      void svg.getBoundingClientRect();
      svg.classList.add('paid');
      timers.push(setTimeout(() => svg.classList.remove('paid'), 2600));
    }
    if (fresh && !calm.matches) box.animate([{ opacity: 0, scale: .85 }, { opacity: 1, scale: 1 }], { duration: 500, easing: 'ease-out' });
  }
  return { set, update() {} };
}
