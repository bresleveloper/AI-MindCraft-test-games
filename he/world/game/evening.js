// What the evening was like, for the end card (plan M5, section 5). Pure: no page, no engine. SCREEN's file.
//   evening({ s, words, holds, quests, guests: 42 }) → { title, leftTitle, waitsTitle, tally, left, waits },
//   or null for an ending without an island behind it (then today's lists stay).
//   s: the state · holds(if) → boolean (core's; a small one of its own without it) · words: data/evening.json
// The words are not in endings.json: every key there counts as an ending.
import WORDS from './data/evening.json' with { type: 'json' };

export const PICTURES = WORDS.pictures; // the five ways through one door: [{ id, riddle }]
export const ISLAND_ENDINGS = PICTURES.map(p => p.id);
export const QUESTS = ['letter', 'queue', 'song', 'three', 'kevin', 'books', 'scary', 'dial', 'old', 'bottle', 'forum', 'readme'];
const MOST = { tally: 5, left: 3, waits: 3 };
const NOT_CARDS = new Set(['oldPhone']); // begins like a quest's card, and is none

const fill = (text, of) => text.replace(/\{(\w+)\}/g, (all, k) => of[k] ?? all);
const list = x => [x ?? []].flat();

// enough of core's conditions for the few that the words use
function own(s) {
  const check = c => Object.entries(c ?? {}).every(([key, x]) => {
    if (key === 'flag') return list(x).every(f => s.flags?.[f]);
    if (key === 'job') return list(x).every(id => s.work?.done?.[id]);
    if (key === 'not') return !check(x);
    if (key === 'any') return list(x).some(check);
    return false;
  });
  return check;
}

// you have met somebody when a card of theirs has been shown: the ids of a quest's cards begin with its own
function met(s, id) {
  return Object.keys({ ...s.met, ...s.read }).some(k => !NOT_CARDS.has(k) && (k === id || (k.startsWith(id) && /^[A-Z]/.test(k.slice(id.length)))));
}

export function evening({ s, words, holds, quests, guests: of = 42 } = {}) {
  if (!s || !ISLAND_ENDINGS.includes(s.over)) return null;
  const W = words?.people ? words : WORDS, is = holds ?? own(s);
  // the twelve that the words know of. The data marks more jobs as quests (the blackout, the hat race): no small things
  const ids = QUESTS.filter(id => !quests?.length || quests.includes(id));
  const done = id => Boolean(s.work?.done?.[id]);
  const flag = f => Boolean(s.flags?.[f] || s.past?.day?.flags?.[f]);

  const n = s.num?.guests ?? 0;
  const promises = Object.values(s.promises ?? {}), m = promises.length, k = promises.filter(p => p === 'kept').length;
  const q = ids.filter(done).length, clean = s.work?.clean ?? 0, owes = s.debt?.n ?? 0;
  const promised = !m ? W.promises.never : m === 1 ? (k ? W.promises.oneKept : W.promises.oneNot)
    : k === m ? W.promises.all : k ? W.promises.some : W.promises.none;
  const tally = [
    fill(n >= of ? W.guests.all : n <= 8 ? W.guests.few : W.guests.some, { n }),
    fill(promised, { k, m }),
    fill(q >= ids.length ? W.quests.all : q > 1 ? W.quests.some : q ? W.quests.one : W.quests.none, { n: q }),
    owes ? fill(W.debt, { n: owes }) : null,
    flag('enterFirst') ? W.enterFirst : flag('enterSecond') ? W.enterSecond : null,
    clean > 1 ? fill(W.clean, { n: clean }) : null,
  ].filter(Boolean).slice(0, MOST.tally);

  // what you left behind: of each thing done, as you chose it. Still waiting: first whom you met and left, then the
  // others, in the order of the list
  const left = [], waits = [], unmet = [];
  for (const p of W.people) {
    if (p.if && !is(p.if)) continue;
    if (ids.includes(p.id) && done(p.id)) {
      const text = typeof p.left === 'string' ? p.left : list(p.left).find(l => !l.if || is(l.if))?.text;
      if (text) left.push(text);
    } else if (p.waits) {
      const known = p.id === 'little' ? false : p.id === 'shula' ? true : met(s, p.id);
      (known ? waits : unmet).push(p.waits);
    }
  }
  return {
    title: W.title, leftTitle: W.leftTitle, waitsTitle: W.waitsTitle,
    tally, left: left.slice(0, MOST.left), waits: [...waits, ...unmet].slice(0, MOST.waits),
  };
}
