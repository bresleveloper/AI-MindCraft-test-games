// Over the picture: 'hacking' (architecture.md, section 5). From game/hud/hacking.js. SCREEN's file, with hacking.css.
import { figure } from './number.js';

export function create(root, data) { // → { set(model), update(dt) }
  return figure(root, data, 'hacking', 'hacking');
}
