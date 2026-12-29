// The needle of a contest or of a risk (docs/visual-comm/plan-b.md, 3.6): how long it runs, waits and stands, with today's
// numbers. How it moves is the set's: it gets the state `roll`, with where the number fell (luck) and the parts of the bar.
export const RUN = 1500;     // ms: the needle runs
export const BEAT = 130;     // ms: in a contest it stops, waits a beat,
export const VERDICT = 1600; // ms: and the big word stands
export const HOLD = 900;     // ms: a risk has no big word: you look at what came out

// tell(model | null): the state `roll`
export function createNeedle({ clock: { later, stop }, tell }) {
  let run = null; // the needle that runs: { skip(), quit() }
  // { kind: 'contest'|'risk', id, luck, rows: [{ id, p, name, tone }], word: { name, text } | null }. onStop(id): when what came
  // out is told, so that the numbers change with it. still: it stops at once (calm). → resolves when it has gone
  function roll({ kind, id, luck, rows, word }, onStop, still = false) {
    run?.quit();
    return new Promise(done => {
      let timer = 0, stopped = false, told = false;
      const state = (phase, ms, big = null) => tell({ kind, phase, luck, rows, id, name: big?.name ?? null, text: big?.text ?? null, secs: ms / 1000 });
      const finish = () => {
        stop(timer);
        run = null;
        tell(null);
        done();
      };
      const come = () => {
        const ms = word ? VERDICT : HOLD;
        told = true;
        timer = later(finish, ms);
        onStop?.(id);
        if (run === mine) state('verdict', ms, word);
      };
      const halt = () => {
        stop(timer);
        stopped = true;
        if (!word) { come(); return; }
        timer = later(come, BEAT);
        state('beat', BEAT);
      };
      // "go on": to the stop; once more: on
      const mine = run = { skip() { if (!stopped) halt(); else if (told) finish(); }, quit: finish };
      if (still) { halt(); return; }
      timer = later(halt, RUN);
      state('run', RUN);
    });
  }
  return { roll, skip: () => run?.skip(), get running() { return Boolean(run); } };
}
