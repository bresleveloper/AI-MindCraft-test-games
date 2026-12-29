// THE NOTICES (docs/visual-comm/plan-b.md 5.7), a calm panel in the middle: the browser cannot draw the world, or draws it
// without the graphics card, or slowly; and the world did not load. Where there is a way on, it is one gold button with
// [Enter]. While that button is up the keys are its own: none may answer a card that you cannot see. Packet B6.
import { STRENGTH } from '../place.js';

const CSS = `
.b-notice { display: flex; flex-direction: column; align-items: center; gap: max(8px, calc(var(--b-u) * 16px)); padding: max(16px, calc(var(--b-u) * 34px)) max(18px, calc(var(--b-u) * 44px)); text-align: center; }
.b-notice__what { font-size: var(--b-M); line-height: 1.35; font-weight: 700; text-wrap: balance; }
.b-notice__fix, .b-notice__still { font-size: var(--b-S); line-height: 1.35; text-wrap: balance; }
.b-notice__still { color: var(--b-dim); }
.b-notice .b-btn { margin-top: max(4px, calc(var(--b-u) * 10px)); margin-bottom: calc(var(--b-u) * 4px); }
`;

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  const panel = kit.panel();
  panel.classList.add('b-notice', 'b-at', 'b-off');
  const sheet = el('style', '', CSS);
  glass.root.append(sheet, panel);
  let warning = null, failed = null, button = null, size = null;

  const ui = () => glass.game.ui?.warning ?? {};
  const up = () => failed ?? warning;
  const go = () => (failed ? location.reload() : link.send('warning', { go: true }));

  function draw() {
    const m = up();
    button = null;
    if (!m) return panel.replaceChildren();
    const offers = failed || m.anyway;
    if (offers) {
      button = kit.button(failed ? glass.words('end').retry : ui().anyway, { cap: 'open', gold: true, go: 'on' });
      kit.state(button.querySelector('.b-cap'), 'now'); // the one thing to press is gold
    }
    panel.replaceChildren(...[
      el('p', 'b-notice__what', m.text),
      ...(m.fix ?? []).map(text => el('p', 'b-notice__fix', text)),
      m.still ? el('p', 'b-notice__still', m.still) : null,
      button,
    ].filter(Boolean));
    button?.addEventListener('click', () => { link.sound('key'); go(); });
    size = null;
  }
  function measure() {
    const S = glass.sizes(), width = Math.min(S.px(820, 560), S.W - 2 * S.left);
    panel.style.width = `${width}px`;
    panel.style.height = '';
    size = [width, panel.offsetHeight];
  }

  glass.keys.on(150, (cap, down, event) => {
    if (!button || !down || /^F\d+$/.test(event?.code ?? '')) return false;
    if (!event?.repeat && (cap === 'open' || cap === 'leave')) { // Enter and Esc press the button
      kit.press(button);
      link.sound('key');
      go();
    }
    return true;
  });
  link.on('warning', m => { warning = m; draw(); });
  link.on('failed', m => { failed = m; draw(); });

  return {
    wants() {
      if (!up()) return [];
      if (!size) measure();
      return [{ id: 'notice', side: 'middle', w: size[0], h: size[1], strength: STRENGTH.sheet }];
    },
    put(boxes) { kit.at(panel, up() ? boxes.notice ?? null : null); },
    frame() {},
    probe: () => ({}),
    size() { size = null; },
    end() {
      panel.remove();
      sheet.remove();
    },
  };
}
