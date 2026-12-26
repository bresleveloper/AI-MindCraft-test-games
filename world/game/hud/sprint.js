// HAT's clock on a marked line (M3-1), top middle: your time running, HAT's time as the bar you must not fill, and at the
// end who was faster. SCREEN's file, with sprint.css. Whoever runs the sprints tells it (tasks/wishes.md, D3-SCREEN):
//   create(root, data) → { set(model | null), update(dt), model }
//   model: { state: 'run', t, hat, best? } · { state: 'won' | 'lost' | 'again' | 'gone', t?, hat, pay? }
import { covered, el, sheet } from './frame.js';
import { words } from './words.js';

export const STAYS = 5; // s a result stays
export const clock = s => (s < 60 ? s.toFixed(1) : `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`);

export function create(root, data) {
  sheet('sprint');
  const all = words(data), say = all.sprint;
  const fill = (text, values) => Object.entries(values).reduce((out, [k, v]) => out.replace(`{${k}}`, v), text);

  const title = el('b', 'hs-title'), time = el('span', 'hs-time'), unit = el('small', '', 's'), bar = el('i', 'hs-bar', el('i')), marks = el('span', 'hs-marks'), line = el('p', 'hs-line');
  const box = el('div', 'hud-sprint', title, el('div', 'hs-read', time, unit), bar, marks, line);
  box.hidden = true;
  box.setAttribute('role', 'timer');
  root.append(box);

  let now = null, t = 0, age = 0;

  function draw() {
    const run = now.state === 'run', hat = now.hat ?? 0, mine = run ? t : now.t ?? t, ahead = hat - mine;
    box.dataset.state = now.state;
    box.classList.toggle('late', Boolean(hat) && mine > hat);
    title.textContent = run ? say.title : say[now.state] ?? say.title;
    time.textContent = clock(Math.max(0, mine));
    bar.hidden = !hat;
    bar.firstChild.style.width = `${Math.min(100, hat ? (100 * mine) / hat : 0).toFixed(1)}%`;
    marks.textContent = [hat ? `${say.hat} ${clock(hat)}` : null, now.best ? fill(say.best, { s: clock(now.best) }) : null].filter(Boolean).join('   ');
    line.textContent = run ? (age < 6 ? `${say.how} ${now.best && now.best < hat ? say.pride : say.prize}` : '')
      : now.state === 'won' ? [fill(say.ahead, { s: clock(Math.max(0, ahead)) }), now.pay ? fill(say.pay, { n: now.pay }) : null].filter(Boolean).join(' · ')
        : now.state === 'lost' ? `${fill(say.behind, { s: clock(Math.max(0, -ahead)) })}. ${say.back}` : say.back;
    line.hidden = !line.textContent;
  }

  function set(model) {
    if (!model?.state) { now = null; box.hidden = true; return; }
    const was = now?.state, run = model.state === 'run';
    if (was !== model.state) age = 0;
    t = model.t ?? (run && was !== 'run' ? 0 : t);
    now = run ? { ...model } : { hat: now?.hat, best: now?.best, ...model };
    box.hidden = covered(root);
    draw();
  }

  function update(dt) {
    if (!now) return;
    box.hidden = covered(root);
    if (box.hidden) return; // a card holds the clock
    age += dt;
    if (now.state === 'run') t += dt;
    else if (age > STAYS) { now = null; box.hidden = true; return; }
    draw();
  }

  return { set, update, get model() { return now; } };
}
