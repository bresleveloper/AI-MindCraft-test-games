// Your laws (architecture.md, section 9): signs, parcels, empty ones and strangers ask. RULES' file, pure. What a law
// does when it is made and when it acts is in data/island/rings.json; core.js runs it (commands `law` and `meet`).
export const PARTS_ON_THE_BENCH = ['legs', 'arms', 'heart']; // the parts that come as a parcel: each ends a day

// → 'yes' (always), 'no' (never), or 'ask': you look each time, or you have not decided yet
export function answer(state, law) {
  const way = state?.laws?.[law];
  return way === 'always' ? 'yes' : way === 'never' ? 'no' : 'ask';
}
