// WHAT IS SAID WHILE YOU WALK (docs/visual-comm/plan-b.md 5.3, 5.9). A line by somebody in the picture stands in their
// bubble (the other one's white, yours to yourself with three dots), any other line in the strip over the bottom middle; a
// second page comes after its share of the reading time. The pages are short, for you read them while you walk, and what
// a line says of real AI comes last, on pages of its own. In the strip too: what a lesson says when nobody says it ("The
// button folds the list."), "too steep", the news of a new day, and a new goal's whole sentence while nobody speaks.
// The tale of what was before you came is shown only while nothing else much is up: the log keeps it.
//   glass.get('strip').sentence(text, also, { stay })   .news([lines])   .el (while it is up)
//   .words: of the line that is on the glass · .reading: it is still being read (the goal and the day step aside)
// Packet B1.
import { STRENGTH } from '../place.js';
import { pages, countWords } from '../bubble.js';

// words a page, so that at most 25 stand on the glass (rule 11): of speech, and of the why under its label · s
const PAGE = 16, WHY = 12, TOUCH = 2, GIVE_UP = 20;
const ENDED = 20; // words: how the race ended is up whole, for you stand on ENTER and Moti waits no longer (game/play.js)
const readFor = text => Math.min(14, Math.max(3.2, 1.9 + countWords(text) * .33)); // s: as the game reads its own (mouth.js)

export function create(glass) {
  const { kit, link } = glass;
  const node = glass.root.appendChild(kit.panel());
  node.classList.add('b-at', 'b-off', 'b-c');
  node.style.padding = 'calc(var(--b-u) * 12px) calc(var(--b-u) * 28px)';
  let line = null, lesson = null, goal = null, card = null, film = null, title = null, curtain = null, dark = null, first = null, job = null, ended = false;
  let run = null, touch = null, sentence = null, news = [], size = [0, 0], drawn = '';

  const label = () => glass.game.ui?.parts?.real ?? '';
  const words = text => kit.sentence(kit.el('p', 'b-M'), text, { size: 'small', state: 'plain' });

  // ---- a line: its pages, and which one is up ----
  function newRun() {
    run?.bubble?.end();
    run = null;
    if (!line) return;
    const talk = line.talk?.length ? line.talk : line.text ? [{ kind: 'speech', text: line.text }] : [];
    const inBubble = line.from !== null && line.from !== undefined && line.kind !== 'told';
    const list = [
      ...pages(talk, { max: ended ? ENDED : PAGE, min: 5 }).map(said => ({ said, why: null })),
      ...pages(line.why ? [{ kind: 'told', text: line.why }] : [], { max: WHY, min: 5 }).map(p => ({ said: [], why: p[0].text })),
    ];
    if (!list.length) list.push({ said: [], why: null });
    const counts = list.map(p => (p.why ? countWords(p.why) + countWords(label()) : p.said.reduce((n, s) => n + countWords(s.text), 0)) || 1);
    run = { id: line.id, line, list, counts, secs: line.secs || readFor(line.text || line.why || ''), t: 0, page: 0, bubble: null, inBubble };
    ended = false;
  }

  const pageAt = t => {
    const all = run.counts.reduce((a, b) => a + b, 0);
    let sum = 0;
    for (let i = 0; i < run.counts.length; i++) {
      sum += run.counts[i];
      if (t < run.secs * sum / all) return i;
    }
    return run.counts.length - 1;
  };

  function spec(i) {
    const l = run.line, mine = l.from === 'you', other = l.from === 'other', real = l.kind === 'real', page = run.list[i];
    return {
      id: `line:${l.id}`, kind: real ? 'real' : other ? 'other' : mine ? (l.loud ? 'aloud' : 'self') : 'speech',
      name: mine || other ? '' : l.name, tint: l.tint, from: l.from, who: l.who ?? l.name,
      talk: page.why ? [{ kind: 'told', text: page.why }] : page.said, page: [i + 1, run.list.length], real: real ? label() : null,
      before: page.why && !real ? [kit.el('div', 'b-bubble__real', label())] : [],
      max: glass.sizes().bubble.w,
    };
  }
  function show(i) { // the page in their bubble; the why has the mint edge
    if (run.bubble) run.bubble.set(spec(i));
    else run.bubble = glass.bubble(spec(i));
    const mint = run.list[i].why ? 'var(--b-mint)' : ''; // the border of a spoken one, the rim of a calm one (kit.css)
    run.bubble.box.style.borderColor = mint;
    kit.rim(run.bubble.box, mint);
  }

  // ---- what stands in the strip, the first of these that is there ----
  function content() {
    if (touch) return { key: `touch ${touch.text}`, kind: 'words', text: touch.text };
    if (lesson?.by === 'nobody' && lesson.say) return { key: `lesson ${lesson.id}`, kind: 'words', text: lesson.say };
    if (run && !run.bubble && !run.inBubble && !crowded()) return { key: `line ${run.id} ${run.page}`, kind: 'line' };
    if (news.length) return { key: `news ${news[0].text}`, kind: 'words', text: news[0].text };
    if (sentence && !line && !sentence.wait) return { key: `goal ${sentence.text} ${sentence.also}`, kind: 'goal' };
    return null;
  }

  function draw(what) {
    const S = glass.sizes(), key = `${what.key}|${S.W}x${S.H}`;
    if (key === drawn) return;
    drawn = key;
    let kids;
    if (what.kind === 'words') kids = [words(what.text)];
    else if (what.kind === 'goal') {
      const also = sentence.also && kit.sentence(kit.el('p', 'b-S b-dim'), sentence.also, { size: 'small', state: 'plain' });
      kids = [words(sentence.text), also];
    } else if (run.list[run.page].why) {
      kids = [kit.el('div', 'b-bubble__real', label()), Object.assign(words(run.list[run.page].why), { className: 'b-M b-bubble__told' })];
    } else {
      const l = run.line, who = l.name && l.from !== 'you' ? kit.el('span', '', `${l.name}: `) : null;
      if (who) { who.style.color = l.tint; who.style.fontWeight = '700'; }
      kids = run.list[run.page].said.map((piece, i) => {
        const p = words(piece.text);
        if (piece.kind === 'told') p.classList.add('b-bubble__told');
        if (i === 0 && who) p.prepend(who);
        return p;
      });
      if (l.kind === 'real') kids.unshift(kit.el('div', 'b-bubble__real', label()));
    }
    node.replaceChildren(...kids.filter(Boolean));
    kit.rim(node, what.kind === 'line' && (run.line.kind === 'real' || run.list[run.page].why) ? 'var(--b-mint)' : '');
    node.style.maxWidth = `${S.strip.w}px`;
    const [w, h] = kit.measure(node);
    size = [w + 1, h]; // whole pixels: a part of one less would wrap it
  }

  link.on('line', m => { const was = line?.id; line = m; if (m?.id !== was) newRun(); else if (run) run.line = m; });
  link.on('lesson', m => { lesson = m; });
  link.on('first', m => { ended ||= first?.phase === 'race' && m?.phase === 'over'; first = m; }); // the next line says how
  link.on('goal', m => { goal = m; if (sentence && sentence.of !== m?.id) sentence = null; }); // another goal: that was the last one's
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('title', m => { title = m; if (m) { sentence = touch = null; news = []; } });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  link.on('job', m => { job = m; });
  link.on('touch', m => { touch = { text: m.text, left: TOUCH }; });

  glass.offer('strip', {
    sentence(text, also = null, { stay = false } = {}) {
      if (text) sentence = { of: goal?.id, text, also, stay, left: readFor(`${text} ${also ?? ''}`), waited: 0, wait: false };
    },
    news(lines) {
      const list = lines?.length ? pages([{ kind: 'told', text: lines.join(' ') }], { max: PAGE, min: 5 }) : [];
      news.push(...list.map(p => ({ text: p.map(s => s.text).join(' '), left: null })));
    },
    get el() { return node.classList.contains('b-off') ? null : node; },
    get words() { return run && !shut() && !crowded() ? run.counts[run.page] : 0; },
    get reading() { return Boolean(run) && run.t < run.secs; },
  });
  // much else is up: your job, a title, a new day, adverts, the radio, HAT's race
  const crowded = () => Boolean(run?.line.tale && (job || glass.get('titles')?.up || glass.get('stickers')?.up || glass.get('radio')?.up || glass.get('sprint')?.rule));

  const sheet = () => [...glass.root.querySelectorAll('.b-sheet')].some(n => n.getClientRects().length && !n.closest('.b-off'));
  const shut = () => card || title || curtain || (glass.quiet && !(film && !sheet())) || (dark?.why === 'drill' && dark.to > 0);

  return {
    wants() {
      if (shut()) return [];
      const what = content(), wants = [];
      if (what) {
        draw(what);
        wants.push({ id: 'strip', side: 'bottom', foot: glass.sizes().strip.foot, w: size[0], h: size[1], strength: STRENGTH.strip });
      }
      if (run?.bubble) { // a pixel more than it measured: the sizes are rounded, and its longest line would wrap under its box
        const want = run.bubble.want();
        wants.push({ ...want, w: want.w + 1 });
      }
      return wants;
    },
    put(boxes) {
      kit.at(node, boxes.strip ?? null);
      if (run?.bubble) run.bubble.put(boxes[`line:${run.id}`] ?? null);
    },
    frame(t, dt) {
      if (shut()) { // the card says it now; after it, the line goes on from here
        if (run?.bubble) { run.bubble.end(); run.bubble = null; }
        return;
      }
      if (touch && (touch.left -= dt) <= 0) touch = null;
      if (run) {
        run.t += dt;
        const page = pageAt(run.t), turned = page !== run.page;
        if (turned) { run.page = page; link.sound('key', { loud: .5 }); }
        const here = run.inBubble && link.where(run.line.from) !== null, up = here && !crowded();
        if (up && (!run.bubble || turned)) show(run.page);
        else if (!up && run.bubble) { run.bubble.end(); run.bubble = null; }
        run.inBubble &&= here; // nowhere to hang it: the strip says it
      }
      if (news.length) {
        news[0].left ??= readFor(news[0].text);
        if (!touch && !(run && !run.inBubble) && (news[0].left -= dt) <= 0) news.shift();
      }
      if (sentence) {
        const you = link.you(), speed = you?.speed ?? 0;
        sentence.wait = speed > 1.5 && countWords(sentence.text) + countWords(goal?.go ?? '') > 18; // at a run, no long ones
        const up = content()?.kind === 'goal';
        if (up) sentence.left -= dt;
        else sentence.waited += dt;
        if (sentence.waited > GIVE_UP || (sentence.stay ? speed > .5 && up : sentence.left <= 0)) sentence = null;
      }
    },
    probe: () => ({}),
    size() { drawn = ''; },
    end() { run?.bubble?.end(); node.remove(); },
  };
}
