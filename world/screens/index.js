// THE SETS OF SCREENS: which there are, which one is used, and when today's takes its place (docs/visual-comm/plan-b.md,
// 3.7). Every set is a module with create(root, link, options), and may say which worlds it can draw:
// export const WORLDS = ['home'] (the names are those of the contract's settings.world). A set without it draws them all.
export const SETS = { today: () => import('./today/index.js'), b: () => import('./b/index.js'), plain: () => import('./plain/index.js') };
export const SET = 'b'; // the screens the game comes with (design B); ?screens=today gives the ones from before

// → the module of the set for this world. query: the address's parameters (?screens=b). Today's set takes its place when
// the set asked for is not one of the list, cannot draw this world or does not load. All of that is reported and none of
// it is fatal: if even today's does not load the answer is null, and the game runs without screens (rule 1 of 3.2)
export async function pick(world, query, report = text => console.error(text), sets = SETS) {
  const asked = new URLSearchParams(query).get('screens') ?? SET;
  const load = async name => {
    try {
      return await sets[name]();
    } catch (e) {
      report(`screens: the set "${name}" did not load: ${e?.stack ?? e}`);
      return null;
    }
  };
  if (asked !== 'today') {
    if (!Object.hasOwn(sets, asked)) report(`screens: there is no set "${asked}", today's is used`);
    else {
      const set = await load(asked);
      if (set && (!set.WORLDS || set.WORLDS.includes(world))) return set;
      if (set) report(`screens: the set "${asked}" cannot draw the world "${world}", today's is used`);
    }
  }
  return load('today');
}
