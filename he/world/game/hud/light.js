// Over the picture: 'light' (architecture.md, section 5). SCREEN's file, with light.css. Light is compute in all data.
import { figure } from './number.js';

export function create(root, data) { // → { set(model), update(dt) }
  return figure(root, data, 'compute', 'light');
}
