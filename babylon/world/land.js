// The height of the land: one function for the mesh, the feet, the camera and the tests.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
// (sqrt and no arrays made on the way: it is asked about a million times while the world is built)
const bump = t => (t < 1 ? (1 - t * t) ** 2 : 0), D = (x, z) => Math.sqrt(x * x + z * z);

export const HOLLOW = [12, 156];
export const PADS = { // x, z, flat radius, blend radius, height
  moti: [50, -6, 24, 38, 4.5], library: [-72, -50, 17, 32, 5.7], roni: [-108, 38, 29, 44, 5.1],
  plates: [-84, 122, 22, 38, 5.1], centre: [-8, 14, 8, 20, 4.5], market: [92, 82, 16, 32, 5.1],
};
const FLATS = Object.values(PADS);
// metres inland from the water line, negative out at sea
export function coast(x, z) {
  const a = Math.atan2(z - 24, x);
  return 168 + 34 * Math.sin(a) + 10 * Math.sin(3 * a + 1) + 6 * Math.sin(5 * a + 2) - D(x, z - 24);
}
export function heightAt(x, z) {
  const s = coast(x, z), inland = sm(6, 44, s);
  let h = mix(-7, 3, sm(-34, 22, s));
  h += inland * (1.5 + 1.7 * Math.sin(.055 * x + .8) * Math.cos(.05 * z + .4) + 1.1 * Math.sin(.034 * (x + z) + 2));
  h += inland * sm(6, -34, z) * (1.2 + 2.5 * Math.sin(.105 * z + .022 * x + 1.2)); // dunes: a frozen swell facing the sea
  h += 13 * bump(D(x, z - 84) / 56);                                             // the first hill
  h += 5 * bump(D(x + 82, z - 78) / 27);                                         // a ridge on the way to the plates
  for (let i = 0; i < FLATS.length; i++) {
    const p = FLATS[i], far = D(x - p[0], z - p[1]);
    if (far < p[3]) h = mix(p[4], h, sm(p[2], p[3], far));
  }
  const d = D(x - HOLLOW[0], z - HOLLOW[1]);
  h += 4 * bump((d - 44) / 20) * sm(16, 36, Math.abs(x - HOLLOW[0]));            // rim on the east and west side
  return mix(1.8, h, sm(12, 46, d));
}
