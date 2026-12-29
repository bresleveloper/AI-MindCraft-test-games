// THE ISLAND, LARGE (docs/visual-comm/plan-b.md, 5.15, the row "Tab"). Ports with caps 1 to 9, one press jumps; the loan;
// the quests you have seen, what each side will ask next, your friends' gifts, whom you met and whose ground is which; and
// what is next, in full. It is painted with the service `chart`, and a jump is sent as `port`. The game stands still under
// it: the frame tells it `pause`, why 'map'. Packet B4.
import { STRENGTH } from '../place.js';
import { COLOURS } from '../kit.js';
import { drawGuest, drawQuest, drawToys, toFind } from '../marks.js';

const FRAMES = ['leave', 'menu', 'log', 'mind', 'map', 'mute']; // the frame's own, and M: they go on to it
const BUSY = ['card', 'ask', 'title', 'over', 'curtain', 'warning', 'failed']; // what it is not opened over
const SIDES = ['wardens', 'strays', 'socks'];
const DISTRICTS = { checkpoint: 'wardens', feed: 'socks', underside: 'strays' }; // whose district it is (isle/atlas.js)
const GIFTS = { badge: 'wardens', tunnels: 'strays', express: 'socks' };        // a friend's gift, and whose it is
const PORT = { new: COLOURS.mint, known: COLOURS.mint, free: COLOURS.green, shut: '#9AABCB', owe: COLOURS.pink, here: COLOURS.white };
const jumps = state => state === 'known' || state === 'free';
const fill = (text, values) => String(text ?? '').replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
const TAU = Math.PI * 2;
// each side's mark, in a square of 24: a square with an eye, a triangle with a broken lock, a circle that smiles
const round = (x, y, r) => `M${x + r} ${y}a${r} ${r} 0 1 1-${2 * r} 0a${r} ${r} 0 1 1 ${2 * r} 0Z`;
const MARKS = {
  wardens: { line: ['M5 2H19Q22 2 22 5V19Q22 22 19 22H5Q2 22 2 19V5Q2 2 5 2Z', 'M5 12Q12 5 19 12Q12 19 5 12Z'], full: [round(12, 12, 2.4)] },
  strays: { line: ['M12 2L23 21.5H1Z', 'M10 13.5V11.4A2 2 0 0 1 13.9 10.8'], full: ['M8.5 13.5H15.5V19H8.5Z'] },
  socks: { line: [round(12, 12, 10), 'M7.5 14Q12 18.5 16.5 14'], full: [round(8.8, 9.2, 1.6), round(15.2, 9.2, 1.6)] },
};

export function create(glass) {
  const { kit, link } = glass, { el, svg } = kit;
  const rtl = glass.dir === 'rtl';
  const shade = el('div', 'b-at b-off');
  Object.assign(shade.style, { width: '100%', height: '100%', background: 'rgba(8,16,40,.7)', pointerEvents: 'auto' });
  glass.root.prepend(shade); // under the corner's Esc line
  const node = glass.root.appendChild(kit.panel('sheet'));
  node.classList.add('b-at', 'b-off');
  Object.assign(node.style, { display: 'flex', flexDirection: 'column', pointerEvents: 'auto', overflow: 'hidden', gap: 'calc(var(--b-u) * 12px)', padding: 'calc(var(--b-u) * 18px) calc(var(--b-u) * 22px)' });
  const canvas = el('canvas');
  Object.assign(canvas.style, { flex: 'none', borderRadius: 'calc(var(--b-u) * 12px)', cursor: 'pointer', direction: 'ltr' });

  let on = false, stale = false, painted = false, sized = null, marked = null, list = [], loan = false, spots = [], ringAt = null;

  const words = () => glass.words('sheets');
  const ui = () => glass.game.ui ?? {};
  const say = () => ui().island?.map ?? {};
  const rowOf = id => node.querySelector(`button[data-id="${CSS.escape(id)}"]`);
  const faction = side => glass.game.factions?.[side]?.name ?? words().factions?.[side] ?? side;

  // ---- the ports: where they are (chart, `map`), what each is to you (`map`), and what your debt shuts (`hud`) ----
  function ports() {
    const atlas = link.chart('isle')?.atlas, map = link.now('map') ?? {}, you = link.you();
    const all = new Map((atlas?.ports ?? []).map(p => [p.id, { ...p }]));
    for (const p of map.ports ?? []) all.set(p.id, { ...all.get(p.id), ...p });
    const owed = new Map((link.now('hud')?.ports ?? []).filter(p => p.state === 'owe').map(p => [p.id, p.owe ?? 0]));
    const order = id => { const i = (atlas?.places ?? []).findIndex(q => q.id === id); return i < 0 ? 99 : i; };
    return [...all.values()].sort((a, b) => order(a.id) - order(b.id)).map(p => {
      let state = p.state ?? (you && p.at && Math.hypot(you.x - p.at[0], you.z - p.at[1]) < 8 ? 'here' : p.cost === null ? 'shut' : !p.signed ? 'new' : p.cost === 0 ? 'free' : 'known');
      if (owed.has(p.id) && jumps(state)) state = 'owe';
      const name = (atlas?.places.find(q => q.id === p.id)?.name || p.name || p.id).replace(/^The /, '');
      return { ...p, state, name, owe: owed.get(p.id) };
    });
  }
  function costWords(p) {
    const m = say();
    if (p.state === 'owe') return fill(ui().debt?.port, { n: p.owe });
    if (p.state === 'free') return m.free;
    if (p.state === 'known') return fill(m.cost, { n: p.cost ?? 5 });
    return p.state === 'new' ? m.unsigned : p.state === 'shut' ? m.shut : m.here;
  }

  // ---- the side of the sheet ----
  function mark(side, size = 22) {
    const picture = svg('svg', { viewBox: '-1 -1 26 26', 'aria-hidden': 'true' },
      ...(MARKS[side]?.line ?? []).map(d => svg('path', { d, fill: 'none', stroke: COLOURS[side], 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })),
      ...(MARKS[side]?.full ?? []).map(d => svg('path', { d, fill: COLOURS[side] })));
    picture.style.width = picture.style.height = `max(16px, calc(var(--b-u) * ${size}px))`;
    return picture;
  }
  const flex = (tag, cls, style, ...kids) => {
    const n = el(tag, cls, ...kids);
    Object.assign(n.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 8px)', minWidth: '0', ...style });
    return n;
  };
  const section = (title, ...inside) => flex('section', '', { flexDirection: 'column', alignItems: 'stretch', gap: 'calc(var(--b-u) * 3px)', flex: 'none' }, el('b', 'b-S b-dim', ...[title].flat()), ...inside); // (gold: only what can be done)
  const one = (text, cls = 'b-S') => {
    const n = el('span', cls, text);
    Object.assign(n.style, { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: '0' });
    return n;
  };
  function portRow(p, i, level) {
    const can = jumps(p.state);
    const slot = flex('span', '', { flex: 'none', justifyContent: 'center', minWidth: 'max(28px, calc(var(--b-u) * 32px))' }, i < 9 ? kit.cap('pick', { size: 32, label: String(i + 1), state: can ? 'plain' : 'notyet' }) : null);
    const name = el('span', `b-answer__label${can ? '' : ' b-dim'}`, p.name); // a long name takes a second line: none is cut
    Object.assign(name.style, { flex: '1', minWidth: '0', textAlign: 'start', lineHeight: '1.1', whiteSpace: 'normal' });
    const cost = el(p.state === 'here' ? 'b' : 'span', p.state === 'free' ? 'b-green' : p.state === 'here' ? '' : p.state === 'owe' ? 'b-pink' : 'b-dim', costWords(p));
    Object.assign(cost.style, { flex: 'none', whiteSpace: 'nowrap' });
    const button = el('button', 'b-btn', slot, name, cost);
    button.type = 'button';
    button.dataset.id = p.id;
    button.dataset.key = i < 9 ? String(i + 1) : '';
    button.dataset.open = String(can);
    Object.assign(button.style, { justifyContent: 'flex-start', width: '100%', minHeight: `max(28px, calc(var(--b-u) * ${level ? 32 : 40}px))`, padding: '0 calc(var(--b-u) * 10px)', flex: 'none' });
    if (!can) Object.assign(button.style, { border: '2px dotted var(--b-rim)', outline: 'none', background: 'rgba(38,56,108,.5)' });
    if (level > 2) { // a very small window: as low as a row may be and still be clicked
      Object.assign(button.style, { minHeight: '28px', borderWidth: '1px', outlineWidth: '1px', outlineOffset: '-1px', lineHeight: '1' });
      const cap = slot.firstChild;
      if (cap) Object.assign(cap.style, { height: '24px', minWidth: '24px' });
    }
    if (marked === p.id) { kit.rim(button, 'var(--b-gold)'); button.style.boxShadow = '0 0 0 2px var(--b-gold), 0 calc(var(--b-u) * 5px) 0 var(--b-night)'; }
    return button;
  }
  function quests(map, limit) {
    const all = [...(map.quests ?? [])].sort((a, b) => Boolean(a.done) - Boolean(b.done));
    if (!all.length) return null;
    const done = all.filter(q => q.done).length, shown = all.slice(0, limit);
    const rows = shown.map(q => {
      const tick = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', q.done ? { d: 'M4 13l5 5L20 6', fill: 'none', stroke: COLOURS.mint, 'stroke-width': 3.5 } : { d: 'M12 3l8 9-8 9-8-9Z', fill: 'none', stroke: COLOURS.white, 'stroke-width': 3 }));
      Object.assign(tick.style, { width: 'max(12px, calc(var(--b-u) * 16px))', height: 'max(12px, calc(var(--b-u) * 16px))' });
      return flex('div', '', {}, tick, one(q.title, q.done ? 'b-S b-dim' : 'b-S'));
    });
    const title = [say().quests ?? '', el('span', 'b-dim', ` · ${fill(say().done ?? words().map?.done, { n: done })}`)];
    return section(title, ...rows, all.length > shown.length ? el('div', 'b-S b-dim', fill(words().map?.more, { n: all.length - shown.length })) : null);
  }
  function asks(map, tags) {
    const all = Object.entries(map.asks ?? link.now('hud')?.asks ?? {}).filter(([side, ask]) => ask && SIDES.includes(side));
    if (!all.length) return null;
    return section(say().works ?? '', ...all.map(([side, ask]) => {
      const text = flex('span', '', { flexDirection: 'column', alignItems: 'flex-start', gap: '0', flex: '1' }, one(ask.title), tags && ask.tag ? one(ask.tag, 'b-S b-dim') : null);
      return flex('div', 'b-S', { alignItems: 'flex-start' }, mark(side), text);
    }));
  }
  function gifts(map, long) {
    const powers = map.powers ?? link.now('hud')?.powers, names = ui().island?.powers ?? words().powers ?? {};
    const got = Object.keys(GIFTS).filter(id => powers?.[id]);
    if (!got.length) return null;
    return section(names.title ?? words().powers?.title ?? '', ...got.map(id => {
      const gift = names[id] ?? words().powers?.[id] ?? {};
      const text = flex('span', '', { flexWrap: 'wrap', gap: '0 calc(var(--b-u) * 8px)', flex: '1' }, el('b', '', gift.name ?? id), long ? el('span', 'b-dim', gift.short ?? '') : null);
      return flex('div', 'b-S', { alignItems: 'flex-start' }, mark(GIFTS[id]), text);
    }));
  }
  function met(map, limit) {
    const all = map.met ?? [];
    if (!all.length || !limit) return null;
    const names = el('div', 'b-S', all.slice(-limit).reverse().map(m => m.name).join(', '));
    names.style.textWrap = 'balance';
    return section(`${say().met ?? ''} ${all.length}`, names);
  }
  function holds() {
    const items = SIDES.map(side => flex('span', '', { flex: 'none' }, mark(side, 20), el('span', 'b-S', faction(side))));
    return section(say().holds ?? '', flex('div', '', { flexWrap: 'wrap', gap: 'calc(var(--b-u) * 4px) calc(var(--b-u) * 16px)' }, ...items));
  }

  // ---- the whole sheet. A column that has too much leaves a little out, level by level, so that nothing scrolls ----
  const LEVELS = [ // quests and guests shown, the gains under each job, what each gift does, the line under the legend
    [12, 12, true, true, true], [8, 12, false, true, true], [8, 8, false, true, false], [6, 6, false, true, false],
    [6, 6, false, false, false], [4, 4, false, false, false], [3, 3, false, false, false], [3, 0, false, false, false],
  ].map(([quests, met, tags, long, hint]) => ({ quests, met, tags, long, hint }));
  function box() {
    const S = glass.sizes(), y = S.px(28), x = S.px(120, 24);
    return [x, y, S.W - 2 * x, S.esc.y - S.gap - y]; // over the corner's Esc line
  }
  function build() {
    stale = false;
    const S = sized = glass.sizes(), m = say(), map = link.now('map') ?? {}, hud = link.now('hud');
    list = ports();
    const light = hud?.light?.value ?? map.light?.value ?? map.light;
    loan = typeof light === 'number' && light < 10 && list.some(p => p.state === 'here');
    if (marked && !(marked === 'loan' && loan) && !list.some(p => p.id === marked && jumps(p.state))) marked = null;

    const back = kit.button(m.close, { cap: 'map' });
    back.dataset.press = 'map';
    const head = flex('div', '', { justifyContent: 'space-between', flex: 'none' }, el('div', 'b-M', m.title ?? ''), back);
    const next = el('div', 'b-M b-c', el('b', 'b-S b-dim', m.next ?? ''), ' ', hud?.next?.text ?? '', hud?.next?.also ? el('span', 'b-S b-dim', ` · ${hud.next.also}`) : null);
    next.style.flex = 'none';
    next.style.textWrap = 'balance';
    const column = (_, i) => flex('div', '', { flexDirection: 'column', alignItems: 'stretch', gap: `${S.px(12, 6)}px`, flex: `${i ? 1 : 1.2} 1 0`, overflow: 'hidden' });
    const ways = level => {
      if (!list.length) return [];
      const all = section(m.ports ?? '', ...list.map((p, i) => portRow(p, i, level)),
        loan ? loanRow(m) : null,
        level < 2 ? el('div', 'b-S b-dim', m.keys ?? '') : null);
      if (level > 2) all.style.gap = '1px';
      return [all];
    };
    const rest = level => {
      const how = LEVELS[level], named = { quests: quests(map, how.quests), asks: asks(map, how.tags), gifts: gifts(map, how.long), met: met(map, how.met), holds: holds(), hint: how.hint ? el('div', 'b-S b-dim', m.hint ?? '') : null };
      return Object.entries(named).map(([name, n]) => { if (n) n.dataset.part = name; return n; });
    };
    const side = flex('div', '', { alignItems: 'stretch', gap: `${S.px(24, 12)}px`, flex: '1', minHeight: '0' });
    const body = flex('div', '', { alignItems: 'stretch', gap: `${S.px(24, 12)}px`, flex: '1', minHeight: '0' }, canvas, side);

    const w = box()[2];
    canvas.style.width = canvas.style.height = '0px';
    node.replaceChildren(head, body, next);
    kit.at(node, box());
    const inner = w - 2 * S.px(22), between = S.px(24, 12);
    const size = Math.floor(Math.min(body.clientHeight, inner * 0.55, Math.max(260, inner - 2 * between - 500))); // the columns keep their width
    canvas.style.width = canvas.style.height = `${size}px`;
    canvas.style.alignSelf = 'center';
    const two = inner - size - between >= 2 * 230;
    const columns = two ? [ways, rest] : [level => [...ways(level), ...rest(level)]];
    const nodes = columns.map(column);
    side.replaceChildren(...nodes);
    const full = c => c.scrollHeight > c.clientHeight + 1;
    for (const [i, c] of nodes.entries()) {
      for (let level = 0; level < LEVELS.length; level++) {
        c.replaceChildren(...columns[i](level).filter(Boolean));
        if (!full(c)) break;
      }
      for (const name of ['hint', 'met', 'gifts', 'holds', 'asks', 'quests']) { // a very small window: whole things go
        if (!full(c)) break;
        c.querySelector(`[data-part="${name}"]`)?.remove();
      }
    }
    paint();
  }
  function loanRow(m) {
    const button = kit.button(m.loan, { id: 'loan' });
    Object.assign(button.style, { width: '100%', whiteSpace: 'normal', flex: 'none' });
    if (marked === 'loan') { kit.rim(button, 'var(--b-gold)'); button.style.boxShadow = '0 0 0 2px var(--b-gold), 0 calc(var(--b-u) * 5px) 0 var(--b-night)'; }
    return button;
  }

  // ---- the painting ----
  function sideMark(g, side, x, y, r) {
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.arc(0, 0, r * 1.25, 0, TAU);
    g.fillStyle = 'rgba(6,11,30,.85)';
    g.fill();
    g.translate(-r, -r);
    g.scale(r / 12, r / 12);
    g.strokeStyle = g.fillStyle = COLOURS[side];
    g.lineWidth = 2.4;
    g.lineCap = g.lineJoin = 'round';
    for (const d of MARKS[side].line) g.stroke(new Path2D(d));
    for (const d of MARKS[side].full) g.fill(new Path2D(d));
    g.restore();
  }
  function paint() {
    const chart = link.chart('isle'), map = link.now('map') ?? {}, atlas = chart?.atlas;
    const D = canvas.clientWidth;
    if (!D || !atlas) return;
    const dpr = Math.min(2, devicePixelRatio || 1), px = Math.round(D * dpr), g = canvas.getContext('2d');
    if (canvas.width !== px) canvas.width = canvas.height = px;
    const [sx, sz, sr] = atlas.span ?? [0, 0, 690], s = D / (2 * sr), k = D / 820;
    const at = (x, z) => [(x - sx + sr) * s, (z - sz + sr) * s];
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#070F28';
    g.fillRect(0, 0, D, D);
    painted = Boolean(chart.ready);
    if (painted) {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      chart.draw(g, sx, sz, sr, px);
      g.restore();
    }
    const inDistrict = b => atlas.places.some(p => DISTRICTS[p.id] && Math.hypot(p.at[0] - b.x, p.at[1] - b.z) < b.r);
    for (const b of atlas.blocks) { // whose ground is which: its colour, and its mark
      const side = map.turf?.[b.id] ?? b.holder;
      if (!SIDES.includes(side)) continue;
      const [X, Y] = at(b.x, b.z), r = b.r * s;
      g.save();
      g.translate(X, Y);
      g.rotate((b.turn ?? 0) * Math.PI / 180);
      g.beginPath();
      g.roundRect(-r, -r, 2 * r, 2 * r, (b.corner ?? 9) * s);
      g.fillStyle = g.strokeStyle = COLOURS[side];
      g.globalAlpha = 0.24;
      g.fill();
      g.globalAlpha = 0.9;
      g.lineWidth = 1.5;
      g.stroke();
      g.restore();
      if (!inDistrict(b)) sideMark(g, side, X, Y, Math.max(6, Math.min(10 * k, r * 0.6)));
    }
    // your friends' gifts: the eyes of the Wardens, the tunnels, the fast lanes
    drawToys(g, { powers: map.powers ?? link.now('hud')?.powers, eyes: map.eyes, atlas, at, s, hole: Math.max(9, 10 * k) });

    const font = Math.max(16, 16 * k), taken = [], family = rtl ? 'Rubik, sans-serif' : "Bahnschrift, 'Segoe UI', sans-serif";
    g.font = `600 ${font}px ${family}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.direction = rtl ? 'rtl' : 'ltr';
    function label(text, x, y, colour, off = font) { // under its mark; where that is taken, over it or beside it
      const w = g.measureText(text).width + 4, h = font + 2;
      const tries = [[x, y + off], [x, y - off], [x + off + w / 2, y], [x - off - w / 2, y], [x, y + off + h], [x, y - off - h]]
        .map(([cx, cy]) => [Math.max(w / 2, Math.min(D - w / 2, cx)), Math.max(h / 2, Math.min(D - h / 2, cy))]);
      const free = ([cx, cy]) => !taken.some(([a, b, c, d]) => cx - w / 2 < a + c && a < cx + w / 2 && cy - h / 2 < b + d && b < cy + h / 2);
      const [cx, cy] = tries.find(free) ?? tries[0];
      taken.push([cx - w / 2, cy - h / 2, w, h]);
      g.lineJoin = 'round';
      g.lineWidth = 4;
      g.strokeStyle = 'rgba(4,9,26,.9)';
      g.strokeText(text, cx, cy);
      g.fillStyle = colour;
      g.fillText(text, cx, cy);
    }
    const spot = Math.max(9, 14 * k), keep = (x, y, r) => taken.push([x - r, y - r, 2 * r, 2 * r]);
    for (const p of atlas.places) { // the places: their picture, or their side's mark
      const [X, Y] = at(...p.at);
      if (DISTRICTS[p.id]) sideMark(g, DISTRICTS[p.id], X, Y, spot);
      else {
        g.beginPath();
        g.arc(X, Y, 3, 0, TAU);
        g.fillStyle = p.tint ?? COLOURS.white;
        g.fill();
        chart.sign?.(g, p.id, X, Y, spot * 2, p.tint);
      }
      keep(X, Y, spot);
    }
    spots = [];
    const R = Math.max(11, 13 * k);
    for (const [i, p] of list.entries()) { // the ports, each with its number, beside its place's mark
      const home = atlas.places.find(q => q.id === p.id)?.at;
      if (!p.at && !home) continue;
      let [X, Y] = at(...(home ?? p.at));
      if (home) X -= spot + R + 2;
      X = Math.max(R, Math.min(D - R, X));
      const r = i < 9 ? R : R * 0.65;
      spots.push({ id: p.id, x: X, y: Y, r });
      g.beginPath();
      g.arc(X, Y, r, 0, TAU);
      g.fillStyle = '#0A1430';
      g.fill();
      g.lineWidth = marked === p.id ? 4 : 2.5;
      g.setLineDash(p.state === 'new' || p.state === 'shut' ? [4, 3] : []);
      g.strokeStyle = marked === p.id ? COLOURS.gold : PORT[p.state];
      g.stroke();
      g.setLineDash([]);
      if (i < 9) {
        g.fillStyle = marked === p.id ? COLOURS.gold : PORT[p.state];
        g.fillText(String(i + 1), X, Y + 1);
      }
      keep(X, Y, R);
    }
    for (const q of map.quests ?? []) drawQuest(g, at(...q.at), Math.max(6, 8 * k), q.done);
    // the guests: those you have met, and, once a guest gave you the map, those still to find (dashed)
    for (const [who, found] of [[toFind(map, glass.game.guests, link.now('hud')?.map), false], [map.met ?? [], true]]) for (const guest of who) {
      if (guest.at) drawGuest(g, at(...guest.at), Math.max(5, 6.5 * k), found);
    }
    for (const p of atlas.places) if (p.name) { const [X, Y] = at(...p.at); label(p.name.replace(/^The /, '').toUpperCase(), X, Y, COLOURS.white, spot + font * 0.55); }
    const goal = map.next ?? map.target;
    ringAt = goal ? at(...goal) : null;
    if (goal) {
      const [X, Y] = ringAt;
      for (const [r, w] of [[Math.max(13, 17 * k), 3], [Math.max(19, 25 * k), 1.5]]) {
        g.beginPath();
        g.arc(X, Y, r, 0, TAU);
        g.lineWidth = w;
        g.strokeStyle = COLOURS.gold;
        g.stroke();
      }
      label(say().next ?? '', X, Y, COLOURS.gold, Math.max(19, 25 * k) + font * 0.6);
    }
    const you = link.you();
    if (you) {
      const [X, Y] = at(you.x, you.z), r = Math.max(1, 1.2 * k);
      g.save();
      g.translate(X, Y);
      g.rotate(-you.yaw);
      g.scale(r, r);
      g.beginPath();
      g.moveTo(0, -12); g.lineTo(9, 9); g.lineTo(0, 4); g.lineTo(-9, 9);
      g.closePath();
      g.fillStyle = '#FFF4D8';
      g.strokeStyle = '#0A1430';
      g.lineWidth = 2.5;
      g.stroke();
      g.fill();
      g.restore();
      label(say().you ?? '', X, Y, '#FFF4D8', 12 * r + font * 0.6);
    }
  }

  // ---- what is chosen ----
  function close() {
    if (!on) return;
    on = false;
    shade.classList.add('b-off');
    kit.at(node, null);
    glass.sheet('island', false);
  }
  function jump(p) {
    if (!p || !jumps(p.state)) {
      kit.shake((p && rowOf(p.id)) || node);
      return false;
    }
    close();
    link.send('port', { id: p.id });
    return true;
  }
  function borrow() {
    close();
    link.send('loan');
  }
  function step(by) {
    const can = [...list.filter(p => jumps(p.state)).map(p => p.id), ...(loan ? ['loan'] : [])];
    if (!can.length) return;
    const i = can.indexOf(marked);
    marked = can[i < 0 ? (by > 0 ? 0 : can.length - 1) : (i + by + can.length) % can.length];
    stale = true;
  }
  function open() {
    const can = link.now('can');
    if (link.now('settings')?.world !== 'isle' || !link.now('map') || !link.you() || BUSY.some(k => link.now(k)) || (can && !can.includes('map'))) return;
    on = true;
    marked = null;
    shade.classList.remove('b-off');
    build();
    glass.sheet('island', true);
  }
  node.addEventListener('mousedown', e => e.preventDefault()); // no row takes the focus
  node.addEventListener('click', e => {
    if (e.target === canvas) {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const hit = spots.find(s => Math.hypot(s.x - x, s.y - y) <= s.r + 6);
      if (hit && jump(list.find(p => p.id === hit.id))) link.sound('key');
      return;
    }
    const id = e.target.closest('button[data-id]')?.dataset.id;
    if (!id) return;
    if (id === 'loan') { borrow(); link.sound('key'); } else if (jump(list.find(p => p.id === id))) link.sound('key');
  });

  for (const name of ['map', 'hud', 'settings']) link.on(name, () => { stale = on; });
  for (const k of BUSY) link.on(k, m => { if (m) close(); });

  glass.keys.on(30, (cap, down, event) => {
    if (!on || !down || !cap || FRAMES.includes(cap)) return false;
    if (cap === 'pick') {
      if (event?.click) return false;
      return event?.repeat ? true : jump(list[Number(event?.code?.slice(-1)) - 1]);
    }
    if (event?.repeat) return true;
    if (cap === 'up' || cap === 'down') step(cap === 'down' ? 1 : -1);
    else if (cap === 'left' || cap === 'right') step((cap === 'right') !== rtl ? 1 : -1);
    else if (cap === 'open' && marked) { if (marked === 'loan') borrow(); else jump(list.find(p => p.id === marked)); }
    return true;
  });

  return {
    wants() {
      if (!on) return [];
      if (stale || sized !== glass.sizes()) build();
      const [, y, w, h] = box();
      return [{ id: 'island', side: 'middle', w, h, y, strength: STRENGTH.sheet }];
    },
    put() { if (on) kit.at(node, box()); },
    frame() { if (on && !painted && link.chart('isle')?.ready) paint(); }, // the painting of the ground came late
    probe() { // it is the map while it is up: the gold on it is the ring that says where to go
      if (!on) return {};
      const r = canvas.getBoundingClientRect(), box = [r.x, r.y, r.width, r.height].map(Math.round);
      return { map: { box, ring: ringAt ? [Math.round(r.x + ringAt[0]), Math.round(r.y + ringAt[1])] : null } };
    },
    toggle() { if (on) close(); else open(); },
    close,
    size() { stale = on; },
    end() { node.remove(); shade.remove(); },
  };
}
