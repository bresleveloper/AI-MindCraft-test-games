// The save (architecture.md, section 10). RULES' file. One entry in this browser for the game in progress, and beside it
// what stays when a new game starts: the chapters and endings you have been through. No data and no page is needed to
// load it, so boot.js and the title may ask it before anything else stands.
//
//   save.read() → the entry or null        save.write(entry) → kept?        save.forget()
//   save.starts() → { chapter: the state as that chapter started }          save.more() → { done: [chapter], endings: [id] }
//   save.broken: a save that could not be read was put aside (it is never thrown away)    save.works: false: no store
//   save.memory(): a test's address. From then on nothing is read from the browser and nothing is written to it
// For CORE and PLAY:
//   save.begin(chapter, { resume }) → { state, you, lights, seen }: resume and a save of that chapter: go on from it
//   save.entry(game, { you, lights, seen }) → the entry of this moment (game.snapshot(), three lines for CONTINUE)
//   save.keeper(() => entry or null) → { now(), soon(), onOther(fn), stop() }: the autosave. soon() after every card, part
//     and door; by itself every 30 s, and at once when the page is hidden. onOther: another tab has saved over this one
const KEY = 'aimindcraft-he-world', MORE = `${KEY}-more`;
export const FORMAT = 1;
// format n → a function that makes n + 1 of an entry: one small one for each step, and a test keeps a save of each format
export const UP = {};

let memory = null, works = true, broken = false;
const nothingDone = () => ({ done: [], endings: [] });

const store = {
  get(key) {
    try { return localStorage.getItem(key); } catch { works = false; return null; }
  },
  set(key, text) {
    try { localStorage.setItem(key, text); return true; } catch { works = false; return false; }
  },
  drop(key) {
    try { localStorage.removeItem(key); } catch { works = false; }
  },
};

// an entry of an older format, step by step up to today's. → the entry, or null when it is no save of ours or newer
function lift(entry) {
  if (!entry || entry.game !== 'world' || !entry.state || !(entry.format <= FORMAT)) return null;
  while (entry.format < FORMAT) {
    if (!UP[entry.format]) return null;
    entry = { ...UP[entry.format](entry), format: entry.format + 1 };
  }
  return entry;
}

export const save = {
  memory() { memory ??= { entry: null, more: nothingDone() }; },
  get works() { return works; },
  get broken() { return broken; },
  read() {
    if (memory) return memory.entry;
    const text = store.get(KEY);
    if (text === null) return null;
    let entry = null;
    try { entry = lift(JSON.parse(text)); } catch { /* not a save: put aside below */ }
    if (entry) return entry;
    broken = true; // it is kept under another name, and the title says so
    if (store.set(`${KEY}-broken`, text)) store.drop(KEY);
    return null;
  },
  write(entry) {
    // a door pressed by mistake does not write over CONTINUE: another game is kept once something is done in it
    const old = this.read();
    if (old && old.state.game !== entry.state.game && untouched(entry.state)) return true;
    const more = through(this.more(), entry);
    if (memory) {
      Object.assign(memory, { entry, more });
      return true;
    }
    store.set(MORE, JSON.stringify(more));
    return store.set(KEY, JSON.stringify(entry));
  },
  more() {
    if (memory) return memory.more;
    try { return { ...nothingDone(), ...JSON.parse(store.get(MORE) ?? '{}') }; } catch { return nothingDone(); }
  },
  starts() { return this.read()?.starts ?? {}; },
  forget() { // the game in progress. What you have been through stays
    if (memory) memory.entry = null;
    else store.drop(KEY);
  },

  begin(chapter, { resume } = {}) {
    const entry = resume ? this.read() : null;
    if (!entry || entry.chapter !== chapter) return { state: null, you: null, lights: null, seen: null };
    return { state: entry.state, you: entry.you ?? null, lights: entry.lights ?? null, seen: entry.seen ?? null };
  },
  entry(game, { you = null, lights = null, seen = null } = {}) {
    const state = game.snapshot(), old = this.read(), begun = game.begun?.();
    const starts = old && old.state.game === state.game ? { ...old.starts } : {}; // another game: its starts are gone
    if (begun) starts[begun.chapter] ??= begun;
    return {
      format: FORMAT, game: 'world', at: Date.now(), name: state.name, chapter: state.pending ?? state.chapter,
      state, you, lights, seen, tell: game.recap?.() ?? [], starts,
    };
  },

  // at most once in 2 s, when the page has nothing to do
  keeper(entry) {
    const every = 30000, gap = 2000, page = globalThis.document, idle = globalThis.requestIdleCallback ?? (f => setTimeout(f, 0));
    let timer = null, last = 0, told = () => {};
    const now = () => {
      clearTimeout(timer);
      timer = null;
      const made = entry();
      if (!made) return;
      last = Date.now();
      this.write(made);
    };
    const soon = () => { timer ??= setTimeout(() => idle(now, { timeout: 1000 }), Math.max(0, gap - (Date.now() - last))); }; // a busy picture is never idle
    const hidden = () => { if (page.visibilityState === 'hidden') now(); };
    const other = e => { if (e.key === KEY && e.newValue) told(); };
    const beat = setInterval(soon, every);
    globalThis.addEventListener?.('pagehide', now);
    page?.addEventListener('visibilitychange', hidden);
    if (!memory) globalThis.addEventListener?.('storage', other);
    return {
      now, soon,
      onOther(fn) { told = fn; },
      stop() {
        clearTimeout(timer);
        clearInterval(beat);
        globalThis.removeEventListener?.('pagehide', now);
        page?.removeEventListener('visibilitychange', hidden);
        globalThis.removeEventListener?.('storage', other);
      },
    };
  },
};

const untouched = s => !s.history?.length && !Object.keys(s.read ?? {}).length && !Object.keys(s.opened ?? {}).length;

// what you have been through, for the doors of the title: every chapter left behind, and every ending
function through(more, entry) {
  const done = new Set(more.done), endings = new Set(more.endings), state = entry.state;
  for (const id of state.started ?? []) if (id !== entry.chapter) done.add(id);
  if (state.over) { done.add(state.chapter); endings.add(state.over); }
  return { done: [...done], endings: [...endings] };
}
