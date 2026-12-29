// Which keys do something now (docs/visual-comm/plan-b.md, packet G1): the caps of api/contract.js, so that a set shows
// only those. RULES' file, pure: can(state, now). What only the world knows comes in `now`, all of it optional:
//   card   the card model that is open            near   what `open` would open here (the state `near`)
//   film   the film model { goOn }                desk, boat   their models, while you sit there
//   race   true in the race of day one            still  true while the feet stand (a film holds them)
//   ride   true: a cable is in reach              call   true: a call helps here (both: hintKeys() in game/isle.js)
// `grab` and `call` are listed only for those two, never just because you have the part.
import { CAPS } from '../api/contract.js';
import { story as data } from './data.js';

const WALK = ['up', 'down', 'left', 'right', 'jump', 'look'];
const BEHIND_B = ['item', 'result', 'mind']; // cards that B also leads away from

export function can(state, now = {}, { story = data } = {}) {
  const on = new Set(['menu']), add = (...caps) => caps.forEach(c => on.add(c));
  if (!state) return [...on];
  const chapter = story.chapters.chapters.find(c => c.id === state.chapter), book = chapter?.book;
  if (state.over) add('pick', 'log');
  else if (state.at) {
    add('pick', 'log');
    const rows = now.card?.options;
    if (now.card?.leave) add('leave');
    if (rows?.length === 1 && rows[0].id === 'go') add('goOn');
    if (BEHIND_B.includes(state.at.kind)) add('mind');
  } else if (now.desk) {
    add('left', 'right'); // yes and no
    if (now.desk.holds > 0) add('jump'); // hold the belt
  } else if (now.boat) add('left', 'right', 'up', 'down', 'log'); // steer, lean, let go
  else {
    add('log');
    if (now.film?.goOn) add('goOn');
    if (!now.still) add(...WALK);
    if (!now.race) add('mind', 'home'); // in the race B and the way home are asleep
    if (book === 'island') add('map');
    if (book === 'island' || book === 'outside') { // you have a body here, part by part
      if (!now.still && (state.flags.eyeGiven || state.chapter !== 'sill')) add('ping');
      if (!now.still && state.made?.legs) add('dash');
    }
    if (now.ride) add('grab');
    if (now.call) add('call');
    if (now.near) add('open');
  }
  return CAPS.filter(c => on.has(c));
}
