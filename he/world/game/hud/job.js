// Over the picture: 'job' (architecture.md, section 5): YOUR JOB, while one runs. model: null, a line of text, or
// { title, text, time } (time: what is left, said as it stands). SCREEN's file, with job.css.
import { el, sheet, top } from './frame.js';

export function create(root, data) { // → { set(model), update(dt) }
  sheet('job');
  const label = el('b', '', data?.ui?.hud?.job ?? 'המשימה שלך');
  const what = el('span', 'what'), more = el('span', 'more'), time = el('span', 'time');
  const box = el('p', 'job', label, what, time, more);
  box.hidden = true;
  top(root).append(box);
  let drawn = '';
  return {
    set(model) {
      const m = typeof model === 'string' ? { title: model } : model;
      box.hidden = !m;
      if (!m) { drawn = ''; return; }
      const title = m.title ?? m.text ?? '', rest = m.title && m.text && m.text !== m.title ? m.text : '';
      time.textContent = m.time ?? '';
      const want = `${title}\n${rest}`;
      if (want === drawn) return;
      const fresh = drawn.split('\n')[0] !== title;
      drawn = want;
      what.textContent = title;
      more.textContent = rest;
      if (fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches) box.animate([{ opacity: 0, translate: '-.6em 0' }, { opacity: 1, translate: '0 0' }], 350);
    },
    update() {},
  };
}
