// Which track plays and which are decoded (docs/plan-step3.md, section 7). No sound here: audio.js plays what this picks.
// manifest: music/manifest.json. spots [{ id, x, z, r, out }]: the places; a spot takes you at r metres from its middle
// and lets you go beyond r + out. since { id: s }: the spots you are in, and since when. ok(file): it can be played.

export const AFTER = 1.5; // s in a place before its track starts
export const HELD = 4;    // tracks at most stay decoded: 15 MB each, roam 31
const SOON = 60;          // m from a place: its track is decoded

export function enter(since, spots, x, z, now) {
  const next = {};
  for (const s of spots) {
    if (Math.hypot(x - s.x, z - s.z) <= (s.id in since ? s.r + s.out : s.r)) next[s.id] = since[s.id] ?? now;
  }
  return next;
}

// mode: 'title' | 'contest' | 'walk'. The first that fits. null: no track can play
export function pick({ title, roam, contest, places }, spots, since, mode, now, ok = () => true) {
  const here = spots.filter(s => now - since[s.id] >= AFTER && places[s.id] && ok(places[s.id]))
    .sort((a, b) => a.r - b.r)[0]; // in two at once: the smaller one
  return [mode === 'title' && title, mode === 'contest' && contest, here && places[here.id], roam].find(f => f && ok(f)) ?? null;
}

// The most wanted first: the one to play, the one playing, roam, contest, the places near you from the nearest, and the
// title if there is room (the first key or click comes on the title, where it is the one to play).
export function shortlist({ title, roam, contest, places }, spots, x, z, want, playing, ok = () => true) {
  const near = spots.map(s => [Math.hypot(x - s.x, z - s.z) - s.r, places[s.id]])
    .filter(([away]) => away <= SOON).sort((a, b) => a[0] - b[0]).map(([, file]) => file);
  return [...new Set([want, playing, roam, contest, ...near, title].filter(f => f && ok(f)))].slice(0, HELD);
}
