// Your traits, under compute, with the + / − button that folds them away (the owner's wish), and under them the things
// you had wrong (critique, C2: lines here instead of cards). Those stand there while one is new, the latest few, and then
// give the picture back: a button says how many there are and opens them all, in a list that scrolls when it is long.
// model: null, or [{ text, rule, wrong, was }]: a trait, a rule of your own, or { wrong: true, was, text } for a thing
// you had wrong. A new one of those ticks, if `sound` is given. What you chose with the button is kept in `store` (the
// set's own: get(key), set(key, text)). From game/hud/traits.js. SCREEN's file, with traits.css.
import { el, sheet, top } from './frame.js';
import { words } from './words.js';

const FOLD = 'aimindcraft-he-traits'; // the same as in ../ui.js: one choice for all islands
const TOLD = 12; // s that a new thing you had wrong stands there (no time passes while a card is open)
const LATEST = 3; // of the things you had wrong, that open by themselves when one is new: NEXT stays over your panels

export function create(root, data, { sound, store } = {}) { // → { set(model), update(dt) }
  sheet('traits');
  const said = data?.ui?.hud ?? {}, say = words(data);
  const mark = el('b'), fold = el('button', 'fold', mark, said.traits ?? 'התכונות שלך');
  fold.type = 'button';
  fold.dataset.traits = ''; // not data-fold: that one belongs to ui.js
  const list = el('div', 'traits', fold);
  list.hidden = true;
  top(root).append(list);

  let open = true, traits = [], drawn = '', had = null; // had: the wrong things seen so far
  let left = 0, asked = false; // s that the new one still stands there; you opened them yourself
  try { open = store?.get(FOLD) !== 'folded'; } catch { /* storage can be switched off */ }
  const told = () => asked || left > 0;
  const things = el('button', 'had');
  things.type = 'button';
  things.addEventListener('click', () => {
    asked = !told();
    left = 0;
    paint();
  });
  function paint(fresh = new Set()) {
    const want = JSON.stringify([open, told(), asked, traits]);
    if (want === drawn) return;
    drawn = want;
    mark.textContent = open ? '−' : '+';
    fold.setAttribute('aria-expanded', String(open));
    const kept = traits.filter(t => !t.wrong), wrong = traits.filter(t => t.wrong);
    const chips = kept.length ? kept.map(t => el('span', t.rule ? 'rule' : '', t.text)) : [el('span', 'none', said.noTraits ?? 'עוד אין.')];
    things.textContent = `${told() ? '−' : '+'} ${say.wrong} (${wrong.length})`;
    things.setAttribute('aria-expanded', String(told()));
    const lines = wrong.length ? [things, ...(told() ? (asked ? wrong : wrong.slice(-LATEST)).map(w => el('p', fresh.has(w.text) ? 'wrong new' : 'wrong', w.was ? el('s', '', w.was) : null, el('b', '', w.text))) : [])] : [];
    list.classList.toggle('all', asked && wrong.length > LATEST);
    list.replaceChildren(fold, ...(open ? [...chips, ...lines] : []));
  }
  fold.addEventListener('click', () => {
    open = !open;
    fold.classList.remove('news');
    try { store?.set(FOLD, open ? 'open' : 'folded'); } catch { /* storage can be switched off */ }
    paint();
  });
  return {
    set(model) {
      list.hidden = !model;
      if (!model) return;
      traits = model;
      const wrong = model.filter(t => t.wrong).map(t => t.text);
      const fresh = new Set(had ? wrong.filter(t => !had.has(t)) : []);
      had = new Set(wrong);
      if (fresh.size) left = TOLD;
      paint(fresh);
      if (!fresh.size) return;
      if (!open) fold.classList.add('news'); // folded away: the button says that something has come
      sound?.('chip'); // a small tick
    },
    update(dt) {
      if (left <= 0) return;
      left -= dt;
      if (left <= 0) paint(); // back to the button
    },
  };
}
