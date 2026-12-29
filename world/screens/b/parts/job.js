// YOUR JOB IN THE GOLD PANEL (docs/visual-comm/plan-b.md 5.15, and rule 2 of 5.1). The state `job`: an activity, a job
// that runs, the ride on Dusty. While an activity runs (`act`) and the goal is that job's step, it is one sentence and the
// clock, nothing else: the goal's own line (goals.json), or the activity's line when it must be heard now (`key`, with
// the words of words/isle.json where they name a key; J2, F2-2). Else its title small, then what to do now, and at the
// end the clock (`time`) or the count. It
// goes into B1's panel through the glass, which keeps it gold while it is new and calm after. A line not yet seen in this
// job is a new step, so gold again; one that only comes back (jump, stay) is not, and a number does not make it new.
// The last five seconds of a clock are red and the heart beats, but not on Dusty: that clock is no deadline. Not while the
// sorting desk is up, which says it all itself. A line too long for the gold panel (at most 7 words and 34 letters) stands
// whole over it, as a new goal's sentence does, and the panel keeps the title and the clock. Packet B5.
import { STRENGTH } from '../place.js';

const CLOCK = /^(\d+):(\d\d)$/, CLOCK_IN = /\d+:\d\d/;
const METRES = /\d+(?:[.,]\d+)?\s*(?:m|km|kn|\u05de['\u05f3]|\u05e7["\u05f4]\u05de)(?![\p{L}])/gu; // a distance is no words of the line
const fits = long => {
  const line = long.replace(METRES, '').replace(/\s+/g, ' ').trim();
  return line.length <= 34 && line.split(' ').filter(w => /[\p{L}\p{N}]/u.test(w)).length <= 7;
};

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  let job = null, desk = null, of = null, step = 0, title = null, end = null, secs = null, content = null;
  let long = '', sum = '', size = [0, 0], opening = null, curtain = null, dark = null;
  const over = glass.root.appendChild(kit.panel()); // the whole sentence of a long one
  over.classList.add('b-at', 'b-off', 'b-M', 'b-c');
  over.style.padding = 'calc(var(--b-u) * 4px) calc(var(--b-u) * 22px)';
  const seen = new Set(); // the lines of this job, their numbers blanked

  const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  function read() {
    if (!job) { of = null; content = null; long = ''; return; }
    const words = glass.words('isle').job ?? {};
    if (job.title !== of) { of = job.title; seen.clear(); secs = null; }
    const line = job.text.replace(/\d+/g, '#');
    if (!seen.has(line)) { seen.add(line); step++; }

    const small = job.text ? job.title : ''; // no line of its own: the title is the line
    if (!small) title = null;
    else if (title?.textContent !== small) title = el('span', 'b-S b-dim', small);

    const time = typeof job.time === 'number' ? mmss(Math.max(0, Math.ceil(job.time - 1e-6))) : job.time;
    const goal = job.act && job.title !== words.dusty ? link.now('goal') : null, mine = goal?.id?.startsWith('job:') ? goal : null;
    const order = mine && (job.key ? words[job.key] ?? job.text : mine.go);
    const last = order ? CLOCK_IN.exec(time ?? '')?.[0] ?? '' : time || (job.count ? (words.count ?? '').replace('{n}', job.count.n).replace('{of}', job.count.of) : '');
    if (!last) end = null;
    else if (end?.textContent.length !== last.length) { // another width: B1 draws it anew
      end = el('b', 'b-M', last);
      end.style.fontVariantNumeric = 'tabular-nums';
    } else end.textContent = last;

    const m = CLOCK.exec(last), left = m ? Number(m[1]) * 60 + Number(m[2]) : null;
    end?.classList.toggle('b-red', Boolean(job.low) || (left !== null && left <= 5));
    if (left !== secs) {
      if (secs !== null && left >= 1 && left <= 5 && left < secs && job.title !== words.dusty) link.sound('heart', { step: 5 - left });
      secs = left;
    }
    long = !order && job.text && !fits([job.title, job.text, last].filter(Boolean).join(' ')) ? job.text : '';
    content = order ? { text: order, after: end ?? undefined, key: job.key ? `${mine.id} ${job.key}` : mine.id, bad: job.key === 'slip' || job.key === 'away' }
      : { text: long ? job.title : job.text || job.title, before: long ? undefined : title ?? undefined, after: end ?? undefined, key: `job ${step}` };
  }

  // a part that comes late hears the old state once more: what is true now is asked for
  link.on('job', () => { job = link.now('job'); read(); });
  link.on('goal', () => { if (job) read(); });
  link.on('desk', m => { desk = m; });
  link.on('title', m => { opening = m; });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  // where B1's panel waits, this waits with it
  const hidden = () => desk || opening || curtain || glass.quiet || glass.get('titles')?.up || (dark?.why === 'drill' && dark.to > 0);

  return {
    wants() {
      if (!long || hidden()) return [];
      const S = glass.sizes(), now = `${long}|${S.W}x${S.H}`;
      if (now !== sum) {
        sum = now;
        over.textContent = long;
        over.style.maxWidth = `${S.panel.max}px`;
        size = kit.measure(over);
      }
      return [{ id: 'job:line', side: 'bottom', y: S.panel.y - size[1] - S.gap, w: size[0] + 1, h: size[1], strength: STRENGTH.strip }];
    },
    put(boxes) { kit.at(over, boxes['job:line'] ?? null); },
    frame() { glass.get('panel')?.set('job', desk ? null : content); },
    probe: () => ({}),
    size() { sum = ''; },
    end() {
      glass.get('panel')?.set('job', null);
      over.remove();
    },
  };
}
