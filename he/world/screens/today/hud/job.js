// Over the picture: 'job' (architecture.md, section 5): YOUR JOB, while one runs. model: null, a line of text, the job as
// the hud has it, or the state `job` of an activity { title, text, time (s left, words, or null), low?, count?: { n, of } }.
// In the last five seconds of a clock the time beats and the sound 'heart' is heard, once a second and a little louder
// (plan M5, section 8). From game/hud/job.js. SCREEN's file, with job.css.
import { el, sheet, top } from './frame.js';

// s left → "0:04", as the activities' own clock says it
export const clockText = left => {
  const s = Math.max(0, Math.ceil(left - 1e-6));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
// "0:04" or 4 → 4; anything that is no clock → null
export const secondsOf = time => {
  if (typeof time === 'number') return Math.max(0, Math.ceil(time - 1e-6));
  const m = /^(\d+):(\d\d)$/.exec(String(time ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
// what stands at the end of the line: the count of an activity, its clock, or both. Digits only, so no language
export const shownOf = m => [
  m.count ? `${m.count.n}/${m.count.of}` : '',
  typeof m.time === 'number' ? clockText(m.time) : m.time ?? '',
].filter(Boolean).join('   ');

export function create(root, data, hands = {}) { // → { set(model), update(dt) }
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
      hands.sound?.('heart', { step: 5 - seconds });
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
      time.textContent = shownOf(m);
      beat(title === 'פירור' ? null : secondsOf(m.time)); // a ride is no contest
      if (m.low) box.classList.add('ending');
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
