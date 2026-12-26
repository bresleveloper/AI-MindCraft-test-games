// The activity 'balance' (architecture.md, section 5). ACTS' file; a stand-in: it is won at once.
export const FIELDS = {}; // what a step of this kind may say: the content test reads it

export function create(step, ctx) {
  let done = false;
  return {
    update() { // (you, dt)
      if (done) return;
      done = true;
      ctx.win({ light: 0, seen: false });
    },
    on() {},
    end() {},
  };
}

export function simulate() { // (step, skill, rnd): how the bots play it
  return { won: true, seconds: 1, light: 0, seen: false };
}
