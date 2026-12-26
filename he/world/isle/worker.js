// The worker that cuts chunks of land off the page's own thread (isle/view/land.js). LAND's file.
import { cut, sow } from './cut.js';
self.onmessage = ({ data: { key, cx, cz, cell, grass, step } }) => {
  const t = performance.now(), made = cut(cx, cz, cell, step), blades = grass ? sow(cx, cz) : null;
  const send = [];
  if (made) for (const one of Object.values(made)) send.push(one.buffer);
  if (blades) send.push(blades.buffer);
  self.postMessage({ key, cell, made, blades, ms: performance.now() - t }, send);
};
self.postMessage({ hello: true });
