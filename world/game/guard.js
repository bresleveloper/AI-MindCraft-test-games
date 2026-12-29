// Which presses count (docs/visual-comm/plan-b.md, 3.6): the guards against a press that comes too soon, meant for
// what was there before. Today's numbers. A card here is { kind, born, heard, armed } and the clock is handed in
export const READY = 250;      // ms: a card that has just come takes no press
export const END_READY = 1750; // ms: nor the end card until its buttons stand there
export const SEEN = 600;       // ms: nor a number or Enter: up that long, it has at least been seen
export const REST = 700;       // ms: and not while they still come: a row of fast presses must not run on into a new card
export const SETTLE = 600;     // ms: nor an answer that is for ever (and Enter, but on a lone "Go on": SEEN covers that)
export const AGAIN = 400;      // ms: the second press on "Leave this game" comes at least this much later
export const THOUGHT = 1200;   // ms: the island stands still, then what thinking showed comes

export const readyAfter = kind => (kind === 'end' ? END_READY : READY);

export function createGuard(now) {
  let chose = -Infinity; // when a number, Enter or "go on" last came, whether or not there was anything for it to do
  // one has come. → had they rested until then
  const key = () => {
    const rested = now() - chose >= REST;
    chose = now();
    return rested;
  };
  return {
    key,
    // may the card take this press? by 'key' (a number or Enter): it must have been seen first and the keys have rested;
    // from then on it takes them as they come. Any other press is a click
    takes(card, by) {
      if (by === 'key') {
        const rested = key();
        card.heard ||= rested && now() - card.born >= (card.kind === 'end' ? END_READY : SEEN);
        if (!card.heard) return false;
      }
      return now() - card.born >= readyAfter(card.kind);
    },
    // an answer of a card that takes it: → 'shut' | 'arm' (it asks for a second press) | 'act' | null (not yet)
    press(card, option) {
      if (!option.open) return 'shut';
      if (option.seal === 'leave') {
        if (card.armed?.id !== option.id) { card.armed = { id: option.id, at: now() }; return 'arm'; }
        return now() - card.armed.at >= AGAIN ? 'act' : null;
      }
      // what is for ever not in the first moment: that press was meant for what was there before
      return !option.seal || now() - card.born >= SETTLE ? 'act' : null;
    },
  };
}
