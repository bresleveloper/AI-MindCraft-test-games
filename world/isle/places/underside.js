// underside: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// Behind Zip (spot [20, -285]) the thousand of him sit under a broken slab that leans on its own shards. They are clear
// of the way along z -300 and of the spur from it down to Zip.
import { heightAt } from '../land.js';

export const DEN = { x: 25, z: -293.2, w: 18, d: 6.6, props: [[16.8, -289.8], [33.6, -289.8]] };
const Y = heightAt(DEN.x, DEN.z);

export const SOLIDS = [
  { id: 'den crowd', x: DEN.x, z: DEN.z, w: DEN.w, d: DEN.d, bottom: Y - 1, top: Y + 4.5, cam: false, stand: false },
  ...DEN.props.map(([x, z]) => ({ id: 'den prop', x, z, r: .8, bottom: Y - 1, top: Y + 4 })),
];
export const TOYS = [], POSTS = [], SPOTS = {};
