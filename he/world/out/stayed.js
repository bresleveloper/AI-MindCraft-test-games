// THE ONE WHO STAYED (plan.md, M3-7; story-4, 7): you stayed inside, so the last card stands on the island, and behind it
// is the window: the party as the phone against the cake sees it. HAT your friend: it stands in the middle, a bit blurred,
// with a plate. Else the party, and after a while Shula's garage, where the body with no head wears her jacket. The stills
// were taken in the game itself (assets/window/, made by us). OUT's file; PLAY calls it for the end card 'stayed', also
// after a reload:
//   const view = showStayed(root, flags)    root: #game        view.remove() when the card goes
import { createDom } from './dom.js';

const STILLS = { hat: '../assets/window/stayed-hat.jpg', party: '../assets/window/stayed-party.jpg', garage: '../assets/window/stayed-garage.jpg' };
const still = name => new URL(STILLS[name], import.meta.url).href;

export function showStayed(root, flags = {}) {
  const dom = createDom(root);
  dom.window(still(flags.hatFriend ? 'hat' : 'party'));
  document.body.classList.add('out-ended'); // the card round the picture, never over it (party.css)
  const later = flags.hatFriend ? null : setTimeout(() => dom.second(still('garage')), 6000);
  return {
    remove() {
      clearTimeout(later);
      dom.layer.remove();
      document.body.classList.remove('out-ended');
    },
  };
}
