// THE RADIO (docs/visual-comm/plan-b.md 5.15): a bubble with a loudspeaker under the map. It waits while somebody speaks (a
// card, a film, a line in the air, a lesson's words, the open triangle of the sides), and stands as long as today's does.
// The stations' names are the game's own (ui.json, island.radio). Its sound the game plays. Packet B5.
import { countWords } from '../bubble.js';

const WAIT = 30; // s a message may wait before it is old news
const stands = text => Math.max(6.5, 1.9 + countWords(text) * .33);

export function create(glass) {
  const { kit, link } = glass;
  let card = null, film = null, line = null, lesson = null, title = null, curtain = null, dark = null;
  let waiting = null, waited = 0, bubble = null, left = 0, up = false;

  const busy = () => Boolean(card || film || line || lesson?.say || glass.get('sides')?.open);
  const hidden = () => Boolean(title || curtain || (glass.quiet && !card && !film) || (dark?.why === 'drill' && dark.to > 0));

  function open(m) {
    const name = m.station ?? glass.game.ui?.island?.radio?.stations?.[m.who] ?? m.name ?? m.who.toUpperCase();
    bubble = glass.bubble({ id: 'radio', kind: 'radio', name, tint: kit.COLOURS[m.who], talk: [{ kind: 'speech', text: m.text }], max: Math.round(glass.sizes().rows.w * 1.2) });
    left = stands(m.text);
  }
  function close() {
    bubble?.end();
    bubble = null;
    up = false;
  }

  link.on('radio', m => { waiting = m; waited = 0; });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('line', m => { line = m; });
  link.on('lesson', m => { lesson = m; });
  link.on('title', m => { title = m; if (m) { waiting = null; close(); } });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  glass.offer('radio', { get up() { return up; } });

  return {
    wants() {
      if (!bubble || busy() || hidden()) return [];
      return [bubble.want({ side: 'end', y: glass.sizes().rows.y })];
    },
    put(boxes) {
      up = Boolean(boxes.radio);
      bubble?.put(boxes.radio ?? null);
    },
    frame(t, dt) {
      if (bubble) {
        if (up && (left -= dt) <= 0) close();
      } else if (waiting) {
        if ((waited += dt) > WAIT) waiting = null;
        else if (!busy() && !hidden()) {
          open(waiting);
          waiting = null;
        }
      }
    },
    probe: () => ({}),
    end: close,
  };
}
