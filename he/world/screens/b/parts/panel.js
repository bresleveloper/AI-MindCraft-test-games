// THE GOLD PANEL (docs/visual-comm/plan-b.md 5.9, 5.19). A new goal stands here in its short line for 6 s or 12 m, its whole
// sentence over it in the strip; then the panel shrinks and flies into the sign over the goal. You stand still for 8 s: it
// comes back, with the second line. It waits while somebody talks, a title stands there, or a lesson has its own panel (and
// while a line is read as you walk, a new one does not come; one that stands there stays); a
// film that wants your feet (its goal is named show:…) does not make it wait. A line that starts with ↑ is the order of your
// first steps (the climb's): it comes when the story is silent, and stands until you take them (J2, F1-6).
// Other parts fill it through the glass (the job, the boat), and then it stays, gold while new and calm after:
//   glass.get('panel').set(name, { text, before?, after?, bad?, key?, calm?, hold?, film?, must? } | null)   before, after:
//   nodes that their part updates. calm: never gold. hold: gold for as long as it stands (the one line at the glass, where
//   no sign stands). film: it stands while a film plays (the film wants your feet, and waits).
//   must: it stands in the first minutes too (the name's question)
//   glass.get('panel').gold, .up
// Packet B1.
import { STRENGTH } from '../place.js';

const SHOW = 6, FAR = 12, STILL = 8, AGAIN = 60; // s, m, s · s: a goal that comes back within a minute is not new
const QUIET = 1, FIRST_STEPS = 1.5; // s without a line before your first order · m: it has been taken
const nodes = x => [x ?? []].flat();

export function create(glass) {
  const { kit, link, turns } = glass;
  const node = glass.root.appendChild(kit.goldPanel(''));
  node.classList.add('b-at', 'b-off');
  let goal = null, lesson = null, first = null, card = null, film = null, title = null, curtain = null, dark = null;
  let cur = null, job = null, me = null, still = 0, reminded = false, clock = 0, anim = null, drawn = '', shownNodes = [], size = [0, 0], quiet = 0;
  const told = new Map(), jobs = new Map(); // goal id → when it was last the goal · name → what another part puts here

  const sheet = () => [...glass.root.querySelectorAll('.b-sheet')].some(n => n.getClientRects().length && !n.closest('.b-off'));
  const blocked = what => {
    const asks = what ? what.film : goal?.id?.startsWith('show:'), feet = Boolean(film) && Boolean(asks) && !sheet(); // the film waits for you
    const lessons = first?.phase === 'lessons' && !what?.must; // must: the question over an open field waits for no lesson
    return card || (film && !feet) || title || curtain || (glass.quiet && !feet) || lessons || Boolean(lesson?.go)
      || glass.get('titles')?.up || (dark?.why === 'drill' && dark.to > 0);
  };
  const talking = () => Boolean(glass.get('strip')?.reading && glass.get('strip').words > 3); // a walk shows 25 words at most
  const firstOrder = () => Boolean(goal?.go?.startsWith('{up}'));

  function start(again = false) {
    anim?.cancel();
    anim = null;
    cur = { left: SHOW, walked: 0, flying: false };
    told.set(goal.id, clock);
    // the whole sentence over it, unless the short line already is the whole of it
    const more = goal.text !== goal.go, also = again ? goal.also : null;
    glass.get('strip')?.sentence(more ? goal.text : also, more ? also : null, { stay: again });
  }

  function drop() {
    cur = null;
    anim?.cancel();
    anim = null;
  }

  // shrink, fly to the sign, and there it is: the sign fills with gold
  function fly() {
    const mine = cur;
    mine.flying = true;
    const landed = () => {
      if (cur !== mine) return;
      cur = null;
      if (glass.get('sign')?.box) link.sound('glass', { loud: .5 });
    };
    turns.ask({
      name: 'panel', secs: .5, skip: landed, done: landed,
      go: () => {
        const to = glass.get('sign')?.box, from = node.getBoundingClientRect();
        if (cur !== mine) return;
        anim = node.animate([{ translate: '0 0', scale: '1', opacity: 1 }, to
          ? { translate: `${to[0] + to[2] / 2 - from.x - from.width / 2}px ${to[1] + to[3] / 2 - from.y - from.height / 2}px`, scale: `${to[2] / from.width} ${to[3] / from.height}`, opacity: .3 }
          : { translate: '0 0', scale: '.9', opacity: 0 }], { duration: 500, easing: 'cubic-bezier(.55, 0, .75, .45)', fill: 'forwards' });
      },
    });
  }

  function draw(what, gold) {
    const S = glass.sizes(), before = nodes(what.before), after = nodes(what.after), extra = [...before, ...after];
    const sum = `${what.text}|${gold}|${what.bad}|${S.W}x${S.H}`;
    if (sum === drawn && extra.length === shownNodes.length && extra.every((n, i) => n === shownNodes[i])) return;
    drawn = sum;
    shownNodes = extra;
    kit.quiet(node, !gold);
    kit.sentence(node, what.text ?? '', { size: 56, state: gold ? 'now' : 'plain' });
    node.prepend(...before);
    node.append(...after);
    kit.rim(node, what.bad ? 'var(--b-red)' : '');
    node.style.whiteSpace = node.style.maxWidth = '';
    node.style.textAlign = 'center';
    let [w, h] = kit.measure(node);
    if (w > S.panel.max) { // a long one runs on to a second line
      node.style.whiteSpace = 'normal';
      node.style.maxWidth = `${S.panel.max}px`;
      [w, h] = kit.measure(node);
    }
    size = [Math.max(S.panel.min, Math.min(S.panel.max, w + 1)), Math.max(S.panel.h, h)];
  }

  link.on('goal', m => { goal = m; if (!m) drop(); });
  link.on('lesson', m => { lesson = m; });
  link.on('first', m => { first = m; });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('title', m => { title = m; if (m) { drop(); told.clear(); jobs.clear(); } });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });

  glass.offer('panel', {
    get gold() { return !node.classList.contains('b-off') && 'gold' in node.dataset; },
    get up() { return Boolean(cur) || jobs.size > 0; },
    set(name, content) { if (content) jobs.set(name, content); else jobs.delete(name); },
  });

  function frame(t, dt) {
    clock = t;
    const you = link.you(), moved = me && you ? Math.hypot(you.x - me.x, you.z - me.z) : 0, walk = moved < 4 ? moved : 0; // a warp is no walk
    me = you && { x: you.x, z: you.z };
    const moving = Boolean(you && (you.speed > .5 || you.air || you.water));
    if (moving) reminded = false;
    const content = [...jobs.values()].at(-1), wait = blocked(content);

    // what another part puts here: gold while it is new, then calm and it stays
    if (!content) job = null;
    else {
      const sum = content.key ?? content.text;
      if (job?.sum !== sum) {
        job = { sum, left: SHOW, walked: 0 };
        drop();
        if (content.bad && !glass.calm) kit.shake(node);
      }
      if (!wait) { job.left -= dt; job.walked += walk; }
    }

    if (goal && told.has(goal.id) && clock - told.get(goal.id) > AGAIN) told.delete(goal.id);
    // the lesson's own panel says it; in the race, the lesson's line says it, whatever its words
    if (goal && (lesson?.go === goal.go || (goal.id === 'race' && lesson?.id === 'race'))) { told.set(goal.id, clock); if (cur) drop(); }
    else if (goal && !content && !wait && !talking() && !told.has(goal.id) && (!firstOrder() || quiet >= QUIET)) start();
    else if (goal && told.has(goal.id)) told.set(goal.id, clock);
    quiet = talking() ? 0 : quiet + dt;
    if (cur && !cur.flying && talking() && firstOrder()) { drop(); told.delete(goal.id); } // the story first: the order after it

    if (cur && wait) { if (cur.flying) drop(); } // it waits, and goes on after
    else if (cur && !cur.flying) {
      cur.left -= dt;
      cur.walked += walk;
      if (firstOrder() ? cur.walked >= FIRST_STEPS : cur.left <= 0 || cur.walked >= FAR) fly();
    }

    // you stand still for 8 s after it has gone: the whole of it once more
    still = moving || cur || content || wait || talking() || !goal ? 0 : still + dt;
    if (still >= STILL && !reminded) { reminded = true; start(true); }
  }

  return {
    wants() {
      const content = [...jobs.values()].at(-1);
      const what = content ?? (cur && goal ? { text: goal.go } : null);
      if (!what || blocked(content)) return [];
      // in the race the sign over ENTER is the one gold thing (5.2): the goal's panel is calm there
      draw(what, content ? !content.calm && (content.hold || Boolean(job) && job.left > 0 && job.walked < FAR) : goal.id !== 'race');
      return [{ id: 'panel', side: 'bottom', y: glass.sizes().panel.y, w: size[0], h: size[1], strength: STRENGTH.panel }];
    },
    put(boxes) { kit.at(node, boxes.panel ?? null); },
    frame,
    probe: () => ({}),
    size() { drawn = ''; },
    end() { drop(); node.remove(); },
  };
}
