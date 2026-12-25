// First steps on a bad floor (architecture.md, section 5): the body leans a little more with every step, left and right
// push back, and what you practised takes a quarter off. Pure. MOVE's file; a stand-in: you never lean.
export function createBalance() { // → { lean: -1..1, step(keys, dt) → events }
  return { lean: 0, step: () => [] };
}
