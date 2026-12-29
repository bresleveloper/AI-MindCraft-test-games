// THE GPU, TOLD WHAT IS COMING. It makes a program for each kind of drawing the first time it meets one: 50 to 200 ms in
// the middle of a walk (check/speed.mjs, frames over 34 ms). While the game loads (the moment `sample`, as today's set
// does), one of each piece that is met early is drawn once, too faint to see and not to be pressed.
import { dress } from '../kit.js';

export function create(glass) {
  const { kit, link, root, dir } = glass;
  let faint = null, gone = 0;
  const end = () => { clearTimeout(gone); faint?.remove(); faint = null; };
  link.on('sample', () => {
    end();
    faint = root.parentElement.appendChild(kit.el('div', 'b-glass b-faint')); // beside the glass: probe() never sees it
    faint.dir = dir;
    faint.inert = true;
    faint.style.opacity = '.01';
    dress(faint, glass.sizes());
    const panel = kit.panel();
    panel.append(kit.num({ key: 'compute', value: 0, label: '0', gain: 1 }));
    const sheet = kit.panel('sheet'); // the menu: clipped to its round corners, what lies on it is another program again
    sheet.style.overflow = 'hidden';
    const marked = kit.button('0', { cap: 'jump' }), shut = kit.cap('grab', { size: 36, state: 'notyet' });
    marked.style.boxShadow = '0 0 0 2px var(--b-gold), 0 calc(var(--b-u) * 5px) 0 var(--b-night)';
    sheet.style.opacity = '.9'; // and a sheet that goes is half seen
    sheet.append(kit.el('div', 'b-M b-c b-dim', '0'), kit.button('0', { gold: true }), kit.button('0', { cap: 'leave' }), marked, shut,
      kit.cap('map', { size: 36 }), kit.cap('left', { size: 32 }), kit.arrows({ size: 32 }));
    const plate = kit.plate({ text: '0', far: '0' });
    const box = kit.el('div', '', kit.cap('open', { state: 'now' }), kit.cap('leave'), kit.el('span', 'b-S b-shade', '0'),
      kit.delta({ key: 'compute', by: 1 }), panel, sheet, kit.goldPanel('0'), kit.riser(), kit.answer({ id: 'faint', key: '1', label: '0' }),
      kit.el('div', 'b-bubble__box', '0'), plate);
    const lit = box.appendChild(kit.el('div', 'b-bubble__box', '0')); // the wide soft light round who speaks (talk.js)
    lit.style.boxShadow = '0 0 calc(var(--b-u) * 56px) calc(var(--b-u) * 18px) rgba(190,205,255,.72)';
    lit.style.setProperty('--b-tint', 'rgb(90,220,200)'); // or it has no border and no ground, and is drawn another way
    Object.assign(lit.style, { width: 'calc(var(--b-u) * 680px)', height: 'calc(var(--b-u) * 280px)', margin: 'calc(var(--b-u) * 80px)' });
    Object.assign(box.style, { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '8px', padding: '8px' });
    faint.append(box);
    kit.sizePlate(plate, glass.sizes());
    gone = setTimeout(end, 600);
  });
  return { wants: () => [], put() {}, probe: () => ({}), end };
}
