// THE SPRINT AGAINST VERSION 2 (docs/visual-comm/plan-b.md 5.15): in the gold panel's place two bars, yours and its, with
// the seconds; at the end who was faster, for 5 s. While the race for your body runs, its rule stands as a row under the
// map (the state `rule`), and when Version 2 is out of the picture a small tag in its grey, with its hat, its name and an
// arrowhead, points at it from the edge (where('hat')): never the shape of the goal's sign (J2, F2-7). The verdicts are
// the game's own (ui.json, island.sprint). Packet B5.
import { STRENGTH } from '../place.js';

const END = 5; // s the result stays
const clock = s => (s < 60 ? s.toFixed(1) : `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`);

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  let sprint = null, rule = null, title = null, curtain = null, dark = null;
  let content = null, left = 0, sum = '', size = [0, 0], runs = 0, had = false;

  const say = () => {
    const mine = glass.words('isle').sprint ?? {}, game = glass.game.ui?.island?.sprint ?? {};
    return { ...mine, hat: game.hat ?? mine.hat, won: game.won ?? mine.won, lost: game.lost ?? mine.lost };
  };

  // the two bars, built once: their widths and figures change, their size does not
  const bars = el('div', 'b-S');
  Object.assign(bars.style, {
    display: 'grid', gridTemplateColumns: 'auto calc(var(--b-u) * 250px) auto', alignItems: 'center', textAlign: 'start',
    columnGap: 'calc(var(--b-u) * 16px)', rowGap: 'calc(var(--b-u) * 4px)', color: 'var(--b-white)',
  });
  const [you, hat] = ['var(--b-mint)', 'var(--b-dim)'].map(colour => {
    const name = el('span', ''), track = el('span', ''), fill = el('span', ''), secs = el('b', 'b-M');
    Object.assign(track.style, { height: 'calc(var(--b-u) * 14px)', borderRadius: 'calc(var(--b-u) * 7px)', background: 'rgba(191,208,234,.22)', overflow: 'hidden' });
    Object.assign(fill.style, { display: 'block', height: '100%', width: '0', background: colour });
    Object.assign(secs.style, { minWidth: '4ch', textAlign: 'end', fontVariantNumeric: 'tabular-nums' });
    track.append(fill);
    bars.append(name, track, secs);
    return { name, fill, secs, colour };
  });

  function run(m) {
    const most = Math.max(m.hat, m.t ?? 0, 1), late = (m.t ?? 0) > m.hat, words = say();
    you.name.textContent = words.you ?? '';
    hat.name.textContent = words.hat ?? '';
    for (const [row, value] of [[you, m.t ?? 0], [hat, m.hat]]) {
      row.fill.style.width = `${(value / most * 100).toFixed(1)}%`;
      row.secs.textContent = clock(value);
    }
    you.fill.style.background = late ? 'var(--b-red)' : you.colour;
    you.secs.style.color = late ? 'var(--b-red)' : '';
  }

  link.on('sprint', () => {
    const was = sprint?.state, m = link.now('sprint'); // what is true now: this part comes late
    sprint = m;
    if (!m) { content = null; return; }
    if (m.state === 'run') {
      if (was !== 'run') runs++;
      run(m);
      content = { text: '', before: bars, key: `sprint ${runs}` };
    } else if (m.state !== was) {
      // the sum is isolated left to right (\u2066 \u2069): in Hebrew too it reads +5, not 5+
      const words = say(), pay = m.pay ? el('b', 'b-M', (words.pay ?? '').replace(/\+?\{n\}/, sum => `\u2066${sum.replace('{n}', m.pay)}\u2069`)) : undefined;
      content = { text: words[m.state] ?? '', after: pay, key: `sprint ${runs} ${m.state}` };
      left = END;
    }
  });

  const row = glass.root.appendChild(kit.panel());
  row.classList.add('b-at', 'b-off', 'b-S', 'b-c');
  row.style.padding = 'calc(var(--b-u) * 6px) calc(var(--b-u) * 14px)';

  // Version 2's tag: its grey, its hat, its name, and where it is
  const tag = glass.root.appendChild(el('div', 'b-at b-off b-S'));
  Object.assign(tag.style, {
    display: 'inline-flex', alignItems: 'center', gap: 'calc(var(--b-u) * 10px)', whiteSpace: 'nowrap', fontWeight: '700',
    padding: 'calc(var(--b-u) * 4px) calc(var(--b-u) * 16px)', borderRadius: '99px', background: '#69718A',
    border: 'calc(var(--b-u) * 2px) solid #B7BFD2', color: '#FFFFFF', zIndex: '-1',
  });
  const hatShape = kit.svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
    kit.svg('path', { d: 'M6 16V6q0-2 2-2h8q2 0 2 2v10z', fill: 'currentColor' }),
    kit.svg('rect', { x: 2, y: 16, width: 20, height: 3.4, rx: 1.7, fill: 'currentColor' }));
  const name = el('span', ''), head = kit.icon('arrow');
  for (const icon of [hatShape, head]) Object.assign(icon.style, { width: '1.15em', height: '1.15em', flex: 'none' });
  hatShape.style.color = '#141A2E';
  tag.style.direction = 'ltr'; // where it points is where it is, in both languages
  name.dir = 'auto';
  tag.append(hatShape, name, head);
  let named = '', point = '', wide = [0, 0];
  // the arrowhead stands where it points, the name between it and the hat
  const turn = to => {
    point = to;
    head.style.rotate = `${{ left: 180, down: 90 }[to] ?? 0}deg`;
    head.style.order = to === 'left' ? '-1' : '1';
  };
  turn('right');

  function far() {
    const p = link.where('hat');
    if (!p || !(p.out || p.ahead === false)) return null;
    const who = say().hat ?? '', S = glass.sizes(), now = `${who}|${S.W}x${S.H}`;
    if (now !== named) {
      named = now;
      name.textContent = who;
      wide = kit.measure(tag);
    }
    return { id: 'hat', side: 'world', how: 'sign', ref: 'hat', w: wide[0], h: wide[1], strength: STRENGTH.name };
  }

  link.on('rule', () => { rule = link.now('rule'); });
  link.on('title', m => { title = m; if (m) content = null; });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  glass.offer('sprint', { get rule() { return Boolean(rule); } });

  const hidden = () => title || curtain || glass.quiet || (dark?.to > 0 && (dark.why === 'drill' || dark.why === 'blackout'));

  return {
    wants() {
      if (hidden()) return [];
      const hat = far(), wants = hat ? [hat] : [];
      if (!rule) return wants;
      const S = glass.sizes(), now = `${rule}|${S.W}x${S.H}`;
      if (now !== sum) {
        sum = now;
        row.textContent = rule;
        row.style.maxWidth = `${Math.round(S.rows.w * 1.3)}px`;
        size = kit.measure(row);
      }
      return [...wants, { id: 'rule', side: 'end', y: S.rows.y, w: size[0] + 1, h: size[1], strength: STRENGTH.rows + .25 }];
    },
    put(boxes) {
      kit.at(row, boxes.rule ?? null);
      const box = boxes.hat ?? null;
      if (box?.point && box.point !== point) turn(box.point);
      kit.at(tag, box);
    },
    frame(t, dt) {
      if (content && sprint?.state !== 'run' && (left -= dt) <= 0) content = null;
      if (!content && !had) return;
      const panel = glass.get('panel'); // taken out and put back, so that it stands over a job's panel
      panel?.set('sprint', null);
      panel?.set('sprint', content);
      had = Boolean(content);
    },
    probe: () => ({}),
    size() { sum = ''; named = ''; },
    end() {
      glass.get('panel')?.set('sprint', null);
      row.remove();
      tag.remove();
    },
  };
}
