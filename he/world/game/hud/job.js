// Over the picture: 'job' (architecture.md, section 5): YOUR JOB, while one runs. model: null, a line of text, or
// { title, text, time } (time: what is left, said as it stands). In the last five seconds of a clock the time beats and
// audio.js 'heart' is heard, once a second and a little louder (plan M5, section 8). SCREEN's file, with job.css.
import { el, sheet, top } from './frame.js';
import { soundNow } from '../../audio.js';

// "0:04" → 4; anything that is no clock → null
export const secondsOf = time => {
  const m = /^(\d+):(\d\d)$/.exec(String(time ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

export function create(root, data) { // → { set(model), update(dt) }
  sheet('job');
  const label = el('b', '', data?.ui?.hud?.job ?? 'המשימה שלך');
  const what = el('span', 'what'), more = el('span', 'more'), time = el('span', 'time');
  const box = el('p', 'job', label, what, time, more);
  box.hidden = true;
  top(root).append(box);
  let drawn = '', left = null;
  function beat(seconds) {
    const last = seconds !== null && seconds >= 1 && seconds <= 5;
    box.classList.toggle('ending', last);
    // counted down to it: a clock that has only just been set to five is not a heart yet
    if (last && left !== null && seconds < left) {
      soundNow()?.play('heart', { step: 5 - seconds });
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) time.animate([{ scale: 1.45 }, { scale: 1 }], { duration: 420, easing: 'ease-out' });
    }
    left = seconds;
  }
  return {
    set(model) {
      const m = typeof model === 'string' ? { title: model } : model;
      box.hidden = !m;
      if (!m) { drawn = ''; left = null; return; }
      const title = m.title ?? m.text ?? '', rest = m.title && m.text && m.text !== m.title ? m.text : '';
      time.textContent = m.time ?? '';
      beat(title === 'פירור' ? null : secondsOf(m.time)); // a ride is no contest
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
