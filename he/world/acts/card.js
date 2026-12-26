// The activity 'card' (architecture.md, section 5): read and choose. ACTS' file. The card itself is the page's: with
// ctx.card(scene, done) it is opened and done() ends the step; without it, on({ type: 'closed', scene }) does.
export const FIELDS = { scene: 'scene' }; // what a step of this kind may say: the content test reads it

export function create(step, ctx) {
  let asked = false, done = false;
  const finish = result => {
    if (done) return;
    done = true;
    ctx.win({ light: 0, seen: false, ...result });
  };
  return {
    update() {
      if (asked || !ctx.card) return;
      asked = true;
      ctx.card(step.scene, finish);
    },
    on(e) { if (e?.type === 'closed' && (e.scene ?? step.scene) === step.scene) finish(); },
    end() { done = true; },
  };
}

export function simulate(step, skill, rnd) { // how the bots play it
  return { won: true, seconds: 6 + 6 * rnd(), light: 0, seen: false };
}
