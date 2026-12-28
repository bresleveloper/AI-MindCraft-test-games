// game/heard.js: a card with one button is no card. What comes of an answer is heard while you walk. Pure.
//   echo(at, card, option) → null (show the card) or { who, said, lines, talk, deltas, why, banner }
//     at: game.state.at   card: game.card()   option: the answer that led here, or null (a contest, a step of a job)
export function echo(at, card, option) {
  if (at?.kind !== 'result' || !card) return null;
  if (at.again || at.parts || at.show || at.ring || (at.title && at.then)) return null; // to press, to choose, to watch
  if (option?.seal === 'end' || option?.stay) return null;                              // the end, or too good to run past
  if (card.options?.length !== 1 || card.options[0].id !== 'go') return null;
  return {
    who: at.who ?? null, said: card.said ?? null, lines: card.body.filter(Boolean), talk: card.talk,
    deltas: card.deltas ?? [], why: card.why ?? null, banner: at.title ? card.title : null,
  };
}
