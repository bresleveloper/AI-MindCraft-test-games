// Over the picture: 'trust' (architecture.md, section 5). From game/hud/trust.js. SCREEN's file, with trust.css.
import { figure } from './number.js';

export function create(root, data) { // → { set(model), update(dt) }
  return figure(root, data, 'trust', 'trust');
}
