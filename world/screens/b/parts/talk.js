// THE TALK (docs/visual-comm/plan-b.md 5.3, 5.4, 5.10, 5.11). The bubble of who speaks, cut into pages of at most 45 words
// (on the climb, of what the rows leave of 60: J2, F1-3; a thing's: what it is, alone, on the first; who it is from, what
// choosing means and the rest of its words on the second), its tail on the speaker or on the thing; a calm one without a
// tail for what nobody says. In it: the title, the two numbers of a locked door, what slips out letter by letter, what
// "think first" showed (a page of its own, edged in mint) and why it is true of real AI. What was still being said before the card is in the log, not on it (J2, F1-3). A contest
// has no title, and no bubble where nobody says anything: its bar says the rest (contest.js). Over you your last words, and
// the answer you just gave for 1.2 s; a photo in the free column; a long talk or many answers stands you higher. The rows
// are answers.js's, the chips numbers.js's.
// Packet B2.   glass.get('talk') → { more(): another page is to come, next(), raised(): you stand higher,
//              size(): the bubble's { w, h } }
import { STRENGTH } from '../place.js';
import { NUMBER_ICON } from '../kit.js';
import { pages, countWords } from '../bubble.js';

const FIT = [45, 35, 25];    // words a page
const CARD = 60, LEAST = 14; // on the climb, words a card with its rows (J2, F1-3): a page gets what they leave, at least LEAST
const LONG = 35, MANY = 3;   // from a page this long, or more answers than this, you stand higher
const SLIP = 32;             // letters a second, for what slips out
const SAID = 1.2;            // s: your words over you
const WIDER = 1.25;          // under answers that stand high (six, in a small window) a wider bubble is a lower one
const BAR = 844;             // a contest's bar (contest.js), with its edges: the bubble leaves it the middle, over its lock
// darker than the kit's bubble and not see-through, with a soft light of its own colour round it: without them, who speaks
// does not stand off enough from a dark island or a red sky (15 to 24 of the 25 that check/b.mjs asks). The bubble of the
// talk only, and its tail with it
const FILL = 'color-mix(in srgb, var(--b-tint) 3%, #00040A)';
const HALO = '0 0 calc(var(--b-u) * 56px) calc(var(--b-u) * 18px) color-mix(in srgb, var(--b-tint) 45%, rgba(190, 205, 255, .72))';
const DARK = `.b-bubble[data-talk] > .b-bubble__box { background: ${FILL}; box-shadow: ${HALO}; } .b-tail[data-talk] { color: ${FILL}; }`;

export function create(glass) {
  const { kit, link } = glass;
  let card = null, key = '', list = [], page = 0, laid = null, under = 0, wide = false, wider = false, threads = false;
  let bubble = null, grow = false, toMint = false, decided = false, raised = false;
  let own = null, picked = null, photo = null, slip = null, clock = 0, built = 0;
  const dark = document.head.appendChild(document.createElement('style'));
  dark.textContent = DARK;

  const wanted = m => Boolean(m && m.kind !== 'end' && !m.self); // an end card is ending.js's, what you are is mind.js's
  const identity = m => JSON.stringify([m.kind, m.id, m.title, m.who, m.body]);
  const ui = () => glass.game.ui ?? {};
  const words = () => glass.words('talk');
  const fill = (text, values) => String(text ?? '').replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
  const wordsOn = p => countWords(p.said.map(s => s.text).join(' '));
  const silent = m => Boolean(m.duel) && !list.some(p => p.said.length); // a contest where nobody says anything: no bubble
  const more = () => Boolean(card) && page < list.length - 1;
  const thing = m => Boolean(m.about?.startsWith?.('thing:') && m.options?.some(o => o.mark)); // a thing that you choose for
  const climbing = () => link.now('settings')?.chapter === 'climb';

  // ---- what stands in the bubble ----
  const small = (cls, ...kids) => kit.el('p', `b-S${cls ? ` ${cls}` : ''}`, ...kids);
  function pagesOf(m, max) {
    const talk = m.talk ?? [], cut = said => { const made = pages(said, { max, min: climbing() ? 5 : 12 }); return made.length ? made : [[]]; };
    const all = thing(m) ? [...cut(talk.slice(0, 1)), ...cut(talk.slice(1))] : cut(talk);
    const out = all.map(said => ({ // what slips out says first how it came out
      said: said.flatMap(s => (s.kind === 'slip' && s.how ? [{ kind: 'told', text: `${s.how}:`, label: true }, s] : [s])),
    }));
    if (m.mint) out.push({ said: [{ kind: 'told', text: m.mint }], mint: true });
    return out;
  }
  const subline = m => [m.sub, m.calls && fill(ui().parts?.calls ?? '{name}', { name: m.calls })].filter(Boolean).join(' · ');
  function explain(text) { // said once: a mint dot before it
    const dot = kit.el('i');
    Object.assign(dot.style, { display: 'inline-block', width: 'calc(var(--b-u) * 10px)', height: 'calc(var(--b-u) * 10px)', borderRadius: '50%', background: 'var(--b-mint)', marginInlineEnd: 'calc(var(--b-u) * 10px)' });
    return small('', dot, text);
  }
  function lockRow({ key: what, has, needs }) { // "your trust 20", a bar filled as far as you got, "needs 40"
    const bar = kit.el('div'), full = kit.el('div');
    Object.assign(bar.style, { flex: '1', minWidth: 'calc(var(--b-u) * 60px)', height: 'calc(var(--b-u) * 14px)', borderRadius: '99px', overflow: 'hidden', background: 'rgba(191, 208, 234, .25)' });
    Object.assign(full.style, { height: '100%', width: `${Math.round(100 * Math.min(1, Math.max(0, has / needs || 0)))}%`, background: what === 'hacking' ? 'var(--b-pink)' : 'var(--b-green)' });
    bar.append(full);
    const row = kit.el('div', 'b-S', kit.icon(NUMBER_ICON[what]), kit.el('b', '', fill(words()[what], { n: has })), bar, kit.el('b', '', fill(words().needs, { m: needs })));
    Object.assign(row.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 10px)', marginTop: 'calc(var(--b-u) * 10px)', whiteSpace: 'nowrap' });
    return row;
  }
  function goOn(optional) { // [Space] go on: a press of Space, or a click on it. optional: calm, the answers come first
    const row = kit.el('div', optional ? 'b-dim' : 'b-gold', kit.cap('jump', { size: 'small', state: optional ? 'plain' : 'now' }), kit.el('span', 'b-S', kit.word('goOn')));
    row.dataset.press = 'jump';
    Object.assign(row.style, { display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 'calc(var(--b-u) * 12px)', marginTop: 'calc(var(--b-u) * 8px)' });
    return row;
  }
  function realBox(why) {
    const box = kit.el('div', '', kit.el('span', 'b-bubble__real', ui().parts?.real ?? ''), small('b-bubble__told', why));
    Object.assign(box.style, { border: '2px solid var(--b-mint)', borderRadius: 'calc(var(--b-u) * 10px)', padding: 'calc(var(--b-u) * 6px) calc(var(--b-u) * 14px)', marginTop: 'calc(var(--b-u) * 10px)' });
    return box;
  }

  function spec(i) {
    const m = card, P = list[i], first = i === 0 && !P.mint, S = glass.sizes(), about = i === (thing(m) ? 1 : 0) && !P.mint;
    const last = !P.mint && !P.why && (i === list.length - 1 || Boolean(list[i + 1].mint || list[i + 1].why)); // the last page of what is said
    const kind = P.mint ? 'real' : m.kind === 'call' ? 'phone' : m.kind === 'radio' ? 'radio' : m.who || /^(thing|person):/.test(m.about ?? '') ? 'speech' : 'told';
    const title = !m.duel && m.title && m.title.trim().toLowerCase() !== (m.who ?? '').trim().toLowerCase(); // not when it says only the name
    const before = [];
    if (first && title) { const head = kit.el('p', 'b-M', m.title); head.style.fontWeight = '700'; before.push(head); }
    if (about) { // who it is from: a thing's on its second page
      if (m.meta?.length) before.push(small('b-dim', m.meta.join(' · ')));
      if (m.first && !m.duel) before.push(explain(m.first)); // a contest's stands under its bar (contest.js)
      if (threads) before.push(explain(words().threads)); // what the three threads of a thing are (thing.js keeps it)
    }
    // why it is true has its own page where layout() gave it one, goes with the thought when there is one, else at the end
    const why = m.why && (list.some(p => p.why) ? P.why : list.some(p => p.mint) ? P.mint : last);
    const after = [
      m.lock && lockRow(m.lock),
      i < list.length - 1 && goOn(thing(m)),
      last && m.note && !m.duel && small('b-dim', m.note), // in a contest the note stands under its bar (contest.js)
      why && realBox(m.why),
    ].filter(Boolean);
    return {
      id: 'talk', kind, name: P.mint ? null : m.who || null, sub: P.mint ? '' : subline(m), tint: m.tint, who: m.who || null,
      from: m.about ?? undefined, talk: P.said, page: [i + 1, list.length], real: P.mint ? words().thought : null,
      before, after, width: wider ? Math.round(S.bubble.wide * WIDER) : m.duel ? Math.min(S.bubble.w, Math.floor((S.W - BAR * S.u) / 2 - S.left - S.gap)) : wide ? S.bubble.wide : S.bubble.w,
    };
  }
  // what the bubble does not draw by itself: the line that says how it slipped out, small
  function decorate() {
    const text = bubble.box.querySelector('.b-bubble__text');
    if (!text || text.dataset.done) return false;
    text.dataset.done = '1';
    list[page].said.forEach((s, i) => { if (s.label) text.children[i]?.classList.add('b-S', 'b-dim'); });
    return true;
  }
  function show() {
    bubble.set(spec(page));
    decorate();
    bubble.refresh();
  }
  const rowsHigh = () => glass.get('answers')?.height() ?? 0;
  function layout() { // pages that fit under the bubble's height; first fewer words a page, then more width
    const S = glass.sizes(), now = page, rows = glass.get('answers');
    under = rowsHigh();
    built = rows?.built() ?? 0;
    const top = link.now('hud')?.traits?.length ? S.bubble.under : S.bubble.y; // under your numbers, which stand still
    const above = Math.min(S.answers.y, S.foot - under) - S.gap - 1; // above the answers. Too low under your numbers for a
    const room = Math.min(S.bubble.h, above - (above - top < S.px(260) ? S.other.y : top)); // page: beside them (J2, F1-8)
    const head = [card.who, subline(card), card.title, !card.duel && card.first, card.meta?.join(' ')].filter(Boolean).join(' ');
    const spare = climbing() ? CARD - (rows?.words() ?? 0) - countWords(head) - (card.lock ? 4 : 0) : 45; // 4: "trust 20 … needs 40"
    const fits = () => list.every((_, i) => { page = i; bubble.set(spec(i)); decorate(); return bubble.want().h <= room; });
    search: for (wider of [false, true]) {
      for (const max of FIT) {
        list = pagesOf(card, Math.min(max, Math.max(LEAST, spare)));
        const holds = list.find(p => p.mint) ?? list.at(-1); // where why it is true would stand: over the budget, it gets its own page
        if (climbing() && card.why && wordsOn(holds) + countWords(card.why) + (holds.mint ? 7 : 3) > spare) list.push({ said: [], why: true }); // +: the box's labels
        wide = list.some(p => !p.mint && wordsOn(p) > 30);
        if (fits()) break search;
      }
    }
    page = Math.min(now, list.length - 1);
    laid = S;
    show();
  }
  // letter by letter: the letters that are not out yet hold their places
  function reveal() {
    const i = list[page]?.said.findIndex(s => s.kind === 'slip') ?? -1;
    const p = i < 0 ? null : bubble.box.querySelector('.b-bubble__text')?.children[i];
    if (!p) return;
    const text = list[page].said[i].text, at = `${key} ${page}`;
    if (slip?.at !== at) slip = { at, from: clock };
    const n = glass.calm ? text.length : Math.min(text.length, Math.floor((clock - slip.from) * SLIP));
    if (p.dataset.n === String(n)) return;
    p.dataset.n = String(n);
    const rest = kit.el('span', '', text.slice(n));
    rest.style.visibility = 'hidden';
    p.replaceChildren(text.slice(0, n), rest);
  }
  function appear(box) { // it grows out of the speaker
    if (glass.calm) return;
    const from = card.about ? link.where(card.about) : null;
    bubble.box.style.transformOrigin = from && !from.out && from.ahead !== false ? `${from.x - box[0]}px ${from.y - box[1]}px` : '50% 100%';
    bubble.box.animate([{ scale: .6, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 200, easing: 'ease-out' });
  }

  // ---- over you: your last words, three dots while you think, the answer you just gave ----
  function ownWords() {
    if (picked && clock < picked.until) return picked;
    if (!card) return null;
    if (card.thinking) return { dots: true };
    if (page > 0) return null;
    const said = typeof card.said === 'string' ? card.said : card.said?.text;
    if (said) return { text: said, how: 'said' };
    return card.you?.text ? { text: card.you.text, how: card.you.how } : null;
  }
  function retell() {
    const next = ownWords(), id = next ? JSON.stringify([next.text, next.how, next.dots]) : '';
    if (id === (own?.id ?? '')) return;
    own?.bubble.end();
    own = null;
    if (!next) return;
    const b = glass.bubble({
      id: 'talk:you', kind: next.how === 'said' ? 'aloud' : 'self', from: 'you', who: 'you',
      talk: next.dots ? [] : [{ kind: 'speech', text: next.text }], before: next.dots ? [kit.dots()] : [], max: Math.round(460 * glass.sizes().u),
    });
    Object.assign(b.box.style, { fontSize: 'var(--b-S)', lineHeight: 'calc(var(--b-S) * 1.3)' });
    own = { id, bubble: b };
  }

  // ---- the photo, in the free column ----
  const SHAPE = { fish: [212, 248] }, ANY = [320, 180]; // design px of a photo: the fish one is upright
  let framed = ANY;
  function photoFor(m) {
    photo?.remove();
    photo = null;
    if (!m.picture) return;
    framed = SHAPE[m.picture] ?? ANY;
    const img = kit.el('img');
    img.alt = '';
    img.src = new URL(`../../../assets/window/${m.picture}.jpg`, import.meta.url).href;
    Object.assign(img.style, { display: 'block', width: `calc(var(--b-u) * ${framed[0]}px)`, height: `calc(var(--b-u) * ${framed[1]}px)`, objectFit: 'cover', objectPosition: SHAPE[m.picture] ? '50% 50%' : '50% 74%' });
    const rim = kit.el('div', '', img);
    Object.assign(rim.style, { padding: 'calc(var(--b-u) * 8px)', background: 'var(--b-white)', borderRadius: 'calc(var(--b-u) * 4px)', rotate: '-3deg', boxShadow: '0 calc(var(--b-u) * 8px) calc(var(--b-u) * 30px) rgba(0, 0, 0, .5)' });
    photo = glass.root.appendChild(kit.el('div', 'b-at b-off', rim));
    photo.dataset.bCheckPicture = ''; // check/b.mjs: a picture of the world, not glass: its colours are its own
  }

  // ---- you stand higher ----
  function stand(up, less) { // less: not all the way up (before Moti)
    const S = glass.sizes(), to = up ? { ...S.raised, ...less } : { ...S.you, far: 1, secs: .45 };
    if ((up && to.y) === raised) return;
    raised = up && to.y;
    link.send('frame', to);
  }

  // ---- the card ----
  function close() {
    card = null;
    key = '';
    list = [];
    page = 0;
    laid = null;
    decided = toMint = false;
    slip = null;
    bubble?.end();
    bubble = null;
    photo?.remove();
    photo = null;
  }
  function hear() {
    const m = link.now('card'); // not what the handler was given: a part that comes late may hear what was
    if (!wanted(m)) {
      if (card) { close(); stand(false); }
      retell();
      return;
    }
    if (bubble && identity(m) === key) {
      const was = card;
      card = m;
      if (m.mint && !was.mint) toMint = true; // "think first": its page comes when the thought is over
      if (!glass.sameCard(was, m)) laid = null;
    } else {
      close();
      card = m;
      key = identity(m);
      bubble = glass.bubble({ id: 'talk' });
      for (const node of [bubble.el, bubble.el.previousElementSibling]) node.dataset.talk = ''; // the kit puts the tail before it
      threads = Boolean(m.about?.startsWith?.('thing:') && m.options?.some(o => o.mark)) && glass.store.get('b.threads') !== '1';
      grow = true;
      photoFor(m);
    }
    bubble.el.style.filter = card.thinking ? 'brightness(.5)' : '';
    retell();
  }
  link.on('card', hear);
  glass.on('picked', ({ option }) => {
    picked = { text: option.label, how: option.say ? 'said' : 'did', until: clock + SAID };
    retell();
  });

  function next() {
    if (!more()) return;
    page++;
    show();
    retell();
  }
  glass.offer('talk', { more, next, raised: () => raised, size: () => (card && silent(card) ? undefined : bubble?.want()) }); // the last two: for contest.js
  const sheet = () => [...glass.root.querySelectorAll('.b-sheet')].some(n => n.getClientRects().length && !n.closest('.b-off'));
  glass.keys.on(6, (cap, down, event) => {
    if (!down || cap !== 'jump' || !more() || sheet()) return false;
    if (!event?.repeat) next();
    return true;
  });

  return {
    wants() {
      const S = glass.sizes(), out = [];
      if (card) {
        if (laid !== S || under !== rowsHigh() || built !== (glass.get('answers')?.built() ?? 0)) layout(); // the rows are measured after the first pass
        if (toMint && !card.thinking) {
          toMint = false;
          const i = list.findIndex(p => p.mint);
          if (i >= 0) { page = i; show(); retell(); }
        }
        const traits = link.now('hud')?.traits?.length;
        if (!silent(card)) out.push(bubble.want({ side: 'start', y: traits ? S.bubble.under : S.bubble.y, swap: true, otherY: S.other.y }));
        if (photo && !sheet()) out.push({ id: 'talk:photo', w: S.px(framed[0] + 16), h: S.px(framed[1] + 16), side: 'end', y: S.bubble.y, strength: STRENGTH.sign });
      }
      if (own) out.push(own.bubble.want({ how: 'over', ref: 'you', strength: STRENGTH.bubble - .5, gap: own.close ? S.gap : S.px(34) }));
      return out;
    },
    put(boxes) {
      if (bubble) {
        const box = boxes.talk ?? null;
        bubble.put(box);
        if (box && grow) { grow = false; appear(box); }
      }
      if (own && 'talk:you' in boxes && !boxes['talk:you']) own.close = true; // a lock or a face just above: nearer to you
      own?.bubble.put(boxes['talk:you'] ?? null);
      if (photo) kit.at(photo, boxes['talk:photo'] ?? null);
    },
    frame(t) {
      clock = t;
      if (picked && t >= picked.until) { picked = null; retell(); }
      if (!card || !laid) return;
      if (decorate()) bubble.refresh(); // drawn anew by itself, when its speaker left the picture or came back
      reveal();
      const rows = glass.get('answers');
      if (!decided && (rows?.height() || !card.options.length)) { // once a card, when its rows are measured: a view that has moved would move the choice back
        decided = true;
        const S = glass.sizes(), top = Math.min(S.answers.y, S.foot - (rows?.height() ?? 0));
        const you = link.where('you'), foot = Math.max(S.H * S.you.y + 40 * S.u, you && !you.out ? you.y + Math.max(you.r, 30 * S.u) : 0); // the foot of your circle
        const covered = top - 41 * S.u < foot; // 41: the point over the answers
        // before Moti you go up only as far as the rows make you: any more and his face leaves the picture (J2, F1-4)
        if (card.about === 'person:moti') stand(covered, { y: Math.max(S.raised.y, (top - 81 * S.u - S.gap) / S.H), far: 1 });
        else stand(covered || card.options.length > MANY || list.some(p => !p.mint && wordsOn(p) > LONG));
      }
    },
    probe: () => ({}),
    size() {
      laid = null;
      own?.bubble.end();
      own = null;
      retell();
    },
    end() {
      bubble?.end();
      own?.bubble.end();
      photo?.remove();
      dark.remove();
    },
  };
}
