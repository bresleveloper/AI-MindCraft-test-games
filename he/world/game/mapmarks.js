// Whose name shows on the first island's map, and which doors are shut (docs/visual-comm/plan-b.md, 3.5). That is a rule of
// the story, so it is the game's. A set paints the map from what it is told (screens/today/map.js).
const ERRANDS = ['heap', 'part', 'teller']; // hers
const FRIDAY = ['moti', 'friRoni', 'friBox', 'friShelf']; // the places of Friday
const MOST = 4;                       // names
const WEARS = { friRoni: 'roni', friBox: 'box', friShelf: 'hackers' }; // whose colour a place of Friday wears
const DOT = { shut: '#F4F8FF', ask: '#FFC46B', hack: '#FF4F8B', over: 'rgba(176, 188, 216, .6)' }; // a lock
const HERS = 'rgba(201, 162, 255, .55)'; // where Tirza is, once her errands are over

// the ids with a name on the map. help: an id, a list of them, or none. North first, so that the lines from the names do
// not cross
export function marks(things, flags, help = null) {
  const open = id => things.some(t => t.id === id && t.stage !== 'done');
  const asked = [help].flat().filter(Boolean);
  let ids;
  if (flags.friday) ids = (asked.length ? asked : FRIDAY.filter(id => id !== 'moti' || !flags.did_letters)).filter(open);
  else {
    const hers = flags.did_call ? [] : ['tirza']; // after the call her errands are over
    const promised = flags.callTell && !flags.did_call ? ['moti'] : [];
    // what must not drop out comes first, should there ever be more than four
    ids = [...new Set([...hers, ...promised, ...asked.filter(open), ...(flags.did_call ? [] : ERRANDS.filter(open))])];
  }
  const north = id => things.find(t => t.id === id)?.at[1] ?? 0;
  return ids.slice(0, MOST).sort((a, b) => north(a) - north(b));
}

// an errand of hers is open, from your first talk with her until the call: the folded map wears a lilac dot
export const waiting = flags => Boolean(flags.tirMet && !flags.did_call && !flags.friday);

// → { marks: [{ id, at, name, tint, lock }], errand } of the state `map`: the names first, then the locks without one, then
// Tirza's dot. data: the story's, with the two walks' books as data.scenes and data.climb (or under data.books)
export function onMap(data, things, flags, help = null) {
  const day = data.scenes ?? data.books?.day, climb = data.climb ?? data.books?.climb;
  const spots = { ...day?.spots, ...climb?.spots };
  const doors = new Set([...(climb?.doors ?? []), ...(day?.doors ?? [])]);
  const locked = new Set([...doors].map(id => spots[id]?.prop).filter(Boolean)); // Dusty is the vacuum when its lock is gone
  const lock = t => {
    if (!t || t.item || !(doors.has(spots[t.id]?.door ?? t.id) || locked.has(t.prop))) return null;
    return t.stage === 'done' ? 'over' : Object.hasOwn(DOT, t.how) ? t.how : t.stage === 'shut' ? 'shut' : 'over';
  };
  const who = id => data.ui.people[WEARS[id] ?? id];
  const named = marks(things, flags, help).map(id => {
    const t = things.find(x => x.id === id);
    return {
      id, at: t?.at ?? spots[id].at,
      name: id === 'tirza' || id === 'moti' || id === 'friRoni' ? who(id).name : spots[id].label,
      tint: id === 'dusty' ? '#E6F4FF' : who(id).tint, // Dusty's card is gold, and here gold is for what is next
      lock: lock(t),
    };
  });
  const listed = new Set(named.map(m => m.id));
  const doorsOnly = things.filter(t => !listed.has(t.id) && lock(t)).map(t => ({ id: t.id, at: t.at, name: null, tint: DOT[lock(t)], lock: lock(t) }));
  const tirza = things.find(t => t.id === 'tirza');
  const hers = tirza && !listed.has('tirza') ? [{ id: 'tirza', at: tirza.at, name: null, tint: HERS, lock: null }] : [];
  return { marks: [...named, ...doorsOnly, ...hers], errand: waiting(flags) };
}
