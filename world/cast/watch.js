// Who watches where, from your standing with each faction (architecture.md, section 9). CAST's file; a stand-in.
export function createWatch() { // (state)
  return { posts: [], step: () => [] }; // step(world, dt) → events
}
