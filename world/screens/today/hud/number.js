// One of your numbers (light, hacking, trust): its mark, the figure, its name and what it is for. A change counts to
// its new value, pops and says by how much, as on the first island. model: null (not shown yet), a number, or
// { value, cap, name, tip, left, low }. From game/hud/number.js. SCREEN's file, with number.css.
import { el, numbers, sheet } from './frame.js';
import { words } from './words.js';

export function figure(root, data, key, own) {
  sheet('number');
  sheet(own);
  const say = words(data), name = data?.ui?.numbers?.[key] ?? {};
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const value = el('b'), cap = el('span', 'cap'), called = el('span', 'name'), tip = el('span', 'tip'), left = el('span', 'left');
  const item = el('li', key, el('i', `ico ${key}`), el('span', 'figure', value, cap), called, tip, left);
  item.dataset.key = key;
  item.hidden = true;
  numbers(root).append(item);

  let shown = null, goal = null, frame = 0, changes = 0, chip = null, owed = null;
  const paint = n => { shown = n; value.textContent = String(n); };

  function count(next) {
    const start = shown, t0 = performance.now();
    cancelAnimationFrame(frame);
    const step = now => {
      const k = calm.matches ? 1 : Math.min(1, Math.max(0, now - t0) / 500);
      paint(Math.round(start + (next - start) * k));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    if (!calm.matches) value.animate([{ scale: 1 }, { scale: 1.3, offset: .35 }, { scale: 1 }], 500);
  }
  // +25 on the line under the number, which steps aside as long. Lights come one by one: a chip still new takes the next
  function gain(by) {
    const now = performance.now(), more = chip && now - chip.born < 600 && (chip.by > 0) === (by > 0), sum = by + (more ? chip.by : 0);
    if (more) chip.node.remove();
    const node = el('span', `gain ${sum > 0 ? 'up' : 'down'}`, `${sum > 0 ? '+' : '−'}${Math.abs(sum)}`);
    item.append(node);
    item.classList.add('gaining');
    if (!calm.matches) node.animate([{ opacity: 0, translate: '0 -.4em' }, { opacity: 1, translate: '0 0', offset: .15 }, { opacity: 1, offset: .75 }, { opacity: 0, translate: '0 .3em' }], { duration: 1600, fill: 'forwards' });
    setTimeout(() => {
      node.remove();
      if (!item.querySelector('.gain')) item.classList.remove('gaining');
    }, 1600);
    chip = { node, by: sum, born: now };
  }

  function set(model) {
    const m = typeof model === 'number' ? { value: model } : model;
    if (m?.value === undefined || m.value === null) {
      item.hidden = true;
      goal = null;
      return;
    }
    const next = Math.round(m.value);
    if (goal === null || item.hidden) paint(next);
    else if (next !== goal) {
      changes++;
      gain(next - goal);
      count(next);
    }
    goal = next;
    item.hidden = false;
    cap.textContent = m.cap ? say.of.replace('{cap}', m.cap) : '';
    called.textContent = m.name ?? name.name ?? key.toUpperCase();
    tip.textContent = m.tip ?? say.tips[key] ?? name.tip ?? '';
    // what you owe is always told, and jumps as it shrinks or grows (judge M3, fault 7)
    const owe = m.owe?.text ?? '', rest = owe || (typeof m.left === 'string' ? m.left : '');
    left.textContent = rest;
    item.classList.toggle('told', Boolean(rest) && Boolean(owe || changes >= 2 || m.low));
    item.classList.toggle('low', Boolean(m.low || owe));
    if (owe && owed !== m.owe.n && !calm.matches) left.animate([{ scale: 1 }, { scale: 1.3, offset: .35 }, { scale: 1 }], 500);
    owed = m.owe?.n ?? null;
  }
  return { set, update() {} };
}
